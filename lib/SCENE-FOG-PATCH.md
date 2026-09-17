# Surgical fog restyle (do not rewrite scene.js)

Near `scene.fog=new T.Fog(...)` replace with:

```
import { applySceneVoidFog, ACCENT_CYAN } from './scene-palette';
...
applySceneVoidFog(scene, T);
```

After remote residents created, optionally:

```
import { placePublicNpcStubs } from './public-roster-npcs';
import { placeEvolutionWallStub } from './evolution-wall';
placePublicNpcStubs(scene, T);
placeEvolutionWallStub(scene, T);
```

Keep `enterVR` and `createWorld` export unchanged.
