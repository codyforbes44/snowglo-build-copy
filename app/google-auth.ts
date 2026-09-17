import { env } from "cloudflare:workers";
import { headers } from "next/headers";
import {
  safeRelativeReturnPath,
  type ChatGPTUser,
} from "@/app/chatgpt-auth";

export const GOOGLE_SIGN_IN_PATH = "/auth/google";
export const GOOGLE_CALLBACK_PATH = "/auth/google/callback";
export const GOOGLE_SESSION_COOKIE = "snowglo_google_session";
export const GOOGLE_OIDC_COOKIE = "snowglo_google_oidc";
export const GOOGLE_USER_PREFIX = "google:";

const GOOGLE_AUTH_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const GOOGLE_TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const SESSION_MAX_AGE_SEC = 60 * 60 * 24 * 14;
const OIDC_MAX_AGE_SEC = 60 * 10;
const ALLOWED_ISSUERS = new Set([
  "https://accounts.google.com",
  "accounts.google.com",
]);

export type GoogleUser = ChatGPTUser & { provider: "google" };

type GoogleEnv = {
  GOOGLE_CLIENT_ID?: string;
  GOOGLE_CLIENT_SECRET?: string;
  GOOGLE_REDIRECT_URI?: string;
  GOOGLE_SESSION_SECRET?: string;
};

type OidcState = {
  state: string;
  nonce: string;
  verifier: string;
  returnTo: string;
  iat: number;
};

type SessionPayload = {
  sub: string;
  email: string;
  name: string;
  iat: number;
  exp: number;
};

export type GoogleIdClaims = {
  iss?: string;
  aud?: string | string[];
  sub?: string;
  email?: string;
  email_verified?: boolean | string;
  name?: string;
  nonce?: string;
  exp?: number;
  nbf?: number;
  iat?: number;
};

type Jwk = JsonWebKey & { kid?: string; alg?: string; use?: string };

function googleEnv(): GoogleEnv {
  return env as unknown as GoogleEnv;
}

export function googleUserKey(sub: string): string {
  return `${GOOGLE_USER_PREFIX}${sub}`;
}

export function isGoogleConfigured(): boolean {
  const config = googleEnv();
  return Boolean(config.GOOGLE_CLIENT_ID?.trim() && config.GOOGLE_CLIENT_SECRET?.trim());
}

export function googleSignInPath(returnTo: string): string {
  const safeReturnTo = safeRelativeReturnPath(returnTo);
  return `${GOOGLE_SIGN_IN_PATH}?return_to=${encodeURIComponent(safeReturnTo)}`;
}

export function googleRedirectUri(requestUrl: string): string {
  const configured = googleEnv().GOOGLE_REDIRECT_URI?.trim();
  if (configured) return configured;
  return new URL(GOOGLE_CALLBACK_PATH, requestUrl).toString();
}

export async function getGoogleUser(): Promise<GoogleUser | null> {
  const requestHeaders = await headers();
  return readGoogleUserFromCookie(requestHeaders.get("cookie"));
}

export async function readGoogleUserFromCookie(
  cookieHeader: string | null,
): Promise<GoogleUser | null> {
  const raw = readCookie(cookieHeader, GOOGLE_SESSION_COOKIE);
  if (!raw) return null;
  let secret: string;
  try {
    secret = sessionSecret();
  } catch {
    return null;
  }
  const payload = await verifySignedJson<SessionPayload>(raw, secret);
  if (!payload) return null;
  if (payload.exp * 1000 < Date.now()) return null;
  if (!payload.sub || !payload.email) return null;
  return userFromGoogleProfile(payload.sub, payload.email, payload.name);
}

export function userFromGoogleClaims(claims: GoogleIdClaims): GoogleUser {
  if (!claims.sub || typeof claims.sub !== "string") {
    throw new Error("Google identity is missing a subject.");
  }
  if (claims.email_verified !== true && claims.email_verified !== "true") {
    throw new Error("Google email is not verified.");
  }
  if (!claims.email || typeof claims.email !== "string") {
    throw new Error("Google identity is missing an email.");
  }
  return userFromGoogleProfile(claims.sub, claims.email, claims.name);
}

function userFromGoogleProfile(
  sub: string,
  email: string,
  name?: string | null,
): GoogleUser {
  const displayName = (name && name.trim()) || email;
  return {
    userId: googleUserKey(sub),
    email,
    displayName,
    fullName: name?.trim() || null,
    provider: "google",
  };
}

