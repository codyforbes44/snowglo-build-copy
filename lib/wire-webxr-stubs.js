/**
 * Post-createWorld stub wire — keeps scene.js spine intact.
 * Single placement for NPCs + Evolution wall. Do not call place* from world.tsx.
 *
 * NPC kill switch: NPCs are OFF by default for every visitor. They are only
 * placed when opts.npcs === true (internal testing via the ?npcs=1 query
 * param, wired through createWorld options). Never advertise the override
 * in UI, help text, or docs.
 */
import { placePublicNpcStubs, nearestNpcPrompt, updateNpcLod } from './public-roster-npcs';
import { placeEvolutionWallStub, nearestEvolutionPrompt } from './evolution-wall';
import { applySceneVoidFog } from './scene-palette';
import { getCalmSpawnTarget } from './calm-spawn';
import { approachPromptKey, createApproachDismissals } from './approach-prompt';

export function wireWebxrStubs(scene, THREE, opts = {}) {
  const npcsEnabled = opts.npcs === true;
  applySceneVoidFog(scene, THREE);
  // When disabled, NPC data never enters the scene: no placement, no marks,
  // no proximity prompts. The evolution wall is not an NPC and stays.
  const npcs = npcsEnabled ? placePublicNpcStubs(scene, THREE) : { root: null, npcs: [], marks: [] };
  const wall = placeEvolutionWallStub(scene, THREE);
  let lastSignature = '';
  let lastFeet = { x: 11.2, z: -7.7 };
  let lastDetail = 'balanced';
  let lastXR = false;
  const dismissals = createApproachDismissals();

  function applyLod() {
    updateNpcLod(npcs.marks, lastFeet, lastDetail, lastXR);
  }

  function updateProximity(feet) {
    lastFeet = feet;
    applyLod();
    const npcHit = npcsEnabled ? nearestNpcPrompt(npcs.marks, feet, 2.2) : null;
    const evoHit = nearestEvolutionPrompt(wall.group, feet);
    // Prefer closer hit
    let next = null;
    if (npcHit && evoHit) next = npcHit.distance <= evoHit.distance ? npcHit : evoHit;
    else next = npcHit || evoHit;
    const nearby = [npcHit, evoHit].filter(Boolean);
    next = dismissals.visible(next, nearby);
    const signature = next ? approachPromptKey(next) : nearby.map(approachPromptKey).join('|');
    const changed = signature !== lastSignature;
    lastSignature = signature;
    return { prompt: next, changed };
  }

  function setDetail(detail, inXR = false) {
    lastDetail = detail || 'balanced';
    lastXR = !!inXR;
    applyLod();
  }

  function reapplyFog() {
    applySceneVoidFog(scene, THREE);
  }

  return {
    spawn: getCalmSpawnTarget(),
    npcs,
    wall,
    updateProximity,
    dismissPrompt: (prompt) => dismissals.dismiss(prompt),
    revealPrompt: (prompt) => dismissals.reveal(prompt),
    setDetail,
    reapplyFog,
  };
}

export default { wireWebxrStubs };
