# Xspaces (Tidehaven)

A coastal WebXR social world called **Tidehaven**, live at **https://xspaces.live**.

Residents enter the shared island world (with an Enter VR path), customize their resident avatar, explore shared places, and connect by voice. The world's visual identity is a night-void Tidehaven restyle: cyan/violet orbital marks, lantern-hour sunsets, calm fog.

## Stack

- **vinext** `1.0.0-beta.5` (Next `16.3.4` on Cloudflare Workers)
- **React** 19, **Three.js** 0.158 (WebXR scene)
- **Cloudflare Workers** + **D1** (`DB` binding) via Drizzle ORM
- **Google OAuth 2.0 / OIDC** (app-owned, alongside dispatch-owned Sign in with ChatGPT)

## Scripts

From `package.json` (Node `>=22.13.0`; install with `npm run install:ci`):

- `npm run dev` — start the Vite/Vinext development server (port 5173)
- `npm run build` — build the deployable Sites artifact
- `npm run start` — preview the built Worker locally with Wrangler
- `npm run lint` — eslint
- `npm run test` — `node --test tests/*.test.mjs`
- `npm run db:generate` — generate Drizzle migrations after schema changes

## Auth

Two providers, both verified:

- **Sign in with ChatGPT** (dispatch-owned). Reserved paths `/signin-with-chatgpt`, `/signout-with-chatgpt`, `/callback` — do not implement app routes for these.
- **Google** (app-owned, optional). Routes `/auth/google` (start) → `/auth/google/callback` (code + PKCE + ID token), `/auth/signout` (clears the Google session cookie `snowglo_google_session`). Durable user key is `google:{sub}` from the verified ID token.

Full Google setup: `docs/google-auth.md`.

## Environment variables

Server-only Worker bindings / secrets (read via `import { env } from "cloudflare:workers"`):

| Variable | Purpose |
| --- | --- |
| `GOOGLE_CLIENT_ID` | Google OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | Google OAuth client secret |
| `GOOGLE_REDIRECT_URI` | Exact callback URL for this environment |
| `GOOGLE_SESSION_SECRET` | Optional HMAC key for the session cookie (falls back to a MAC derived from `GOOGLE_CLIENT_SECRET`) |
| `SNOWGLO_OWNER_EMAIL` | Sole-owner email used for admin gating |
| `SNOWGLO_TURN_KEY_ID` / `SNOWGLO_TURN_API_TOKEN` | Cloudflare TURN credentials for WebRTC voice relay |
| `SITE_URL` | Optional canonical site URL for OG/canonical tags; defaults to `https://xspaces.live` (`app/layout.tsx`) |
| `DB` | D1 database binding |

Copy `.env.example` to `.env` for local preview; `vite.config.ts` forwards the worker secret keys into Worker vars.

## Google OAuth redirect URIs

Register these in the Google Cloud Console (path structure must match exactly):

- Production: `https://xspaces.live/auth/google/callback`
- Local: `http://localhost:5173/auth/google/callback`

Authorized JavaScript origins: `https://xspaces.live` (plus local ports as needed). Do **not** register `/callback` as a Google redirect — that path is owned by ChatGPT sign-in.

## Notes

- `/admin` is gated to the sole owner via `lib/admin-sole-owner.js`; signing in as the sole owner's Google account unlocks it.
- The SIWC/Google interplay rule: if both identities are present, ChatGPT wins.
- The OG image is a static asset: `public/social/xspaces-og.jpg` (1200 × 630), defined in `app/layout.tsx`; details in `docs/social-preview.md`.