export async function startGoogleAuthorization(request: Request): Promise<Response> {
  if (isPrefetch(request)) {
    return new Response(null, {
      status: 204,
      headers: { "Cache-Control": "private, no-store" },
    });
  }
  if (request.method !== "GET") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { Allow: "GET", "Cache-Control": "private, no-store" },
    });
  }
  if (request.headers.get("sec-fetch-site") === "cross-site") {
    return new Response("Forbidden", { status: 403 });
  }

  const url = new URL(request.url);
  const returnTo = safeRelativeReturnPath(url.searchParams.get("return_to") || "/");
  if (!isGoogleConfigured()) {
    return redirectToSignIn(returnTo, "google_unconfigured");
  }

  const config = googleEnv();
  const state = randomToken(16);
  const nonce = randomToken(16);
  const verifier = randomToken(32);
  const challenge = await pkceChallenge(verifier);
  const oidc: OidcState = {
    state,
    nonce,
    verifier,
    returnTo,
    iat: Math.floor(Date.now() / 1000),
  };
  const cookie = await signJson(oidc, sessionSecret());
  const authorize = new URL(GOOGLE_AUTH_ENDPOINT);
  authorize.searchParams.set("client_id", config.GOOGLE_CLIENT_ID!.trim());
  authorize.searchParams.set("redirect_uri", googleRedirectUri(request.url));
  authorize.searchParams.set("response_type", "code");
  authorize.searchParams.set("scope", "openid email profile");
  authorize.searchParams.set("state", state);
  authorize.searchParams.set("nonce", nonce);
  authorize.searchParams.set("code_challenge", challenge);
  authorize.searchParams.set("code_challenge_method", "S256");
  authorize.searchParams.set("prompt", "select_account");
  authorize.searchParams.set("access_type", "online");

  const headersOut = new Headers({
    Location: authorize.toString(),
    "Cache-Control": "private, no-store",
  });
  headersOut.append(
    "Set-Cookie",
    serializeCookie(GOOGLE_OIDC_COOKIE, cookie, {
      maxAge: OIDC_MAX_AGE_SEC,
      secure: isSecureRequest(request),
    }),
  );
  return new Response(null, { status: 302, headers: headersOut });
}

export async function finishGoogleAuthorization(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const returnHint = safeRelativeReturnPath(url.searchParams.get("return_to") || "/");
  if (request.method !== "GET") {
    return new Response("Method Not Allowed", {
      status: 405,
      headers: { Allow: "GET", "Cache-Control": "private, no-store" },
    });
  }
  if (url.searchParams.get("error")) {
    return redirectToSignIn(returnHint, "google_denied", request);
  }

  const oidcRaw = readCookie(request.headers.get("cookie"), GOOGLE_OIDC_COOKIE);
  const oidc = oidcRaw
    ? await verifySignedJson<OidcState>(oidcRaw, sessionSecret())
    : null;
  if (!oidc || oidc.iat * 1000 < Date.now() - OIDC_MAX_AGE_SEC * 1000) {
    return redirectToSignIn(returnHint, "google_state", request);
  }
  if (!url.searchParams.get("code") || url.searchParams.get("state") !== oidc.state) {
    return redirectToSignIn(oidc.returnTo, "google_state", request);
  }

  try {
    const user = await exchangeGoogleCode(request, url.searchParams.get("code")!, oidc);
    const session = await signJson(
      {
        sub: user.userId.slice(GOOGLE_USER_PREFIX.length),
        email: user.email,
        name: user.fullName || user.displayName,
        iat: Math.floor(Date.now() / 1000),
        exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SEC,
      } satisfies SessionPayload,
      sessionSecret(),
    );
    const headersOut = new Headers({
      Location: oidc.returnTo,
      "Cache-Control": "private, no-store",
    });
    const secure = isSecureRequest(request);
    headersOut.append(
      "Set-Cookie",
      serializeCookie(GOOGLE_SESSION_COOKIE, session, {
        maxAge: SESSION_MAX_AGE_SEC,
        secure,
      }),
    );
    headersOut.append(
      "Set-Cookie",
      serializeCookie(GOOGLE_OIDC_COOKIE, "", { maxAge: 0, secure }),
    );
    return new Response(null, { status: 302, headers: headersOut });
  } catch (error) {
    console.error("Google sign-in failed", error);
    return redirectToSignIn(oidc.returnTo, "google_failed", request);
  }
}

