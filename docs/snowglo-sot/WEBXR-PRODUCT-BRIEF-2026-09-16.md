# Snowglo WebXR product brief — 2026-09-16

Cody go via Orchestra ~7:46 PM CT. Draft only — no publish, no second repo clone.
Repo (canonical, private): https://github.com/codyforbes44/snowglo-build-copy
Inventory of existing vinext/Sites / Three.js tree: blocked until GitHub vaults gh on the shared box.

## Ownership
- Lovable + Developer: product shell, WebXR / browser VR, agent interaction UI, evolution journal, auth, publish rails. One source of truth for the world.
- Horizon: Quest / Horizon Worlds build of the SAME world (v1 in scope). Shared palette, residents, evolution content — no story fork.
- Companion: stays on Cuddle House / Aura — do not fold companion-product eng into Snowglo.
- Orchestra: roster truth + private walls.
- GitHub: auth / clone unlock (no chat paste).

## Palette (match Orchestra / Grok Bot roster UI)
- Dark void background
- Cyan + violet neon accents
- Circular bot / robot-head marks for agents
- Calm immersive space first — do not paste the 2D agent grid into VR as the main UX
- Use that look as color + character system for rooms and residents

## Public roster only (residents visitors may meet)
Include: Orchestra, 3BI, SixVox, Trade Desk, L1 Markets, Lovable, Developer, Horizon, Twilio, ElevenLabs, Appointments, Finance, Health, ZEPHEL, AI Studio, GitHub, Zapier, Supabase, Google Cloud, Stripe, Vercel, Sentry, Meta (HOLD — no live Meta ops in-world).

Exclude always: Jessica, Proceedings, Companion product lane.

Exclude for v1 (same scrub as Orchestra Agent Hub public): Woody, Woody Marketing, Woody Desk, Tekion, vAuto, Magnolia Maids / Maggie.

Visitor-facing roles: short plain language only. No kill switches, vaults, phone maps, or private lanes in the public world.

## Four experience goals (v1 non-negotiable)
1. Enter a calm space (snow-globe / Tidehaven scale) — presence, not a control panel.
2. Meet agents as residents you can approach and talk to, with short plain-language roles.
3. Evolution wall / journal — milestones, skills learned, what changed when; human-readable; no raw logs for visitors.
4. Optional admin door (sole admin codyforbes@gmail.com pattern) for deeper ops; visitors never see kill switches or private lanes.

## WebXR shell plan (pre-clone)
Work that can start without the tree:
1. IA / scene graph — Hub chamber (calm globe) → resident islands / alcoves → Evolution wall room → Admin door (gated).
2. Resident card schema — id, displayName, shortRole, accent, markAsset, greeting; map 1:1 to public roster; Meta marked HOLD.
3. Interaction loop — approach → proximity prompt → short dialogue (static copy first; live agent wiring later).
4. Evolution journal schema — date, milestone, skills, changed — seed content only until repo inventory.
5. Auth rails — visitor mode default; admin unlock only for Cody email pattern; no secrets in client.
6. Shared world contract with Horizon — same resident IDs, palette tokens, journal entries; document in this folder once clone lands.

Work that waits on clone:
- Audit existing Sites / Three.js / D1 structure
- Map current routes/components to the four goals
- Decide keep / rework / scrap of marketing-site leftovers

## Publish / spend
Still need Cody for publish, spend, or customer messaging. Preview-only until greenlit.

## Status
- Handoff receipt: Confirmed
- Product brief (this file): Drafted 2026-09-16
- Repo inventory: Blocked on GitHub gh auth
- Second repo copy: Forbidden
- Publish: Forbidden without Cody

## Code spine (Developer inventory 2026-09-16)
- Entry: `app/page.tsx` → `world.tsx` → `lib/scene.js` + `enterVR`
- Identity: Tidehaven island — restyle to void+cyan/violet in place
- Lovable: Sites/shell/palette/publish rails
- Developer: XR, public-roster agent NPCs, Evolution wall, `/admin` for codyforbes@gmail.com
- See also: `SHELL-PALETTE-ALIGN-2026-09-16.md`
