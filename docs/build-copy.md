# Independent build copy

This project duplicates the Snowglo app at source revision `bca98c0bafd32e53bc9a7274e5370f2d0e4da246`, including all features, source assets, tests, and database migrations through Priority 6.

The copy has a separate Sites project, source repository, database, and URL. Its canonical and social metadata point to the new origin. Application behavior and artwork remain unchanged.

The database starts fresh: existing members, saved residents, outfits, favorites, community creations, personal furnishings, gatherings, moderation records, and live sessions were not migrated. Sign-in creates identity records scoped to this new Site. The original app and its saved data remain untouched.

The verified Sites owner is configured as the initial application owner through a server-only setting. Custom domains and optional voice relay credentials are not shared with the original. The new Site starts owner-private; sharing can be changed explicitly later.
