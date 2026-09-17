# Void fog restyle (applied — do not re-place stubs)

`createWorld` already calls `wireWebxrStubs(scene, T)` which:

1. Applies linear void fog via `applySceneVoidFog` (`THREE.Fog` near 28 / far 380, color `0x05060a`).
2. Places public roster NPCs **once**.
3. Places the Evolution wall **once**.

Do **not** import `placePublicNpcStubs` / `placeEvolutionWallStub` from `world.tsx` or a second site in `scene.js` — that duplicates marks.

## Why `fogDensity` is unused

`content/scene-palette.json` keeps `fogDensity: 0.012` as a catalog leftover. Runtime does **not** use `THREE.FogExp2`. Exponential density at 0.012 would haze shore circular marks and Talk proximity. Linear Fog 28/380 keeps the walkable island readable and fades the horizon into void.

`buildEnvironment` → `setTime` used to paint fog `#cbdcdd` (coastal leftover). `snowgloStubs.reapplyFog()` runs after environment build and after each `setTime` so void color + near/far win.

Physical Sky + lights are restyled in `environment.js` `setTime`: shared-life key `day` is void night (sun below horizon, cyan moonlight / violet ground fill), `sunset` is lantern hour, `blue` is deep blue. Do not restore Tidehaven noon. Environment-map bake (`lightingSky` uniforms) stays in sync with the visible Sky.

Keep `enterVR` and `createWorld` export unchanged.
