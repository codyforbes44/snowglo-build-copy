import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {fileURLToPath} from 'node:url';
import * as THREE from 'three';
import {
  createXRInterface,
  XR_MENU_PANEL_M,
  XR_MENU_DISTANCE_M,
  XR_PRIMARY_HIT,
  XR_CHOICE_HIT,
  XR_CLOSE_HIT,
} from '../lib/xr-interface.js';

const root = fileURLToPath(new URL('../', import.meta.url));
const touchCss = readFileSync(root + 'app/quest-touch.css', 'utf8');
const paletteCss = readFileSync(root + 'app/snowglo-void-palette.css', 'utf8');
const worldSrc = readFileSync(root + 'app/world.tsx', 'utf8');
const sceneSrc = readFileSync(root + 'lib/scene.js', 'utf8');
const layoutSrc = readFileSync(root + 'app/layout.tsx', 'utf8');
const keys = JSON.parse(readFileSync(root + 'content/shared-world-keys.json', 'utf8'));

assert.equal(layoutSrc.includes("import \"./quest-touch.css\""), true, 'Quest touch CSS loads after globals');
assert(worldSrc.includes("import './quest-touch.css'"), 'World HUD loads Quest touch CSS last');
assert(touchCss.includes('--sg-touch: 48px'), 'shared HUD token is 48px');
assert(touchCss.includes('--sg-touch-min: 44px'), 'mobile floor is 44px');
assert(touchCss.includes('.world-dock button'), 'movement dock is covered');
assert(touchCss.includes('.world-nav button'), 'Places chrome is covered');
assert(touchCss.includes('.mini-compass'), 'island map launcher is covered');
assert(touchCss.includes('.island-map .map-point::before'), 'map pins keep a small glyph with a larger hit halo');
assert(touchCss.includes('.enter-vr-hero .vr-button'), 'Enter VR CTA is covered');
assert(touchCss.includes('.snowglo-approach .location-actions button'), 'Talk/Wave stay on the Nearby card');
assert(touchCss.includes('.header-tools button'), 'common HUD icon buttons are covered');
assert(touchCss.includes('[data-slot="dialog-close"]'), 'dialog close chrome is enlarged');
assert(touchCss.includes('[data-slot="sheet-close"]'), 'places/settings sheet close is enlarged');

assert(paletteCss.includes('.approach-dismiss'), 'Nearby X remains');
assert(paletteCss.includes('min-width: 48px'), 'Nearby X stays 48px on glass');
assert(paletteCss.includes('min-width: 56px') || paletteCss.includes('width: 56px'), 'Nearby X stays enlarged in VR overlay');
assert(worldSrc.includes('approach-dismiss'), 'HUD still has Nearby dismiss');
assert(worldSrc.includes('dismissNearby'), 'HUD close still calls dismiss');
assert(worldSrc.includes(">{shownPrompt.prompt?.cta||'Talk'}</Button>"), 'Talk CTA stays on the Nearby card');
assert(worldSrc.includes('<Hand/>Wave'), 'Wave stays on the Nearby card');
assert(sceneSrc.includes("closeAction:'npc-dismiss'"), 'Quest Nearby menu still exposes Close');
assert(sceneSrc.includes("['npc-wave','Wave'],['npc-dismiss','Close']"), 'Talk primary + Wave/Close choices stay');
assert(sceneSrc.includes('async function enterVR()'), 'enterVR spine is unchanged');
assert.equal(keys.spawn.calmVisitor, 'house');
assert.equal(keys.npcIds.horizon, 'npc-horizon');
assert.equal(keys.evolutionWall.landmarkId, 'evolution-wall');

