# Priority 3: Objects that behave naturally

The beach house now supports a complete visit: select a door, open it, switch on a reading lamp, slide a kitchen drawer, pick up a cup, put it on a vacant coaster, sit, recline, sit upright, and stand. These actions work for the temporary visitor body and a saved resident.

## Interaction contract

- Tap or point and trigger to select an object. The same contextual action appears on screen and in the headset. E uses the current selection; a second trigger on the selected object also uses it.
- Selection does not move the visitor or change the object. A selected object has a visible outline, state, action, and specific explanation when unavailable.
- Seats use the visitor's calibrated reach. Small objects use a closer 1.1 m reach, capped by the user's setting. Body IK remains bounded by actual arm length.
- A gold floor ring identifies a clear approach position. Move closer is explicit, uses smooth movement or teleport according to the active device's preference, and rechecks clearance. Manual movement, dragging, Escape, Stop here, a dialog, tracking loss, or travel cancels guided movement.
- Transparent cup hit volumes make the small open handles selectable on touch screens and with controller rays. The held prop and the visitor's own body do not block world picking.
- Nearby objects remain usable while seated. A separate Stand up action remains available. Movement input always leaves the seat before moving.

## Object behavior

| Object | Behavior | Unavailable states |
| --- | --- | --- |
| Garden door | Hinged movement, moving collision envelope, full sweep reserved during animation | Out of reach, obstructed view, visitor in swing, already moving |
| Reading lamp | Physical switch target, warm point light, emissive bulb and shade | Out of reach, obstructed view, already moving |
| Kitchen drawer | Hollow drawer on an open cabinet shell; moving collision envelope | Out of reach, obstructed view, visitor in sliding space, already moving |
| Living room / deck cups | Hollow ceramic body and handle; animated pickup; actual hand attachment and controller rotation; animated placement on vacant coasters | Body unavailable, hand already holding another cup, no empty coaster, coaster out of reach or behind an obstruction |
| Ocean loungers | Upright seating at the front edge; hips move back, legs lift onto the cushion, body and camera settle back, backrest reclines; reversible upright and stand actions | No clear standing exit, busy posture transition, other seat selected while already seated |

Physical actions use damped reaches, eased motion, and the existing seated body. Reduced motion completes the object/posture change immediately. Cup handles remain at the actual hand rather than attaching to a floating UI icon. Body visibility does not change interaction access.

## Feedback and recovery

Object sounds are synthesized locally with Web Audio: spatial wood movement, soft switch/latch clicks, fabric, and ceramic resonance. They initialize only on a user gesture. Object volume and mute are separate from ocean ambience. Errors or missing audio capability never block an action.

Selection and completion send short, gentle pulses to the originating XR controller. Both `hapticActuators[].pulse` and `vibrationActuator.playEffect` are supported when available. Rejections are handled. Vibration is optional and stored with the user's device comfort preferences.

Dialog opening, travel, loss of tracking, visibility loss, and disposal cancel unfinished changes back to their last stable state. Recline cancellation also restores the virtual viewpoint. A carried cup returns to a vacant coaster on landmark travel or world disposal. No cup is silently discarded or duplicated.

## State boundary for Priority 4

Object changes currently belong to one visit and reset on reload. They are not advertised as synchronized between visitors. Existing account roles and persistent community creations are unchanged.

The object registry exposes stable IDs, an integer revision, explicit commands, a busy reservation, and a holder. Commands reject stale revisions, incompatible state, duplicate starts, another holder, and occupied placement slots. A single visitor carries one cup. Animations commit state only on completion; cancellation restores the previous stable state.

For live shared rooms, move command authority to the room service rather than trusting client transforms. The service should:

1. Validate actor membership, room, revision, reach, obstacle clearance, seat occupancy, and destination occupancy atomically.
2. Lease exclusive use for doors, drawers, seats, and carried props; renew active holds, expire disconnected actors, and place abandoned props on a reserved clear surface.
3. Broadcast authoritative state, holder, revision, and animation start time. Other clients interpolate the accepted change, and correct or roll back rejected local predictions.
4. Make commands idempotent with actor command IDs. A reconnect fetches the room snapshot before replaying any pending command.
5. Keep lamps and door/drawer positions room-shared, cup ownership exclusive, and camera, comfort, sound, and UI selection private to each visitor.

No extra authentication, database migration, socket transport, or secret is introduced in this priority.

## Verification

`tests/natural-objects.test.mjs` exercises real Three.js geometry, raycasting, skeletons, object transforms, collision bounds, controller rays, and simulated XR poses. It covers visitor/resident continuity, all actions, duplicate/stale requests, obstruction and reach states, cup attachment/placement, full-hand rejection, smooth and teleport approach, cancellation, body/camera continuity when standing from reclined, tracking interruption, and supported/unsupported haptic APIs.

The existing interaction, comfort, and body suites continue to check the prior camera, movement, seating, auth-adjacent UI continuity, customization, and headset lifecycle behavior. Type checking and the production build are release gates.

The fixture substitutes GPU drawing, texture decoding, audio output, and physical XR hardware. A physical headset/browser pass is still needed to judge rendered lighting, perceived reach, sound character, controller vibration strength, and comfort. Recommended acceptance: complete the door → lamp → drawer → cup → lounger → stand journey on desktop, touch, and target headset, then repeat with reduced motion and feedback disabled.
