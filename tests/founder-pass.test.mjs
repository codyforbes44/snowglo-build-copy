import assert from 'node:assert/strict';
import { registerHooks, createRequire } from 'node:module';
import { readFileSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { DatabaseSync } from 'node:sqlite';

// Founder Pass (Phase 4b): capability, cosmetic gating, Stripe webhook,
// plot freeze/window, checkout + status routes.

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
  STRIPE_WEBHOOK_SECRET: 'whsec_test_secret',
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

const membership = await import('../lib/membership.ts');
const policy = await import('../lib/access-policy.ts');
const resident = await import('../app/api/resident/route.ts');
const creations = await import('../app/api/creations/route.ts');
const webhook = await import('../app/api/webhooks/stripe/route.ts');
const checkout = await import('../app/api/founder-pass/checkout/route.ts');
const status = await import('../app/api/founder-pass/status/route.ts');
const googleAuth = await import('../app/google-auth.ts');
const { defaultResident, usesFounderCosmetics, FOUNDER_HAIR, FOUNDER_OUTFIT, FOUNDER_HAIR_COLOR_INDEX } =
  await import('../lib/resident-data.ts');
const founderCfg = await import('../lib/founder-pass.ts');

async function identity(id, email) {
  if (!id) { globalThis.__accessTestHeaders = new Headers(); return; }
  const sub = id.startsWith('google:') ? id.slice('google:'.length) : id;
  email = email || sub + '@example.test';
  const token = await googleAuth.issueGoogleSessionCookie(googleAuth.userFromGoogleClaims({ sub, email, email_verified: true, name: email }));
  globalThis.__accessTestHeaders = new Headers({ cookie: `${googleAuth.GOOGLE_SESSION_COOKIE}=${token}` });
}
function req(path, body, extra = {}) {
  return new Request('https://snowglo.test' + path, {
    method: body === undefined ? 'GET' : path === '/api/resident' ? 'PUT' : 'POST',
    headers: { origin: 'https://snowglo.test', 'content-type': 'application/json', ...extra },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}
async function json(response, status = 200) { assert.equal(response.status, status, await response.clone().text()); return response.json(); }
async function member(id, email) { await identity(id, email); return membership.currentMember(); }
function setEnv(name, value) {
  if (value === undefined) delete globalThis.__accessTestEnv[name];
  else globalThis.__accessTestEnv[name] = value;
}

// --- 1. founder capability ---
assert.equal(policy.can(null, 'founder'), false, 'guest has no founder capability');
const plain = await member('plain-resident');
assert.equal(policy.can(plain, 'founder'), false, 'non-founder resident cannot founder');
assert.equal(policy.can(plain, 'resident'), true, 'resident capability unaffected');
sqlite.prepare("UPDATE members SET founder_pass=1,founder_pass_at=? WHERE id='google:plain-resident'").run(new Date().toISOString());
const founder = await member('plain-resident');
assert.equal(policy.can(founder, 'founder'), true, 'founder_pass=1 grants founder capability');
assert.equal(policy.can(founder, 'resident'), true, 'founder keeps resident capability');
// Re-sign-in must not wipe founder status (upsert preserves the column).
const again = await member('plain-resident');
assert.equal(policy.can(again, 'founder'), true, 'founder status survives re-sign-in');
sqlite.prepare("UPDATE members SET status='suspended' WHERE id='google:plain-resident'").run();
assert.equal(policy.can(await member('plain-resident'), 'founder'), false, 'suspended founder loses capability');
sqlite.prepare("UPDATE members SET status='active' WHERE id='google:plain-resident'").run();
assert.equal(policy.accessMessage(null, 'founder'), 'Sign in to continue.');
assert.equal(policy.accessMessage(plain, 'founder'), 'A Founder Pass is required for this.');

// --- 2. cosmetic gating: no takeaways, founder exclusives enforced server-side ---
const look = { ...defaultResident, name: 'Free Look' };
await identity('plain-resident');
sqlite.prepare("UPDATE members SET founder_pass=0 WHERE id='google:plain-resident'").run();
await json(await resident.PUT(req('/api/resident', look)), 200);
assert.equal((await json(await resident.GET(req('/api/resident')))).resident.name, 'Free Look', 'free tier keeps everything');

const founderLook = { ...defaultResident, name: 'Founder Look', hair: FOUNDER_HAIR, outfit: FOUNDER_OUTFIT, hairColor: FOUNDER_HAIR_COLOR_INDEX };
assert.equal(usesFounderCosmetics(founderLook), true);
assert.equal(usesFounderCosmetics(look), false);
await json(await resident.PUT(req('/api/resident', founderLook)), 403, 'non-founder cannot save founder exclusives');
sqlite.prepare("UPDATE members SET founder_pass=1 WHERE id='google:plain-resident'").run();
await json(await resident.PUT(req('/api/resident', founderLook)), 200, 'founder can save founder exclusives');
assert.equal((await json(await resident.GET(req('/api/resident')))).resident.hair, FOUNDER_HAIR);
sqlite.prepare("UPDATE members SET founder_pass=0 WHERE id='google:plain-resident'").run();

// --- 3. Stripe webhook ---
const WEBHOOK_SECRET = 'whsec_test_secret';
async function sign(raw, t) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(WEBHOOK_SECRET), { name: 'HMAC', hash: 'SHA-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(`${t}.${raw}`));
  return `t=${t},v1=${Buffer.from(sig).toString('hex')}`;
}
async function postWebhook(event, { badSig = false, noSig = false } = {}) {
  const raw = JSON.stringify(event);
  const t = Math.floor(Date.now() / 1000);
  const sig = noSig ? '' : badSig ? `t=${t},v1=deadbeef` : await sign(raw, t);
  const r = new Request('https://snowglo.test/api/webhooks/stripe', {
    method: 'POST', headers: { 'content-type': 'application/json', 'stripe-signature': sig }, body: raw,
  });
  return webhook.POST(r);
}
function completedEvent(sessionId, memberId, email, amount = 7900) {
  return {
    id: 'evt_test', type: 'checkout.session.completed',
    data: { object: { id: sessionId, client_reference_id: memberId, customer_details: { email }, amount_total: amount, currency: 'usd' } },
  };
}
await member('buyer');
const buyerId = 'google:buyer';
// Bad signature -> 400, no grant.
await json(await postWebhook(completedEvent('cs_bad', buyerId, 'buyer@example.test'), { badSig: true }), 400);
assert.equal(sqlite.prepare("SELECT founder_pass FROM members WHERE id='google:buyer'").get().founder_pass, 0);
// Unknown event type -> 200, no-op.
await json(await postWebhook({ id: 'evt_x', type: 'payment_intent.created', data: { object: {} } }));
assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM founder_pass_ledger').get().n, 0);
// Happy path via client_reference_id.
await json(await postWebhook(completedEvent('cs_1', buyerId, 'buyer@example.test')));
assert.equal(sqlite.prepare("SELECT founder_pass FROM members WHERE id='google:buyer'").get().founder_pass, 1, 'webhook grants founder_pass');
assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM founder_pass_ledger').get().n, 1);
// Duplicate delivery is idempotent.
await json(await postWebhook(completedEvent('cs_1', buyerId, 'buyer@example.test')));
assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM founder_pass_ledger').get().n, 1, 'duplicate webhook is a no-op');
// Email fallback when client_reference_id is absent.
await member('email-buyer');
const emailEvent = completedEvent('cs_2', null, 'email-buyer@example.test');
await json(await postWebhook(emailEvent));
assert.equal(sqlite.prepare("SELECT founder_pass FROM members WHERE id='google:email-buyer'").get().founder_pass, 1, 'email fallback grants');
// No member match -> 200, no crash (no Stripe retry loop). The payment is
// still recorded in the ledger as a money trail, but nobody is granted.
await json(await postWebhook(completedEvent('cs_3', 'google:nobody', 'nobody@example.test')));
assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM founder_pass_ledger WHERE stripe_session_id='cs_3'").get().n, 1, 'unmatched payment is recorded');
assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM members WHERE founder_pass=1').get().n, 2, 'nobody granted for unmatched payment');
// Wrong amount -> 200, no grant, flagged for manual review.
await json(await postWebhook(completedEvent('cs_wrong', buyerId, 'buyer@example.test', 5000)));
assert.equal(sqlite.prepare("SELECT COUNT(*) AS n FROM founder_pass_ledger WHERE stripe_session_id='cs_wrong'").get().n, 0, 'wrong amount is not recorded');
// Cap backstop: fill the ledger past the cap, then a new checkout must not grant.
for (let i = 0; i < founderCfg.FOUNDER_PASS_CAP; i++)
  sqlite.prepare("INSERT INTO founder_pass_ledger(id,stripe_session_id,member_id,email,amount_cents,currency,purchased_at) VALUES (?,?,?,?,?,?,?)")
    .run(`cap-${i}`, `cs_cap_${i}`, 'google:buyer', 'buyer@example.test', 7900, 'usd', new Date().toISOString());
await member('late-buyer');
await json(await postWebhook(completedEvent('cs_late', 'google:late-buyer', 'late-buyer@example.test')));
assert.equal(sqlite.prepare("SELECT founder_pass FROM members WHERE id='google:late-buyer'").get().founder_pass, 0, 'oversell does not grant');
// Price constant is Cody-adjustable and currently $79.
assert.equal(founderCfg.FOUNDER_PASS_PRICE_CENTS, 7900);
assert.equal(founderCfg.FOUNDER_PASS_CAP, 250);

// --- 4. plot freeze + founder window ---
await identity('owner');
const administrator = await member('administrator');
await membership.registerMember({ userId: 'google:administrator', email: 'administrator@example.test', displayName: 'A', fullName: null });
sqlite.prepare("UPDATE members SET role='admin' WHERE id='google:administrator'").run();
const builderMember = await member('builder2');
sqlite.prepare("UPDATE members SET role='builder' WHERE id='google:builder2'").run();

// Freeze: nobody can claim.
setEnv('PLOT_CLAIMS_FROZEN', '1');
await identity('builder2');
await json(await creations.POST(req('/api/creations', { plot: 0, name: 'Frozen', creator: 'B', kind: 'garden' })), 403);
setEnv('PLOT_CLAIMS_FROZEN', undefined);

// Founder window: only founders claim.
setEnv('FOUNDER_PLOT_WINDOW_END', new Date(Date.now() + 3600_000).toISOString());
await identity('builder2');
await json(await creations.POST(req('/api/creations', { plot: 0, name: 'Early', creator: 'B', kind: 'garden' })), 403, 'non-founder blocked during window');
await member('founder-builder');
sqlite.prepare("UPDATE members SET founder_pass=1 WHERE id='google:founder-builder'").run();
await json(await creations.POST(req('/api/creations', { plot: 0, name: 'Founder Plot', creator: 'FB', kind: 'garden' })), 201, 'founder claims during window');
assert.equal(sqlite.prepare('SELECT owner_id FROM creations WHERE plot=0').get().owner_id, 'google:founder-builder');
// Window passed: public claiming as before.
setEnv('FOUNDER_PLOT_WINDOW_END', new Date(Date.now() - 1000).toISOString());
await identity('builder2');
await json(await creations.POST(req('/api/creations', { plot: 1, name: 'Public', creator: 'Builder Two', kind: 'garden' })), 201, 'public claiming resumes after window');
setEnv('FOUNDER_PLOT_WINDOW_END', undefined);

// --- 5. checkout + status routes ---
await identity(null);
{
  const r = await checkout.GET(new Request('https://snowglo.test/api/founder-pass/checkout'));
  assert.equal(r.status, 302, 'guest is sent to sign in');
  assert.match(r.headers.get('location'), /\/signin/);
}
await member('shopper');
{
  // No Payment Link configured -> sales closed, clear 503.
  const r = await checkout.GET(new Request('https://snowglo.test/api/founder-pass/checkout'));
  assert.equal(r.status, 503);
}
setEnv('FOUNDER_PASS_PAYMENT_LINK_URL', 'https://buy.stripe.com/test_link');
{
  const r = await checkout.GET(new Request('https://snowglo.test/api/founder-pass/checkout'));
  assert.equal(r.status, 302);
  const loc = new URL(r.headers.get('location'));
  assert.equal(loc.origin + loc.pathname, 'https://buy.stripe.com/test_link');
  assert.equal(loc.searchParams.get('client_reference_id'), 'google:shopper');
  assert.equal(loc.searchParams.get('prefilled_email'), 'shopper@example.test');
}
sqlite.prepare("UPDATE members SET founder_pass=1 WHERE id='google:shopper'").run();
{
  const r = await checkout.GET(new Request('https://snowglo.test/api/founder-pass/checkout'));
  assert.equal(r.status, 302);
  assert.match(r.headers.get('location'), /already=1/);
}
setEnv('FOUNDER_PASS_PAYMENT_LINK_URL', undefined);
{
  const data = await json(await status.GET());
  assert.equal(data.cap, 250);
  assert.equal(data.price, '$79');
  assert.ok(data.sold >= 250, 'cap test rows are counted');
  assert.equal(data.remaining, 0);
  assert.equal(data.open, false);
}

console.log('founder-pass: all assertions passed');