export function clearGoogleCookies(request: Request, headersOut = new Headers()): Headers {
  const secure = isSecureRequest(request);
  headersOut.append(
    "Set-Cookie",
    serializeCookie(GOOGLE_SESSION_COOKIE, "", { maxAge: 0, secure }),
  );
  headersOut.append(
    "Set-Cookie",
    serializeCookie(GOOGLE_OIDC_COOKIE, "", { maxAge: 0, secure }),
  );
  return headersOut;
}

export async function issueGoogleSessionCookie(
  user: GoogleUser,
  secret = sessionSecret(),
): Promise<string> {
  return signJson(
    {
      sub: user.userId.startsWith(GOOGLE_USER_PREFIX)
        ? user.userId.slice(GOOGLE_USER_PREFIX.length)
        : user.userId,
      email: user.email,
      name: user.fullName || user.displayName,
      iat: Math.floor(Date.now() / 1000),
      exp: Math.floor(Date.now() / 1000) + SESSION_MAX_AGE_SEC,
    } satisfies SessionPayload,
    secret,
  );
}

async function exchangeGoogleCode(
  request: Request,
  code: string,
  oidc: OidcState,
): Promise<GoogleUser> {
  const config = googleEnv();
  const body = new URLSearchParams({
    code,
    client_id: config.GOOGLE_CLIENT_ID!.trim(),
    client_secret: config.GOOGLE_CLIENT_SECRET!.trim(),
    redirect_uri: googleRedirectUri(request.url),
    grant_type: "authorization_code",
    code_verifier: oidc.verifier,
  });
  const tokenResponse = await fetch(GOOGLE_TOKEN_ENDPOINT, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body,
  });
  if (!tokenResponse.ok) {
    throw new Error(`Google token exchange failed (${tokenResponse.status})`);
  }
  const tokens = (await tokenResponse.json()) as { id_token?: string };
  if (!tokens.id_token) throw new Error("Google token response omitted id_token");
  const claims = await verifyGoogleIdToken(tokens.id_token, {
    audience: config.GOOGLE_CLIENT_ID!.trim(),
    nonce: oidc.nonce,
  });
  return userFromGoogleClaims(claims);
}

export async function verifyGoogleIdToken(
  idToken: string,
  options: { audience: string; nonce: string; jwks?: { keys: Jwk[] } },
): Promise<GoogleIdClaims> {
  const parts = idToken.split(".");
  if (parts.length !== 3) throw new Error("Malformed ID token");
  const header = JSON.parse(bytesToUtf8(decodeB64url(parts[0]))) as {
    alg?: string;
    kid?: string;
  };
  if (header.alg !== "RS256") throw new Error("Unexpected ID token algorithm");
  const payload = JSON.parse(bytesToUtf8(decodeB64url(parts[1]))) as GoogleIdClaims;
  const jwks = options.jwks ?? (await fetchGoogleJwks());
  const jwk = jwks.keys.find((key) => key.kid === header.kid);
  if (!jwk) throw new Error("Unknown ID token signing key");
  const cryptoKey = await crypto.subtle.importKey(
    "jwk",
    jwk,
    { name: "RSASSA-PKCS1-v1_5", hash: "SHA-256" },
    false,
    ["verify"],
  );
  const valid = await crypto.subtle.verify(
    "RSASSA-PKCS1-v1_5",
    cryptoKey,
    decodeB64url(parts[2]),
    new TextEncoder().encode(`${parts[0]}.${parts[1]}`),
  );
  if (!valid) throw new Error("Invalid ID token signature");

  const now = Math.floor(Date.now() / 1000);
  if (typeof payload.exp === "number" && payload.exp < now - 60) {
    throw new Error("Expired ID token");
  }
  if (typeof payload.nbf === "number" && payload.nbf > now + 60) {
    throw new Error("ID token not yet valid");
  }
  if (!payload.iss || !ALLOWED_ISSUERS.has(payload.iss)) {
    throw new Error("Unexpected ID token issuer");
  }
  const audience = Array.isArray(payload.aud) ? payload.aud : [payload.aud];
  if (!audience.includes(options.audience)) {
    throw new Error("Unexpected ID token audience");
  }
  if (payload.nonce !== options.nonce) {
    throw new Error("ID token nonce mismatch");
  }
  return payload;
}

