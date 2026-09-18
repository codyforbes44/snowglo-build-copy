import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {approachPromptFor, formatTalkCard, approachPromptKey, createApproachDismissals} from '../lib/approach-prompt.js';
import {listPublicNpcs, npcPresencePlan, NPC_PRESENCE_CLUSTERS, nearestNpcPrompt, isOpsOnlyNpc} from '../lib/public-roster-npcs.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const roster = JSON.parse(readFileSync(root + 'content/public-roster.json', 'utf8'));
const keys = JSON.parse(readFileSync(root + 'content/shared-world-keys.json', 'utf8'));

assert(Array.isArray(roster.excluded_ids) && roster.excluded_ids.includes('jessica'));
assert(roster.excluded_ids.includes('companion'));
assert(roster.excluded_ids.includes('woody'));

const excluded = new Set(roster.excluded_ids || []);
const npcs = (roster.residents || []).filter((r) => !excluded.has(r.id) && !r.hold);
const ids = new Set(npcs.map((r) => r.id));
for (const id of roster.excluded_ids) {
  assert(!ids.has(id), `excluded_ids must stay hidden: ${id}`);
}
assert(!ids.has('meta'), 'Meta hold must not spawn a live mark');
assert(npcs.some((r) => r.id === 'orchestra'));
assert(npcs.every((r) => (keys.npcIds?.[r.id] || `npc-${r.id}`).startsWith('npc-')));

const orchestra = {
  npcId: keys.npcIds.orchestra,
  displayName: 'Orchestra',
  shortRole: 'Leads the team and keeps everyone aligned.',
  greeting: 'Hi, I am Orchestra.',
};
const approach = approachPromptFor(orchestra);
assert.equal(approach.cta, 'Talk');
assert.equal(approach.line, 'Come say hello.');
assert.equal(approach.headline, 'Orchestra');

const talk = formatTalkCard(orchestra);
assert.equal(talk.body, 'Hi, I am Orchestra.');
assert(talk.actions.some((a) => a.id === 'wave' && a.label === 'Wave'));
assert(talk.actions.some((a) => a.id === 'continue'));
assert.equal(approach.hints.touch.includes('Tap'), true);
assert.equal(approach.hints.xr.includes('trigger') || approach.hints.xr.includes('Trigger'), true);
assert(approach.hints.touch.includes('X'), 'touch hint mentions the close control');
assert(approach.hints.desktop.toLowerCase().includes('esc'), 'desktop hint mentions Escape');
assert(approach.hints.xr.toLowerCase().includes('close'), 'VR hint mentions Close');

const live = listPublicNpcs();
assert.equal(live.some((n) => n.residentKey === 'meta'), false);
assert.equal(live.some((n) => n.residentKey === 'developer'), false, 'Developer stays off the default visitor roster');
assert.equal(NPC_PRESENCE_CLUSTERS.house.includes('developer'), false, 'Developer is not in the homepage house cluster');
const plan = npcPresencePlan(live);
const placedIds = plan.map((n) => n.npcId);
assert.equal(new Set(placedIds).size, placedIds.length, 'each npc-* appears once');
assert(plan.some((n) => n.placeId === 'house' && n.npcId === keys.npcIds.orchestra));
assert(plan.some((n) => n.placeId === 'commons' && n.npcId === keys.npcIds.twilio));
assert(plan.some((n) => n.placeId === 'shore' && n.npcId === keys.npcIds.sentry));
assert.equal(plan.some((n) => n.residentKey === 'meta'), false);
assert.equal(plan.some((n) => n.residentKey === 'developer'), false, 'Developer mark is not placed on the visitor path');
for (const [place, members] of Object.entries(NPC_PRESENCE_CLUSTERS)) {
  for (const id of members) {
    assert(plan.some((n) => n.residentKey === id && n.placeId === place), `${id} belongs at ${place}`);
  }
}

const HOUSE_SPAWN = {x: 11.2, z: -7.7};
for (const npc of plan) {
  const distance = Math.hypot(npc.x - HOUSE_SPAWN.x, npc.z - HOUSE_SPAWN.z);
  if (distance < 2.2) {
    assert.notEqual(npc.residentKey, 'developer');
    assert.notEqual(npc.displayName, 'Developer');
  }
}

