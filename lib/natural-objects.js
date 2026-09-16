import * as T from 'three';
import {easeBody} from './body-motion';

export const insideBounds=(point,bounds,padding=0)=>!!point&&!!bounds&&point.x>bounds[0]-padding&&point.x<bounds[1]+padding&&point.z>bounds[2]-padding&&point.z<bounds[3]+padding;

// IDs, revisions, reservations and explicit commands are shared-object boundaries.
// Solo actions and authoritative room snapshots share the same geometry.
export function buildHouseObjects(scene,{wood,white,dark,fabric,teal,collisions,seats}) {
 const objects=new Map(),coasters=[],motions=new Map();let held=null,disposed=false,shared=null,sharedMe=null,sharedAt=0;
 const ceramic=new T.MeshStandardMaterial({color:'#799a92',roughness:.28,metalness:0});
 function mesh(geometry,material,parent=scene){const m=new T.Mesh(geometry,material);m.castShadow=true;m.receiveShadow=true;parent.add(m);return m;}
 function box(parent,x,y,z,w,h,d,material){const m=mesh(new T.BoxGeometry(w,h,d),material,parent);m.position.set(x,y,z);return m;}
 function cylinder(parent,x,y,z,top,bottom,height,material){const m=mesh(new T.CylinderGeometry(top,bottom,height,32),material,parent);m.position.set(x,y,z);return m;}
 function entry(id,kind,label,root,point,extra={}){const o={id,kind,label,root,point,state:0,visual:0,revision:0,busy:false,owner:null,meshes:[],...extra};root.traverse(m=>{if(m.isMesh){m.userData.objectId=id;o.meshes.push(m);}});objects.set(id,o);return o;}
 function collider(bounds){const b=[...bounds];collisions.push(b);return b;}
 function applyCollider(o){if(!o.collider)return;if(o.busy){o.collider.splice(0,4,...o.sweep);return;}if(o.kind==='door'){const b=new T.Box3().setFromObject(o.root);o.collider.splice(0,4,b.min.x-.18,b.max.x+.18,b.min.z-.18,b.max.z+.18);}else if(o.kind==='drawer'){o.collider.splice(0,4,2.65,4.35,8.08-o.visual*.52-.2,8.3);}}
 // The rear doorway is 1.6 m wide. Its hinge and collision envelope move together.
 const doorRoot=new T.Group();doorRoot.position.set(-.78,.62,10.02);scene.add(doorRoot);
 box(doorRoot,.78,1.37,0,1.56,2.74,.1,wood);
 const inset=new T.MeshStandardMaterial({color:'#cad6ce',roughness:.44});box(doorRoot,.78,1.75,-.056,1.2,1.42,.018,inset);box(doorRoot,.78,1.75,.056,1.2,1.42,.018,inset);
 for(const z of [-.10,.10])box(doorRoot,1.37,1.12,z,.22,.04,.055,dark);
 const door=entry('house-garden-door','door','Garden door',doorRoot,new T.Vector3(1.37,1.12,-.1),{sweep:[-1.03,1.03,9.72,11.84],collider:collider([0,0,0,0]),duration:1.15});
 applyCollider(door);
 // A switch at arm height controls a real warm point light and the shade glow.
 const lampRoot=new T.Group();lampRoot.position.set(-5.05,.62,4.1);scene.add(lampRoot);
 cylinder(lampRoot,0,.05,0,.24,.27,.1,dark);cylinder(lampRoot,0,.87,0,.027,.027,1.65,dark);
 const shadeMaterial=fabric.clone();shadeMaterial.side=T.DoubleSide;shadeMaterial.emissive=new T.Color('#ffcc80');
 const shade=mesh(new T.CylinderGeometry(.19,.35,.4,32,1,true),shadeMaterial,lampRoot);shade.position.y=1.77;
 const bulbMaterial=new T.MeshStandardMaterial({color:'#fff4d2',emissive:'#ffc87e'}),bulb=mesh(new T.SphereGeometry(.08,16,12),bulbMaterial,lampRoot);bulb.position.y=1.7;
 box(lampRoot,.045,.98,0,.065,.12,.07,dark);
 const lampLight=new T.PointLight('#ffce93',0,7,2);lampLight.position.set(0,1.7,0);lampRoot.add(lampLight);
 const lamp=entry('house-reading-lamp','lamp','Reading lamp',lampRoot,new T.Vector3(.045,.98,0),{duration:.35,light:lampLight});
 collider([-5.3,-4.8,3.85,4.35]);
 // Open cabinet shell, with a shallow, genuinely hollow drawer on runners.
 box(scene,3.7,.7,8.9,3.5,.15,1.5,white);box(scene,3.7,1.23,9.61,3.5,1.13,.08,white);
 for(const x of [1.99,5.41])box(scene,x,1.23,8.9,.08,1.13,1.5,white);
 box(scene,3.7,1.07,8.15,3.5,.61,.08,white);box(scene,2.25,1.54,8.15,.61,.32,.08,white);box(scene,4.85,1.54,8.15,1.2,.32,.08,white);
 const drawerRoot=new T.Group();drawerRoot.position.set(3.5,1.4,8.12);scene.add(drawerRoot);
 box(drawerRoot,0,.12,0,1.48,.28,.09,wood);box(drawerRoot,0,.0,.38,1.4,.045,.78,wood);
 for(const x of [-.7,.7])box(drawerRoot,x,.12,.39,.045,.23,.73,wood);box(drawerRoot,0,.12,.76,1.4,.23,.04,wood);box(drawerRoot,0,.14,-.08,.32,.035,.05,dark);
 box(drawerRoot,.25,.044,.33,.32,.035,.3,fabric);
 const drawer=entry('house-kitchen-drawer','drawer','Kitchen drawer',drawerRoot,new T.Vector3(0,.14,-.10),{sweep:[2.55,4.45,7.34,8.38],collider:collider([0,0,0,0]),duration:.85});applyCollider(drawer);
 // Every cup has a stable home and may be put on any vacant coaster.
 function cup(id,label,x,y,z){
  const coasterRoot=new T.Group();coasterRoot.position.set(x,y,z);scene.add(coasterRoot);cylinder(coasterRoot,0,.012,0,.115,.115,.024,wood);
  const cupRoot=new T.Group();cupRoot.position.set(x,y+.024,z);scene.add(cupRoot);
  const outline=[[0,0],[.054,0],[.069,.018],[.075,.15],[.073,.169],[.063,.169],[.062,.15],[.052,.026],[0,.026]].map(([x,y])=>new T.Vector2(x,y));
  mesh(new T.LatheGeometry(outline,40),ceramic,cupRoot);
  const handle=mesh(new T.TorusGeometry(.046,.012,10,24),ceramic,cupRoot);handle.position.set(.089,.096,0);
  // A small hit volume makes the open handle usable by touch and controller rays.
  const hitArea=cylinder(cupRoot,0,.09,0,.11,.11,.18,new T.MeshBasicMaterial({transparent:true,opacity:0,depthWrite:false}));hitArea.castShadow=false;hitArea.receiveShadow=false;
  const o=entry(id,'cup',label,cupRoot,new T.Vector3(.089,.096,0),{duration:.8,home:id+'-coaster',hand:'right'});
  const coaster={id:id+'-coaster',root:coasterRoot,position:new T.Vector3(x,y+.024,z),occupant:id};coasters.push(coaster);o.coaster=coaster.id;
  coasterRoot.traverse(m=>{if(m.isMesh)m.userData.coasterId=coaster.id;});
 }
 cup('house-coffee-cup','Living room cup',-1.6,1.135,3.91);
 cup('deck-tea-cup','Ocean deck cup',2.6,1.03,-2.7);
 for(const seat of seats.values())if(seat.backrest){seat.kind='lounger';seat.recline=0;seat.reclined=false;seat.revision=0;seat.busy=false;objects.set(seat.id,seat);}
 function point(o){if(o.kind==='lounger')return new T.Vector3(o.x,o.y+.04,o.z);o.root.updateWorldMatrix(true,false);return o.root.localToWorld(o.point.clone());}
 function stateLabel(o){return o.busy?'In use':o.kind==='lamp'?(o.state?'On':'Off'):o.kind==='cup'?(held?.id===o.id?'In your hand':'On a coaster'):o.kind==='lounger'?(o.reclined?'Reclined':'Upright'):(o.state?'Open':'Closed');}
 function command(o){return o.kind==='lamp'?(o.state?'off':'on'):o.kind==='cup'?(held?.id===o.id?'putdown':'pickup'):o.kind==='lounger'?(o.reclined?'upright':'recline'):(o.state?'close':'open');}
 function reason(o,actorPoint){if(!o)return 'This object is no longer here.';if(o.busy)return 'This object is moving. Wait a moment.';if(o.owner&&o.owner!=='visitor')return 'Someone else is using this object.';if(o.kind==='cup'&&held&&held.id!==o.id)return 'Your hand is full. Put down your cup first.';if(insideBounds(actorPoint,o.sweep))return o.kind==='door'?'Step out of the door’s swing before moving it.':'Step back to give the drawer room to slide.';return null;}
 function apply(o,value){o.visual=value;if(o.kind==='door')o.root.rotation.y=-Math.PI/2*value;if(o.kind==='drawer')o.root.position.z=8.12-.52*value;if(o.kind==='lamp'){lampLight.intensity=value*6;shadeMaterial.emissiveIntensity=value*.45;bulbMaterial.emissiveIntensity=value*3;}if(o.kind==='lounger'){o.recline=value;o.backrest.rotation.x=T.MathUtils.lerp(-1.04,-.65,value);o.z=T.MathUtils.lerp(-3.05,-2.1,value);}o.root?.updateMatrixWorld(true);applyCollider(o);}
 function returnHeld(){if(shared)return;cancel();if(!held)return;const o=held,home=coasters.find(c=>!c.occupant&&c.id===o.home)||coasters.find(c=>!c.occupant);if(home){home.occupant=o.id;o.coaster=home.id;o.root.position.copy(home.position);o.root.quaternion.identity();}o.owner=null;o.revision++;held=null;}
 function cancel(){if(shared)return;for(const [id,m]of motions){const o=objects.get(id);o.busy=false;o.owner=held?.id===id?'visitor':null;apply(o,m.from);if(o.kind==='cup'){o.root.position.copy(m.origin);o.root.quaternion.copy(m.quaternion);}m.resolve(false);}motions.clear();}
 function start(id,action,{expectedRevision,actorPoint=null,coaster=null,hand='right',onFeedback=()=>{}}={}){
  const o=objects.get(id);if(!o||reason(o,actorPoint)||motions.size||expectedRevision!==undefined&&o.revision!==expectedRevision||action!==command(o))return Promise.resolve(false);
  if(o.kind==='cup'&&action==='pickup'&&held||action==='putdown'&&(!coaster||!coasters.includes(coaster)||coaster.occupant))return Promise.resolve(false);
  o.busy=true;o.owner='visitor';o.hand=hand;const to=['open','on','recline','pickup'].includes(action)?1:0;
  const m={action,from:o.visual||0,to,t:0,coaster,origin:o.root?.position.clone(),quaternion:o.root?.quaternion.clone(),onFeedback,resolve:null};
  if(['door','drawer'].includes(o.kind))onFeedback(o.kind,point(o),'start');applyCollider(o);
  return new Promise(resolve=>{m.resolve=resolve;motions.set(id,m);});
 }
 function applyShared(value,me,onFeedback=()=>{}){if(!shared)cancel();const old=shared;shared=value;sharedMe=me;sharedAt=performance.now();held=null;for(const c of coasters)c.occupant=null;
  if(!value){for(const o of objects.values()){o.busy=false;o.owner=null;if(o.kind==='cup'){const c=coasters.find(c=>c.id===o.home);if(c){c.occupant=o.id;o.coaster=c.id;o.root.position.copy(c.position);o.root.quaternion.identity();o.root.visible=true;}}}return;}
  for(const [id,state]of Object.entries(value.objects)){const o=objects.get(id);if(!o)continue;const changed=old&&old.objects[id]?.revision!==state.revision;o.state=state.state;o.revision=state.revision;o.owner=state.holder===me?'visitor':state.holder;o.hand=state.hand;o.coaster=state.coaster;if(o.kind==='cup'){if(state.holder===me)held=o;const c=coasters.find(c=>c.id===state.coaster);if(c)c.occupant=id;}if(o.kind==='lounger')o.reclined=!!state.state;if(!old&&o.kind!=='cup')apply(o,state.state);if(changed&&state.command)onFeedback(o.kind==='cup'?'ceramic':o.kind==='lounger'?'fabric':o.kind==='door'||o.kind==='drawer'?o.kind:'click',point(o),'complete');}
 }
 function update(dt,{reduced=false,paused=false,actorPoint,carryPose,remoteCarryPose,onBlocked=()=>{}}={}){
  if(disposed)return;
  if(shared){const now=shared.serverTime+performance.now()-sharedAt;for(const [id,state]of Object.entries(shared.objects)){const o=objects.get(id);if(!o)continue;o.busy=state.until>now;const factor=reduced?1:1-Math.exp(-dt*9);if(o.kind==='cup'){const pose=state.holder?(state.holder===sharedMe?carryPose?.(state.hand):remoteCarryPose?.(state.holder,state.hand)):null,c=coasters.find(c=>c.id===state.coaster);o.root.visible=!state.holder||state.holder===sharedMe||!!pose;if(pose){o.root.position.lerp(pose.position,factor);o.root.quaternion.slerp(pose.quaternion,factor);}else if(c){o.root.position.lerp(c.position,factor);o.root.quaternion.slerp(new T.Quaternion(),factor);}}else apply(o,T.MathUtils.lerp(o.visual||0,state.state,factor));applyCollider(o);}return;}
  if(paused)return;
  for(const [id,m]of motions){const o=objects.get(id);if(insideBounds(actorPoint,o.sweep)){cancel();onBlocked('The space became blocked. Step clear and try again.');return;}m.t=Math.min(1,m.t+(reduced?1:dt/(o.duration||.9)));const t=easeBody(m.t);
   if(o.kind==='cup'){
    const pose=carryPose?.(o.hand),destination=m.action==='pickup'?pose?.position:m.coaster?.position;
    if(!destination){cancel();onBlocked('Your hand is not ready. Try again when your body has loaded.');return;}
    o.root.position.lerpVectors(m.action==='pickup'?m.origin:(pose?.position||m.origin),destination,easeBody(Math.max(0,(m.t-.25)/.75)));
    o.root.quaternion.slerpQuaternions(m.action==='pickup'?m.quaternion:(pose?.quaternion||m.quaternion),m.action==='pickup'?pose.quaternion:new T.Quaternion(),t);
   }else apply(o,T.MathUtils.lerp(m.from,m.to,t));
   if(m.t<1)continue;
   motions.delete(id);o.busy=false;o.state=m.to;o.revision++;o.owner=null;
   if(o.kind==='cup'){if(m.action==='pickup'){const c=coasters.find(c=>c.id===o.coaster);if(c)c.occupant=null;held=o;o.owner='visitor';o.coaster=null;}else{m.coaster.occupant=o.id;o.coaster=m.coaster.id;held=null;o.root.position.copy(m.coaster.position);o.root.quaternion.identity();}}
   if(o.kind==='lounger')o.reclined=!!m.to;
   applyCollider(o);m.onFeedback(o.kind==='cup'?'ceramic':o.kind==='lounger'?'fabric':'click',point(o),'complete');m.resolve(true);
  }
  if(held&&!held.busy){const pose=carryPose?.(held.hand);if(pose){held.root.position.copy(pose.position);held.root.quaternion.copy(pose.quaternion);}}
 }
 return {applyShared,objects,coasters,point,stateLabel,command,reason,start,update,cancel,returnHeld,get held(){return held;},get busy(){return motions.size>0||!!shared&&Object.values(shared.objects).some(o=>o.actor===sharedMe&&o.until>shared.serverTime+performance.now()-sharedAt);},get active(){if(shared){const found=Object.entries(shared.objects).find(([id,o])=>o.actor===sharedMe&&o.until>shared.serverTime+performance.now()-sharedAt&&objects.has(id));if(found){const [id,o]=found;return {object:objects.get(id),action:objects.get(id).kind==='cup'?(o.holder?'pickup':'putdown'):command(objects.get(id)),t:Math.min(1,Math.max(0,(shared.serverTime+performance.now()-sharedAt-o.started)/(o.until-o.started)))};}return null;}const [id,m]=motions.entries().next().value||[];return id?{object:objects.get(id),...m}:null;},dispose(){disposed=true;returnHeld();}};
}
