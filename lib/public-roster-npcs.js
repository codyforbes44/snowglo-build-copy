/**
 * Public-roster agent NPCs — spatial presence at house, commons, and shore.
 * Locked npc-* IDs only (SHARED-CONFIG-KEYS-v1). No private lanes. Meta HOLD omitted.
 */
import roster from '../content/public-roster.json' with { type: 'json' };
import keys from '../content/shared-world-keys.json' with { type: 'json' };
import { approachPromptFor, formatTalkCard } from './approach-prompt.js';
import { presenceLodBands } from './quest-quality.js';

const ACCENT = {
  cyan: 0x22d3ee,
  violet: 0xa78bfa,
};

/** Welcome / commons / waterfront clusters — published placeIds only.
 * Developer is ops-only: never in the visitor house cluster (homepage spawn). */
export const NPC_PRESENCE_CLUSTERS = {
  house: ['orchestra', 'horizon', 'lovable'],
  commons: ['3bi', 'sixvox', 'twilio', 'elevenlabs', 'github', 'zapier'],
  shore: [
    'trade-desk',
    'l1-markets',
    'finance',
    'health',
    'zephel',
    'ai-studio',
    'supabase',
    'google-cloud',
    'stripe',
    'vercel',
    'sentry',
  ],
};

const CLUSTER_LAYOUT = {
  house: { placeId: 'house', x: 10.2, z: -8.4, radius: 3.2, startAngle: -0.95, endAngle: 0.95 },
  commons: { placeId: 'commons', x: 0, z: 16.6, radius: 5.2, startAngle: 2.45, endAngle: 3.95 },
  shore: { placeId: 'shore', x: -26.5, z: -16.2, radius: 6.4, startAngle: -1.05, endAngle: 1.05 },
};

export function listPublicNpcs({ includeHold = false, includeOps = false } = {}) {
  const excluded = new Set(roster.excluded_ids || []);
  return (roster.residents || [])
    .filter((r) => !excluded.has(r.id))
    .filter((r) => includeHold || !r.hold)
    .filter((r) => includeOps || !r.opsOnly)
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
        opsOnly: !!r.opsOnly,
        mark: 'circular-bot-head',
      };
    });
}

export function isOpsOnlyNpc(npc) {
  const key = npc?.residentKey || npc?.npcId || npc?.userData?.residentKey || npc?.userData?.npcId || '';
  return key === 'developer' || key === 'npc-developer' || !!npc?.opsOnly || !!npc?.userData?.opsOnly;
}

export function npcPresencePlan(npcs = listPublicNpcs()) {
  const used = new Set();
  const placed = [];
  for (const [cluster, ids] of Object.entries(NPC_PRESENCE_CLUSTERS)) {
    const layout = CLUSTER_LAYOUT[cluster];
    const members = ids
      .map((id) => npcs.find((n) => n.residentKey === id))
      .filter(Boolean);
    members.forEach((npc, i) => {
      used.add(npc.residentKey);
      const n = Math.max(members.length, 1);
      const t = n === 1 ? 0.5 : i / (n - 1);
      const angle = layout.startAngle + (layout.endAngle - layout.startAngle) * t;
      placed.push({
        ...npc,
        placeId: layout.placeId,
        cluster,
        x: layout.x + Math.sin(angle) * layout.radius,
        z: layout.z + Math.cos(angle) * layout.radius,
        y: 0,
      });
    });
  }
  const leftovers = npcs.filter((n) => !used.has(n.residentKey) && !n.hold);
  leftovers.forEach((npc, i) => {
    const layout = CLUSTER_LAYOUT.shore;
    const t = (i + 1) / (leftovers.length + 1);
    const angle = layout.startAngle + (layout.endAngle - layout.startAngle) * t;
    placed.push({
      ...npc,
      placeId: layout.placeId,
      cluster: 'shore',
      x: layout.x + Math.sin(angle) * (layout.radius + 1.4),
      z: layout.z + Math.cos(angle) * (layout.radius + 1.4),
      y: 0,
    });
  });
  return placed;
}

function makeNameplate(THREE, name, role, accentHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 160;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 640, 160);
  ctx.fillStyle = 'rgba(5,6,10,0.82)';
  ctx.beginPath();
  ctx.roundRect?.(18, 18, 604, 124, 36) || ctx.rect(18, 18, 604, 124);
  ctx.fill();
  const hex = '#' + (accentHex >>> 0).toString(16).padStart(6, '0');
  ctx.strokeStyle = hex;
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '700 40px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(name).slice(0, 22), 320, 64);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '500 22px Arial, sans-serif';
  ctx.fillText(String(role || 'Agent').slice(0, 36), 320, 108);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.55, 0.39, 1);
  sprite.name = 'npc-nameplate';
  return sprite;
}

function sharedGeo(THREE, cache, key, factory) {
  if (!cache[key]) cache[key] = factory();
  return cache[key];
}

