import { redirect } from "next/navigation";

export type ChatGPTUser = {
  userId: string;
  displayName: string;
  email: string;
  fullName: string | null;
};

const SIGN_IN_PATH = "/signin-with-chatgpt";
const SIGN_OUT_PATH = "/signout-with-chatgpt";
const CALLBACK_PATH = "/callback";
const GOOGLE_SIGN_IN_PATH = "/auth/google";
const GOOGLE_CALLBACK_PATH = "/auth/google/callback";
const SITE_SIGN_OUT_PATH = "/auth/signout";

export async function getChatGPTUser(): Promise<ChatGPTUser | null> {
  // ASSUMPTION (2026-09-20): The ChatGPT Sites platform provides no
  // cryptographically verifiable provenance for the
  // `oai-authenticated-user-*` headers — no signature, shared secret,
  // token, or documented edge allowlist exists anywhere in this repo's
  // platform material (README.md, docs/google-auth.md,
  // docs/access-control.md, .openai/hosting.json, or the vendored
  // build/sites-vite-plugin.ts, which only mirrors the platform's local
  // strip-and-reinject behavior for localhost). They are therefore treated
  // as untrusted client input and are NEVER read for identity: anyone able
  // to reach the Worker could forge them with curl and impersonate any
  // user, including the site owner/admin. Identity comes only from verified
  // session flows (the Google OAuth HMAC-signed session cookie in
  // app/google-auth.ts). The dispatch-owned Sign in with ChatGPT routes
  // (/signin-with-chatgpt, /signout-with-chatgpt, /callback) are not
  // implemented here and are left untouched; the raw headers are simply
  // never trusted downstream. There is no editable Worker fetch entry in
  // this repo (the entry is `vinext/server/fetch-handler`, generated at
  // build time), so this function — the single choke point through which
  // every identity consumer (getSiteUser, requireSiteUser,
  // requireChatGPTUser, lib/membership.ts, lib/room-service.ts) derives
  // ChatGPT identity — is the earliest point where the trust decision can
  // be enforced.
  return null;
}

export async function requireChatGPTUser(
  returnTo: string,
): Promise<ChatGPTUser> {
  const user = await getChatGPTUser();
  if (user) return user;

  redirect(chatGPTSignInPath(returnTo));
}

export function chatGPTSignInPath(returnTo: string): string {
  const safeReturnTo = safeRelativeReturnPath(returnTo);
  return `${SIGN_IN_PATH}?return_to=${encodeURIComponent(safeReturnTo)}`;
}

export function chatGPTSignOutPath(returnTo = "/"): string {
  const safeReturnTo = safeRelativeReturnPath(returnTo);
  return `${SIGN_OUT_PATH}?return_to=${encodeURIComponent(safeReturnTo)}`;
}

export function safeRelativeReturnPath(value: string): string {
  if (!value.startsWith("/") || value.startsWith("//")) return "/";

  let url: URL;
  try {
    url = new URL(value, "https://app.local");
  } catch {
    return "/";
  }
  if (url.origin !== "https://app.local") return "/";
  if (isReservedAuthPath(url.pathname)) return "/";

  return `${url.pathname}${url.search}${url.hash}`;
}

function isReservedAuthPath(pathname: string): boolean {
  return (
    pathname === SIGN_IN_PATH ||
    pathname === SIGN_OUT_PATH ||
    pathname === CALLBACK_PATH ||
    pathname === GOOGLE_SIGN_IN_PATH ||
    pathname === GOOGLE_CALLBACK_PATH ||
    pathname === SITE_SIGN_OUT_PATH
  );
}
