/**
 * Tidehaven void + cyan/violet palette — reads content/scene-palette.json SoT.
 * Import into scene.js / environment for restyle-in-place. Do not replace spine.
 *
 * Fog: runtime uses linear THREE.Fog(near, far), not FogExp2(density).
 * `fogDensity` stays in SoT for catalog/Horizon parity notes, but is unused here —
 * exp fog at 0.012 would haze shore marks and Talk proximity. Linear 28/380
 * keeps the walkable island readable and fades the horizon into void.
 *
 * Sky: physical Sky + lights restyle in environment.js setTime. Shared-life
 * key `day` means void night (sun below horizon, cyan moonlight), not noon.
 */
import sot from '../content/scene-palette.json' with { type: 'json' };

function hex(value, fallback) {
  if (typeof value === 'number' && Number.isFinite(value)) return value;
  if (typeof value === 'string') {
    const n = Number(value);
    if (Number.isFinite(n)) return n;
  }
  return fallback;
}

export const SCENE_BG = hex(sot.bg, 0x05060a);
export const FOG_COLOR = hex(sot.fogColor, 0x05060a);
export const FOG_NEAR = Number(sot.fogNear) || 28;
export const FOG_FAR = Number(sot.fogFar) || 380;
/** Catalog leftover. Not applied — see FOG_MODEL. */
export const FOG_DENSITY = Number(sot.fogDensity) || 0.012;
export const FOG_MODEL = sot.fogModel || 'linear';
export const ACCENT_CYAN = hex(sot.accentCyan, 0x22d3ee);
export const ACCENT_VIOLET = hex(sot.accentViolet, 0xa78bfa);
export const EMISSIVE_INTENSITY = Number(sot.emissiveIntensity) || 0.6;
export const TONE_MAPPING_EXPOSURE = Number(sot.toneMappingExposure) || 0.82;

export function applySceneVoidFog(scene, THREE) {
  // Linear Fog wins over SoT fogDensity (FogExp2). Do not switch models.
  if (scene.fog && 'near' in scene.fog && 'far' in scene.fog) {
    scene.fog.color.setHex(FOG_COLOR);
    scene.fog.near = FOG_NEAR;
    scene.fog.far = FOG_FAR;
  } else {
    scene.fog = new THREE.Fog(FOG_COLOR, FOG_NEAR, FOG_FAR);
  }
  scene.background = new THREE.Color(SCENE_BG);
  return scene;
}

export default {
  SCENE_BG,
  FOG_COLOR,
  FOG_NEAR,
  FOG_FAR,
  FOG_DENSITY,
  FOG_MODEL,
  ACCENT_CYAN,
  ACCENT_VIOLET,
  EMISSIVE_INTENSITY,
  TONE_MAPPING_EXPOSURE,
  applySceneVoidFog,
};
