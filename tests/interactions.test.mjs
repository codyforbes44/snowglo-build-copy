import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {Three,XRSession,renderer,avatar,createWorld,defaultResident,residentEyeHeight,seatEyeHeight,standingSpot,isTap,walkable,root,useXRSession} from './world-fixture.mjs';
let nextSession;
const state={perspective:false,interaction:null,pose:null,errors:[],camera:null,comfort:null,performance:null,teleport:null,tracking:true,session:false,sceneError:null};
const engine=createWorld({clientWidth:1280,clientHeight:720,appendChild(){}},{onComfort:v=>state.comfort=v,onPerformance:v=>state.performance=v,onTeleport:v=>state.teleport=v,onTracking:v=>state.tracking=v,onSession:v=>state.session=v,onSceneError:v=>state.sceneError=v,onCamera:v=>state.camera=v,onPerspective:v=>state.perspective=v,onInteraction:v=>state.interaction=v,onPose:v=>state.pose=v,onInteractionError:v=>state.errors.push(v)});
let testTime=100,xrFrame;const step=(n=12)=>{for(let i=0;i<n;i++)renderer.loop(testTime+=1000/60,xrFrame);};step();
const cameraPosition=()=>renderer.camera.getWorldPosition(new Three.Vector3());
assert(Math.abs(cameraPosition().y-residentEyeHeight())<.001);assert.equal(state.perspective,false);assert.equal(engine.setCameraView('rear'),false,'External views require a loaded resident');
await engine.visit('commons');step();
const benches=new Map();renderer.scene.traverse(o=>{if(o.userData.seatId&&!benches.has(o.userData.seatId))benches.set(o.userData.seatId,o);});
assert.equal(benches.size,15,'Every permanent seat has an interaction');
const screen=new Three.Vector3(0,1,20.5).project(renderer.camera),point={clientX:(screen.x+1)*640,clientY:(1-screen.y)*360,pointerId:1,button:0};
renderer.domElement.fire('pointerdown',point);renderer.domElement.fire('pointerup',point);
assert.equal(state.interaction?.id,'commons-bench-6','A tap ray must identify the actual visible bench');assert.equal(state.interaction.canSit,true);
// A mouse-look click must release pointer lock so the action button is usable.
let lockReleased=false;document.exitPointerLock=()=>{lockReleased=true;document.pointerLockElement=null;document.fire('pointerlockchange');};
document.pointerLockElement=renderer.domElement;document.fire('pointerlockchange');renderer.camera.lookAt(new Three.Vector3(0,.675,20.5));
renderer.domElement.fire('click',point);assert(lockReleased,'Selecting a seat releases mouse look');assert.equal(state.interaction?.id,'commons-bench-6');

