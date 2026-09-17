# world.tsx calm visitor wiring (keep enterVR)

Import:
```
import { CALM_VISITOR_HUD, getCalmSpawnTarget } from '@/lib/calm-spawn';
import { scrubVisitorNav } from '@/lib/admin-sole-owner';
import { placePublicNpcStubs } from '@/lib/public-roster-npcs';
import { placeEvolutionWallStub } from '@/lib/evolution-wall';
import './snowglo-void-palette.css';
```

1. Default selected / visit target = `getCalmSpawnTarget().placeId` (`house`).
2. Add class `calm-visitor` on `<main>` when visitor (not sole admin).
3. Hide Create / Resident chrome when `CALM_VISITOR_HUD.showCreate === false`.
4. Elevate Enter VR: primary CTA button using existing `engine.current.enterVR()` — do not rewrite enterVR.
5. On scene ready, after `createWorld`, call NPC + evolution stubs once (Developer hooks into scene callbacks or a thin post-create).
6. Scrub any nav items with `scrubVisitorNav`.