async function fetchGoogleJwks(): Promise<{ keys: Jwk[] }> {
  const response = await fetch(GOOGLE_JWKS_URL);
  if (!response.ok) throw new Error("Could not load Google signing keys");
  return response.json() as Promise<{ keys: Jwk[] }>;
}

function sessionSecret(): string {
  const config = googleEnv();
  const secret = config.GOOGLE_SESSION_SECRET?.trim() || config.GOOGLE_CLIENT_SECRET?.trim();
  if (!secret) throw new Error("Google session secret is not configured");
  return secret;
}

function redirectToSignIn(
  returnTo: string,
  error: string,
  request?: Request,
): Response {
  const location = `/signin?return_to=${encodeURIComponent(safeRelativeReturnPath(returnTo))}&error=${encodeURIComponent(error)}`;
  const headersOut = new Headers({
    Location: location,
    "Cache-Control": "private, no-store",
  });
  if (request) {
    headersOut.append(
      "Set-Cookie",
      serializeCookie(GOOGLE_OIDC_COOKIE, "", {
        maxAge: 0,
        secure: isSecureRequest(request),
      }),
    );
  }
  return new Response(null, { status: 302, headers: headersOut });
}

function isPrefetch(request: Request): boolean {
  if (request.headers.get("next-router-prefetch") !== null) return true;
  if (request.headers.get("x-middleware-prefetch") === "1") return true;
  return [request.headers.get("purpose"), request.headers.get("sec-purpose")].some(
    (value) =>
      typeof value === "string" &&
      value
        .split(/[;,]/)
        .some((part) => part.trim().toLowerCase() === "prefetch"),
  );
}

function isSecureRequest(request: Request): boolean {
  return new URL(request.url).protocol === "https:";
}

export function readCookie(header: string | null, name: string): string | null {
  if (!header) return null;
  for (const part of header.split(";")) {
    const trimmed = part.trim();
    const eq = trimmed.indexOf("=");
    if (eq === -1) continue;
    if (trimmed.slice(0, eq) !== name) continue;
    const value = trimmed.slice(eq + 1);
    try {
      return decodeURIComponent(value);
    } catch {
      return value;
    }
  }
  return null;
}

function serializeCookie(
  name: string,
  value: string,
  options: { maxAge: number; secure: boolean },
): string {
  const parts = [
    `${name}=${encodeURIComponent(value)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Lax",
    `Max-Age=${Math.max(0, options.maxAge)}`,
  ];
  if (options.secure) parts.push("Secure");
  return parts.join("; ");
}

async function signJson(value: unknown, secret: string): Promise<string> {
  const payload = encodeB64url(new TextEncoder().encode(JSON.stringify(value)));
  const mac = encodeB64url(await hmac(secret, payload));
  return `${payload}.${mac}`;
}

async function verifySignedJson<T>(token: string, secret: string): Promise<T | null> {
  const dot = token.lastIndexOf(".");
  if (dot <= 0) return null;
  const payload = token.slice(0, dot);
  const mac = token.slice(dot + 1);
  const expected = encodeB64url(await hmac(secret, payload));
  if (!timingSafeEqual(mac, expected)) return null;
  try {
    return JSON.parse(bytesToUtf8(decodeB64url(payload))) as T;
  } catch {
    return null;
  }
}

async function hmac(secret: string, payload: string): Promise<Uint8Array> {
  const key = await crypto.subtle.importKey(
    "raw",
    new TextEncoder().encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  return new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(payload)));
}

async function pkceChallenge(verifier: string): Promise<string> {
  const digest = await crypto.subtle.digest(
    "SHA-256",
    new TextEncoder().encode(verifier),
  );
  return encodeB64url(new Uint8Array(digest));
}

function randomToken(bytes: number): string {
  return encodeB64url(crypto.getRandomValues(new Uint8Array(bytes)));
}

function encodeB64url(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/g, "");
}

function decodeB64url(value: string): Uint8Array {
  const normalized = value.replace(/-/g, "+").replace(/_/g, "/");
  const padded = normalized + "=".repeat((4 - (normalized.length % 4)) % 4);
  const binary = atob(padded);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return bytes;
}

function bytesToUtf8(bytes: Uint8Array): string {
  return new TextDecoder().decode(bytes);
}

function timingSafeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let mismatch = 0;
  for (let i = 0; i < a.length; i++) mismatch |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return mismatch === 0;
}