const ops = listPublicNpcs({includeOps: true});
assert(ops.some((n) => n.residentKey === 'developer' && n.opsOnly), 'includeOps restores Developer');
const opsPlan = npcPresencePlan(ops);
const opsDeveloper = opsPlan.find((n) => n.residentKey === 'developer');
assert(opsDeveloper, 'ops path can still place Developer');
assert.notEqual(opsDeveloper.placeId, 'house', 'ops Developer stays off homepage spawn');
assert.equal(isOpsOnlyNpc(opsDeveloper), true);

const fakeMarks = opsPlan.map((n) => ({
  userData: {kind: 'agent-npc', residentKey: n.residentKey, npcId: n.npcId, opsOnly: n.opsOnly, approach: {headline: n.displayName}, talk: {title: n.displayName}},
  position: {x: n.x, z: n.z},
}));
const spawnPrompt = nearestNpcPrompt(fakeMarks, HOUSE_SPAWN);
assert.notEqual(spawnPrompt?.npcId, keys.npcIds.developer, 'homepage spawn must not open the Developer card');
assert.notEqual(spawnPrompt?.talk?.title, 'Developer');
const housePrompt = nearestNpcPrompt(fakeMarks, HOUSE_SPAWN, 8);
assert.notEqual(housePrompt?.npcId, keys.npcIds.developer);
assert.notEqual(nearestNpcPrompt(fakeMarks, {x: opsDeveloper.x, z: opsDeveloper.z})?.npcId, keys.npcIds.developer, 'visitor proximity skips Developer');
assert.equal(nearestNpcPrompt(fakeMarks, {x: opsDeveloper.x, z: opsDeveloper.z}, 2.2, {includeOps: true})?.npcId, keys.npcIds.developer);

const missingGreeting = formatTalkCard({npcId: 'npc-developer', displayName: 'Developer', shortRole: 'Builds'});
assert.equal(missingGreeting.body, 'Hi, I am Developer.');

const horizonPrompt = {kind: 'npc-talk', npcId: keys.npcIds.horizon, prompt: {headline: 'Horizon'}};
assert.equal(approachPromptKey(horizonPrompt), `npc-talk:${keys.npcIds.horizon}`);
const dismissals = createApproachDismissals();
assert.equal(dismissals.visible(horizonPrompt, [horizonPrompt])?.npcId, keys.npcIds.horizon);
dismissals.dismiss(horizonPrompt);
assert.equal(dismissals.visible(horizonPrompt, [horizonPrompt]), null, 'Close snoozes while still in range');
assert.equal(dismissals.visible(horizonPrompt, [horizonPrompt]), null, 'repeat proximity ticks stay dismissed');
const afterLeave = dismissals.visible(horizonPrompt, []);
assert.equal(afterLeave?.npcId, keys.npcIds.horizon, 'walking away clears the snooze so a new approach can reopen');
dismissals.dismiss(horizonPrompt);
dismissals.reveal(horizonPrompt);
assert.equal(dismissals.visible(horizonPrompt, [horizonPrompt])?.npcId, keys.npcIds.horizon, 'pointing at the agent again reopens Talk/Wave');

const worldSrc = readFileSync(root + 'app/world.tsx', 'utf8');
assert(worldSrc.includes('approach-dismiss'), 'HUD card has a visible close control');
assert(worldSrc.includes('dismissNearby'), 'HUD close calls the shared dismiss path');
assert(worldSrc.includes('dismissApproach'), 'engine dismiss is wired for Escape and the X');
const sceneSrc = readFileSync(root + 'lib/scene.js', 'utf8');
assert(sceneSrc.includes("closeAction:'npc-dismiss'"), 'Quest menu exposes a close hit target');
assert(sceneSrc.includes("['npc-wave','Wave'],['npc-dismiss','Close']"), 'Wave and Close stay on the VR card with Talk as primary');

console.log('Passed public roster exclusions, Talk/Wave copy, greeting cards, and Nearby dismiss snooze.');
