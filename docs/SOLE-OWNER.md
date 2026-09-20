# /admin sole owner

In `app/admin/page.tsx`, after `requireChatGPTUser`, also:

```
import { isSoleOwner, SOLE_OWNER_EMAIL } from '@/lib/admin-sole-owner';
...
if (!isSoleOwner(user.email)) {
  return <main className="membership-page"><section className="membership-empty">
    <h1>Admin access is limited to the sole owner.</h1>
    <p>Only {SOLE_OWNER_EMAIL} can open admin ops.</p>
    <a href="/">Return to the island</a>
  </section></main>;
}
```

Keep existing role checks as defense in depth. Visitor UI must never link to /admin (scrubVisitorNav).
