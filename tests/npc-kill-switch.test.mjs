import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
import * as THREE from 'three';

// The lib uses extensionless relative imports; resolve them like the other tests do.
registerHooks({resolve(specifier, context, next) {try {return next(specifier, context);} catch (error) {if (specifier.startsWith('.')) for (const ext of ['.js', '.ts']) try {return next(specifier + ext, context);} catch {} throw error;}}});

// NPC kill switch: NPCs are OFF by default for every visitor. The only
// override is the internal ?npcs=1 flag, threaded through createWorld
// options into wireWebxrStubs as { npcs: true }. This test pins both sides.

const canvasContext = new Proxy({
  createImageData: (w, h) => ({data: new Uint8ClampedArray(w * h * 4)}),
  createLinearGradient: () => ({addColorStop() {}}),
  createRadialGradient: () => ({addColorStop() {}}),
}, {get: (o, p) => o[p] || (() => {})});

globalThis.document = globalThis.document || {
  createElement: () => ({width: 1024, height: 1024, getContext: () => canvasContext}),
};

const {wireWebxrStubs} = await import('../lib/wire-webxr-stubs.js');

// Guest spawn sits inside the old house NPC cluster: calm-spawn (11.2, -7.7),
// house cluster centered (10.2, -8.4). If NPCs leaked, proximity would fire here.
const GUEST_SPAWN = {x: 11.2, z: -7.7};
const CLUSTER_CENTERS = [
  {x: 10.2, z: -8.4},  // house
  {x: 0, z: 18},       // commons
  {x: -30, z: -16},    // shore
];

function assertNoNpcTalk(stubs, where) {
  for (const feet of [GUEST_SPAWN, ...CLUSTER_CENTERS]) {
    const prox = stubs.updateProximity(feet);
    assert.notEqual(prox.prompt?.kind, 'npc-talk', `${where}: no npc-talk prompt at (${feet.x}, ${feet.z})`);
  }
}

// 1. Default (no opts): NPC-free.
{
  const scene = new THREE.Scene();
  const stubs = wireWebxrStubs(scene, THREE);
  assert.equal(scene.getObjectByName('public-roster-npcs'), undefined, 'default: no NPC root in scene');
  assert.deepEqual(stubs.npcs.marks, [], 'default: no NPC marks');
  assertNoNpcTalk(stubs, 'default');
}

// 2. Explicitly disabled: NPC-free.
{
  const scene = new THREE.Scene();
  const stubs = wireWebxrStubs(scene, THREE, {npcs: false});
  assert.equal(scene.getObjectByName('public-roster-npcs'), undefined, 'disabled: no NPC root in scene');
  assert.deepEqual(stubs.npcs.marks, [], 'disabled: no NPC marks');
  assertNoNpcTalk(stubs, 'disabled');
}

// 3. Internal override (?npcs=1 -> { npcs: true }): full NPC behavior preserved.
{
  const scene = new THREE.Scene();
  const stubs = wireWebxrStubs(scene, THREE, {npcs: true});
  const npcRoot = scene.getObjectByName('public-roster-npcs');
  assert(npcRoot, 'enabled: NPC root placed in scene');
  assert.equal(stubs.npcs.marks.length, 21, 'enabled: all 21 roster NPCs placed');
  const prox = stubs.updateProximity(GUEST_SPAWN);
  assert.equal(prox.changed, true, 'enabled: proximity change detected at guest spawn');
  assert.equal(prox.prompt?.kind, 'npc-talk', 'enabled: npc-talk prompt fires at guest spawn');
  assert(prox.prompt?.prompt?.cta, 'enabled: prompt carries a Talk CTA');
}

// 4. Evolution wall is not an NPC: it still places when NPCs are disabled.
{
  const scene = new THREE.Scene();
  const stubs = wireWebxrStubs(scene, THREE);
  assert(stubs.wall, 'disabled: evolution wall still wired');
}
