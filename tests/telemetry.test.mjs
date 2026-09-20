import assert from 'node:assert/strict';
import { registerHooks, createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

// Telemetry ingest (Phase 4a): shape validation, per-session rate cap,
// session_error dedupe, server-derived actor_id. No PII in payloads.

const root = fileURLToPath(new URL('../', import.meta.url));
const ts = createRequire(import.meta.url)('typescript');
const sqlite = new DatabaseSync(':memory:');
for (const file of readdirSync(root + 'drizzle').filter((f) => f.endsWith('.sql')).sort())
  sqlite.exec(readFileSync(root + 'drizzle/' + file, 'utf8'));

class Statement {
  constructor(sql, args = []) { this.sql = sql; this.args = args; }
  bind(...args) { return new Statement(this.sql, args); }
  async first() { return sqlite.prepare(this.sql).get(...this.args) || null; }
  async all() { return { results: sqlite.prepare(this.sql).all(...this.args), meta: { changes: 0 } }; }
  async run() { const r = sqlite.prepare(this.sql).run(...this.args); return { results: [], meta: { changes: Number(r.changes) } }; }
  async execute() { return sqlite.prepare(this.sql).columns().length ? this.all() : this.run(); }
}
const db = {
  prepare: (sql) => new Statement(sql),
  async batch(statements) { sqlite.exec('BEGIN'); try { const out = []; for (const s of statements) out.push(await s.execute()); sqlite.exec('COMMIT'); return out; } catch (e) { sqlite.exec('ROLLBACK'); throw e; } },
};
globalThis.__accessTestEnv = {
  DB: db,
  SNOWGLO_OWNER_EMAIL: 'owner@example.test',
  GOOGLE_CLIENT_ID: 'test-client.apps.googleusercontent.com',
  GOOGLE_CLIENT_SECRET: 'test-google-secret',
  GOOGLE_SESSION_SECRET: 'test-session-secret-at-least-32-chars',
};
globalThis.__accessTestHeaders = new Headers();
registerHooks({
  resolve(specifier, context, next) {
    if (['cloudflare:workers', 'next/headers', 'next/navigation'].includes(specifier))
      return { url: 'test:' + specifier, shortCircuit: true };
    if (specifier.startsWith('@/')) specifier = pathToFileURL(root + specifier.slice(2)).href;
    try { return next(specifier, context); } catch (error) {
      if (specifier.startsWith('.') || specifier.startsWith('file:'))
        for (const extension of ['.ts', '.js']) try { return next(specifier + extension, context); } catch {}
      throw error;
    }
  },
  load(url, context, next) {
    if (url === 'test:cloudflare:workers') return { format: 'module', source: 'export const env=globalThis.__accessTestEnv;', shortCircuit: true };
    if (url === 'test:next/headers') return { format: 'module', source: 'export async function headers(){return globalThis.__accessTestHeaders;}', shortCircuit: true };
    if (url === 'test:next/navigation') return { format: 'module', source: 'export function redirect(url){throw new Error("Redirect: "+url);}', shortCircuit: true };
    if (url.startsWith('file:') && url.endsWith('.ts') && !url.includes('/node_modules/'))
      return { format: 'module', source: ts.transpileModule(readFileSync(fileURLToPath(url), 'utf8'), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText, shortCircuit: true };
    return next(url, context);
  },
});

const telemetry = await import('../app/api/telemetry/route.ts');
const membership = await import('../lib/membership.ts');
const googleAuth = await import('../app/google-auth.ts');

async function identity(id, email) {
  if (!id) { globalThis.__accessTestHeaders = new Headers(); return; }
  const sub = id.startsWith('google:') ? id.slice('google:'.length) : id;
  email = email || sub + '@example.test';
  const token = await googleAuth.issueGoogleSessionCookie(googleAuth.userFromGoogleClaims({ sub, email, email_verified: true, name: email }));
  globalThis.__accessTestHeaders = new Headers({ cookie: `${googleAuth.GOOGLE_SESSION_COOKIE}=${token}` });
}
const sessionId = () => crypto.randomUUID();
function post(payload, extraHeaders = {}) {
  return telemetry.POST(new Request('https://snowglo.test/api/telemetry', {
    method: 'POST',
    headers: { 'content-type': 'application/json', origin: 'https://snowglo.test', ...extraHeaders },
    body: JSON.stringify(payload),
  }));
}
function event(name, sid, extra = {}) {
  return { event: name, session_id: sid, ts: new Date().toISOString(), build: 'test', device: 'desktop', extra };
}
const count = (sid) => sqlite.prepare('SELECT COUNT(*) AS n FROM analytics_events WHERE session_id=?').get(sid).n;
const row = (sid, name) => sqlite.prepare('SELECT * FROM analytics_events WHERE session_id=? AND event=?').get(sid, name);

// --- shape validation ---
await identity(null);
let sid = sessionId();
assert.equal((await post(event('guest_entry', sid, { referrer: '', calm: true }))).status, 202);
assert.equal(count(sid), 1);
const stored = row(sid, 'guest_entry');
assert.equal(stored.actor_id, null, 'guest beacon is anonymous');
const payload = JSON.parse(stored.payload);
assert.equal(payload.device, 'desktop');
assert.equal(payload.build, 'test');
assert.deepEqual(payload.extra, { referrer: '', calm: true });
assert.ok(!('email' in payload) && !('name' in payload), 'no PII in payload');

assert.equal((await post({ ...event('guest_entry', sid), event: 'click' })).status, 400, 'unknown event rejected');
assert.equal((await post({ event: 'guest_entry' })).status, 400, 'missing fields rejected');
assert.equal((await post('not json', {})).status, 400, 'malformed body rejected');
assert.equal(count(sid), 1, 'rejected beacons are not stored');

// --- per-session rate cap ---
sid = sessionId();
for (let i = 0; i < 20; i++) assert.equal((await post(event('stay_60s', sid))).status, 202);
assert.equal((await post(event('stay_60s', sid))).status, 429, '21st event rejected');
assert.equal(count(sid), 20);

// --- session_error dedupe per session+stage ---
sid = sessionId();
assert.equal((await post(event('session_error', sid, { stage: 'sync', message: 'x' }))).status, 202);
assert.equal((await post(event('session_error', sid, { stage: 'sync', message: 'x' }))).status, 202);
assert.equal((await post(event('session_error', sid, { stage: 'scene', message: 'y' }))).status, 202);
assert.equal(count(sid), 2, 'same-stage error deduped, new stage stored');

// --- server-derived actor_id ---
await identity('telemetry-member');
sid = sessionId();
assert.equal((await post(event('world_interactive', sid, { load_ms: 1234 }))).status, 202);
assert.equal(row(sid, 'world_interactive').actor_id, 'google:telemetry-member', 'signed-in member id recorded');

await identity(null);
const guestToken = 'b'.repeat(64);
sid = sessionId();
assert.equal((await post(event('first_movement', sid, { after_ms: 8700 }), { cookie: 'snowglo_resident=' + guestToken })).status, 202);
const expectedGuest = Buffer.from(await crypto.subtle.digest('SHA-256', new TextEncoder().encode('guest:' + guestToken))).toString('hex');
assert.equal(row(sid, 'first_movement').actor_id, expectedGuest, 'guest cookie hashed as actor_id');

console.log('telemetry: all assertions passed');
