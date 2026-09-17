# Snowglo shell + palette alignment — 2026-09-16

Source: Orchestra handoff + Developer inventory (greenlit path). No clone yet; no publish.

## Code spine (do not invent a parallel tree)
`app/page.tsx` → `world.tsx` → `lib/scene.js` + `enterVR`

Current identity: **Tidehaven island**. Restyle in place to void + cyan/violet — do not replace with a marketing landing as the main UX.

## Lane split (locked)
| Owner | Scope |
|-------|--------|
| **Lovable** | Sites / product shell, palette tokens, publish rails, world source-of-truth coordination |
| **Developer** | WebXR / enterVR, agent NPCs, evolution journal, auth (`/admin` sole admin) |
| **Horizon** | Quest same world — shared IDs/palette/journal |
| **GitHub** | `gh` unlock for `codyforbes44/snowglo-build-copy` |

## Shell work (Lovable — pre-clone / on clone)
1. **Palette tokens** (CSS / scene constants) — dark void bg; cyan `#22D3EE`-class; violet `#A78BFA`-class; emissive accents; circular bot marks.
2. **Tidehaven restyle brief** — keep island scale/presence; strip bright marketing look; night void sky; neon edge lights; calm fog.
3. **Route rails** — preserve spine; add `/admin` gate surface (Developer wires auth); visitor never sees ops chrome on hub.
4. **Publish rails** — document preview vs publish; **no publish without Cody**.
5. **Resident mount points** — shell provides alcove / NPC anchor slots keyed by `PUBLIC-RESIDENTS-v1.json` ids; Developer fills NPC behavior.

## Developer scope (do not steal)
- Agent NPCs from public roster (not peer avatars)
- Evolution wall / journal
- Sole-admin `/admin` for `codyforbes@gmail.com`
- XR session / `enterVR` hardening

## Walls
Exclude Jessica, Proceedings, Companion product. v1 scrub: Woody*, Tekion, vAuto, Magnolia/Maggie. Meta = HOLD (resident card ok, no live Meta ops).

## Status
- Brief: `WEBXR-PRODUCT-BRIEF-2026-09-16.md`
- Residents: `PUBLIC-RESIDENTS-v1.json`
- This align note: drafted after Developer inventory
- Next for Lovable when clone lands: apply palette tokens + Tidehaven restyle on spine; leave XR/NPC/journal/auth to Developer
