/**
 * Evolution wall landmark — human milestones only (no raw logs).
 * landmarkId=evolution-wall placeId=shore (SHARED-CONFIG-KEYS-v1).
 */
import milestones from '../content/evolution-milestones.json';
import keys from '../content/shared-world-keys.json';

export function getEvolutionWallConfig() {
  return {
    landmarkId: keys.evolutionWall.landmarkId,
    placeId: keys.evolutionWall.placeId,
    title: milestones.title,
    entries: milestones.entries,
  };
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
  };

  const panel = new THREE.Mesh(
    new THREE.BoxGeometry(4.2, 2.4, 0.12),
    new THREE.MeshStandardMaterial({
      color: 0x0b0d14,
      emissive: 0x22d3ee,
      emissiveIntensity: 0.15,
      roughness: 0.5,
    }),
  );
  panel.position.y = 1.4;
  panel.name = `${cfg.landmarkId}-panel`;
  group.add(panel);

  const plinth = new THREE.Mesh(
    new THREE.CylinderGeometry(0.55, 0.7, 0.35, 24),
    new THREE.MeshStandardMaterial({ color: 0x7c3aed, emissive: 0xa78bfa, emissiveIntensity: 0.25 }),
  );
  plinth.position.y = 0.18;
  group.add(plinth);

  scene.add(group);
  return { group, config: cfg };
}

export default { getEvolutionWallConfig, placeEvolutionWallStub };
