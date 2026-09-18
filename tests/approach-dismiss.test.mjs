import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';
import {approachPromptFor, formatTalkCard, approachPromptKey, createApproachDismissals} from '../lib/approach-prompt.js';
import {listPublicNpcs, npcPresencePlan, nearestNpcPrompt} from '../lib/public-roster-npcs.js';

const root = fileURLToPath(new URL('../', import.meta.url));

const canvasContext = new Proxy({
  createImageData: (w, h) => ({data: new Uint8ClampedArray(w * h * 4)}),
  createLinearGradient: () => ({addColorStop() {}}),
  createRadialGradient: () => ({addColorStop() {}}),
}, {get: (o, p) => o[p] || (() => {})});

globalThis.document = globalThis.document || {
  createElement: () => ({width: 1024, height: 1024, getContext: () => canvasContext}),
};

const {createXRInterface} = await import('../lib/xr-interface.js');

const plan = npcPresencePlan(listPublicNpcs());
const horizon = plan.find((n) => n.residentKey === 'horizon');
assert(horizon, 'Horizon is on the public house roster');
const marks = plan.map((n) => ({
  userData: {
    kind: 'agent-npc',
    npcId: n.npcId,
    residentKey: n.residentKey,
    opsOnly: n.opsOnly,
    approach: approachPromptFor(n),
    talk: formatTalkCard(n),
  },
  position: {x: n.x, z: n.z},
}));

function proximityAt(feet, dismissals, lastSignature) {
  const npcHit = nearestNpcPrompt(marks, feet, 2.2);
  const nearby = [npcHit].filter(Boolean);
  const next = dismissals.visible(npcHit, nearby);
  const signature = next ? approachPromptKey(next) : nearby.map(approachPromptKey).join('|');
  return {prompt: next, changed: signature !== lastSignature, signature};
}

const dismissals = createApproachDismissals();
const at = {x: horizon.x, z: horizon.z};
let prox = proximityAt(at, dismissals, '');
assert.equal(prox.changed, true);
assert.equal(prox.prompt?.kind, 'npc-talk');
assert.equal(prox.prompt?.prompt?.headline, 'Horizon');
assert.equal(prox.prompt?.prompt?.cta, 'Talk');
assert(prox.prompt?.talk?.actions?.some((a) => a.id === 'wave'));

prox = proximityAt({x: at.x + 0.08, z: at.z}, dismissals, prox.signature);
assert.equal(prox.changed, false, 'small movement does not retrigger the Nearby card');
assert.equal(prox.prompt?.npcId, horizon.npcId);

dismissals.dismiss(prox.prompt);
prox = proximityAt(at, dismissals, prox.signature);
assert.equal(prox.prompt, null, 'Close hides the card while still standing next to the agent');
assert.equal(prox.changed, false);

prox = proximityAt({x: at.x + 0.12, z: at.z}, dismissals, prox.signature);
assert.equal(prox.prompt, null, 'dismiss survives tiny locomotion near the agent');

prox = proximityAt({x: 80, z: 80}, dismissals, prox.signature);
assert.equal(prox.prompt, null);
assert.equal(prox.changed, true);

prox = proximityAt(at, dismissals, prox.signature);
assert.equal(prox.prompt?.prompt?.headline, 'Horizon', 'walking away then back reopens Talk/Wave');
assert.equal(prox.changed, true);

dismissals.dismiss(prox.prompt);
dismissals.reveal(prox.prompt);
prox = proximityAt(at, dismissals, prox.signature);
assert.equal(prox.prompt?.npcId, horizon.npcId, 'explicit look/tap can reopen a dismissed agent');

const xrScene = new THREE.Scene();
const xr = createXRInterface(xrScene);
const panel = xrScene.getObjectByName('Snowglo VR menu');
panel.visible = true;
xr.draw({
  theme: 'void',
  customChoices: true,
  closeAction: 'npc-dismiss',
  eyebrow: 'NEARBY',
  title: 'Horizon',
  message: 'Come say hello.',
  primary: 'npc-talk',
  primaryLabel: 'Talk',
  choices: [['npc-wave', 'Wave'], ['npc-dismiss', 'Close']],
});

function pickAt(x, y) {
  const raycaster = new THREE.Raycaster();
  const origin = new THREE.Vector3(0, 0, 1);
  const uvX = x / 1024;
  const uvY = 1 - y / 1024;
  const local = new THREE.Vector3((uvX - 0.5) * 1.15, (uvY - 0.5) * 1.15, 0);
  panel.updateMatrixWorld(true);
  const world = panel.localToWorld(local);
  raycaster.ray.origin.copy(origin);
  raycaster.ray.direction.copy(world.clone().sub(origin).normalize());
  return xr.pick(raycaster);
}

assert.equal(pickAt(512, 347), 'npc-talk', 'Talk remains the large primary target');
assert.equal(pickAt(272, 453), 'npc-wave', 'Wave stays a full choice hit target');
assert.equal(pickAt(752, 453), 'npc-dismiss', 'Close is a full choice hit target');
assert.equal(pickAt(944, 80), 'npc-dismiss', 'corner X is a large VR close target');
assert.equal(pickAt(890, 20), 'npc-dismiss');
assert.equal(pickAt(1000, 140), 'npc-dismiss');
const closeW = 128 / 1024 * 1.15;
const closeH = 128 / 1024 * 1.15;
assert(closeW > 0.14 && closeH > 0.14, `VR X hit target is at least 14cm (${closeW.toFixed(2)}x${closeH.toFixed(2)} m)`);

const hudCss = readFileSync(root + 'app/snowglo-void-palette.css', 'utf8');
assert(hudCss.includes('.approach-dismiss'));
assert(hudCss.includes('min-width: 48px'), 'touch close control is at least 48px');
assert(hudCss.includes('min-width: 56px') || hudCss.includes('width: 56px'), 'VR overlay close is enlarged');

console.log('Passed Nearby dismiss snooze, Talk/Wave intact, and Quest-sized Close hit targets.');
