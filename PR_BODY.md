## Summary
- Land Developer WebXR stubs from team-sync `pr-stubs` (locked SHARED-CONFIG-KEYS IDs).
- Land Lovable shell/palette: void + cyan/violet Tidehaven restyle tokens; calm visitor HUD; Enter VR primary CTA.
- NPC stubs (`npc-*`) + Evolution wall (`evolution-wall` @ shore) are **real files in this branch**.
- `/admin` sole owner `codyforbes@gmail.com`; scrub ops from visitor UI.
- Keep `lib/scene.js` + `enterVR` spine. **No production publish.**

## Delight pass (already on `e9aabfa`)
Proximity Talk in the frame loop, circular shore marks + nameplates, quieter calm HUD, linear void fog 28/380, Evolution milestone card (human copy only).

## Residual polish (this revision)
- Clean leftover `#50737a` on `.immersive-world` in `globals.css` so the void palette does not rely on `!important` winning a teal flash.
- `toneMappingExposure` 0.94 → **0.82** (SoT `content/scene-palette.json`) for calmer void presence without washing neon accents.
- Document + keep `fogDensity: 0.012` unused: runtime linear `THREE.Fog` 28/380 wins so shore marks stay readable. Re-apply void fog after `buildEnvironment` / `setTime` so coastal `#cbdcdd` no longer overwrites it.
- Docs: stubs are placed **once** via `wireWebxrStubs`. Do not re-call `placePublicNpcStubs` / `placeEvolutionWallStub` from `world.tsx`.

## Try it
1. `pnpm install && pnpm dev` (or the repo’s `run-framework` start).
2. Open the preview in a desktop browser — spawn at the house. Walk / teleport toward the waterfront for circular bot marks + Talk; Evolution wall for the milestone card.
3. WebXR: open the same URL in a Quest / headset browser and use **Enter VR**. Teleport + snap turn remain the calm defaults.
4. Visitor chrome should stay quiet (no builder Create). Do **not** publish.

## Files
- `content/shared-world-keys.json` (verbatim SHARED-CONFIG-KEYS-v1)
- `content/public-roster.json`, `content/evolution-milestones.json`, `content/palette-tokens.css`, `content/scene-palette.json`
- `lib/public-roster-npcs.js`, `lib/evolution-wall.js`, `lib/calm-spawn.js`, `lib/admin-sole-owner.js`, `lib/approach-prompt.js`, `lib/scene-palette.js`, `lib/wire-webxr-stubs.js`
- `app/snowglo-void-palette.css`, `app/globals.css`

## Test plan
- [ ] Visit loads at house (calm spawn)
- [ ] Enter VR remains primary CTA / working
- [ ] Public NPCs present with npc-* ids; Meta held (metaHold); no duplicate marks
- [ ] Evolution wall at shore shows human milestones only
- [ ] Visitor UI has no admin/ops chrome; leftover teal `#50737a` gone
- [ ] Fog stays void after day/sunset/blue time changes
- [ ] /admin denies non-owner
- [ ] No publish
