# Snowglo shared beach house

Priority 4 adds one opt-in live room for up to eight approved residents. Anonymous visitors retain solo exploration. The People panel joins the room, starts with microphone off, and offers local mute, reciprocal block, silence-all, a 0–2 metre personal-space radius, explicit leave, and reconnect. The controller grip menu exposes People & voice, microphone, resident selection, mute, block, space, leave, wave, and host actions.

## Consistency and recovery

D1 is authoritative. The room record has a monotonically increasing revision. Every mutation uses a compare-and-swap conditioned on both the room revision and the authenticated member's active access revision. Contending mutations retry from current database state; an object command validates its expected object revision, reach, obstructions, occupancy, and action before committing. Commands have IDs so a retry after a lost response cannot repeat an action. Mute/block/space preferences are saved in the same transaction as the room change.

A seat or cup has one holder. Doors, lamps, drawers, and lounger angles share this state. The rendered geometry is reconciled from accepted snapshots, so a canceled local animation cannot roll back an accepted shared action. Dynamic community seats and their platform heights/collisions are included. `lib/shared-geometry.json` records permanent scene coordinates, with tests checking them against the actual environment.

Presence heartbeats run approximately once per second. A peer is marked reconnecting after six seconds without a heartbeat. A 45-second lease keeps a brief interruption from losing the resident's seat. Reload preserves the browser session and can resume that lease. Explicit leave releases held objects; expiration/removal also returns cups to a coaster, releases seating, and transfers the room host. Expiry is reconciled on the next room mutation. Only one live browser session per account is allowed; Reconnect here explicitly takes over. Resume tokens remain private; peers receive a separate connection generation ID to reject old signaling.

## Voice and motion

A WebRTC mesh uses at most seven peer connections per resident. The reliable HTTP room snapshot provides a fallback; an unordered data channel sends pose, head direction, wave state, and tracked controller hands at 15 Hz. Other bodies interpolate movement, animate seated/reclined posture, reach for shared objects, and carry cups in the corresponding hand. Received audio analyser levels drive speaking labels and the jaw bone. This is amplitude-driven lip motion, not phoneme recognition.

Audio uses HRTF panning and a smooth falloff from two to twelve metres. Inside personal space, avatars are hidden and audio is silenced in both directions. Local mute and deafen affect listening. Block removes reciprocal presence and tears down the peer connection; the signaling endpoint enforces the same block. Host mute forces the local microphone off and receivers silence that resident. Unmuting never obtains microphone permission or starts capture on someone else's behalf. Hidden pages, lost room connectivity, and returning from an away state leave the microphone off until the resident explicitly enables it. Audio is not recorded or stored by the app.

The first arrival is room host. Site owners and administrators can also moderate. Hosts can lock/unlock, mute participants, remove/admit, and transfer host. A regular host cannot remove or mute site administrators or the owner. Membership revocation is checked again during mutations and removes the revoked resident from subsequent snapshots.

## Relay configuration and remaining pilot validation

Without relay credentials the app uses Cloudflare's public STUN endpoint and clearly reports direct voice. Direct peer connections do not work on every network. Reliable voice across restrictive networks requires a TURN relay. The authenticated `/api/room/voice` endpoint supports short-lived Cloudflare Realtime TURN credentials using these server-only Sites runtime secrets:

- `SNOWGLO_TURN_KEY_ID`
- `SNOWGLO_TURN_API_TOKEN`

The long-term key is never sent to browsers. Credentials are refreshed before expiry, and users can explicitly reconnect voice. The existing `SNOWGLO_OWNER_EMAIL` secret must be preserved when configuring these values. Relay credentials were not available in the current Site configuration, so relay-backed operation has not been enabled or represented as tested.

Primary references: [WebRTC TURN guidance](https://webrtc.org/getting-started/turn-server), [Cloudflare TURN credential API](https://developers.cloudflare.com/realtime/turn/generate-credentials/).

Automated checks cover an actual SQLite database with eight concurrent seat/cup contenders, capacity and duplicate sessions, replay, leases, block signaling, host boundaries, CSRF, and membership revocation. Geometry tests instantiate the actual GLB skeleton and seven remote avatars, check seating/light updates and audio-driven jaw movement, and verify personal-space hiding. Transport tests simulate WebRTC/audio devices to check microphone permission races, mute/deafen/block, outgoing track gating, denied capture, and cleanup. HTTP lifecycle tests cover network loss, retry with the same command ID, heartbeat ownership, reload leases, and explicit leave. Existing movement, comfort, body, object and account regression suites remain required.

A real 4–8 person pilot remains necessary on desktop, mobile and physical headsets across separate networks. Confirm relay candidates, intelligible overlapping speech without echo, frame timing, controller tracking and hand gestures, simultaneous object use, and Wi-Fi interruption/rejoin. These hardware/network qualities cannot be established by the simulated device tests. This bounded mesh and approximately one-second authoritative snapshot interval are intended for the eight-resident pilot, not large public crowds.
