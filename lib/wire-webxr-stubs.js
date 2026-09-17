/**
 * Post-createWorld stub wire — keeps scene.js spine intact.
 */
import { placePublicNpcStubs, nearestNpcPrompt } from './public-roster-npcs';
import { placeEvolutionWallStub, nearestEvolutionPrompt } from './evolution-wall';
import { applySceneVoidFog } from './scene-palette';
import { getCalmSpawnTarget } from './calm-spawn';

export function wireWebxrStubs(scene, THREE) {
  applySceneVoidFog(scene, THREE);
  const npcs = placePublicNpcStubs(scene, THREE);
  const wall = placeEvolutionWallStub(scene, THREE);
  let lastSignature = '';

  function updateProximity(feet) {
    const npcHit = nearestNpcPrompt(npcs.marks, feet, 2.2);
    const evoHit = nearestEvolutionPrompt(wall.group, feet);
    // Prefer closer hit
    let next = null;
    if (npcHit && evoHit) next = npcHit.distance <= evoHit.distance ? npcHit : evoHit;
    else next = npcHit || evoHit;
    const signature = next ? `${next.kind}:${next.npcId || next.card?.landmarkId}:${next.distance.toFixed(1)}` : '';
    const changed = signature !== lastSignature;
    lastSignature = signature;
    return { prompt: next, changed };
  }

  return {
    spawn: getCalmSpawnTarget(),
    npcs,
    wall,
    updateProximity,
  };
}

export default { wireWebxrStubs };