await engine.sit();step();assert.equal(state.pose.mode,'seated');assert.equal(state.perspective,false);assert.equal(state.interaction.seated,true);
assert(Math.abs(cameraPosition().y-seatEyeHeight({y:.675}))<.001,'Visitor camera lowers to the seated eye position');
engine.move('forward');step();assert.equal(state.pose.mode,'walk');assert.equal(state.interaction,null);assert(walkable(state.pose.x,state.pose.z));
// A cancelled tap, a long press, a drag out-and-back, and a pinch must not sit/select.
await engine.visit('commons');step();
renderer.domElement.fire('pointerdown',point);renderer.domElement.fire('pointercancel',point);assert.equal(state.interaction,null);
renderer.domElement.fire('pointerdown',point);renderer.domElement.fire('pointermove',{...point,clientX:point.clientX+40});renderer.domElement.fire('pointermove',point);renderer.domElement.fire('pointerup',point);assert.equal(state.interaction,null);
renderer.domElement.fire('pointerdown',point);renderer.domElement.fire('pointerdown',{...point,pointerId:2});renderer.domElement.fire('pointerup',point);renderer.domElement.fire('pointerup',{...point,pointerId:2});assert.equal(state.interaction,null);
assert.equal(isTap({startX:0,startY:0,started:0,multi:false,dragged:false},{clientX:0,clientY:0},1000),false);
// The current viewpoint survives initial avatar creation, edits, and gestures.
await engine.setResident(defaultResident);step();assert.equal(state.perspective,false);assert.equal(avatar.root.visible,true);assert.equal(avatar.motionState.firstPerson,true);
const before=cameraPosition().clone();await engine.setResident({...defaultResident,height:195});step();assert.equal(state.perspective,false);assert(Math.abs(cameraPosition().y-residentEyeHeight(195))<.001);assert.equal(cameraPosition().x,before.x);assert.equal(cameraPosition().z,before.z);
engine.setThirdPerson(true);await engine.setResident({...defaultResident,height:150});step();assert.equal(state.perspective,true);engine.gesture();step();assert.equal(state.perspective,true);
engine.setThirdPerson(false);engine.gesture();step();assert.equal(state.perspective,false);
await engine.visit('commons');step();await engine.sit('commons-bench-6');step();assert.equal(state.pose.mode,'seated');assert.equal(state.perspective,false);
const hip=avatar.bones.Hips.getWorldPosition(new Three.Vector3()),upper=avatar.bones.LeftUpLeg.getWorldPosition(new Three.Vector3()),knee=avatar.bones.LeftLeg.getWorldPosition(new Three.Vector3()),foot=avatar.bones.LeftFoot.getWorldPosition(new Three.Vector3());
assert(Math.abs(hip.y-.675)<.004,'Avatar hips rest at the seat height');
assert(knee.y<upper.y&&knee.y>foot.y,'Seated knees bend between the hip and the planted foot');assert(knee.y-foot.y>.3,'Shins bend down from the knees');
assert(Math.abs(cameraPosition().y-seatEyeHeight({y:.675},150))<.001,'Seated viewpoint follows customized height');
const seatedSkirt=avatar.root.getObjectByName('Resident skirt').geometry.attributes.position.array.slice();
engine.setThirdPerson(true);step();assert.equal(state.perspective,true);await engine.stand();step();assert.equal(state.pose.mode,'walk');assert.equal(state.perspective,true);assert.notDeepEqual(avatar.root.getObjectByName('Resident skirt').geometry.attributes.position.array,seatedSkirt,'Standing restores the gown geometry');
engine.setThirdPerson(false);await engine.visit('house');step();await engine.sit('commons-bench-6');assert.equal(state.pose.mode,'walk');assert(state.errors.at(-1).includes('closer'));
await engine.visit('commons');step();const wall=new Three.Mesh(new Three.BoxGeometry(3,3,.2),new Three.MeshBasicMaterial());wall.position.set(0,1.5,19.5);renderer.scene.add(wall);step();
renderer.domElement.fire('pointerdown',point);renderer.domElement.fire('pointerup',point);assert.equal(state.interaction,null,'Opaque objects must block seat selection');await engine.sit('commons-bench-6');assert.equal(state.pose.mode,'walk','A stale selection cannot sit through a wall');wall.removeFromParent();
engine.suspend(true);await engine.sit('commons-bench-6');assert.equal(state.pose.mode,'walk');engine.suspend(false);
await engine.sit('commons-bench-6');step();await engine.overview();step();assert.equal(state.pose.mode,'overview');assert.equal(state.interaction,null);await engine.visit('house');step();assert.equal(state.pose.mode,'walk');assert.equal(state.perspective,false);
const countSeats=()=>{const ids=new Set();renderer.scene.traverse(o=>{if(o.userData.seatId)ids.add(o.userData.seatId);});return ids.size;};
engine.previewPlace(0,'garden');assert.equal(countSeats(),15,'Creation previews cannot be used as real furniture');engine.clearPreview();
engine.setCreations([{id:'test-garden',name:'Garden',plot:0,kind:'garden'},{id:'test-pavilion',name:'Pavilion',plot:1,kind:'pavilion'},{id:'test-fire',name:'Fire circle',plot:2,kind:'firepit'}]);assert.equal(countSeats(),24,'Community-created seating is interactive');
const actualWorld=globalThis.__interactionTest.world;
for(const seat of actualWorld.seats.values()){
 const exit=standingSpot(seat,actualWorld.collisions,actualWorld.platforms);assert(exit,'A safe approach exists for '+seat.id);
 const rig=renderer.camera.parent;rig.position.set(exit.x,exit.y,exit.z);rig.rotation.y=Math.atan2(-(seat.x-exit.x),-(seat.z-exit.z));step();
 await engine.sit(seat.id);step();assert.equal(state.pose.mode,'seated','Can sit on '+seat.id+': '+state.errors.at(-1));assert.equal(state.interaction.id,seat.id);
 assert(Math.abs(cameraPosition().y-seatEyeHeight(seat,150))<.001,'Eye height matches '+seat.id);
 await engine.stand();step();assert.equal(state.pose.mode,'walk');assert(walkable(state.pose.x,state.pose.z,actualWorld.collisions),'Stand clear of '+seat.id);
}
// Camera presets orbit the real avatar without changing its body heading or position.
await engine.visit('commons');step();
const rig=renderer.camera.parent,origin=rig.position.clone(),bodyYaw=avatar.root.rotation.y;
for(const [preset,angle] of [['rear',0],['front',Math.PI],['left',-Math.PI/2],['right',Math.PI/2]]){
 assert.equal(engine.setCameraView(preset),true);step();assert.equal(state.camera.preset,preset);
 assert(rig.position.distanceTo(origin)<.001);assert.equal(avatar.root.rotation.y,bodyYaw);
 const offset=new Three.Vector3(renderer.camera.position.x,0,renderer.camera.position.z).normalize();
 assert(offset.dot(new Three.Vector3(Math.sin(angle),0,Math.cos(angle)))>.999,'Correct avatar-relative position for '+preset);
 const aim=renderer.camera.getWorldDirection(new Three.Vector3()),target=rig.localToWorld(new Three.Vector3(0,residentEyeHeight(150)-.24,0));
 assert(aim.dot(target.sub(cameraPosition()).normalize())>.999,'Camera looks at the resident from '+preset);
}
engine.setCameraView('rear');step();engine.clearInteraction();
const drag={clientX:640,clientY:360,pointerId:5,button:0};
renderer.domElement.fire('pointerdown',drag);renderer.domElement.fire('pointermove',{...drag,clientX:880,clientY:405});renderer.domElement.fire('pointerup',{...drag,clientX:880,clientY:405});step();
assert.equal(state.camera.preset,'orbit');assert(state.camera.azimuth>300&&state.camera.azimuth<310);assert(state.camera.elevation>10);assert.equal(avatar.root.rotation.y,bodyYaw);assert.equal(state.interaction,null);
const orbitChoice={...state.camera};await engine.setResident({...defaultResident,height:175});engine.gesture();step();assert.deepEqual(state.camera,orbitChoice,'Avatar edits and gestures preserve the chosen orbit');
// Wheel and pinch change camera distance; neither moves the avatar nor picks furniture.
engine.setCameraView('rear');renderer.domElement.fire('wheel',{deltaY:-100,deltaMode:0});step();assert(state.camera.distance<3.2);assert(rig.position.distanceTo(origin)<.001);
engine.setCameraView('rear');renderer.domElement.fire('pointerdown',{...drag,clientX:600});renderer.domElement.fire('pointerdown',{...drag,pointerId:6,clientX:700});renderer.domElement.fire('pointermove',{...drag,pointerId:6,clientX:750});renderer.domElement.fire('pointerup',drag);renderer.domElement.fire('pointerup',{...drag,pointerId:6,clientX:750});step();assert(state.camera.distance<3.2);assert.equal(state.interaction,null);
// Slider arrow keys must not also turn the resident.
window.fire('keydown',{key:'ArrowLeft',target:{closest:()=>({})}});step();assert.equal(avatar.root.rotation.y,bodyYaw);
engine.setCameraOrbit({azimuth:1080+45,elevation:-100,distance:100});step();assert.equal(state.camera.azimuth,45);assert.equal(state.camera.elevation,-20);assert.equal(state.camera.distance,7);assert(cameraPosition().y>=.18-1e-6,'Orbit stays above the ground: '+cameraPosition().y);
engine.setCameraView('rear');step();const obstruction=rig.localToWorld(new Three.Vector3(0,0,2));actualWorld.collisions.push([obstruction.x-.25,obstruction.x+.25,obstruction.z-.25,obstruction.z+.25]);step();assert(Math.hypot(renderer.camera.position.x,renderer.camera.position.z)<2,'Orbit camera stops before a wall');actualWorld.collisions.pop();
engine.setCameraView('front');step();await engine.sit('commons-bench-6');step();assert.equal(state.pose.mode,'seated','Sitting works while viewing from in front of the avatar');assert.equal(state.camera.preset,'front');
const seatedOrigin=rig.position.clone(),seatedHeading=avatar.root.rotation.y;
engine.setCameraView('left');engine.setCameraOrbit({azimuth:315,elevation:30,distance:4});step();assert.equal(state.pose.mode,'seated');assert(rig.position.distanceTo(seatedOrigin)<.001);assert.equal(avatar.root.rotation.y,seatedHeading);
assert(Math.abs(avatar.bones.Hips.getWorldPosition(new Three.Vector3()).y-.675)<.004,'Orbit preserves seated hip alignment');
engine.setCameraView('first');step();assert.equal(renderer.camera.position.x,0);assert.equal(renderer.camera.position.z,0);assert.equal(avatar.root.visible,true);assert.equal(avatar.motionState.firstPerson,true);assert(Math.abs(cameraPosition().y-seatEyeHeight({y:.675},175))<.001);
engine.setCameraView('right');await engine.stand();step();assert.equal(state.camera.preset,'right');assert.equal(state.pose.mode,'walk');
await engine.overview();step();assert.equal(engine.setCameraView('front'),false,'Overview camera is not overwritten by an avatar preset');await engine.visit('house');step();assert.equal(state.camera.preset,'right','Travel preserves the selected view');
renderer.xr.isPresenting=true;assert.equal(engine.setCameraView('front'),false,'Headset camera is not overridden');assert.equal(engine.setCameraOrbit({azimuth:10}),false);renderer.xr.isPresenting=false;
engine.setCameraView('first');step();assert.equal(state.perspective,false);assert.equal(renderer.camera.position.x,0);assert.equal(renderer.camera.position.z,0);
// Priority 1: confirmable teleport, calibrated reach and robust pause behavior.
engine.setPreferences({movement:'teleport',reducedMotion:true,eyeHeight:180,reach:1.5});
await engine.visit('commons');step();assert(Math.abs(cameraPosition().y-1.8)<.001);
await engine.sit('commons-bench-6');assert.equal(state.pose.mode,'walk','Custom short reach blocks distant seats');
engine.setPreferences({reach:3.4});await engine.sit('commons-bench-6');step();assert.equal(state.pose.mode,'seated');await engine.stand();step();
await engine.visit('commons');step();const teleportOrigin=rig.position.clone();engine.move('back');step();assert(state.teleport,'Movement chooses a destination');assert(rig.position.distanceTo(teleportOrigin)<.001,'Choosing does not move the visitor');
const destination={...state.teleport};actualWorld.collisions.push([destination.x-.4,destination.x+.4,destination.z-.4,destination.z+.4]);assert.equal(await engine.confirmTeleport(),false,'Destination is rechecked at confirmation');assert(rig.position.distanceTo(teleportOrigin)<.001);actualWorld.collisions.pop();
await engine.confirmTeleport();step();assert(Math.hypot(rig.position.x-destination.x,rig.position.z-destination.z)<.001);assert.equal(state.teleport,null);
// A real touch ray can choose ground; a drag/pinch cannot choose a destination.
await engine.visit('commons');step();const groundPoint=new Three.Vector3(2,0,19).project(renderer.camera),groundTap={clientX:(groundPoint.x+1)*640,clientY:(1-groundPoint.y)*360,pointerId:10,pointerType:'touch',button:0};
renderer.domElement.fire('pointerdown',groundTap);renderer.domElement.fire('pointerup',groundTap);assert(state.teleport,'Touch ray chooses open ground');engine.clearTeleport();
renderer.domElement.fire('pointerdown',groundTap);renderer.domElement.fire('pointermove',{...groundTap,clientX:groundTap.clientX+50});renderer.domElement.fire('pointerup',{...groundTap,clientX:groundTap.clientX+50});assert.equal(state.teleport,null);
renderer.domElement.fire('pointerdown',groundTap);renderer.domElement.fire('pointerdown',{...groundTap,pointerId:11});renderer.domElement.fire('pointerup',groundTap);renderer.domElement.fire('pointerup',{...groundTap,pointerId:11});assert.equal(state.teleport,null);
await engine.visit('commons');step();engine.setPreferences({reducedMotion:false});const pausedOrigin=rig.position.clone(),pendingVisit=engine.visit('house');engine.suspend(true);await pendingVisit;step();assert(rig.position.distanceTo(pausedOrigin)<.001,'Opening a dialog cancels queued travel');engine.suspend(false);
engine.setPreferences({reducedMotion:true,movement:'smooth',eyeHeight:0});engine.hold('forward');step();document.visibilityState='hidden';document.fire('visibilitychange');const backgroundOrigin=rig.position.clone();step();assert(rig.position.distanceTo(backgroundOrigin)<.001);document.visibilityState='visible';document.fire('visibilitychange');step();assert(rig.position.distanceTo(backgroundOrigin)<.001,'Returning from background requires fresh input');
engine.setPreferences({quality:'high'});for(let i=0;i<250;i++)renderer.loop(testTime+=50);assert.equal(state.performance.quality,'high','Manual graphics does not auto-change');engine.setPreferences({quality:'auto'});for(let i=0;i<100;i++)renderer.loop(testTime+=50);assert.equal(state.performance.quality,'performance','Slow whole frames reduce automatic detail');
// Simulate actual WebXR poses and controller rays; GPU rendering is still omitted.
await engine.visit('commons');step();engine.setCameraView('right');const savedCamera={...state.camera};
nextSession=new XRSession();useXRSession(nextSession);const localHead=new Three.Vector3(.55,1.7,-.25);let tracked=true;
const grips=[{position:new Three.Vector3(.30,1.28,-.55),orientation:{x:0,y:0,z:0,w:1}},{position:new Three.Vector3(.80,1.28,-.55),orientation:{x:0,y:0,z:0,w:1}}];nextSession.inputSources.forEach((input,i)=>input.gripSpace={index:i});
xrFrame={getPose:space=>({transform:grips[space.index]}),getViewerPose:()=>tracked?{transform:{position:localHead,orientation:{x:0,y:0,z:0,w:1}}}:null};
await engine.enterVR();step(40);assert.equal(state.session,true);for(const [i,name]of ['LeftHand','RightHand'].entries()){const expected=rig.localToWorld(grips[i].position.clone());assert(avatar.bones[name].getWorldPosition(new Three.Vector3()).distanceTo(expected)<.025,'Resident hand follows its tracked grip pose');}assert.equal(state.camera.preset,'first');assert.equal(renderer.xr.referenceType,'local-floor');
const headPosition=()=>rig.localToWorld(localHead.clone());assert(Math.hypot(headPosition().x,headPosition().z-18)<.001,'Room-scale head offset is centered at spawn');assert(Math.abs(headPosition().y-1.7)<.001,'Standing VR preserves physical eye height');
const controller=renderer.xr.getController(0),menu=renderer.scene.getObjectByName('Snowglo VR menu');assert(menu.visible,'Headset opens with usable instructions');
function pointController(target){const worldOrigin=headPosition().add(new Three.Vector3(0,-.15,0));controller.position.copy(rig.worldToLocal(worldOrigin));const localTarget=rig.worldToLocal(target.clone());controller.quaternion.setFromUnitVectors(new Three.Vector3(0,0,-1),localTarget.sub(controller.position).normalize());controller.updateMatrixWorld(true);}
function clickMenu(x,y){assert(menu.visible);pointController(menu.localToWorld(new Three.Vector3((x/1024-.5)*1.15,(.5-y/1024)*1.15,0)));controller.dispatchEvent({type:'selectstart'});}
clickMenu(512,347);assert.equal(menu.visible,false,'Controller ray activates Continue exploring');
const startHead=headPosition().clone();step(1);nextSession.inputSources[1].gamepad.axes[2]=1;step(1);assert(Math.abs(rig.rotation.y-(Math.PI-Math.PI/6))<.001,'Right stick snaps once by selected angle');assert(headPosition().distanceTo(startHead)<.001,'Snap turn pivots around the actual head');const snapped=rig.rotation.y;step();assert.equal(rig.rotation.y,snapped,'Holding a stick does not repeat snap turns');nextSession.inputSources[1].gamepad.axes[2]=0;step(1);
engine.setPreferences({xrMovement:'smooth'});step(1);nextSession.inputSources[0].gamepad.axes[3]=-1;step(4);const moved=headPosition().clone();assert(moved.distanceTo(startHead)>.05,'Head-directed smooth movement works');tracked=false;step();const lost=headPosition().clone();assert.equal(state.tracking,false);step();assert(headPosition().distanceTo(lost)<.001,'Tracking loss stops locomotion');tracked=true;step();assert.equal(state.tracking,true);assert(menu.visible);clickMenu(512,347);step();assert(headPosition().distanceTo(lost)<.001,'Held stick cannot resume movement after tracking returns');nextSession.inputSources[0].gamepad.axes[3]=0;step(1);
engine.setPreferences({reducedMotion:false});const pendingXRVisit=engine.visit('house');tracked=false;step(1);await pendingXRVisit;assert(headPosition().distanceTo(lost)<.001,'Tracking loss cancels a pending teleport');tracked=true;step();engine.setPreferences({reducedMotion:true});clickMenu(512,347);
// Controller menu changes movement/reach and calibrates a physically seated player.
controller.dispatchEvent({type:'squeezestart'});assert(menu.visible);clickMenu(272,463);assert.equal(state.comfort.xrMovement,'teleport');clickMenu(752,579);assert.equal(state.comfort.reach,4);
localHead.y=1.15;step();clickMenu(272,649);step();assert.equal(state.comfort.seatedPlay,true);assert(Math.abs(headPosition().y-residentEyeHeight(175))<.001,'Seated calibration restores resident standing height');
engine.setPreferences({eyeHeight:165});assert.equal(engine.calibrateHeight(),true);step();assert(Math.abs(headPosition().y-1.65)<.001);
await engine.visit('commons');step();pointController(new Three.Vector3(0,.675,20.5));controller.dispatchEvent({type:'selectstart'});assert.equal(state.interaction?.id,'commons-bench-6');assert(menu.visible);clickMenu(512,347);step();assert.equal(state.pose.mode,'seated');assert(Math.hypot(headPosition().x-actualWorld.seats.get('commons-bench-6').x,headPosition().z-actualWorld.seats.get('commons-bench-6').z)<.001,'Seated camera accounts for physical room offset');assert(Math.abs(headPosition().y-(.675+1.65-(await import('../lib/interaction-model.js')).residentHipHeight(175)))<.001);
clickMenu(512,347);step();assert.equal(state.pose.mode,'walk');assert(walkable(headPosition().x,headPosition().z,actualWorld.collisions),'Headset Stand action returns to a clear spot');
await engine.visit('commons');step();pointController(new Three.Vector3(2,0,19));controller.dispatchEvent({type:'selectstart'});step();assert(state.teleport,'A controller ray chooses a clear ground destination');const xrDestination={...state.teleport};clickMenu(512,347);step();assert(Math.hypot(headPosition().x-xrDestination.x,headPosition().z-xrDestination.z)<.001,'Headset menu confirms teleport');
nextSession.visibilityState='visible-blurred';nextSession.fire('visibilitychange');const hiddenHead=headPosition().clone();engine.move('forward');step();assert(headPosition().distanceTo(hiddenHead)<.001);nextSession.visibilityState='visible';nextSession.fire('visibilitychange');
controller.dispatchEvent({type:'squeezestart'});clickMenu(752,811);step();assert.equal(state.session,false);assert.deepEqual(state.camera,savedCamera,'Exiting VR restores the prior desktop camera');assert.equal(nextSession.listeners.get('visibilitychange').size,0);
engine.setCameraView('front');const rejectedCamera={...state.camera};nextSession=Object.assign(new Error('Denied'),{name:'NotAllowedError'});useXRSession(nextSession);await assert.rejects(engine.enterVR(),/Allow the headset request/);assert.deepEqual(state.camera,rejectedCamera,'A denied request preserves the current camera');
// A headset without floor tracking still receives an explicit seated/standing calibration.
nextSession=new XRSession();useXRSession(nextSession);nextSession.floorSupported=false;await engine.enterVR();step();assert.equal(renderer.xr.referenceType,'local');assert(Math.abs(headPosition().y-1.65)<.001);renderer.domElement.fire('webglcontextlost');assert(nextSession.ended,'Graphics loss exits VR to show recovery controls');step();xrFrame=undefined;
assert(state.sceneError.includes('3D graphics paused'));const contextOrigin=rig.position.clone();engine.move('forward');step();assert(rig.position.distanceTo(contextOrigin)<.001,'Graphics loss blocks locomotion');

const sourceWorld=readFileSync(root+'app/world.tsx','utf8');assert(!sourceWorld.includes('setThirdPerson(true)'),'Avatar save/gesture UI must not force third person');
engine.dispose();assert.equal(renderer.loop,null);assert([...renderer.domElement.listeners.values()].every(list=>list.size===0),'Canvas handlers are removed on disposal');
console.log('Passed with real Three.js geometry, raycasting and avatar skeleton: visitor/created/edited viewpoints, tap vs drag/pinch/cancel, seated eye and hip alignment, bent legs and gown restoration, standing and travel recovery, reach and wall checks, saved/preview furniture registration, rear/front/side presets, independent standing and seated orbit, wheel/pinch zoom, floor and wall camera limits, view preservation, cleanup, confirmable touch/keyboard/headset teleport, eye/reach calibration, automatic quality, real controller menu raycasts, room-offset snap turns, tracking/background/context loss, seated VR, and session exit/floor fallback. GPU rendering was not exercised.');
