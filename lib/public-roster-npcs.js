/**
 * Public-roster agent NPCs for Snowglo WebXR.
 * Emits SHARED-CONFIG-KEYS-v1 npc-* IDs only. No private lanes.
 */
import roster from '../content/public-roster.json';
import keys from '../content/shared-world-keys.json';

const ACCENT = {
  cyan: 0x22d3ee,
  violet: 0xa78bfa,
};

export function listPublicNpcs({ includeHold = false } = {}) {
  return (roster.residents || [])
    .filter((r) => includeHold || !r.hold)
    .map((r) => {
      const npcId = keys.npcIds?.[r.id] || `npc-${r.id}`;
      return {
        npcId,
        residentKey: r.id,
        displayName: r.displayName,
        shortRole: r.shortRole,
        greeting: r.greeting,
        accent: r.accent,
        accentHex: ACCENT[r.accent] ?? ACCENT.cyan,
        hold: !!r.hold,
        mark: 'circular-bot-head',
      };
    });
}

/**
 * Stub placer: creates approachable markers at shore alcoves.
 * Wire into scene.js after createRemoteResidents patterns.
 */
export function placePublicNpcStubs(scene, THREE, {
  origin = { x: 0, y: 0, z: 18 },
  spacing = 2.4,
} = {}) {
  const npcs = listPublicNpcs({ includeHold: false });
  const root = new THREE.Group();
  root.name = 'public-roster-npcs';
  root.userData.sharedKeysVersion = keys.version;

  npcs.forEach((npc, i) => {
    const col = i % 6;
    const row = Math.floor(i / 6);
    const mesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.35, 24, 16),
      new THREE.MeshStandardMaterial({
        color: npc.accentHex,
        emissive: npc.accentHex,
        emissiveIntensity: 0.55,
        roughness: 0.35,
        metalness: 0.2,
      }),
    );
    mesh.position.set(
      origin.x + (col - 2.5) * spacing,
      origin.y + 1.4,
      origin.z + row * spacing,
    );
    mesh.name = npc.npcId;
    mesh.userData = {
      kind: 'agent-npc',
      npcId: npc.npcId,
      displayName: npc.displayName,
      shortRole: npc.shortRole,
      greeting: npc.greeting,
      approachable: true,
    };
    root.add(mesh);
  });

  scene.add(root);
  return { root, npcs };
}

export default { listPublicNpcs, placePublicNpcStubs };
