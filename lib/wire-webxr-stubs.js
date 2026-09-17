/**
 * Post-createWorld stub wire — keeps scene.js spine intact.
 * Call once after createWorld / createRemoteResidents.
 */
import { placePublicNpcStubs } from './public-roster-npcs';
import { placeEvolutionWallStub } from './evolution-wall';
import { applySceneVoidFog } from './scene-palette';
import { getCalmSpawnTarget } from './calm-spawn';

export function wireWebxrStubs(scene, THREE) {
  applySceneVoidFog(scene, THREE);
  const npcs = placePublicNpcStubs(scene, THREE);
  const wall = placeEvolutionWallStub(scene, THREE);
  return {
    spawn: getCalmSpawnTarget(),
    npcs,
    wall,
  };
}

export default { wireWebxrStubs };