function makeAgentPresence(THREE, cache, accentHex) {
  const group = new THREE.Group();
  group.name = 'circular-bot-mark';

  const bodyMat = new THREE.MeshStandardMaterial({
    color: 0x12141c,
    emissive: accentHex,
    emissiveIntensity: 0.18,
    roughness: 0.42,
    metalness: 0.28,
  });
  const headMat = new THREE.MeshStandardMaterial({
    color: 0x0b0d14,
    emissive: accentHex,
    emissiveIntensity: 0.38,
    roughness: 0.32,
    metalness: 0.4,
  });
  const ringMat = new THREE.MeshStandardMaterial({
    color: accentHex,
    emissive: accentHex,
    emissiveIntensity: 0.85,
    roughness: 0.28,
    metalness: 0.45,
  });

  const body = new THREE.Mesh(
    sharedGeo(THREE, cache, 'body', () => new THREE.CapsuleGeometry(0.2, 0.62, 6, 12)),
    bodyMat,
  );
  body.position.y = 0.86;
  body.castShadow = false;
  body.name = 'npc-body';

  const head = new THREE.Mesh(
    sharedGeo(THREE, cache, 'head', () => new THREE.SphereGeometry(0.17, 16, 12)),
    headMat,
  );
  head.position.y = 1.42;
  head.name = 'npc-head';

  const ring = new THREE.Mesh(
    sharedGeo(THREE, cache, 'ring', () => new THREE.TorusGeometry(0.26, 0.03, 10, 28)),
    ringMat,
  );
  ring.position.y = 1.42;
  ring.rotation.x = Math.PI / 2;
  ring.name = 'npc-ring';

  const glow = new THREE.Mesh(
    sharedGeo(THREE, cache, 'glow', () => new THREE.CircleGeometry(0.58, 28)),
    new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.2,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.03;
  glow.name = 'npc-glow';

  const near = new THREE.Group();
  near.name = 'npc-lod-near';
  near.add(body);
  const mid = new THREE.Group();
  mid.name = 'npc-lod-mid';
  mid.add(head, ring);
  group.add(glow, near, mid);
  group.userData.lodNear = near;
  group.userData.lodMid = mid;
  group.userData.lodFar = glow;
  return group;
}

/** Place residents at house, commons, and shore — not a 2D grid. */
export function placePublicNpcStubs(scene, THREE) {
  const npcs = npcPresencePlan(listPublicNpcs({ includeHold: false }));
  const root = new THREE.Group();
  root.name = 'public-roster-npcs';
  root.userData.sharedKeysVersion = keys.version;
  const geoCache = {};

  npcs.forEach((npc) => {
    const mark = makeAgentPresence(THREE, geoCache, npc.accentHex);
    mark.position.set(npc.x, npc.y + 0.02, npc.z);
    mark.name = npc.npcId;
    mark.userData = {
      ...mark.userData,
      kind: 'agent-npc',
      npcId: npc.npcId,
      residentKey: npc.residentKey,
      placeId: npc.placeId,
      cluster: npc.cluster,
      displayName: npc.displayName,
      shortRole: npc.shortRole,
      greeting: npc.greeting,
      approachable: true,
      approach: approachPromptFor(npc),
      talk: formatTalkCard(npc),
    };
    const plate = makeNameplate(THREE, npc.displayName, npc.shortRole, npc.accentHex);
    plate.position.set(0, 1.82, 0);
    mark.userData.lodPlate = plate;
    mark.add(plate);
    mark.traverse((o) => {
      o.userData.kind = 'agent-npc';
      o.userData.npcId = npc.npcId;
      if (o !== mark) o.userData.approachable = true;
    });
    root.add(mark);
  });

  scene.add(root);
  return { root, npcs, marks: root.children };
}

export function updateNpcLod(marks, feet, detail = 'balanced', inXR = false) {
  const bands = presenceLodBands(detail, inXR);
  for (const mark of marks || []) {
    if (mark.userData?.kind !== 'agent-npc') continue;
    const d = Math.hypot(mark.position.x - feet.x, mark.position.z - feet.z);
    const near = mark.userData.lodNear;
    const mid = mark.userData.lodMid;
    const plate = mark.userData.lodPlate;
    if (near) near.visible = d < bands.near;
    if (mid) mid.visible = d < bands.mid;
    if (plate) plate.visible = d < bands.far;
    mark.visible = d < bands.far + 8;
  }
}

export function nearestNpcPrompt(marks, feet, maxDist = 2.2, { includeOps = false } = {}) {
  let best = null;
  let bestD = maxDist;
  for (const mark of marks || []) {
    if (mark.userData?.kind !== 'agent-npc') continue;
    if (!includeOps && isOpsOnlyNpc(mark)) continue;
    const d = Math.hypot(mark.position.x - feet.x, mark.position.z - feet.z);
    if (d < bestD) {
      bestD = d;
      best = npcPromptFromMark(mark, d);
    }
  }
  return best;
}

export function npcFromObject(object) {
  for (let p = object; p; p = p.parent) {
    if (p.userData?.kind === 'agent-npc' && p.userData.approach && p.userData.talk) return p;
  }
  return null;
}

export function npcPromptFromMark(mark, distance = 0) {
  if (!mark?.userData?.approach) return null;
  return {
    kind: 'npc-talk',
    distance,
    prompt: mark.userData.approach,
    talk: mark.userData.talk,
    npcId: mark.userData.npcId,
    placeId: mark.userData.placeId,
  };
}

export default {
  listPublicNpcs,
  npcPresencePlan,
  NPC_PRESENCE_CLUSTERS,
  placePublicNpcStubs,
  updateNpcLod,
  nearestNpcPrompt,
  npcFromObject,
  npcPromptFromMark,
  isOpsOnlyNpc,
};
