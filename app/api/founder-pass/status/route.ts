import { worldDb } from '@/db/world';
import {
  FOUNDER_PASS_CAP,
  FOUNDER_PASS_NAME,
  FOUNDER_PASS_PRICE_DISPLAY,
  founderPassPaymentLink,
} from '@/lib/founder-pass';

// Public sales counter for the Founder Pass page. Cached 60s — the exact
// real-time count is not promised ("fewer than N remaining").
export async function GET() {
  try {
    const row = await worldDb()
      .prepare('SELECT COUNT(*) AS n FROM founder_pass_ledger')
      .first<{ n: number }>();
    const sold = row?.n ?? 0;
    return Response.json(
      {
        name: FOUNDER_PASS_NAME,
        price: FOUNDER_PASS_PRICE_DISPLAY,
        cap: FOUNDER_PASS_CAP,
        sold,
        remaining: Math.max(0, FOUNDER_PASS_CAP - sold),
        open: founderPassPaymentLink() !== null && sold < FOUNDER_PASS_CAP,
      },
      { headers: { 'Cache-Control': 'public, max-age=60' } },
    );
  } catch (e) {
    console.error('Founder Pass status failed', e);
    return Response.json({ error: 'Status unavailable.' }, { status: 503 });
  }
}
