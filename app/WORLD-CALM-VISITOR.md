# world.tsx calm visitor wiring (keep enterVR)

Import (HUD only — do **not** re-place NPCs or the Evolution wall):
```
import { CALM_VISITOR_HUD, getCalmSpawnTarget } from '@/lib/calm-spawn';
import { scrubVisitorNav } from '@/lib/admin-sole-owner';
import './snowglo-void-palette.css';
```

1. Default selected / visit target = `getCalmSpawnTarget().placeId` (`house`).
2. Add class `calm-visitor` on `<main>` when visitor (not sole admin).
3. Hide Create / Resident chrome when `CALM_VISITOR_HUD.showCreate === false`.
4. Elevate Enter VR: primary CTA button using existing `engine.current.enterVR()` — do not rewrite enterVR. Hide the duplicate dock VR button for calm visitors. The label stays **Enter VR** on Quest, desktop, and phone; if WebXR is missing, the same button shows a headset/error state instead of opening only the guide.
5. NPC marks + Evolution wall are already placed once by `wireWebxrStubs` inside `createWorld`. Calling `placePublicNpcStubs` / `placeEvolutionWallStub` from `world.tsx` would duplicate them.
6. Scrub any nav items with `scrubVisitorNav`.
7. Honor `showPlacesChrome: false` (Places / My island / mini-compass) and `showCommunityDock: false` (People dock). Gate empty-plot “Create here” with `can('create')`.
