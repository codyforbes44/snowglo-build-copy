/**
 * Tidehaven void + cyan/violet palette mirrors (scene-palette.json / palette-tokens.css).
 * Import into scene.js / environment for restyle-in-place. Do not replace spine.
 */
export const SCENE_BG = 0x05060a;
export const FOG_COLOR = 0x05060a;
export const FOG_NEAR = 40;
export const FOG_FAR = 420;
export const ACCENT_CYAN = 0x22d3ee;
export const ACCENT_VIOLET = 0xa78bfa;
export const EMISSIVE_INTENSITY = 0.6;

export function applySceneVoidFog(scene, THREE) {
  if (scene.fog) {
    scene.fog.color.setHex(FOG_COLOR);
    if ('near' in scene.fog) scene.fog.near = FOG_NEAR;
    if ('far' in scene.fog) scene.fog.far = FOG_FAR;
  } else {
    scene.fog = new THREE.Fog(FOG_COLOR, FOG_NEAR, FOG_FAR);
  }
  scene.background = new THREE.Color(SCENE_BG);
  return scene;
}

export default {
  SCENE_BG, FOG_COLOR, FOG_NEAR, FOG_FAR, ACCENT_CYAN, ACCENT_VIOLET, EMISSIVE_INTENSITY, applySceneVoidFog,
};
