import type { Metadata } from "next";
import { getSiteUser } from "@/app/site-auth";
import { safeRelativeReturnPath } from "@/app/chatgpt-auth";
import { redirect } from "next/navigation";
import { Waves } from "lucide-react";
import SignInActions from "@/app/sign-in-actions";
import "../membership.css";

/* Membership pages use top-level <a> navigation (same as /account) so SIWC/Google
   return_to never goes through a client-side router prefetch. */
/* eslint-disable @next/next/no-html-link-for-pages */

export const dynamic = "force-dynamic";
export const metadata: Metadata = {
  title: "Sign in | Xspaces",
  robots: { index: false, follow: false },
};

const ERRORS: Record<string, string> = {
  google_unconfigured:
    "Google sign-in isn’t available on this Site yet. ChatGPT sign-in still works.",
  google_denied: "Google sign-in was cancelled. You can try again, or keep exploring.",
  google_state: "That Google sign-in link expired. Please start again.",
  google_failed: "Google sign-in could not complete. Please try again in a moment.",
};

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ return_to?: string; error?: string }>;
}) {
  const params = await searchParams;
  const returnTo = safeRelativeReturnPath(params.return_to || "/");
  const user = await getSiteUser();
  if (user) redirect(returnTo);
  const errorKey = params.error && ERRORS[params.error] ? params.error : "";
  const error = errorKey ? ERRORS[errorKey] : "";

  return (
    <main className="membership-page membership-page-signin">
      <header className="membership-header">
        <a href="/" className="membership-brand">
          <Waves />
          <span>
            Xspaces<small>Agent Worlds</small>
          </span>
        </a>
      </header>
      <section className="account-page-content membership-signin-content">
        <div className="membership-heading">
          <h1>Make yourself at home.</h1>
          <p>
            Sign in with ChatGPT or Google to join the community and save your resident
            across devices.
          </p>
        </div>
        <section className="membership-card membership-card-signin">
          {error ? (
            <p
              className={
                errorKey === "google_unconfigured"
                  ? "account-notice account-notice-quiet"
                  : "account-notice"
              }
              role="status"
            >
              {error}
            </p>
          ) : null}
          <SignInActions returnTo={returnTo} />
          <a className="membership-visitor-link" href="/">
            Keep exploring as a visitor
          </a>
        </section>
      </section>
    </main>
  );
}
