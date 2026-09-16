import assert from 'node:assert/strict';
import {registerHooks} from 'node:module';
registerHooks({resolve(specifier,context,next){try{return next(specifier,context);}catch(error){if(specifier.startsWith('.'))for(const ext of ['.js','.ts'])try{return next(specifier+ext,context);}catch{}throw error;}}});
const {defaultComfort,readComfort,writeComfort,sanitizeComfort,createQualityGovernor}=await import('../lib/comfort-model.ts');
const {teleportDestination,clearTeleportPath}=await import('../lib/teleport-model.js');

const values=new Map(),storage={getItem:k=>values.get(k),setItem:(k,v)=>values.set(k,v)};
assert.equal(readComfort(storage,true).reducedMotion,true,'First visit follows OS reduced-motion preference');
const saved={...defaultComfort,movement:'teleport',eyeHeight:168,reach:2.1,quality:'performance'};
assert(writeComfort(storage,saved));assert.deepEqual(readComfort(storage),saved,'Preferences survive a new read');
storage.getItem=()=>'{bad json';assert.deepEqual(readComfort(storage),defaultComfort);
storage.getItem=()=>{throw new Error('Blocked');};storage.setItem=()=>{throw new Error('Blocked');};assert.deepEqual(readComfort(storage,true),{...defaultComfort,reducedMotion:true});assert.equal(writeComfort(storage,saved),false);
const invalid=sanitizeComfort({eyeHeight:999,reach:-1,speed:NaN,quality:'ultra',turnAngle:90});assert.equal(invalid.eyeHeight,200);assert.equal(invalid.reach,1.5);assert.equal(invalid.speed,2.7);assert.equal(invalid.quality,'auto');assert.equal(invalid.turnAngle,30);

const governor=createQualityGovernor();let time=100,level=2,reports=[];
function frames(n,interval,target=60,active=true){for(let i=0;i<n;i++){const report=governor.sample(time+=interval,target,level,active);if(report){reports.push(report);level=report.level;}}}
frames(80,40);assert.equal(level,1,'Missed frames lower detail');assert.equal(reports.at(-1).fps,25);
frames(80,40);assert.equal(level,1,'Cooldown prevents a rapid second downgrade');frames(150,40);assert.equal(level,0);
frames(1800,1000/60);assert.equal(level,1,'Sustained target-rate frames can cautiously restore detail');
governor.reset();level=1;frames(1200,1000/90,90);assert.equal(level,1,'A headset must sustain its own refresh target');
frames(400,1000/90,90,false);frames(1000,1000/90,90);assert.equal(level,1,'Inactive frames do not count toward stable recovery');
governor.reset();frames(100,1000/45,90);assert.equal(level,1);frames(40,1000/45,90);assert.equal(level,0,'Half-rate headset frames trigger adaptation');

const origin={x:0,y:0,z:18},hit=(x,y,z,ny=1)=>({point:{x,y,z},normal:{y:ny}});
assert(teleportDestination(hit(2,0,18),origin,[],[]));
assert.equal(teleportDestination(hit(2,3,18),origin,[],[]),null,'Roofs are not floor');
assert.equal(teleportDestination(hit(2,0,18,0),origin,[],[]),null,'Walls are not destinations');
assert.equal(teleportDestination(hit(2,-.5,18),origin,[],[]),null,'Water is not ground');
assert.equal(teleportDestination(hit(30,0,18),origin,[],[]),null,'Range is bounded');
assert.equal(teleportDestination(hit(0.1,0,18),origin,[],[]),null,'Do not teleport in place');
assert.equal(teleportDestination(hit(NaN,0,18),origin,[],[]),null,'Invalid coordinates are rejected');
assert.equal(teleportDestination(hit(2,0,18),origin,[[2.15,3,17,19]],[]),null,'Destination includes body clearance');
assert.equal(clearTeleportPath(origin,{x:2,z:18},(x,z)=>x>.9&&x<1.1&&z===18),false,'A wall along the route blocks teleport');
assert(clearTeleportPath(origin,{x:2,z:18},()=>false));
console.log('Passed comfort persistence, malformed/blocked storage, bounded calibration, adaptive frame-rate hysteresis, headset refresh targets, inactive recovery, and teleport surface/range/clearance/path checks.');
