# Resident viewpoint and seating

The visiting resident starts in first person, using the same eye-height calculation as the default avatar. Creating or editing an avatar updates eye height to match its stature without changing the user's perspective. Third person is an explicit choice; saving and waving preserve it. Opening the island map preserves the resident viewpoint and seated location. Island overview remains an explicitly selected camera mode.

Tap any tagged seat to highlight it and show its action. Selecting a seat releases mouse look so its buttons can be used. Object actions pause while a dialog or drawer is open. The 15 permanent seats include the living-room sofa and chaise, kitchen stools, ocean loungers, commons benches, and waterfront bench. Saved pavilions, gardens, and fire circles register their own seating; temporary construction previews do not. Furniture backs, cushions, and supports belong to their seating object.

Sitting requires a nearby seat (within 3.4 metres), a clear line of sight, and a safe exit. The user's viewpoint lowers to seated eye level. A created avatar bends its legs and the gown drapes over its lap. Standing restores normal posture and moves onto a collision-checked standing position. Kitchen stools use an exit away from the counter. Seated looking is bounded to a comfortable angle; the avatar's body stays aligned to the seat. Changing location or entering overview clears seating state.

Drag gestures, multi-touch gestures, cancellations, and long presses cannot select seats. E selects the seat under the view centre, then confirms sitting; E, movement input, or Stand up exits the seat. In a headset, point and trigger once to select, again to sit, and trigger while seated to stand. Seating is a local visitor interaction; this version does not claim shared seat occupancy or live multiplayer avatars.

Run `node tests/interactions.test.mjs` to verify actual Three.js geometry, raycasting, avatar skeleton posing, camera heights, all 24 seat placements in the permanent-plus-created test scene, safe exits, blocked interactions, and cleanup. The test substitutes only graphics drawing, image decoding, and browser event surfaces; it does not visually render frames.

The managed browser preview was attempted but returned “Error creating WebGL context.” Visual 3D and physical-headset validation remain unverified in this environment. The site now provides a plain-language recovery message if a visitor's browser cannot initialize WebGL.

## Camera angles

The camera control beside the resident name offers first person, rear, front, left side, and right side. External views require a loaded resident. Dragging in an external view orbits the camera without turning the avatar; walking and turn controls still act on the resident. Mouse look also orbits in these views. Scrolling or pinching adjusts camera distance. The camera panel provides 360-degree rotation, left/right rotation buttons, tilt from -20 to 65 degrees, distance from 1.5 to 7 metres, and a reset to the selected preset (rear for a free orbit).

Preset and orbit choices survive avatar edits, gestures, sitting, standing, and travel. Sitting checks reach and visibility from the resident's eye position, independently of the external camera. Seated orbit stays centred on the avatar without changing posture or position. The camera shortens its distance for world collision bounds and stays above the ground. First person returns to resident eye height; VR uses head tracking and disables external camera controls. Camera-slider keys do not move the avatar.
