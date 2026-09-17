# Community authentication and access

Xspaces uses Sites' dispatch-owned **Sign in with ChatGPT** plus an optional app-owned **Google** OpenID Connect flow. The dispatcher validates ChatGPT sessions and forwards Site-scoped identity headers. Google uses `/auth/google` and `/auth/google/callback` with a signed HttpOnly cookie. Application code does not accept a client-supplied user ID, email, or role in mutation bodies. Sign-in and sign-out use top-level navigation. The public island remains public. See `docs/google-auth.md` for Google Cloud OAuth setup.

The owner is bootstrapped only when the verified sign-in email matches the server-only `SNOWGLO_OWNER_EMAIL` setting. That value was configured from the existing Site's verified owner record, not from whoever signs in first. The first matching identity is permanently bound in `site_owner`; all subsequent ownership checks use the stable Site-scoped ID. No admin endpoint can transfer, suspend, or downgrade that owner. Owner transfers require a separately authorized maintenance workflow. The product admin door remains `codyforbes@gmail.com`; that address may sign in with ChatGPT or Google. If `site_owner` is already bound to a different provider id, the matching Google (or ChatGPT) identity is stored as Admin so `/admin` still works.

Members are persisted in D1 and default to active Residents. Admins can enable approval for future members, approve pending members, suspend account activities, and assign Viewer, Resident, or Builder roles. Only the Owner can appoint or manage Admins. Self-modification is blocked. Suspensions do not make the public island private.

Resident saving requires an active Resident, Builder, Admin, or Owner. Creating a place requires an active Builder, Admin, or Owner; new creations store the authenticated creator's ID. Previously created places remain intact. Existing browser residents are copied into an eligible signed-in account only when that account has no resident; the old browser cookie is then cleared. Existing account appearances are not overwritten.

Every protected API rechecks identity and persisted permissions. Access updates use a revision precondition and recheck the acting admin in the SQL write, so stale edits do not silently overwrite newer access changes. The update and audit event run in one D1 batch. Mutation endpoints require same-origin JSON. Per-user API responses are private and uncached; protected pages are dynamic and excluded from indexing.

The directory is server-paginated (30 members per page) and searches name/email with escaped LIKE patterns. Access history displays the latest 30 persisted changes. No invitation emails are sent.

Security verification: `node tests/access.test.mjs` exercises the actual API handlers against in-memory SQLite with test-only dispatcher and D1 adapters. No test identity adapter is imported by application code.
