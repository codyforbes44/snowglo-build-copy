# Priority 2 — A believable body

Implemented September 16, 2026.

## Experience

Visitors receive a temporary body while exploring. Creating or editing a resident reconfigures that same model and preserves the current viewpoint. No guest identity or appearance is saved by this temporary-body path.

First person now renders the resident's torso, arms, hands, clothing, and lower body. The head surfaces, eyes, and hair are hidden from the first-person camera to prevent looking through the face. External views restore the complete model. **Comfort & environment → Look at my body** points the screen camera downward; **Show my body** is a device-local comfort preference. Body loading has an explicit retry action.

The skeleton follows a coordinated movement system:

- Feet alternate between a fixed stance position and a lifted step. Landing positions adapt to direction and speed, respect ground height, and stay within walkable space. Acceleration can retime a step already in progress. Abrupt travel resets the stance.
- Leg and arm joints solve toward their targets within their actual lengths. Calculations account for customized height and build. The pelvis adjusts to keep grounded feet reachable; idle motion and footfall do not bob the screen camera.
- The body turns with movement and follows headset orientation with a small natural lag. Head and eyes look toward selected objects or the user's viewing direction. Breathing, posture shifts, and blinking respect reduced motion and the resident's natural-motion setting.
- Selecting an object brings a hand toward it. Reach is bounded by the arm's actual length; a distant target does not stretch the model. Hands settle beside the body or onto the lap when no target is active.
- Sit and stand actions ease the body and eye height through the transition, with joint bending, a slight forward lean, and a changing skirt drape. Actions cannot queue during the transition. Interruption restores the previous stable position; changed destinations are rechecked. Reduced motion switches posture immediately.
- In VR, left and right hands follow valid controller grip poses, with arm bending and grip-driven finger curl. Missing controller poses blend back toward relaxed hands. The head remains tracked during seating; tracking loss cancels an unfinished posture transition.

The VR body is estimated from head and controller poses. It is not full-body tracking or optical finger tracking. Existing appearance assets, account access, roles, shared creations, and saved resident data are preserved.

## Verification

`tests/body-motion.test.mjs` checks real avatar geometry and skeletons at three height/build combinations: first-person head removal and full-view restoration, planted-foot stability, faster-step retiming, teleport reset, contact with reachable hand targets, arm-length limits, intentional gaze, temporary-to-created body continuity, looking down at visible geometry, body visibility preference, animated seated and standing camera/joint positions, safe interruption, reduced-motion behavior, and animated headset seating/tracking recovery.

`tests/interactions.test.mjs` retains the existing visitor/resident seating, camera, touch, collision, comfort, and XR lifecycle checks. It now also verifies that actual resident wrist positions follow simulated left/right controller grip poses. The shared fixture retains real Three.js geometry, raycasting, skeletons, and animation data while substituting the browser surfaces, WebXR runtime, image decoding, and GPU drawing.

`tests/comfort.test.mjs` retains the preference-storage, performance governor, and teleport-rule checks. TypeScript validation and the production build are required before publication.

## Remaining device acceptance

GPU rendering and a physical headset/touch device were not available for this work. The checks establish geometry and interaction behavior, not visual fidelity, stereo comfort, measured device performance, or controller ergonomics.

On the target devices, confirm:

1. Look down before and after creating a resident. Check neck/chest occlusion, hands, legs, and clothing at all view angles.
2. Walk forward, backward, sideways, and around corners at different speeds. Check foot contacts and turns on sand, steps, decking, and platform edges.
3. Select nearby furniture, then sit and stand. Inspect hands, eye height, hip contact, feet, and clothing from first-person and external views.
4. In VR, move each controller, squeeze its grip, crouch, and move within the tracked area. Verify comfortable arm orientation and body alignment.
5. Interrupt tracking during sitting or standing, restore it, and repeat the action. Test controller disconnection, hidden-body preference, reduced motion, and exiting VR.

Priority 2 implementation is complete; physical-device visual acceptance remains open.
