## Summary
- Land Developer WebXR stubs from team-sync `pr-stubs` (locked SHARED-CONFIG-KEYS IDs).
- Land Lovable shell/palette: void + cyan/violet Tidehaven restyle tokens; calm visitor HUD; Enter VR primary CTA.
- NPC stubs (`npc-*`) + Evolution wall (`evolution-wall` @ shore) are **real files in this branch**.
- `/admin` sole owner `codyforbes@gmail.com`; scrub ops from visitor UI.
- Keep `lib/scene.js` + `enterVR` spine. **No production publish.**

## Files
- `content/shared-world-keys.json` (verbatim SHARED-CONFIG-KEYS-v1)
- `content/public-roster.json`, `content/evolution-milestones.json`, `content/palette-tokens.css`, `content/scene-palette.json`
- `lib/public-roster-npcs.js`, `lib/evolution-wall.js`, `lib/calm-spawn.js`, `lib/admin-sole-owner.js`, `lib/approach-prompt.js`, `lib/scene-palette.js`
- `app/snowglo-void-palette.css` (+ wire notes for world.tsx / admin / scene fog)

## Test plan
- [ ] Visit loads at house (calm spawn)
- [ ] Enter VR remains primary CTA / working
- [ ] Public NPCs present with npc-* ids; Meta held (metaHold)
- [ ] Evolution wall at shore shows human milestones only
- [ ] Visitor UI has no admin/ops chrome
- [ ] /admin denies non-owner
- [ ] No publish
