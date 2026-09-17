/**
 * Evolution wall landmark — human milestones only (no raw logs).
 * landmarkId=evolution-wall placeId=shore (SHARED-CONFIG-KEYS-v1).
 */
import milestones from '../content/evolution-milestones.json' with { type: 'json' };
import keys from '../content/shared-world-keys.json' with { type: 'json' };
import { friendlyDate } from './approach-prompt';

export function getEvolutionWallConfig() {
  return {
    landmarkId: keys.evolutionWall.landmarkId,
    placeId: keys.evolutionWall.placeId,
    title: milestones.title,
    entries: milestones.entries,
  };
}

export function formatMilestoneCard(entries = milestones.entries) {
  const top = (entries || []).slice(0, 3);
  return {
    kind: 'evolution-milestones',
    landmarkId: keys.evolutionWall.landmarkId,
    title: milestones.title || 'How we grew',
    blurb: milestones.subtitle || 'Quiet steps — human words only.',
    entries: top.map((e) => ({
      date: e.date,
      dateLabel: friendlyDate(e.date),
      milestone: e.milestone,
      skills: e.skills,
      changed: e.changed,
    })),
    cta: 'Read',
  };
}

function makeEvolutionFace(THREE, card) {
  const canvas = document.createElement('canvas');
  canvas.width = 1024;
  canvas.height = 512;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0b0d14';
  ctx.fillRect(0, 0, 1024, 512);
  ctx.fillStyle = '#22d3ee';
  ctx.font = '600 26px Arial, sans-serif';
  ctx.fillText('HOW WE GREW', 56, 64);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 56px Georgia, serif';
  ctx.fillText((card.title || 'How we grew').slice(0, 28), 56, 132);
  (card.entries || []).slice(0, 3).forEach((e, i) => {
    const y = 210 + i * 86;
    ctx.fillStyle = '#a78bfa';
    ctx.font = '600 28px Arial, sans-serif';
    ctx.fillText(e.dateLabel || e.date || '', 56, y);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 34px Arial, sans-serif';
    ctx.fillText(String(e.milestone || '').slice(0, 40), 56, y + 40);
  });
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function placeEvolutionWallStub(scene, THREE, {
  position = { x: -12, y: 0, z: 28 },
} = {}) {
  const cfg = getEvolutionWallConfig();
  const group = new THREE.Group();
  group.name = cfg.landmarkId;
  group.position.set(position.x, position.y, position.z);
  group.userData = {
    kind: 'evolution-wall',
    landmarkId: cfg.landmarkId,
    placeId: cfg.placeId,
    visitorFacing: true,
    entries: cfg.entries,
    card: formatMilestoneCard(cfg.entries),
    approachable: true,
    approachDistance: 3.2,
  };

  const face = makeEvolutionFace(THREE, group.userData.card);
  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 2.4, 0.12),
    new THREE.MeshStandardMaterial({
      color: 0x0b0d14,
      map: face,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.16,
      roughness: 0.55,
    }),
  );
  panel.position.y = 1.4;
  panel.name = `${cfg.landmarkId}-panel`;
  group.add(panel);

  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.7, 0.35, 24),
    new THREE.MeshStandardMaterial({ color: 0x7c3aed, emissive: 0xa78bfa, emissiveIntensity: 0.22 }),
  );
  plinth.position.y = 0.18;
  group.add(plinth);

  scene.add(group);
  return { group, config: cfg };
}

export function nearestEvolutionPrompt(wallGroup, feet) {
  if (!wallGroup) return null;
  const maxDist = wallGroup.userData?.approachDistance || 3.2;
  const d = Math.hypot(wallGroup.position.x - feet.x, wallGroup.position.z - feet.z);
  if (d > maxDist) return null;
  return { kind: 'evolution-milestones', distance: d, card: wallGroup.userData.card };
}

export default { getEvolutionWallConfig, placeEvolutionWallStub, formatMilestoneCard, nearestEvolutionPrompt };
