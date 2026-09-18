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
      xr: 'Point and trigger to Talk. Trigger Wave when you are ready.',
      touch: 'Tap Talk or Wave. No sign-in needed.',
      desktop: 'Click Talk or press E. Wave from the same card.',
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

export default { approachPromptFor, formatTalkCard, friendlyDate };
