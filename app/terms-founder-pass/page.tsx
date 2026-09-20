import type { ReactNode } from 'react';
import '../founder.css';
import {
  FOUNDER_PASS_NAME,
  FOUNDER_PASS_PRICE_DISPLAY,
  FOUNDER_PASS_CAP,
  FOUNDER_TOS_ENTITY_NAME,
  FOUNDER_TOS_SUPPORT_EMAIL,
  FOUNDER_TOS_GOVERNING_LAW,
  FOUNDER_TOS_VENUE,
  FOUNDER_TOS_REFUND_DAYS,
} from '@/lib/founder-pass';

// Public Terms of Service + refund policy for the Founder Pass.
// Draft status: every [TODO] below is a decision Cody must make before any
// sale. This is not legal advice. See hidden_files/phase4-prep/tos-refund-draft.md.

export const metadata = {
  title: `${FOUNDER_PASS_NAME} — Terms of Service`,
  description: `Terms of service and refund policy for the ${FOUNDER_PASS_NAME}.`,
};

function Section({ n, title, children }: { n: string; title: string; children: ReactNode }) {
  return (
    <section>
      <h2>
        {n}. {title}
      </h2>
      <div>{children}</div>
    </section>
  );
}

export default function FounderPassTerms() {
  return (
    <main className="tos-page">
      <h1>{FOUNDER_PASS_NAME} — Terms of Service</h1>
      <p className="tos-status">
        Draft — not yet in effect. Bracketed items are decisions pending before
        any sale.
      </p>

      <Section n="1" title="Who we are">
        <p>
          Xspaces is operated by <strong>{FOUNDER_TOS_ENTITY_NAME}</strong>{' '}
          (“we”, “us”). Contact: <strong>{FOUNDER_TOS_SUPPORT_EMAIL}</strong>.
        </p>
      </Section>

      <Section n="2" title="What you are buying">
        <p>
          The {FOUNDER_PASS_NAME} is a <strong>one-time purchase</strong> of{' '}
          <strong>{FOUNDER_PASS_PRICE_DISPLAY} USD</strong> that grants your
          Xspaces account, permanently:
        </p>
        <ul>
          <li>
            (a) a Founder badge displayed on your resident profile and in-world
            nameplate;
          </li>
          <li>
            (b) the Founder cosmetic pack in the resident studio (one exclusive
            outfit, one exclusive hairstyle, extended color palettes);
          </li>
          <li>
            (c) a 72-hour priority window to claim a world plot before public
            plot claiming opens.
          </li>
        </ul>
      </Section>

      <Section n="3" title="One-time means one-time">
        <p>
          The {FOUNDER_PASS_NAME} is <strong>not a subscription</strong>. You
          are charged once. There is no renewal, no recurring billing, and
          nothing to cancel.
        </p>
      </Section>

      <Section n="4" title="Account-bound">
        <p>
          The pass attaches to the Google account used at checkout and is{' '}
          <strong>non-transferable, non-giftable, and non-refundable as account
          credit</strong>. If you lose access to that Google account, contact
          support — recovery is at our discretion.
        </p>
      </Section>

      <Section n="5" title="Plot priority is not a guaranteed plot">
        <p>
          There are 8 plots in the world. Priority means you may claim before
          the public; it does not reserve a plot, guarantee availability, or
          entitle you to a refund if all plots are claimed before or during
          your window. If no plot is available to you, that does not, by
          itself, qualify for a refund outside the window in §8.
        </p>
      </Section>

      <Section n="6" title="Service availability">
        <p>
          Xspaces is in early access. We target high availability but do not
          guarantee uninterrupted service. The {FOUNDER_PASS_NAME} grants
          status and cosmetics, not uptime.
        </p>
      </Section>

      <Section n="7" title="Acceptable use">
        <p>
          We may suspend or revoke Founder status (without refund beyond §8)
          for: fraud or payment abuse, chargeback fraud, harassment of other
          residents, or attempts to disrupt the service. Revocation decisions
          are final but appealable once via {FOUNDER_TOS_SUPPORT_EMAIL}.
        </p>
      </Section>

      <Section n="8" title="Refunds">
        <p>
          You may request a full refund within{' '}
          <strong>{FOUNDER_TOS_REFUND_DAYS} days of purchase</strong> for any
          reason by emailing {FOUNDER_TOS_SUPPORT_EMAIL}. After the window,
          refunds are at our discretion (e.g., duplicate charges, our error).
          Refunds return to the original payment method via Stripe; processing
          takes 5–10 business days.
        </p>
      </Section>

      <Section n="9" title="Chargebacks">
        <p>
          If you file a chargeback instead of requesting a refund under §8, we
          will contest it with our purchase and delivery records, and your
          account&apos;s Founder status will be revoked while the dispute is
          pending. Fraudulent chargebacks result in permanent account
          termination.
        </p>
      </Section>

      <Section n="10" title="Price and changes">
        <p>
          The {FOUNDER_PASS_NAME} price and cap ({FOUNDER_PASS_CAP} passes) are
          fixed for this sale. We may offer future products (subscriptions,
          plots) separately; nothing in this purchase converts into or
          discounts those except as explicitly stated at sale time.
        </p>
      </Section>

      <Section n="11" title="Governing law">
        <p>
          These terms are governed by the laws of{' '}
          <strong>{FOUNDER_TOS_GOVERNING_LAW}</strong>, without regard to
          conflict-of-law rules. Disputes will be resolved in{' '}
          <strong>{FOUNDER_TOS_VENUE}</strong>.
        </p>
      </Section>

      <Section n="12" title="Changes to these terms">
        <p>
          We may update these terms prospectively; material changes will be
          emailed to pass holders. Continued use after changes take effect
          constitutes acceptance.
        </p>
      </Section>

      <section>
        <h2>Refund policy — summary</h2>
        <ul>
          <li>
            <strong>{FOUNDER_TOS_REFUND_DAYS}-day</strong> no-questions-asked
            full refunds.
          </li>
          <li>
            Email {FOUNDER_TOS_SUPPORT_EMAIL} with your purchase email; refunds
            go to the original payment method in 5–10 business days.
          </li>
          <li>
            After {FOUNDER_TOS_REFUND_DAYS} days: discretionary (duplicates,
            our errors always refunded).
          </li>
          <li>
            One-time charge — there is nothing to cancel and no subscription
            to stop.
          </li>
        </ul>
      </section>
    </main>
  );
}
