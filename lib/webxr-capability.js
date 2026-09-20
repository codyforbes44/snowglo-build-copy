/**
 * Progressive WebXR detection — Quest first, desktop/mobile fallbacks.
 * Does not replace scene.js enterVR; HUD uses this to label the CTA.
 */

const HEADSET_UA = /OculusBrowser|Quest|Pacific|VR\b|Helio|WoW64.*Mobile.*Quest/i;

export function isHeadsetUserAgent(ua = '') {
  return HEADSET_UA.test(String(ua || ''));
}

export function isEmbeddedFrame(win = globalThis) {
  try {
    return !!(win && win.top && win.top !== win.self);
  } catch {
    return true;
  }
}

export function readWebXrSurface(nav = globalThis.navigator, win = globalThis) {
  const ua = nav?.userAgent || '';
  const xr = nav?.xr || null;
  return {
    xr: !!xr,
    headsetUA: isHeadsetUserAgent(ua),
    embedded: isEmbeddedFrame(win),
    touch: !!nav && (nav.maxTouchPoints > 0 || /Mobi|Android|iPhone|iPad/i.test(ua)),
  };
}

export function describeWebXrState({
  supported = false,
  known = false,
  headsetUA = false,
  embedded = false,
  xr = false,
} = {}) {
  if (supported) {
    return {
      available: true,
      label: 'Enter VR',
      hint: 'Put the headset on and tap Enter VR. Point a controller to look around and explore.',
      status: '',
    };
  }
  if (headsetUA && !known) {
    return {
      available: true,
      label: 'Enter VR',
      hint: 'Starting from this Quest browser. Tap Enter VR when the prompt appears.',
      status: '',
    };
  }
  if (headsetUA && xr && !supported) {
    return {
      available: true,
      label: 'Enter VR',
      hint: 'Tap Enter VR. If the headset prompt does not appear, open this URL in the Quest Browser (not an in-app preview).',
      status: '',
    };
  }
  if (embedded && !supported) {
    return {
      available: false,
      label: 'Enter VR',
      hint: 'Preview the island here, then open the same URL in the Meta Quest Browser to enter VR.',
      status: 'Open this page in the Quest Browser to enter VR.',
    };
  }
  if (!xr || (known && !supported)) {
    return {
      available: false,
      label: 'Enter VR',
      hint: 'Explore on this screen. On a Quest, open the same URL in the headset browser and tap Enter VR.',
      status: 'WebXR is not available in this window.',
    };
  }
  return {
    available: true,
    label: 'Enter VR',
    hint: 'Enter VR when your headset is ready. You can also walk the island on this screen.',
    status: '',
  };
}

export async function probeImmersiveVr(nav = globalThis.navigator) {
  const xr = nav?.xr;
  if (!xr?.isSessionSupported) {
    return { xr: !!xr, supported: false, known: true };
  }
  try {
    const supported = await xr.isSessionSupported('immersive-vr');
    return { xr: true, supported: !!supported, known: true };
  } catch {
    return { xr: true, supported: false, known: true };
  }
}

export default {
  isHeadsetUserAgent,
  isEmbeddedFrame,
  readWebXrSurface,
  describeWebXrState,
  probeImmersiveVr,
};
