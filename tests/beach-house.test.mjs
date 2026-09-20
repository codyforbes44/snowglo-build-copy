import assert from 'node:assert/strict';
import {renderer,createWorld} from './world-fixture.mjs';
import {walkable,groundHeight} from '../lib/navigation-model.js';

// Beach-house UX upgrade regression net: the landmark every guest spawns at.
// Guards the seat registry, marker, walkability and the new aesthetic elements.
const engine=createWorld({clientWidth:1280,clientHeight:720,appendChild(){}},{preferences:{reducedMotion:true}});
await Promise.resolve();await Promise.resolve();
let timestamp=0;const step=()=>renderer.loop(timestamp+=1000/60);step();
const world=globalThis.__interactionTest.world,scene=renderer.scene;

// 1. Seat registrations and positions are untouched.
for(const [id,x,z] of [
 ['house-sofa',-.15,6.9],['house-chaise',-3.6,5.65],
 ['kitchen-stool-2.7',2.7,4.25],['kitchen-stool-4.45',4.45,4.25],
 ['ocean-lounger--3.8',-3.8,-3.05],['ocean-lounger-3.8',3.8,-3.05],
]){
 const s=world.seats.get(id);
 assert(s,id+' seat registered');
 assert.equal(s.x,x,id+' x unchanged');assert.equal(s.z,z,id+' z unchanged');
 assert(s.meshes.length>0&&s.meshes.every(m=>m.userData.seatId===id),id+' meshes tagged');
}

// 2. The 'house' marker stays at (10,-7) for the spawn/places UI.
const house=world.markers.get('house');
assert(house,'house marker present');
assert.equal(house.position.x,10,'house marker x');assert.equal(house.position.z,-7,'house marker z');

// 3. Spawn, the stone approach, and the interior/deck spots stay walkable;
// the platform still steps up smoothly under the rig.
for(const [x,z] of [[11.2,-7.7],[9.6,-6.6],[8.7,-5.4],[7.9,-4.4],[7,-4.1],[5,-4.2],[1,2.4],[0,-3]]){
 assert(walkable(x,z,world.collisions),`(${x},${z}) walkable`);
}
assert.equal(groundHeight(0,-3,world.platforms),.62,'deck stands on the platform');

// 4. Upgrade elements are present: sheer curtains (named pivots), the chaise
// throw (tagged onto the seat so its surface still selects the seat).
const east=scene.getObjectByName('beach-house-curtain-east'),west=scene.getObjectByName('beach-house-curtain-west');
assert(east&&west,'both sheer curtains placed');
assert(east.visible&&west.visible,'curtains visible at balanced quality');
const throwMesh=scene.getObjectByName('beach-house-chaise-throw');
assert(throwMesh,'chaise throw placed');
assert.equal(throwMesh.userData.seatId,'house-chaise','throw keeps the seat target whole');

// 5. All three lighting modes still apply without errors.
for(const t of ['day','sunset','blue']){engine.setWorldLife({revision:1,furniture:[],environment:{time:t}});step();}

engine.dispose();
console.log('Passed beach-house seat/marker/walkability regression + upgrade presence checks.');
