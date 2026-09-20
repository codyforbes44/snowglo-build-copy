import { redirect } from "next/navigation";
import {
  chatGPTSignOutPath,
  getChatGPTUser,
  safeRelativeReturnPath,
  type ChatGPTUser,
} from "@/app/chatgpt-auth";
import {
  clearGoogleCookies,
  getGoogleUser,
  googleSignInPath,
  isGoogleConfigured,
} from "@/app/google-auth";

export type AuthProvider = "chatgpt" | "google";
export type SiteUser = ChatGPTUser & { provider: AuthProvider };

export async function getSiteUser(): Promise<SiteUser | null> {
  // ChatGPT header identity is disabled: getChatGPTUser() no longer trusts
  // the unverifiable `oai-authenticated-user-*` headers (see
  // app/chatgpt-auth.ts), so identity currently resolves via the verified
  // Google session below.
  const chatgpt = await getChatGPTUser();
  if (chatgpt) return { ...chatgpt, provider: "chatgpt" };
  const google = await getGoogleUser();
  if (google) return google;
  return null;
}

export async function requireSiteUser(returnTo: string): Promise<SiteUser> {
  const user = await getSiteUser();
  if (user) return user;
  redirect(siteSignInPath(returnTo));
}

export function siteSignInPath(returnTo: string): string {
  return `/signin?return_to=${encodeURIComponent(safeRelativeReturnPath(returnTo))}`;
}

export function siteSignOutPath(returnTo = "/"): string {
  return `/auth/signout?return_to=${encodeURIComponent(safeRelativeReturnPath(returnTo))}`;
}

export function siteAuthLinks(returnTo: string) {
  return {
    signIn: `/signin-with-chatgpt?return_to=${encodeURIComponent(safeRelativeReturnPath(returnTo))}`,
    signInGoogle: googleSignInPath(returnTo),
    signOut: siteSignOutPath("/"),
    googleConfigured: isGoogleConfigured(),
  };
}

export async function completeSiteSignOut(request: Request): Promise<Response> {
  const returnTo = safeRelativeReturnPath(
    new URL(request.url).searchParams.get("return_to") || "/",
  );
  const chatgpt = await getChatGPTUser();
  const headersOut = clearGoogleCookies(request);
  headersOut.set("Cache-Control", "private, no-store");
  headersOut.set("Location", chatgpt ? chatGPTSignOutPath(returnTo) : returnTo);
  return new Response(null, { status: 302, headers: headersOut });
}