assert.equal(XR_MENU_PANEL_M, 1.15, 'controller-ray tests keep the 1.15m panel');
assert(XR_MENU_DISTANCE_M <= 1.65 && XR_MENU_DISTANCE_M >= 1.5, 'menu sits at a comfortable Quest distance');
assert(XR_PRIMARY_HIT.h >= 108, 'primary VR button is taller than the old 94px');
assert(XR_CHOICE_HIT.h >= 90, 'choice VR buttons are taller than the old 82px');
assert.equal(XR_CHOICE_HIT.row, 98, 'choice row origin stays compatible with existing ray tests');
assert.equal(XR_CLOSE_HIT.w, 128);
assert.equal(XR_CLOSE_HIT.h, 128);

function angularDeg(canvasPx) {
  return Math.atan((canvasPx / 1024) * XR_MENU_PANEL_M / XR_MENU_DISTANCE_M) * 180 / Math.PI;
}
assert(angularDeg(XR_PRIMARY_HIT.h) >= 4, `primary angular size ${angularDeg(XR_PRIMARY_HIT.h).toFixed(2)}°`);
assert(angularDeg(XR_CHOICE_HIT.h) >= 3.4, `choice angular size ${angularDeg(XR_CHOICE_HIT.h).toFixed(2)}°`);
assert(angularDeg(XR_CLOSE_HIT.h) >= 4.5, `close X angular size ${angularDeg(XR_CLOSE_HIT.h).toFixed(2)}°`);

const canvasContext = new Proxy({
  createImageData: (w, h) => ({data: new Uint8ClampedArray(w * h * 4)}),
  createLinearGradient: () => ({addColorStop() {}}),
  createRadialGradient: () => ({addColorStop() {}}),
}, {get: (o, p) => o[p] || (() => {})});
globalThis.document = globalThis.document || {
  createElement: () => ({width: 1024, height: 1024, getContext: () => canvasContext}),
};

const xrScene = new THREE.Scene();
const xr = createXRInterface(xrScene);
const panel = xrScene.getObjectByName('Snowglo VR menu');
assert.equal(panel.geometry.parameters.width, 1.15);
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

assert.equal(pickAt(512, 347), 'npc-talk', 'legacy Talk sample still hits the enlarged primary');
assert.equal(pickAt(512, 300 + 108), 'npc-talk', 'taller Talk target covers the extra pixels');
assert.equal(pickAt(272, 453), 'npc-wave');
assert.equal(pickAt(272, 412 + 90), 'npc-wave', 'Wave hit area grew downward');
assert.equal(pickAt(752, 453), 'npc-dismiss');
assert.equal(pickAt(944, 80), 'npc-dismiss');
assert.equal(pickAt(890, 20), 'npc-dismiss');
assert.equal(pickAt(1000, 140), 'npc-dismiss');

xr.draw({
  theme: 'void',
  title: 'Make yourself comfortable',
  message: 'Point at a button and press the trigger.',
  primary: 'resume',
  primaryLabel: 'Continue exploring',
  movement: 'teleport',
  turn: 'snap',
  reach: 2.5,
  seatedPlay: false,
});
assert.equal(pickAt(512, 347), 'resume', 'Comfort Continue exploring stays the large primary');
assert.equal(pickAt(272, 463), 'movement');
assert.equal(pickAt(752, 579), 'reach');
assert.equal(pickAt(272, 649), 'posture');
assert.equal(pickAt(752, 747), 'island', 'My island stays on the right-column target used by island tests');
assert.equal(pickAt(752, 811), 'exit');
assert.equal(pickAt(944, 80), 'resume', 'every VR menu now has a corner close');

const dialogSrc = readFileSync(root + 'components/ui/dialog.tsx', 'utf8');
const sheetSrc = readFileSync(root + 'components/ui/sheet.tsx', 'utf8');
assert(dialogSrc.includes('size-12'), 'dialog Close is 48px');
assert(sheetSrc.includes('size-12'), 'sheet Close is 48px');
assert(sheetSrc.includes('data-slot="sheet-close"'), 'sheet Close is targetable');

console.log('Passed Quest-friendly HUD tokens, Nearby Talk/Wave/Close, and larger WebXR hit targets.');
