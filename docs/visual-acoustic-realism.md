# Visual and acoustic realism — Priority 5

## Delivered

The existing CC0 MakeHuman/MPFB avatar remains the authored, rigged base. Its customization, hand targets, facial motion, seating and first-person geometry remain intact. Skin now uses a shared fine pore bump texture, restrained face/lip roughness and environment reflections. Convex irises sit under reflective corneas. Hair detail scales with graphics quality and distance. Garments have a small normal-direction fitting allowance, and edited facial geometry has recomputed normals. This is fitted skinned clothing, not cloth simulation or a newly commissioned avatar.

Amin's CC0 Poly Haven Modern Coffee Table 01 replaces the interior table with an authored 4,504-triangle model and embedded textures. It fits the existing table/coaster positions; interaction collision and shared authority anchors remain unchanged. The original table remains until the model loads successfully. Load failure is surfaced in Comfort settings. The other existing furnishings retain their interaction geometry and gain photographed oak and linen normal/roughness materials. Asset credits, source URLs and licenses are in `public/materials/credits.txt` and `public/avatars/credits.txt`.

Furniture and feet have soft analytic contact-shadow patches. Sun shadows follow the visitor within a smaller shadow region. Day, sunset and blue-hour settings regenerate sky-based environment lighting; warm interior fill supports skin and material readability. These techniques are approximations, not ray-traced global illumination or screen-space ambient occlusion.

The opt-in coastal soundscape uses a CC0 recorded surf loop, two spatial surf emitters, a spatial wind emitter, and surface-specific procedural sand, wood and rug footsteps for the local resident and visible nearby residents. Teleports and stationary poses do not trigger footsteps. Room transitions smoothly reduce outdoor sound. Wall/door paths attenuate and filter sound; short convolution tails support footsteps, objects and proximity voice. Speech retains its distance and privacy controls, with modest room coloration. This is a geometry-based room approximation, not acoustic ray tracing.

Soundscape volume and object feedback remain separate from microphone consent. The headset Sound & vibration page exposes ambience, object sound and vibration. Backgrounding, tracking loss, avatar studio and graphics loss pause ambience. Asset download failure preserves procedural surf; returning never automatically opens a microphone.

## Resource limits

- Authored table: 4,504 triangles, less than 1.5 MB including embedded images.
- Wood/linen maps: approximately 1K resolution. Shared texture instances across furniture; shared avatar pore, iris and strand maps are reference-counted.
- Skin/eye geometry and interaction skeleton remain compatible with the existing resident.
- Hair draw range: full/high, two-thirds/balanced, one-third/performance or distant residents. Distant contact shadows and jewelry are hidden.
- Performance mode disables shadow-map rendering and contact patches. Reflection frequency, pixel ratio and XR foveation still follow the existing governor.
- Environment lighting is baked on time-of-day changes, not every frame. Interior fill lights do not cast additional shadow maps.
- Three ambience loops, one shared decoded surf buffer, at most twelve concurrent footstep sources. Short room impulses; no microphone capture for ambient audio.
- Existing target remains 60 fps on screen and the reported headset refresh rate (72 fps fallback). The governor targets these values; this release does not establish sustained hardware performance.

## Verification and remaining acceptance

`tests/realism.test.mjs` checks indoor/outdoor transitions, door and wall filtering, floor materials, cadence, no autoplay, offline fallback, standing/teleport suppression, pause/mute, voice cap, disposal, and authored asset size/triangle count. Existing interaction, body-motion, comfort, natural-object, shared-world and voice suites check behavioral regressions with actual Three.js geometry/skeletons and simulated GPU, WebXR, audio and peer devices. TypeScript and the production build are required before publication.

No physical headset, speaker/headphone test or working WebGL browser was available for this release. Conversational-distance appearance and sustained performance remain hardware acceptance items. Run a 4–8-resident session on the target devices: inspect eyes, hair edges, skin and garment intersections at 0.8–2 metres in each lighting preset; sit/recline/reach at minimum and maximum body sizes; walk outdoors and indoors while another resident speaks; open/close the rear door; check speaker direction while rotating; verify privacy controls; record frame rate and graphics adaptation for at least ten minutes. Listen for surf-loop seams, clipping and excessive reverberation. The prior TURN relay provisioning requirement still applies to reliable cross-network voice.
