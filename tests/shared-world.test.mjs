import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Three,renderer,avatar,createWorld,defaultResident} from './world-fixture.mjs';
const state={interaction:null,errors:[]};
const engine=createWorld({clientWidth:1280,clientHeight:720,appendChild(){}},{preferences:{reducedMotion:true},onInteraction:v=>state.interaction=v,onInteractionError:e=>state.errors.push(e)});
await Promise.resolve();let timestamp=0;function step(n=1){for(let i=0;i<n;i++)renderer.loop(timestamp+=1000/60);}
step();const world=globalThis.__interactionTest.world,rig=renderer.camera.parent,geometry=JSON.parse(readFileSync(new URL('../lib/shared-geometry.json',import.meta.url)));
// Server coordinates must remain exactly aligned with the actual rendered environment.
for(const s of geometry.seats){const real=world.seats.get(s.id);assert(real);for(const key of ['x','y','z','yaw','floor'])assert.equal(real[key],s[key],`${s.id} ${key}`);}
for(const o of geometry.objects){const point=world.objectSystem.point(world.objectSystem.objects.get(o.id));assert(point.distanceTo(new Three.Vector3(...o.point))<.001,o.id);}
const pose=(x,z,y=.62)=>({x,y,z,yaw:0,pitch:0,gesture:'idle',level:0});
let snapshot={revision:1,serverTime:Date.now(),me:{id:'self',seat:null,pose:pose(.6,1.2)},preferences:{space:.8,muted:[],blocked:[],deafened:false},objects:Object.fromEntries([...world.objectSystem.objects].map(([id,o])=>[id,{state:0,revision:0,holder:null,coaster:o.coaster||null,hand:'right',until:0,actor:null,started:0,command:null}])),members:[{id:'self',name:'Me',appearance:defaultResident,pose:pose(.6,1.2),seat:null,space:.8,connected:true},...Array.from({length:7},(_,i)=>({id:'peer'+i,name:'Resident '+i,peerSession:crypto.randomUUID(),appearance:{...defaultResident,name:'Resident '+i},pose:pose(-4+i*1.2,1),seat:null,space:.8,connected:true}))]};
engine.setSharedRoom(structuredClone(snapshot));engine.setSharedConnection(true);await Promise.resolve();await Promise.resolve();step(20);
const remotes=globalThis.__interactionTest.remotes;assert.equal(remotes.length,7);assert(remotes.every(a=>a.root.parent===renderer.scene),'All seven remote avatars are attached');
engine.setVoiceLevels({peer0:.9});step();assert(remotes[0].bones.Jaw.quaternion.angleTo(avatar.bones.Jaw.quaternion)>.05,'Incoming audio opens the remote jaw');engine.setVoiceLevels({});step();assert(remotes[0].bones.Jaw.quaternion.angleTo(avatar.bones.Jaw.quaternion)<.001,'Jaw rests when audio stops');
engine.setPeerPose('peer0',pose(.6,1.2));step(80);assert.equal(remotes[0].root.visible,false,'Personal space hides the remote body');engine.setPeerPose('peer0',pose(-4,1));step(80);assert.equal(remotes[0].root.visible,true);
// Room updates cannot silently turn a blocked/removed resident back on.
snapshot.members=snapshot.members.filter(m=>m.id!=='peer6');snapshot.revision++;engine.setSharedRoom(structuredClone(snapshot));step();assert.equal(remotes[6].root.parent,null);
// Remote seats and carried objects apply even though this resident never selected them.
const seatId='commons-bench-0',seat=world.seats.get(seatId);snapshot.members[1].seat=seatId;snapshot.objects[seatId]={state:0,revision:1,holder:'peer0',coaster:null,hand:'right',until:0};snapshot.objects['house-reading-lamp'].state=1;snapshot.objects['house-reading-lamp'].revision++;
engine.setSharedRoom(structuredClone(snapshot));step(80);assert.equal(world.objectSystem.objects.get('house-reading-lamp').light.intensity,6);assert(Math.abs(remotes[0].root.position.x-seat.x)<.001);assert(remotes[0].motionState.seated>.9);
// The real selection path must show an occupied seat, and a server rejection cannot move the local body.
function at(x,z){rig.position.set(x,.62,z);rig.rotation.set(0,0,0);step(10);}
function tap(id){const o=world.objectSystem.objects.get(id)||world.seats.get(id),point=o.kind&&o.kind!=='lounger'?world.objectSystem.point(o):new Three.Vector3(o.x,o.y+.02,o.z);renderer.camera.lookAt(point);renderer.camera.updateMatrixWorld(true);renderer.domElement.fire('pointerdown',{pointerId:1,clientX:640,clientY:360,button:0});renderer.domElement.fire('pointerup',{pointerId:1,clientX:640,clientY:360,button:0});step();}
at(3.8,-4.1);const lounger='ocean-lounger-3.8';snapshot.objects[lounger]={state:0,revision:1,holder:'peer1',coaster:null,hand:'right',until:0};engine.setSharedRoom(structuredClone(snapshot));tap(lounger);assert.match(state.interaction.reason,/using this seat/);assert.equal(await engine.interact(),false);
snapshot.objects[lounger].holder=null;engine.setSharedRoom(structuredClone(snapshot));engine.setSharedGateway({command:async()=>{throw new Error('This seat is occupied.');}});tap(lounger);assert.equal(await engine.interact(),false);assert.equal(engine.getPresence().z,-4.1);assert(state.errors.includes('This seat is occupied.'));
// A successful claim travels through the gateway before the seating animation starts.
let commands=0;engine.setSharedGateway({async command(id,action){commands++;snapshot.objects[id].revision++;snapshot.objects[id].holder=action==='sit'?'self':null;snapshot.me.seat=action==='sit'?id:null;snapshot.me.pose=action==='sit'?pose(world.seats.get(id).x,world.seats.get(id).z):pose(3.8,-4.4);engine.setSharedRoom(structuredClone(snapshot));},async release(){snapshot.me.seat=null;for(const o of Object.values(snapshot.objects))if(o.holder==='self')o.holder=null;engine.setSharedRoom(structuredClone(snapshot));}});
assert(await engine.interact());step();assert.equal(commands,1);assert.equal(state.interaction.action,'stand');assert.equal(engine.getPresence().z,world.seats.get(lounger).z);assert(await engine.stand());step();assert.equal(commands,2);
engine.setSharedConnection(false);tap(lounger);assert.match(state.interaction.reason,/Reconnecting/);assert.equal(await engine.interact(),false);engine.setSharedRoom(null);step();assert(remotes.every(a=>a.root.parent===null));engine.dispose();
console.log('Passed geometry parity; seven rendered avatars; actual jaw movement; personal-space hiding; blocked avatar disposal; remote seating and lights; occupied seat guidance; rejected and successful authoritative claims; disconnect gating. GPU rendering was mocked.');
