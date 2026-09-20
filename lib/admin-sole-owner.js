/**
 * Visitor-nav utilities for the island.
 *
 * Owner identity is NOT decided here anymore: the single source of truth is
 * `lib/admin-owner.ts`, which identifies the site owner by stable user ID
 * (the `site_owner` D1 table), never by email. The old `soleOwnerEmail` key
 * was removed from content/shared-world-keys.json.
 */
import keys from '../content/shared-world-keys.json' with { type: 'json' };

export const ADMIN_LANDMARK_ID = keys.adminDoor.landmarkId;
export const ADMIN_PLACE_ID = keys.adminDoor.placeId;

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
  ADMIN_LANDMARK_ID,
  ADMIN_PLACE_ID,
  VISITOR_UI_BLOCKLIST,
  scrubVisitorNav,
};
