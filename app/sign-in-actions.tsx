'use client';
import { ArrowUpRight } from "lucide-react";
import { Button } from "@/components/ui/button";

function encodeReturn(returnTo: string) {
  const path = returnTo.startsWith("/") && !returnTo.startsWith("//") ? returnTo : "/";
  return encodeURIComponent(path);
}

function GoogleMark() {
  return (
    <svg className="google-mark" viewBox="0 0 24 24" width="18" height="18" aria-hidden="true">
      <path
        fill="currentColor"
        d="M21.6 12.23c0-.74-.07-1.45-.19-2.13H12v4.03h5.38a4.6 4.6 0 0 1-2 3.02v2.5h3.23c1.89-1.74 2.99-4.3 2.99-7.42Z"
      />
      <path
        fill="currentColor"
        opacity=".85"
        d="M12 22c2.7 0 4.97-.9 6.63-2.35l-3.23-2.5c-.9.6-2.05.96-3.4.96-2.61 0-4.82-1.76-5.61-4.13H3.06v2.58A10 10 0 0 0 12 22Z"
      />
      <path
        fill="currentColor"
        opacity=".7"
        d="M6.39 13.98A6.01 6.01 0 0 1 6.08 12c0-.69.12-1.35.31-1.98V7.44H3.06A10 10 0 0 0 2 12c0 1.61.39 3.14 1.06 4.56l3.33-2.58Z"
      />
      <path
        fill="currentColor"
        opacity=".9"
        d="M12 5.96c1.47 0 2.79.5 3.82 1.5l2.87-2.87C16.96 2.97 14.7 2 12 2A10 10 0 0 0 3.06 7.44l3.33 2.58C7.18 7.65 9.39 5.96 12 5.96Z"
      />
    </svg>
  );
}

export default function SignInActions({
  returnTo,
}: {
  returnTo: string;
}) {
  return (
    <div className="account-sign-in-stack">
      {/* Sign in with ChatGPT is hidden: app/chatgpt-auth.ts no longer trusts
          the unverifiable `oai-authenticated-user-*` headers (impersonation
          risk), so the ChatGPT button currently leads nowhere. Re-enable once
          a verified ChatGPT session flow exists. */}
      <Button asChild variant="outline" className="account-sign-in account-sign-in-google">
        <a href={`/auth/google?return_to=${encodeReturn(returnTo)}`} target="_top">
          <GoogleMark />
          Sign in with Google
          <ArrowUpRight />
        </a>
      </Button>
    </div>
  );
}
