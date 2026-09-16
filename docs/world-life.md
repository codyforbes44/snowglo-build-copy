# A world worth returning to — Priority 6

My island is available from the main navigation and the headset grip menu. The island map remains in Places → Island map.

## Personal collections

Active residents can save 12 named outfits and favorite any landmark or community plot. These are account-owned records in D1, not browser storage. Wearing an outfit saves clothing, color, earrings and necklace through the resident API; face, body, name and hair remain unchanged. Favorite community plots display the current creation's name when available. Stale collection updates are rejected, preventing another tab's changes from being overwritten. The editor preserves its draft on errors and refreshes the authoritative collection.

## Personal furnishing and ownership

Eight designated clear spots around the commons and paths support timber benches and upholstered armchairs in three colors. Every active resident can own up to two furnishings. Owners can name, move, restyle, remove, or allow builders to edit each object. Builder access must be explicitly granted; builders cannot grant themselves further access or transfer ownership. Admins can manage all furnishings. Existing shared furniture remains community furniture.

Furniture identity, placement, ownership and permissions persist in the authoritative shared room record. Simultaneous spot claims and edits use the same D1 compare-and-swap as room interactions. Seated residents and active object transitions prevent editing/removal. Placement refuses spots occupied by live residents. Client and server use the same fixed geometry for sitting and collision. All live residents can sit; visitors are guided to join the room first. Visitors outside the live room who overlap a newly placed object are moved to a clear adjacent point. Removing furniture removes its collision and raycast meshes; stale snapshots are ignored.

## Gatherings

Residents can list gatherings at existing island places, choose a local start time and capacity of 4–8, RSVP or withdraw, and cancel their own gatherings. Organizers are included in capacity. Admins can cancel any gathering. Each event has a two-hour meeting window; upcoming listings and RSVP counts persist across sessions. Guest account IDs are not returned in public listings. Capacity and cancellation are enforced server-side under concurrent requests. Each organizer can have three upcoming gatherings, with twenty island-wide, within ninety days.

Join gathering connects to the existing live room, then moves to its meeting place. Microphone consent remains separate. RSVPs do not reserve live-room slots or create a separate room: the pilot has eight concurrent residents total, and room host restrictions still apply. Gatherings are listed inside the app; no email or external invitations are sent.

## Shared atmosphere and headset access

The current live-room host or an admin can persist daylight, sunset or blue hour for everyone. Shared changes propagate through live snapshots and the visitor's four-second refresh. Existing lighting controls remain explicitly personal previews; a later shared change applies to the visit. Object states continue through the existing shared interaction system.

The headset menu supports paged favorites, wearing saved outfits, joining RSVP'd gatherings, shared lighting for eligible hosts, and a safe return to the beach house. Furnishing opens the on-screen editor after exiting VR. Voice stays controlled separately through People & voice.

## Verification

`tests/life-api.test.mjs` runs against actual SQLite with the generated migrations and simulated D1/identity. It covers account isolation, persistence, stale writes, authentication, origin checks, builder grants, ownership, occupied seats, replay safety, concurrent claims, lighting permissions, and RSVP capacity/cancellation. `tests/life-world.test.mjs` uses actual Three.js geometry and skeletons with a mocked renderer to check all eight furnishing anchors, collision cleanup, stable meshes during permission refresh, authoritative sitting, shared-only seat guidance, stale snapshot suppression and lighting. Existing shared-room, shared-world and interaction suites remain regression gates.

This release adds one append-only schema migration for `resident_life`; shared world additions are backward-compatible optional JSON state. The avatar, furniture and audio performance qualifications from Priority 5 still apply. Physical headset and GPU acceptance are not established by these tests.
