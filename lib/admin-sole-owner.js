/**
 * Sole-owner admin gate — codyforbes@gmail.com only (SHARED-CONFIG-KEYS-v1).
 */
import keys from '../content/shared-world-keys.json' with { type: 'json' };

export const SOLE_OWNER_EMAIL = keys.adminDoor.soleOwnerEmail;
export const ADMIN_LANDMARK_ID = keys.adminDoor.landmarkId;
export const ADMIN_PLACE_ID = keys.adminDoor.placeId;

export function isSoleOwner(email) {
  if (!email || typeof email !== 'string') return false;
  return email.trim().toLowerCase() === SOLE_OWNER_EMAIL.toLowerCase();
}

export function assertSoleOwner(email) {
  if (!isSoleOwner(email)) {
    const err = new Error('Admin access is limited to the sole owner.');
    err.status = 403;
    throw err;
  }
  return true;
}

/** Visitor UI must never surface kill switches, vaults, phone maps, or private lanes. */
export const VISITOR_UI_BLOCKLIST = [
  'kill-switch',
  'halt',
  'freeze',
  'vault',
  'phone-map',
  'private-lane',
  'proceedings',
  'jessica',
];

export function scrubVisitorNav(items = []) {
  return items.filter((item) => {
    const hay = `${item?.id || ''} ${item?.href || ''} ${item?.label || ''}`.toLowerCase();
    return !VISITOR_UI_BLOCKLIST.some((b) => hay.includes(b)) && item?.id !== 'admin' && item?.href !== '/admin';
  });
}

export default {
  SOLE_OWNER_EMAIL,
  ADMIN_LANDMARK_ID,
  ADMIN_PLACE_ID,
  isSoleOwner,
  assertSoleOwner,
  scrubVisitorNav,
};
