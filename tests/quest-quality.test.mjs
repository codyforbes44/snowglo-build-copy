import assert from 'node:assert/strict';
import {pickHeadsetFrameRate, preferHeadsetFrameRate, presenceLodBands} from '../lib/quest-quality.js';
import {CALM_VISITOR_HUD} from '../lib/calm-spawn.js';

assert.equal(pickHeadsetFrameRate([72, 90, 120]), 90);
assert.equal(pickHeadsetFrameRate([72]), 72);
assert.equal(pickHeadsetFrameRate([120]), 120);
assert.equal(pickHeadsetFrameRate([]), null);

const session = {
  supportedFrameRates: [72, 90],
  async updateTargetFrameRate(rate) { this.frameRate = rate; },
};
assert.equal(await preferHeadsetFrameRate(session), 90);
assert.equal(session.frameRate, 90);

const xr = presenceLodBands('balanced', true);
const desktop = presenceLodBands('high', false);
assert.ok(xr.far < desktop.far, 'Quest bands stay tighter than desktop high');
assert.ok(xr.near <= 10);

assert.equal(CALM_VISITOR_HUD.comfortDefaults.movement, 'teleport');
assert.equal(CALM_VISITOR_HUD.comfortDefaults.xrMovement, 'teleport');
assert.equal(CALM_VISITOR_HUD.comfortDefaults.turn, 'snap');
assert.equal(CALM_VISITOR_HUD.comfortDefaults.vignette, true);
assert.equal(CALM_VISITOR_HUD.showCreate, false);
assert.equal(CALM_VISITOR_HUD.enterVRPrimary, true);

console.log('Passed Quest frame-rate preference, LOD bands, and calm comfort defaults.');
