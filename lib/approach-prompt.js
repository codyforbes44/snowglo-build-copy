/**
 * Delight-bar approach UX: soft proximity prompt → short talk.
 * No ops chrome. Uses locked npc-* ids.
 * Copy is VR-distance first: big name, one invitation, role lives on the talk card.
 */
export function approachPromptFor(npc) {
  return {
    npcId: npc.npcId,
    headline: npc.displayName,
    line: 'Come say hello.',
    role: npc.shortRole,
    cta: 'Talk',
    greeting: npc.greeting,
    distanceMeters: 2.2,
    tone: 'calm',
    hints: {
      xr: 'Point and trigger to Talk, Wave, or Close. Close is the large X.',
      touch: 'Tap Talk or Wave, or tap the X to close. No sign-in needed.',
      desktop: 'Click Talk or press E. Wave from the same card. Esc or X closes.',
    },
  };
}

export function formatTalkCard(npc) {
  const greeting = String(npc.greeting || `Hi, I am ${npc.displayName}.`).trim();
  return {
    npcId: npc.npcId,
    title: npc.displayName,
    body: greeting,
    footnote: npc.shortRole,
    actions: [{ id: 'continue', label: 'Continue' }, { id: 'wave', label: 'Wave' }],
  };
}

/** Human date for Evolution cards — avoid ISO strings at headset distance. */
export function friendlyDate(iso) {
  if (!iso || typeof iso !== 'string') return '';
  const d = new Date(`${iso.slice(0, 10)}T00:00:00`);
  if (Number.isNaN(d.getTime())) return iso;
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/** Stable id for a proximity card so dismiss can snooze until the visitor leaves range. */
export function approachPromptKey(prompt) {
  if (!prompt) return '';
  const id = prompt.npcId || prompt.card?.landmarkId || '';
  const kind = prompt.kind || '';
  return kind && id ? `${kind}:${id}` : '';
}

/** In-range Nearby cards stay hidden after Close until the visitor walks away, then re-approach. */
export function createApproachDismissals() {
  const dismissed = new Set();
  return {
    dismiss(prompt) {
      const key = approachPromptKey(prompt);
      if (key) dismissed.add(key);
    },
    reveal(prompt) {
      const key = approachPromptKey(prompt);
      if (key) dismissed.delete(key);
    },
    visible(prompt, nearbyPrompts = []) {
      const nearbyKeys = nearbyPrompts.map(approachPromptKey).filter(Boolean);
      for (const key of [...dismissed]) {
        if (!nearbyKeys.includes(key)) dismissed.delete(key);
      }
      if (!prompt) return null;
      return dismissed.has(approachPromptKey(prompt)) ? null : prompt;
    },
  };
}

export default { approachPromptFor, formatTalkCard, friendlyDate, approachPromptKey, createApproachDismissals };
