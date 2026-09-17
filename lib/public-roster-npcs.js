/**
 * Public-roster agent NPCs — circular bot marks + nameplates along shore.
 * Locked npc-* IDs only (SHARED-CONFIG-KEYS-v1). No private lanes.
 */
import roster from '../content/public-roster.json' with { type: 'json' };
import keys from '../content/shared-world-keys.json' with { type: 'json' };
import { approachPromptFor, formatTalkCard } from './approach-prompt';

const ACCENT = {
  cyan: 0x22d3ee,
  violet: 0xa78bfa,
};

export function listPublicNpcs({ includeHold = false } = {}) {
  const excluded = new Set(roster.excluded_ids || []);
  return (roster.residents || [])
    .filter((r) => !excluded.has(r.id))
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

function makeNameplate(THREE, text, accentHex) {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, 512, 128);
  ctx.fillStyle = 'rgba(5,6,10,0.72)';
  ctx.beginPath();
  ctx.roundRect?.(16, 24, 480, 80, 40) || ctx.rect(16, 24, 480, 80);
  ctx.fill();
  const hex = '#' + (accentHex >>> 0).toString(16).padStart(6, '0');
  ctx.strokeStyle = hex;
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 36px Arial, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.slice(0, 28), 256, 64);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(1.35, 0.34, 1);
  return sprite;
}

function makeCircularBotMark(THREE, accentHex) {
  const group = new THREE.Group();
  group.name = 'circular-bot-mark';
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.38, 0.045, 12, 48),
    new THREE.MeshStandardMaterial({
      color: accentHex,
      emissive: accentHex,
      emissiveIntensity: 0.75,
      roughness: 0.3,
      metalness: 0.35,
    }),
  );
  ring.rotation.x = Math.PI / 2;
  const face = new THREE.Mesh(
    new THREE.CircleGeometry(0.32, 40),
    new THREE.MeshStandardMaterial({
      color: 0x0b0d14,
      emissive: accentHex,
      emissiveIntensity: 0.22,
      roughness: 0.45,
      side: THREE.DoubleSide,
    }),
  );
  face.rotation.x = -Math.PI / 2;
  face.position.y = 0.02;
  // soft glow disc
  const glow = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 40),
    new THREE.MeshBasicMaterial({
      color: accentHex,
      transparent: true,
      opacity: 0.18,
      side: THREE.DoubleSide,
      depthWrite: false,
    }),
  );
  glow.rotation.x = -Math.PI / 2;
  glow.position.y = 0.01;
  group.add(glow, ring, face);
  return group;
}

/** Place residents along a calm shore arc — not a grid. */
export function placePublicNpcStubs(scene, THREE, {
  shore = { x: 8, y: 0, z: -14 },
  radius = 11,
  startAngle = -0.85,
  endAngle = 0.85,
} = {}) {
  const npcs = listPublicNpcs({ includeHold: false });
  const root = new THREE.Group();
  root.name = 'public-roster-npcs';
  root.userData.sharedKeysVersion = keys.version;

  const n = Math.max(npcs.length, 1);
  npcs.forEach((npc, i) => {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const angle = startAngle + (endAngle - startAngle) * t;
    const x = shore.x + Math.sin(angle) * radius;
    const z = shore.z + Math.cos(angle) * radius;
    const mark = makeCircularBotMark(THREE, npc.accentHex);
    mark.position.set(x, shore.y + 1.15, z);
    mark.name = npc.npcId;
    mark.userData = {
      kind: 'agent-npc',
      npcId: npc.npcId,
      displayName: npc.displayName,
      shortRole: npc.shortRole,
      greeting: npc.greeting,
      approachable: true,
      approach: approachPromptFor(npc),
      talk: formatTalkCard(npc),
    };
    const plate = makeNameplate(THREE, npc.displayName, npc.accentHex);
    plate.position.set(0, 0.72, 0);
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

export function nearestNpcPrompt(marks, feet, maxDist = 2.2) {
  let best = null;
  let bestD = maxDist;
  for (const mark of marks || []) {
    if (mark.userData?.kind !== 'agent-npc') continue;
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
  };
}

export default { listPublicNpcs, placePublicNpcStubs, nearestNpcPrompt, npcFromObject, npcPromptFromMark };
