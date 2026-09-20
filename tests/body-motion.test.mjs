import assert from 'node:assert/strict';
import {Three,source,instantiateResident,defaultResident,createWorld,renderer,avatar,residentEyeHeight,seatEyeHeight,walkable,XRSession,useXRSession} from './world-fixture.mjs';
const point=(model,name)=>model.bones[name].getWorldPosition(new Three.Vector3());

// Test actual skeletons at the ends of the customization range, not just an ideal chain.
for(const [height,build]of [[150,0],[172,50],[195,100]]){
 const model=instantiateResident(source,{...defaultResident,height,build,outfit:'casual'});
 const body=model.meshes.find(m=>m.name==='Human'),whole=body.geometry.index.count;
 model.setFirstPerson(true);assert(body.geometry.index.count<whole);assert(body.geometry.index.count>whole*.4);
 for(const index of body.geometry.index.array)assert(body.geometry.attributes.position.getY(index)<1.5,'First person removes the head surface without removing the body');
 model.setFirstPerson(false);assert.equal(body.geometry.index.count,whole,'External views restore the complete mesh');
 let previous=null,plantedSamples=0;
 for(let i=0;i<220;i++){
  model.root.position.z+=.012;model.root.position.x+=i>110?.006:0;
  model.animate(1/60,.45,'idle',true,{ground:()=>0});const state=model.motionState,feet=['LeftFoot','RightFoot'].map(n=>point(model,n));
  for(let side=0;side<2;side++){
   assert(feet[side].distanceTo(state.feet[side])<.004,'Foot reaches its target at every supported build');
   if(previous?.stance[side]&&state.stance[side]){assert(feet[side].distanceTo(previous.feet[side])<.002,'Planted foot does not slide while the body moves');plantedSamples++;}
  }
  previous={feet,stance:state.stance};
 }
 assert(plantedSamples>100);
 // A large discontinuity resets stance instead of stretching limbs back to the old place.
 model.root.position.x+=15;model.animate(1/60,0,'idle',true,{ground:()=>0});assert(model.motionState.feet.every(p=>Math.abs(p.x-model.root.position.x)<.4));
 model.resetMotion();model.root.position.set(0,0,0);model.animate(1/60,0,'idle',true,{ground:()=>0});
 const shoulder=point(model,'LeftArm'),target=shoulder.clone().add(new Three.Vector3(.06,-.16,.26));
 for(let i=0;i<60;i++)model.animate(1/60,0,'idle',true,{ground:()=>0,reach:target,gaze:target});
 assert(point(model,'LeftHand').distanceTo(target)<.01,'The reaching hand contacts an attainable target');
 const distant=shoulder.clone().add(new Three.Vector3(5,0,5));for(let i=0;i<60;i++)model.animate(1/60,0,'idle',true,{ground:()=>0,reach:distant});
 assert(point(model,'LeftHand').distanceTo(point(model,'LeftArm'))<.7,'Distant interaction does not stretch the arm');
 const headBefore=model.bones.Head.quaternion.clone();for(let i=0;i<30;i++)model.animate(1/60,0,'idle',false,{ground:()=>0,gaze:new Three.Vector3(-1,1.6,2)});assert(model.bones.Head.quaternion.angleTo(headBefore)>.05,'Gaze follows an intentional target');
 model.resetMotion();model.root.position.set(0,0,0);for(let i=0;i<70;i++){model.root.position.z+=6.8/60;model.animate(1/60,2.5,'idle',true,{ground:()=>0});for(const [side,name]of ['LeftFoot','RightFoot'].entries())assert(point(model,name).distanceTo(model.motionState.feet[side])<.004,'Acceleration retimes the swing before a limb overextends');}
 model.dispose();
}

