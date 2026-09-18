import assert from 'node:assert/strict';
import {
  isHeadsetUserAgent,
  isEmbeddedFrame,
  readWebXrSurface,
  describeWebXrState,
  probeImmersiveVr,
} from '../lib/webxr-capability.js';

assert.equal(isHeadsetUserAgent('Mozilla/5.0 OculusBrowser/37.0 Quest'), true);
assert.equal(isHeadsetUserAgent('Mozilla/5.0 Chrome/128.0.0.0 Safari/537.36'), false);
assert.equal(isEmbeddedFrame({top: {}, self: {}}), true);
assert.equal(isEmbeddedFrame({top: 1, self: 1}), false);

const desktop = readWebXrSurface({userAgent: 'Mozilla/5.0 Chrome', maxTouchPoints: 0}, {top: 1, self: 1});
assert.equal(desktop.headsetUA, false);
assert.equal(desktop.touch, false);

const phone = readWebXrSurface({userAgent: 'Mozilla/5.0 iPhone', maxTouchPoints: 5}, {top: 1, self: 1});
assert.equal(phone.touch, true);

const quest = describeWebXrState({supported: true, known: true, headsetUA: true, xr: true});
assert.equal(quest.label, 'Enter VR');
assert.equal(quest.available, true);
assert.match(quest.hint, /Talk|headset|Enter VR/i);

const iframe = describeWebXrState({supported: false, known: true, embedded: true, xr: false});
assert.equal(iframe.available, false);
assert.match(iframe.status, /Quest Browser/i);

const chrome = describeWebXrState({supported: false, known: true, xr: false});
assert.equal(chrome.label, 'Enter VR');
assert.match(chrome.hint, /Explore on this screen/i);

const none = await probeImmersiveVr({});
assert.deepEqual(none, {xr: false, supported: false, known: true});

const yes = await probeImmersiveVr({xr: {isSessionSupported: async () => true}});
assert.equal(yes.supported, true);

console.log('Passed WebXR capability labels for Quest, iframe, desktop, and phone.');
