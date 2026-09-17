# Google sign-in (OAuth 2.0 / OpenID Connect)

Xspaces keeps dispatch-owned **Sign in with ChatGPT** on `/signin-with-chatgpt`, `/signout-with-chatgpt`, and `/callback`. Google is an additional, app-owned provider. It does **not** use those reserved paths.

Google identity is persisted the same way ChatGPT identity is: `members.id` is the durable user key for residents, creations, and room membership. Display uses email and name.

## What the app implements

- Start: `GET /auth/google?return_to=/account` (top-level navigation, `target="_top"`)
- Callback: `GET /auth/google/callback` (Authorization Code + PKCE + `openid email profile`)
- Session cookie: `snowglo_google_session` (HttpOnly, SameSite=Lax, Secure on HTTPS)
- Sign-out: `GET /auth/signout` clears the Google cookie, then runs ChatGPT sign-out when a SIWC session is also present
- Durable user id: `google:{sub}` from the verified ID token
- Admin: `/admin` still allows only `codyforbes@gmail.com`. Signing in with that Google account is enough for the sole-admin door. If ChatGPT already bound `site_owner` to a different user id, this Google identity is stored as an Admin so admin APIs still work.

ChatGPT SIWC remains first. If both a ChatGPT identity header and a Google session cookie are present, ChatGPT wins.

## Google Cloud Console

1. Open [Google Cloud Console](https://console.cloud.google.com/) and create or select a project.
2. **APIs & Services → OAuth consent screen**
   - User type: External (or Internal if the project is Workspace-only)
   - App name: Xspaces
   - Support email: `codyforbes@gmail.com`
   - Authorized domains: `chatgpt.site` (and `localhost` is allowed automatically for loopback)
   - Scopes: `openid`, `email`, `profile` (non-sensitive)
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**
   - Application type: **Web application**
   - Name: Xspaces Sites

### Authorized JavaScript origins

```
http://localhost:5173
http://127.0.0.1:5173
https://snowglo-build-copy.codyforbes.chatgpt.site
```

If local preview uses another port (`5174`, `4173`, `8787`), add that origin too.

### Authorized redirect URIs

```
http://localhost:5173/auth/google/callback
http://127.0.0.1:5173/auth/google/callback
https://snowglo-build-copy.codyforbes.chatgpt.site/auth/google/callback
```

Match `GOOGLE_REDIRECT_URI` exactly. Do **not** register `/callback` — that path is owned by Sites dispatch for ChatGPT SIWC.

## Secrets (never hardcode)

Configure these as **server-only Sites runtime secrets**, preserving `SNOWGLO_OWNER_EMAIL`:

| Secret | Purpose |
| --- | --- |
| `GOOGLE_CLIENT_ID` | OAuth client ID |
| `GOOGLE_CLIENT_SECRET` | OAuth client secret |
| `GOOGLE_REDIRECT_URI` | Exact callback URL for this environment |
| `GOOGLE_SESSION_SECRET` | Optional HMAC key for the session cookie. If omitted, the Worker derives the session MAC from `GOOGLE_CLIENT_SECRET`. |

Local preview: copy `.env.example` to `.env` or `.dev.vars` (both are gitignored). `vite.config.ts` forwards those values into the Worker `vars` binding. Wrangler/Miniflare also load `.dev.vars`.

Production Site: set the same keys in the Sites runtime secret configuration for `snowglo-build-copy.codyforbes.chatgpt.site`. Use the production redirect URI. Do not publish from this change — Cody approves production publish.

Example production redirect URI:

```
https://snowglo-build-copy.codyforbes.chatgpt.site/auth/google/callback
```

Example local redirect URI:

```
http://localhost:5173/auth/google/callback
```

Use separate OAuth clients (or at least separate redirect URIs on one client) for local vs production.

## Platform constraints

Sites dispatch owns `/signin-with-chatgpt`, `/signout-with-chatgpt`, `/callback`, SIWC cookies, and `oai-authenticated-user-*` headers. Application code must not add routes for those paths.

Google therefore lives under `/auth/google/*` and uses an application session cookie. That is the supported custom-provider path on this vinext / Cloudflare Worker stack.

If hosted Google sign-in fails after secrets are set, check:

1. Redirect URI exact match (scheme, host, path, no trailing slash unless registered)
2. Consent screen published (or test users added while in Testing)
3. Sites runtime secrets present (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REDIRECT_URI`)
4. Worker egress to `accounts.google.com`, `oauth2.googleapis.com`, and `www.googleapis.com`. If dispatch blocks those fetches, the code exchange cannot complete. ChatGPT SIWC still works. Do not invent a browser-only implicit flow to work around that — it would not be a confidential client.

## UI

Anonymous visitors still see a single **Sign in** header control. The dialog (and `/signin`) offers ChatGPT and Google side by side. No extra control-panel chrome is added to the calm visitor HUD.