// The complete world owns one body from visitor entry through saved customization.
const state={body:null,action:null,pose:null,interaction:null,errors:[]};
const engine=createWorld({clientWidth:1280,clientHeight:720,appendChild(){}},{preferences:{reducedMotion:false},onInteractionError:v=>state.errors.push(v),onBodyStatus:v=>state.body=v,onBodyAction:v=>state.action=v,onPose:v=>state.pose=v,onInteraction:v=>state.interaction=v});
await Promise.resolve();await Promise.resolve();let time=100,frame;const step=(n=1)=>{for(let i=0;i<n;i++)renderer.loop(time+=1000/60,frame);};step(12);
await new Promise(r=>setTimeout(r,0)); // let the deferred first-frame body load settle
step(2); // run frames with the loaded body so visibility/first-person apply
assert.equal(state.body,'ready');assert(avatar.root.visible);assert.equal(avatar.motionState.firstPerson,true);
const visitorId=avatar.root.id,position=renderer.camera.getWorldPosition(new Three.Vector3());
await engine.setResident({...defaultResident,height:181});step(12);assert.equal(avatar.root.id,visitorId,'Customization reuses the same embodied resident');assert(avatar.motionState.firstPerson);assert.equal(renderer.camera.getWorldPosition(new Three.Vector3()).x,position.x);
engine.lookAtBody();step(12);const ray=new Three.Raycaster();const visibleBody=[-.4,0,.4].some(x=>[-.6,-.3,0,.3].some(y=>{ray.setFromCamera(new Three.Vector2(x,y),renderer.camera);return ray.intersectObject(avatar.root,true).some(hit=>hit.object.isMesh&&hit.object.visible);}));assert(visibleBody,'Looking down sees actual body geometry');
engine.setPreferences({showBody:false});step();assert.equal(avatar.root.visible,false);engine.setPreferences({showBody:true});step();assert(avatar.root.visible);
await engine.visit('commons');step(12);const initialEye=renderer.camera.getWorldPosition(new Three.Vector3()).y;
const sitting=engine.sit('commons-bench-6');step(40);assert.equal(state.action,'Sitting down…',JSON.stringify({errors:state.errors,pose:state.pose}));assert(avatar.motionState.seated>0&&avatar.motionState.seated<1,'Knees bend during the transition');const midEye=renderer.camera.getWorldPosition(new Three.Vector3()).y;assert(midEye<initialEye&&midEye>seatEyeHeight({y:.675},181));
step(80);assert.equal(await sitting,true);assert.equal(state.pose.mode,'seated');assert.equal(state.action,null);assert(Math.abs(point(avatar,'Hips').y-.675)<.004,'Hip finishes on the seat surface');
for(const side of ['Left','Right'])assert(point(avatar,side+'Foot').y<.1,'Feet rest at the commons floor');
const standing=engine.stand();step(20);assert.equal(state.action,'Standing up…');assert(avatar.motionState.seated>0&&avatar.motionState.seated<1);step(80);assert.equal(await standing,true);assert.equal(state.pose.mode,'walk');assert(walkable(state.pose.x,state.pose.z));assert(Math.abs(renderer.camera.getWorldPosition(new Three.Vector3()).y-residentEyeHeight(181))<.002);
await engine.visit('commons');step(12);const beforeCancel=renderer.camera.getWorldPosition(new Three.Vector3()),cancelled=engine.sit('commons-bench-6');step(25);engine.suspend(true);assert.equal(await cancelled,false);step(12);assert(renderer.camera.getWorldPosition(new Three.Vector3()).distanceTo(beforeCancel)<.002,'Interrupted seating restores the safe standing position');assert.equal(state.action,null);engine.suspend(false);
engine.setPreferences({reducedMotion:true});await engine.sit('commons-bench-6');step();assert.equal(state.pose.mode,'seated','Reduced motion changes posture immediately');await engine.stand();step();assert.equal(state.pose.mode,'walk');
// Animated headset posture preserves tracked head offsets and cancels on tracking loss.
engine.setPreferences({reducedMotion:false});await engine.visit('commons');step(12);const session=new XRSession();useXRSession(session);let tracked=true;const localHead=new Three.Vector3(.3,1.7,.1);frame={getViewerPose:()=>tracked?{transform:{position:localHead,orientation:{x:0,y:0,z:0,w:1}}}:null};
await engine.enterVR();step(12);const head=()=>renderer.camera.parent.localToWorld(localHead.clone()),beforeXR=head();
const interruptedXR=engine.sit('commons-bench-6');step(40);assert(head().y<beforeXR.y,'The tracked view follows the lowering body');tracked=false;step(1);assert.equal(await interruptedXR,false);assert(head().distanceTo(beforeXR)<.002,'Tracking interruption restores the safe headset pose');
tracked=true;step(12);const seatedXR=engine.sit('commons-bench-6');step(45);const beforeLean=head();localHead.x+=.12;step(1);assert(head().distanceTo(beforeLean)>.10,'Physical head movement remains live during the sitting animation');step(75);assert.equal(await seatedXR,true);assert.equal(state.pose.mode,'seated');const seatedHip=point(avatar,'Hips');localHead.x+=.10;step(10);assert(point(avatar,'Hips').distanceTo(seatedHip)<.002,'Leaning keeps the hips anchored to the seat');const stoodXR=engine.stand();step(120);assert.equal(await stoodXR,true);assert.equal(state.pose.mode,'walk');await session.end();engine.dispose();

console.log('Passed customized first-person mesh visibility, planted feet at three body sizes, actual reachable-hand contact, arm limits, gaze, visitor-to-resident continuity, body inspection, animated seated/standing camera and joints, safe interruption, and reduced-motion seating. GPU rendering was not exercised.');
