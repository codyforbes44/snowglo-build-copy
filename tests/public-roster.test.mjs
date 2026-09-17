import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import {approachPromptFor, formatTalkCard} from '../lib/approach-prompt.js';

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

const missingGreeting = formatTalkCard({npcId: 'npc-developer', displayName: 'Developer', shortRole: 'Builds'});
assert.equal(missingGreeting.body, 'Hi, I am Developer.');

console.log('Passed public roster exclusions, Talk/Wave copy, and greeting cards.');
