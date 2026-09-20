import { env } from 'cloudflare:workers';

/**
 * Xspaces Founder Pass — product configuration (Phase 4b).
 *
 * Every value Cody must confirm is flagged [Cody]. Nothing here charges money:
 * the only purchase surface is a Stripe Payment Link created in the Stripe
 * Dashboard; this code only redirects to it and consumes its webhook.
 * See hidden_files/phase4-prep/founder-pass-spec.md.
 */

function envStr(name: string): string | undefined {
  const v = (env as unknown as Record<string, string | undefined>)[name]?.trim();
  return v || undefined;
}

/** One-time price in USD cents. [Cody: confirm final price — recommendation $79] */
export const FOUNDER_PASS_PRICE_CENTS = 7900;
/** Display price. Keep in sync with FOUNDER_PASS_PRICE_CENTS. */
export const FOUNDER_PASS_PRICE_DISPLAY = '$79';
/** Hard cap on passes sold. [Cody: confirm cap — recommendation 250] */
export const FOUNDER_PASS_CAP = 250;
export const FOUNDER_PASS_NAME = 'Xspaces Founder Pass';
/** Founder-only plot claim window before public claiming opens. */
export const FOUNDER_PLOT_WINDOW_HOURS = 72;

/**
 * Stripe Payment Link URL, from the `FOUNDER_PASS_PAYMENT_LINK_URL` Sites env
 * var. [Cody: paste the real Payment Link URL after Stripe KYC.]
 * Returns null until configured — sales stay closed until then.
 */
export function founderPassPaymentLink(): string | null {
  const url = envStr('FOUNDER_PASS_PAYMENT_LINK_URL');
  return url && url.startsWith('https://') ? url : null;
}

/** Checkout URL for a member, or null when sales are not configured yet. */
export function founderPassCheckoutUrl(
  memberId: string,
  email: string,
): string | null {
  const base = founderPassPaymentLink();
  if (!base) return null;
  const url = new URL(base);
  // Binds the Stripe session to the member so the webhook can grant the pass
  // without trusting email alone. Fallback matching is by buyer email.
  url.searchParams.set('client_reference_id', memberId);
  if (email) url.searchParams.set('prefilled_email', email);
  return url.toString();
}

/** Signing secret for the Stripe webhook (`STRIPE_WEBHOOK_SECRET` Sites secret). */
export function stripeWebhookSecret(): string | undefined {
  return envStr('STRIPE_WEBHOOK_SECRET');
}

/**
 * ISO timestamp ending the founder-only plot claim window.
 * Unset = no window: public claiming behaves exactly as today.
 */
export function founderPlotWindowEnd(): string | undefined {
  return envStr('FOUNDER_PLOT_WINDOW_END');
}

/**
 * When '1', all new plot claims are paused.
 * [Cody: decide — freeze plot claiming until the founder window opens, or
 * reset the 8 plots at window open. See founder-pass-spec.md §7.]
 */
export function plotClaimsFrozen(): boolean {
  return envStr('PLOT_CLAIMS_FROZEN') === '1';
}

// --- Terms of Service / refund page configuration. ---
// Every TODO below is a Cody decision. These render verbatim on the public
// /terms-founder-pass page so nothing is ever silently invented.
export const FOUNDER_TOS_ENTITY_NAME =
  '[TODO: confirm legal entity name — 3BI is the parent company; is the selling entity 3BI LLC?]';
export const FOUNDER_TOS_SUPPORT_EMAIL = '[TODO: confirm support email]';
export const FOUNDER_TOS_GOVERNING_LAW =
  '[TODO: confirm governing law state — recommendation: Texas]';
export const FOUNDER_TOS_VENUE = '[TODO: confirm dispute venue]';
/** Refund window in days. [Cody: confirm — recommendation: 14] */
export const FOUNDER_TOS_REFUND_DAYS = 14;
