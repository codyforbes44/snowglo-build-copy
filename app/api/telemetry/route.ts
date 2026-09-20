import { worldDb } from '@/db/world';
import { currentMember } from '@/lib/membership';
import { z } from 'zod';

// Ingest for the pre-revenue funnel (Phase 4a) and the Phase 3
// first-60-seconds measurement backbone. No auth: guests are the point.
// Server derives actor_id from the session / guest cookie — the client never
// sends PII. See hidden_files/phase4-prep/telemetry-spec.md.

const EVENTS = [
  'guest_entry',
  'world_interactive',
  'first_movement',
  'stay_60s',
  'session_error',
] as const;

const schema = z
  .object({
    event: z.enum(EVENTS),
    session_id: z.string().uuid(),
    ts: z.string().max(64),
    build: z.string().max(64),
    device: z.enum(['desktop', 'touch', 'xr']),
    extra: z.record(z.string(), z.unknown()).default({}),
  })
  .strict();

const MAX_EVENTS_PER_SESSION = 20;
const cookieName = 'snowglo_resident';

async function guestActorId(request: Request): Promise<string | null> {
  const token = request.headers
    .get('cookie')
    ?.split(';')
    .map((c) => c.trim())
    .find((c) => c.startsWith(cookieName + '='))
    ?.slice(cookieName.length + 1);
  if (!token || !/^[a-f0-9]{64}$/.test(token)) return null;
  return Array.from(
    new Uint8Array(
      await crypto.subtle.digest(
        'SHA-256',
        new TextEncoder().encode('guest:' + token),
      ),
    ),
    (b) => b.toString(16).padStart(2, '0'),
  ).join('');
}

const MAX_BODY_BYTES = 8192;

export async function POST(request: Request) {
  let body: unknown;
  try {
    // Small body cap: beacons are tiny; reject floods before parsing.
    const declared = Number(request.headers.get('content-length') ?? 0);
    if (declared > MAX_BODY_BYTES)
      return Response.json({ error: 'Bad payload.' }, { status: 413 });
    const raw = await request.text();
    if (raw.length > MAX_BODY_BYTES)
      return Response.json({ error: 'Bad payload.' }, { status: 413 });
    body = JSON.parse(raw);
  } catch {
    return Response.json({ error: 'Bad payload.' }, { status: 400 });
  }
  const valid = schema.safeParse(body);
  if (!valid.success)
    return Response.json({ error: 'Bad payload.' }, { status: 400 });
  const v = valid.data;

  try {
    const db = worldDb();

    // Per-session rate cap: prevents beacon loops from flooding D1.
    const count = await db
      .prepare('SELECT COUNT(*) AS n FROM analytics_events WHERE session_id=?')
      .bind(v.session_id)
      .first<{ n: number }>();
    if ((count?.n ?? 0) >= MAX_EVENTS_PER_SESSION)
      return Response.json({ error: 'Too many events.' }, { status: 429 });

    // Dedupe session_error per session+stage (e.g. the creations sync retry loop).
    if (v.event === 'session_error') {
      const stage = String(
        (v.extra as Record<string, unknown>).stage ?? '',
      ).slice(0, 32);
      const rows = await db
        .prepare(
          "SELECT payload FROM analytics_events WHERE session_id=? AND event='session_error'",
        )
        .bind(v.session_id)
        .all<{ payload: string }>();
      for (const row of rows.results ?? []) {
        try {
          if (
            String(
              (JSON.parse(row.payload) as { extra?: { stage?: unknown } })
                ?.extra?.stage ?? '',
            ) === stage
          )
            return new Response(null, { status: 202 });
        } catch {
          /* ignore malformed row */
        }
      }
    }

    let actorId: string | null = null;
    try {
      const member = await currentMember();
      actorId = member?.id ?? (await guestActorId(request));
    } catch {
      /* actor stays anonymous */
    }

    await db
      .prepare(
        'INSERT INTO analytics_events(id,session_id,actor_id,event,payload,occurred_at) VALUES (?,?,?,?,?,?)',
      )
      .bind(
        crypto.randomUUID(),
        v.session_id,
        actorId,
        v.event,
        JSON.stringify({
          ts: v.ts,
          build: v.build,
          device: v.device,
          extra: v.extra,
        }),
        new Date().toISOString(),
      )
      .run();
    return new Response(null, { status: 202 });
  } catch (e) {
    console.error('Telemetry ingest failed', e);
    return Response.json({ error: 'Unavailable.' }, { status: 503 });
  }
}
