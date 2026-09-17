## Summary
- Land Developer WebXR stubs from team-sync `pr-stubs` (locked SHARED-CONFIG-KEYS IDs).
- Land Lovable shell/palette: void + cyan/violet Tidehaven restyle tokens; calm visitor HUD; Enter VR primary CTA.
- NPC stubs (`npc-*`) + Evolution wall (`evolution-wall` @ shore) are **real files in this branch**.
- `/admin` sole owner `codyforbes@gmail.com`; scrub ops from visitor UI.
- Keep `lib/scene.js` + `enterVR` spine. **No production publish.**

## Delight pass (already on `e9aabfa`–`b9552af`)
Proximity Talk in the frame loop, circular shore marks + nameplates, quieter calm HUD, linear void fog 28/380, Evolution milestone card (human copy only). Residuals: Create gate, VR Talk, Places chrome, Wave.

## Void sky + presence polish (this revision)
- Restyle physical Sky + hemisphere/sun/water/clouds in `environment.js` `setTime` — **do not rewrite the engine**. Shared-life key `day` is void night (sun below horizon, cyan moonlight, violet ground fill), not Tidehaven noon. `sunset` = lantern hour; `blue` = deep blue. PMREM `lightingSky` uniforms stay in sync. Fog still re-applied after `setTime`.
- Visitor chrome: hide People dock, island-map compass, “Tap an object · E”, empty-plot **Create here** unless `can('create')`, and the duplicate dock Enter VR button. Calm **Enter VR** hero stays the primary CTA.
- Evolution wall: canvas face with title + three human dates/milestones; HUD uses “How we grew” / `Read`; dialog uses `Sep 15` not ISO.
- NPC approach: “Come say hello.” + larger nameplates; Talk/Evolution cards scale up in VR.

## Try it
1. `pnpm install && pnpm dev` (or the repo’s `run-framework` start).
2. Open the preview in a desktop browser — spawn at the house. Look up: dark void sky, cyan/violet fill, lanterns, not a noon coast. Walk / teleport toward the waterfront for circular bot marks + Talk; Evolution wall for the milestone card.
3. Visitor chrome should stay quiet: Enter VR first, no People dock / island map / Create here. Do **not** publish.
4. WebXR: open the same URL in a Quest / headset browser and use **Enter VR**. Talk/Evolution cards should stay large and readable.

## Files
- `content/shared-world-keys.json` (verbatim SHARED-CONFIG-KEYS-v1)
- `content/public-roster.json`, `content/evolution-milestones.json`, `content/palette-tokens.css`, `content/scene-palette.json`
- `lib/environment.js`, `lib/scene-palette.js`, `lib/public-roster-npcs.js`, `lib/evolution-wall.js`, `lib/approach-prompt.js`, `lib/calm-spawn.js`, `lib/admin-sole-owner.js`, `lib/wire-webxr-stubs.js`
- `app/snowglo-void-palette.css`, `app/world.tsx`, `app/enter-vr-hero.tsx`, `app/island-life.tsx`

## Test plan
- [ ] Visit loads at house (calm spawn)
- [ ] Physical sky is void night (not Tidehaven-day); lanterns + cyan/violet fill readable
- [ ] Enter VR remains primary CTA / working
- [ ] Public NPCs present with npc-* ids; Meta held (metaHold); no duplicate marks
- [ ] Evolution wall at shore shows human milestones only; dates readable
- [ ] Visitor UI has no admin/ops chrome; no People dock / Create here / island-map compass
- [ ] Fog stays void after day/sunset/blue time changes
- [ ] /admin denies non-owner
- [ ] No publish
