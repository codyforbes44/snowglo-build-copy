/**
 * Calm visitor spawn — SHARED-CONFIG-KEYS-v1 spawn.calmVisitor = house.
 */
import keys from '../content/shared-world-keys.json' with { type: 'json' };

export const CALM_SPAWN_PLACE = keys.spawn.calmVisitor; // house

/** Minimal visitor HUD: Enter VR primary; hide control-panel chrome. */
export const CALM_VISITOR_HUD = {
  showPlacesChrome: false,
  showCreate: false,
  showCommunityDock: false,
  showAdmin: false,
  showEnterVR: true,
  enterVRPrimary: true,
  comfortDefaults: {
    movement: 'teleport',
    xrMovement: 'teleport',
    turn: 'snap',
    turnAngle: 30,
    vignette: true,
  },
};

export function getCalmSpawnTarget() {
  return { placeId: CALM_SPAWN_PLACE, label: 'Beach house', mode: 'calm-visitor' };
}

export default { CALM_SPAWN_PLACE, CALM_VISITOR_HUD, getCalmSpawnTarget };
