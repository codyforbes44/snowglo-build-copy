import { worldDb } from '@/db/world';
import {
  stripeWebhookSecret,
  FOUNDER_PASS_CAP,
  FOUNDER_PASS_PRICE_CENTS,
} from '@/lib/founder-pass';

// Stripe webhook: the only code surface of Founder Pass sales. The pass itself
// is sold through a Stripe Payment Link created in the Stripe Dashboard; this
// route only grants the entitlement when Stripe reports a completed checkout.
//
// Security notes:
// - The raw body is verified with HMAC-SHA256 (Web Crypto — the Workers
//   runtime has no node:crypto) against STRIPE_WEBHOOK_SECRET before parsing.
// - Idempotent: the ledger's UNIQUE(stripe_session_id) makes duplicate
//   deliveries a no-op. The pass is granted only on a successful ledger insert.
// - Never 500 on a bad payload: Stripe retries 5xx, so unmatchable events get
//   200 + an alert log instead of a retry loop.
// - Nothing sensitive is logged (no emails, no session payloads).

async function verifySignature(
  raw: string,
  header: string,
  secret: string,
): Promise<boolean> {
  const parts: Record<string, string[]> = {};
  for (const pair of header.split(',')) {
    const i = pair.indexOf('=');
    if (i > 0) {
      const k = pair.slice(0, i).trim();
      (parts[k] ??= []).push(pair.slice(i + 1).trim());
    }
  }
  const t = parts['t']?.[0];
  // Stripe may attach several v1 signatures (secret rotation) — accept any.
  const v1s = parts['v1'] ?? [];
  if (!t || v1s.length === 0) return false;
  const ts = Number(t);
  if (!Number.isFinite(ts)) return false;
  // Reject stale signatures (5-minute tolerance, per Stripe's guidance).
  if (Math.abs(Date.now() / 1000 - ts) > 300) return false;
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  );
  const sig = await crypto.subtle.sign(
    'HMAC',
    key,
    new TextEncoder().encode(`${t}.${raw}`),
  );
  const hex = Array.from(
    new Uint8Array(sig),
    (b) => b.toString(16).padStart(2, '0'),
  ).join('');
  const matches = (v1: string) => {
    if (hex.length !== v1.length) return false;
    let diff = 0;
    for (let i = 0; i < hex.length; i++)
      diff |= hex.charCodeAt(i) ^ v1.charCodeAt(i);
    return diff === 0;
  };
  return v1s.some(matches);
}

export async function POST(request: Request) {
  const secret = stripeWebhookSecret();
  if (!secret)
    return Response.json({ error: 'Webhook not configured.' }, { status: 503 });

  const raw = await request.text();
  if (raw.length > 65536)
    return Response.json({ error: 'Bad payload.' }, { status: 413 });
  const header = request.headers.get('stripe-signature') ?? '';
  if (!(await verifySignature(raw, header, secret)))
    return Response.json({ error: 'Bad signature.' }, { status: 400 });

  let event: { type?: string; data?: { object?: Record<string, unknown> } };
  try {
    event = JSON.parse(raw);
  } catch {
    return Response.json({ error: 'Bad payload.' }, { status: 400 });
  }
  if (event?.type !== 'checkout.session.completed')
    return Response.json({ received: true });

  const session = event.data?.object ?? {};
  const stripeSessionId = String(session.id ?? '');
  if (!stripeSessionId) return Response.json({ received: true });
  const clientRef =
    session.client_reference_id != null
      ? String(session.client_reference_id)
      : null;
  const details = (session.customer_details ?? {}) as Record<string, unknown>;
  const email = String(details.email ?? session.customer_email ?? '')
    .trim()
    .toLowerCase();
  const amount = Number(session.amount_total ?? 0);
  const currency = String(session.currency ?? '').toLowerCase();

  // Only grant on the expected price in USD — anything else (test mode,
  // changed price, tampered session) is flagged for manual review.
  if (
    !Number.isFinite(amount) ||
    Math.round(amount) !== FOUNDER_PASS_PRICE_CENTS ||
    currency !== 'usd'
  ) {
    console.error(
      'Founder Pass webhook: unexpected amount/currency — manual review required, pass not granted',
    );
    return Response.json({ received: true });
  }

  const db = worldDb();

  // Resolve the member: client_reference_id first, buyer email as fallback.
  let memberId = clientRef;
  if (!memberId && email) {
    const row = await db
      .prepare('SELECT id FROM members WHERE lower(email)=?')
      .bind(email)
      .first<{ id: string }>();
    memberId = row?.id ?? null;
  }
  if (!memberId) {
    console.error('Founder Pass webhook: completed checkout with no member match');
    return Response.json({ received: true });
  }

  const now = new Date().toISOString();
  const insert = await db
    .prepare(
      'INSERT INTO founder_pass_ledger(id,stripe_session_id,member_id,email,amount_cents,currency,purchased_at) VALUES (?,?,?,?,?,?,?) ON CONFLICT(stripe_session_id) DO NOTHING',
    )
    .bind(
      crypto.randomUUID(),
      stripeSessionId,
      memberId,
      email,
      Math.round(amount),
      'usd',
      now,
    )
    .run();
  // Duplicate delivery: the ledger already has this session. No-op.
  if (!insert.meta.changes) return Response.json({ received: true });

  // Cap backstop (the Payment Link's own payment limit is the primary cap).
  // Oversell: do NOT grant; flag for an immediate manual refund via the
  // Stripe Dashboard. See founder-pass-spec.md §6 and the ToS refund policy.
  const count = await db
    .prepare('SELECT COUNT(*) AS n FROM founder_pass_ledger')
    .first<{ n: number }>();
  if ((count?.n ?? 0) > FOUNDER_PASS_CAP) {
    console.error(
      'Founder Pass webhook: cap exceeded — manual refund required, pass not granted',
    );
    return Response.json({ received: true });
  }

  await db
    .prepare('UPDATE members SET founder_pass=1,founder_pass_at=? WHERE id=?')
    .bind(now, memberId)
    .run();
  return Response.json({ received: true });
}
