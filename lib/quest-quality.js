/**
 * Quest-safe quality helpers. Prefer 90 Hz on Quest 3, never below 72 when offered.
 * Used by enterVR after the existing session request — does not replace the spine.
 */

export const QUEST_FRAME_PREF = [90, 72];

export function pickHeadsetFrameRate(rates, prefer = QUEST_FRAME_PREF) {
  const list = Array.isArray(rates) ? rates.filter((n) => Number.isFinite(n) && n > 0) : [];
  if (!list.length) return null;
  for (const want of prefer) {
    if (list.includes(want)) return want;
  }
  const atMost90 = list.filter((n) => n <= 90);
  if (atMost90.length) return Math.max(...atMost90);
  return Math.min(...list);
}

export async function preferHeadsetFrameRate(session) {
  if (!session?.updateTargetFrameRate) return null;
  const target = pickHeadsetFrameRate(session.supportedFrameRates);
  if (!target) return null;
  try {
    await session.updateTargetFrameRate(target);
    return target;
  } catch {
    return null;
  }
}

/** Distance bands for agent meshes / foliage. Tighter in XR so Quest holds 72–90. */
export function presenceLodBands(detail = 'balanced', inXR = false) {
  const tight = inXR || detail === 'performance';
  if (detail === 'high' && !inXR) return { near: 16, mid: 36, far: 56 };
  if (tight) return { near: 9, mid: 20, far: 30 };
  return { near: 13, mid: 28, far: 42 };
}

export default { QUEST_FRAME_PREF, pickHeadsetFrameRate, preferHeadsetFrameRate, presenceLodBands };
