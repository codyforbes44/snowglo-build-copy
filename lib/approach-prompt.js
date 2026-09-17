/**
 * Delight-bar approach UX: soft proximity prompt → short talk.
 * No ops chrome. Uses locked npc-* ids.
 */
export function approachPromptFor(npc) {
  return {
    npcId: npc.npcId,
    headline: npc.displayName,
    line: npc.shortRole,
    cta: 'Talk',
    greeting: npc.greeting,
    distanceMeters: 2.2,
    tone: 'calm',
  };
}

export function formatTalkCard(npc) {
  return {
    npcId: npc.npcId,
    title: npc.displayName,
    body: npc.greeting,
    footnote: npc.shortRole,
    actions: [{ id: 'continue', label: 'Continue' }, { id: 'wave', label: 'Wave' }],
  };
}

export default { approachPromptFor, formatTalkCard };
