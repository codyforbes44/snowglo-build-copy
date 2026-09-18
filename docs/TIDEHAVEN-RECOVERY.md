# Tidehaven / Snowglo World recovery

Restore Cody’s original VR-inspiring ChatGPT Site: **Tidehaven · SNOWGLO WORLD**, dawn/coast Commons, Places / Island map / Create. Do **not** publish this branch to Build Copy Xspaces.

## Matching SHA

| Ref | Value |
| --- | --- |
| Pure original tree | `8c21d556324a3488a80be3b442912d4375de6f3d` |
| Tag | `tidehaven-snowglo-commons` (same commit) |
| Recovery branch | `cursor/recover-tidehaven-snowglo-commons-80bb` |
| Copied from (lost original Snowglo git) | `bca98c0bafd32e53bc9a7274e5370f2d0e4da246` |

`8c21d55` is the first commit in this repo (“Duplicate complete Snowglo app into independent build copy”). It is the **only** revision here that still has the screenshot identity:

- Brand: Tidehaven / `SNOWGLO WORLD`
- Location copy: **YOU ARE HERE** · **The Commons** · “Follow the palms to the island’s shared gathering place.”
- Chrome: Places, Island map, + Create, **VR guide**
- Scene: day-sky coast (`setTime('day')` sun elevation 38°), low-poly palms, timber pergola over the Commons
- Assets: `public/tidehaven.webp`, `public/social/snowglo-world-v1.jpg`

This branch is that SHA plus this recovery note, Tidehaven metadata, and a cleared Sites `project_id` so a **new** Site can bind.

## What overwrote it on `main` (verified)

Hypothesis confirmed. Shared `main` is the later Xspaces / void line:

1. `94df229` / merged `6371eb0` — Tidehaven **void** shell (cyan/violet night; comments say “Do not restore Tidehaven noon”).
2. `e80d4f2` / merged `bd5e102` — public rebrand Snowglo/Tidehaven → **Xspaces** (deletes `tidehaven.webp` and `snowglo-world-v1.jpg`).
3. `894f6b5` — calm visitor HUD hides Places / Island map / Create.

Do **not** merge this PR into `main`. That would wipe Build Copy agent-worlds.

## Site map (do not cross-publish)

| Site | Hostname | Git tip | Action |
| --- | --- | --- | --- |
| **Build Copy / Xspaces** | `https://snowglo-build-copy.codyforbes.chatgpt.site` | `main` | Leave alone. Project `appgprj_6aab0e08975c8191ab05975cbfcda6da`. |
| Historic Tidehaven | `https://snowglo.codyforbes.chatgpt.site` | Lost original | Do not force this recovery onto that hostname unless Cody chooses. Prefer a **new** Site. |
| **New Tidehaven Commons Site** | Assigned by ChatGPT Sites (suggested name: Tidehaven Commons) | this branch / `8c21d55` | Create a **new** directory/Site and attach this tip. |

## How to point a new ChatGPT Site at this tip

ChatGPT Sites cannot be created from this GitHub agent. Cody (or ChatGPT) creates the Site, then attaches git.

1. In ChatGPT, create a **new Site** (new directory). Suggested name: **Tidehaven Commons** or **Tidehaven Snowglo World**.
2. Connect GitHub repo `codyforbes44/snowglo-build-copy`.
3. Set the Site’s git ref to branch `cursor/recover-tidehaven-snowglo-commons-80bb`  
   **or** commit `8c21d556324a3488a80be3b442912d4375de6f3d` / tag `tidehaven-snowglo-commons`.
4. Publish **from that new Site only**. Sites will write a new `project_id` into `.openai/hosting.json`. Commit that id on this recovery branch. Never copy Build Copy’s `appgprj_6aab0e08975c8191ab05975cbfcda6da`.
5. After the hostname exists (example: `https://tidehaven-commons.codyforbes.chatgpt.site`), set `siteUrl` in `app/layout.tsx` to that origin if Sites did not already.
6. Confirm Build Copy still serves Xspaces from `main` at `https://snowglo-build-copy.codyforbes.chatgpt.site`.

If the new Site UI only offers “publish current checkout” rather than a branch picker: check out this branch locally in the Sites workspace, or import this SHA as the Site’s source. Do not switch the existing Build Copy Site’s connected branch away from `main`.

## Local check (this branch)

```sh
npm run install:ci   # if node_modules is missing
npm run dev
```

Open the preview, then Places → **The Commons** (or walk the palm path). Expect dawn coast, pergola, Tidehaven wordmark, VR guide — not the cyan-violet void.

```sh
node --test tests/*.test.mjs
```
