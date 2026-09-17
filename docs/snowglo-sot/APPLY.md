# Snowglo PR stubs — world-class bar (Cody 2026-09-16)

Delight > checklist. Calm presence, talkable residents, evolution you can feel.
Locked IDs only: `content/shared-world-keys.json`.

## Copy into `codyforbes44/snowglo-build-copy`
- `content/*` → repo `content/`
- `lib/*.js` → `lib/`
- Merge `content/palette-tokens.css` into visitor shell / `app/globals.css`

## Wire (keep `lib/scene.js` + `enterVR`)
1. Calm spawn → `house` via `getCalmSpawnTarget()`; `CALM_VISITOR_HUD` (Enter VR primary)
2. `placePublicNpcStubs` + `approachPromptFor` / `formatTalkCard` — already called **once** from `wireWebxrStubs` (do not call again from `world.tsx`)
3. `placeEvolutionWallStub` at shore — already called **once** from `wireWebxrStubs`
4. `/admin` → `assertSoleOwner('…')` for `codyforbes@gmail.com` only; `scrubVisitorNav`
5. Comfort defaults: teleport + snap turn

## PR must say
NPC stubs (`npc-*` meshes) + Evolution wall (`evolution-wall`) are REAL in-branch.
No publish.
