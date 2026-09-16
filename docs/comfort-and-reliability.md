# Priority 1 — Comfortable, reliable presence

Implemented September 16, 2026.

## Visitor experience

- Open **Comfort & environment** from the settings button or the exploration hint.
- Choose smooth walking or teleport independently for the screen and a headset. Headsets default to teleport and 30-degree snap turns. Smooth turning and 45-degree snap turns are available.
- Teleport selects a visible ground destination first. Confirm with **Move here**, E, or the controller. Invalid surfaces, water, furniture, distant targets, blocked routes, and destinations without body clearance are rejected. Confirmation rechecks the destination.
- Set walking speed, a movement vignette, and reduced environmental motion. Preferences survive reloads on the same device; blocked or malformed browser storage falls back safely.
- Use the resident's eye height or choose a custom height. Interaction distance is adjustable from 1.5 to 4 metres. These values drive the actual camera and seat reach checks.
- A headset menu appears on entry. Point a controller at a button and trigger to use it. Squeeze a grip to close/reopen and reposition the menu. It includes movement, turning, height calibration, reach, physical seated/standing posture, contextual sit/stand/teleport, safe starting point, and Exit VR.
- Floor-tracked standing VR preserves physical eye height. Seated play, custom height, and devices without floor tracking use explicit calibration. Room-scale head offsets are accounted for when spawning, turning, teleporting, and using seats. Snap turns pivot around the actual head position.
- First-person, rear, front, and side screen views remain available for created residents. Entering VR uses the tracked first-person view; leaving VR restores the previous screen camera selection.

## Performance and recovery

Automatic graphics samples actual frame intervals against 60 fps on screen and the session refresh rate in VR (72 fps fallback). It adjusts pixel density on screen, headset foveation, shadows, and water reflection frequency. A cooldown avoids rapid changes; sustained smooth performance permits a cautious increase. Manual graphics choices remain fixed. The target is a measurement goal, not a guaranteed frame rate.

Input and queued transitions stop on tracking loss, backgrounding, opening a modal, or graphics loss. Headset sticks must return to neutral before movement can resume after an interruption. Tracking recovery shows an in-world prompt. Graphics loss exits VR where possible and exposes reload/lighter-graphics recovery. The comfort panel remains accessible when WebGL cannot start.

## Completed checks

`node tests/comfort.test.mjs` checks preference persistence and invalid/blocked storage, calibration bounds, frame-rate hysteresis, headset refresh targets, inactive recovery windows, and teleport surface/range/clearance/path rules.

`node tests/interactions.test.mjs` uses actual Three.js scene geometry, raycasting, avatar skeletons, and animation data. Only GPU drawing, browser surfaces, and the WebXR runtime are simulated. It checks visitor/resident seating across all 24 registered seats, eye/hip alignment, standing recovery, wall/reach checks, camera presets and orbit, drag/pinch cancellation, touch ground selection, confirmation revalidation, pause cancellation, manual/automatic graphics, controller menu rays, head-offset snap turns, held-stick recovery, seated calibration, VR sit/stand/teleport, visibility changes, denied session requests, floor-space fallback, graphics loss, and session cleanup.

Browser checks exercised the real comfort panel, movement selection, keyboard-operated height/reach sliders, graphics selection, reload persistence, reset, and panel/recovery styling. TypeScript validation passed.

## Hardware validation still required

The available browser cannot create a WebGL context, and no physical headset or touch device is attached. Automated geometry/XR checks do not establish visual rendering quality, controller ergonomics, perceived comfort, stereo rendering, or sustained GPU performance. These are not claimed as passed.

Use a WebXR-capable headset with two tracked controllers for the final device check. Record its model, browser version, refresh rate, and graphics setting. Run this acceptance journey on desktop, touch, and the headset:

1. Enter as a first-time visitor. Find the movement controls without assistance.
2. Choose a destination, cancel it, choose another, and confirm. Try walls, water, furniture, and a blocked route.
3. Use smooth movement and both turning choices. Check collision behavior, visual clarity, and comfort over at least ten minutes.
4. Create/load a resident; check first/rear/front/side views on screen, then return to first person.
5. Sit and stand at the house, commons, waterfront, and community-created seating. Check eye height and clear standing space.
6. In VR, calibrate while physically standing and seated. Turn after moving within the tracked space; verify the head does not orbit or jump.
7. Interrupt tracking, background the app, disconnect a controller, and return with a stick held. Movement must remain paused until neutral/fresh input.
8. Use the in-headset safe starting point and Exit VR. Confirm the screen camera returns to its previous view and preferences survive reload.

Priority 1 implementation is complete; physical-device acceptance remains open.
