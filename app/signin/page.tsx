import type { Metadata } from "next";
import { getSiteUser } from "@/app/site-auth";
import { safeRelativeReturnPath } from "@/app/chatgpt-auth";
import { redirect } from "next/navigation";
import { Button } from "@/components/ui/button";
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
    "Google sign-in is not configured on this Site yet. ChatGPT sign-in still works.",
  google_denied: "Google sign-in was cancelled. You can try again or keep exploring.",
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
  const error = params.error ? ERRORS[params.error] : "";

  return (
    <main className="membership-page">
      <header className="membership-header">
        <a href="/" className="membership-brand">
          <Waves />
          <span>
            Xspaces<small>AGENT WORLDS</small>
          </span>
        </a>
        <Button asChild variant="outline">
          <a href="/">Keep exploring</a>
        </Button>
      </header>
      <section className="account-page-content">
        <div className="membership-heading">
          <span className="account-eyebrow">SIGN IN</span>
          <h1>Make yourself at home.</h1>
          <p>
            Sign in with ChatGPT or Google to join the community and save your resident
            across devices. Visitors can keep exploring without an account.
          </p>
        </div>
        <section className="membership-card" style={{ maxWidth: 520 }}>
          {error ? (
            <p className="account-notice" role="status">
              {error}
            </p>
          ) : null}
          <div className="account-benefits">
            <p>
              <strong>One account. Your resident.</strong>
              <br />
              Your appearance stays with your signed-in identity.
            </p>
          </div>
          <SignInActions returnTo={returnTo} />
          <Button asChild variant="ghost">
            <a href="/">Keep exploring as a visitor</a>
          </Button>
        </section>
      </section>
    </main>
  );
}
