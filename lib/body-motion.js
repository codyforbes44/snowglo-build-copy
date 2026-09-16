import * as T from 'three';

const up=new T.Vector3(0,1,0);
export const easeBody=t=>{t=T.MathUtils.clamp(t,0,1);return t*t*(3-2*t);};
export function setWorldQuaternion(bone,quaternion){
 const parent=bone.parent.getWorldQuaternion(new T.Quaternion());
 bone.quaternion.copy(parent.invert().multiply(quaternion));bone.updateMatrixWorld(true);
}
// Solve in world space so customized proportions and parent rotations remain intact.
export function solveLimb(upper,lower,end,target,pole){
 if(!upper||!lower||!end||!target?.toArray().every(Number.isFinite))return false;
 upper.updateWorldMatrix(true,true);
 // Remove the armature's non-uniform build scaling before solving the joint triangle.
 let frame=upper;while(frame.parent?.isBone)frame=frame.parent;frame=frame.parent;
 const inverse=frame.matrixWorld.clone().invert(),point=bone=>bone.getWorldPosition(new T.Vector3()).applyMatrix4(inverse);
 const orientation=bone=>{const q=new T.Quaternion();new T.Matrix4().multiplyMatrices(inverse,bone.matrixWorld).decompose(new T.Vector3(),q,new T.Vector3());return q;};
 const a=point(upper),b=point(lower),c=point(end),localTarget=target.clone().applyMatrix4(inverse),localPole=pole.clone().transformDirection(inverse);
 const first=a.distanceTo(b),second=b.distanceTo(c),direction=localTarget.clone().sub(a),requested=direction.length();
 if(first<.001||second<.001||requested<.001)return false;
 direction.normalize();const distance=T.MathUtils.clamp(requested,Math.abs(first-second)+.001,first+second-.001);
 const bend=localPole.addScaledVector(direction,-localPole.dot(direction));if(bend.lengthSq()<.001)bend.crossVectors(direction,Math.abs(direction.y)<.9?up:new T.Vector3(1,0,0));bend.normalize();
 const along=(first*first-second*second+distance*distance)/(2*distance),height=Math.sqrt(Math.max(0,first*first-along*along));
 const knee=a.clone().addScaledVector(direction,along).addScaledVector(bend,height),tip=a.clone().addScaledVector(direction,distance);
 const rotate=(bone,from,to)=>{const delta=new T.Quaternion().setFromUnitVectors(from.normalize(),to.normalize()),desired=delta.multiply(orientation(bone));bone.quaternion.copy(orientation(bone.parent).invert().multiply(desired));bone.updateMatrixWorld(true);};
 rotate(upper,b.clone().sub(a),knee.clone().sub(a));
 const joint=point(lower),current=point(end);rotate(lower,current.sub(joint),tip.sub(joint));return requested<=first+second;
}


// Feet stay fixed during stance. A lifted foot travels to its next planted position.
export function createFootPlanner(){
 let feet=null,previous=null,previousYaw=0,velocity=new T.Vector3(),lastSide=1;
 function reset(){feet=null;previous=null;velocity.set(0,0,0);}
 function update(dt,root,restFeet,floorAt,enabled=true,canStand=()=>true){
  const position=root.getWorldPosition(new T.Vector3()),rotation=root.getWorldQuaternion(new T.Quaternion()),forward=new T.Vector3(0,0,1).applyQuaternion(rotation),yaw=Math.atan2(forward.x,forward.z);
  const safePoint=v=>{if(canStand(v.x,v.z))return v;for(const t of [.75,.5,.25,0]){const candidate=position.clone().lerp(v,t);if(canStand(candidate.x,candidate.z))return candidate;}return position.clone();};
  const ideals=restFeet.map(p=>{const v=safePoint(root.localToWorld(p.clone()));v.y=floorAt(v.x,v.z)+p.y*root.scale.y;return v;});
  const jump=previous&&position.distanceTo(previous)>.5,turn=Math.atan2(Math.sin(yaw-previousYaw),Math.cos(yaw-previousYaw));
  if(!feet||jump||Math.abs(turn)>1.7){feet=ideals.map(p=>({plant:p.clone(),from:p.clone(),to:p.clone(),progress:1,duration:.25}));previous=position.clone();velocity.set(0,0,0);}
  const delta=position.clone().sub(previous);delta.y=0;const measured=delta.divideScalar(Math.max(dt,.001));velocity.lerp(measured,1-Math.exp(-dt*18));previous.copy(position);previousYaw=yaw;
  const speed=Math.max(velocity.length(),measured.length()*.85),swinging=feet.findIndex(f=>f.progress<1),errors=feet.map((f,i)=>new T.Vector2(f.plant.x-ideals[i].x,f.plant.z-ideals[i].z).length());
  if(enabled&&(swinging<0||feet[swinging].progress>(speed>2.3?.45:.72)||Math.max(...errors)>.32*root.scale.y)){
   const side=errors[0]>errors[1]?0:1,candidate=feet[side].progress===1?side:1-side;
   if(feet[candidate].progress===1&&errors[candidate]>.11*root.scale.y&&(candidate!==lastSide||swinging<0)){
    const foot=feet[candidate];foot.from.copy(foot.plant);foot.to.copy(ideals[candidate]);const lead=velocity.clone().multiplyScalar(.12).clampLength(0,.32*root.scale.y);foot.to.copy(safePoint(foot.to.add(lead)));foot.to.y=floorAt(foot.to.x,foot.to.z)+restFeet[candidate].y*root.scale.y;foot.progress=0;foot.duration=T.MathUtils.clamp(.32-speed*.06,.10,.32);lastSide=candidate;
   }
  }
  for(const [i,foot]of feet.entries())if(foot.progress<1&&enabled){foot.duration=Math.min(foot.duration,T.MathUtils.clamp(.32-speed*.06,.10,.32));if(foot.progress<.7){const next=safePoint(ideals[i].clone().add(velocity.clone().multiplyScalar(.12).clampLength(0,.32*root.scale.y)));next.y=floorAt(next.x,next.z)+restFeet[i].y*root.scale.y;foot.to.lerp(next,1-Math.exp(-dt*18));}foot.progress=Math.min(1,foot.progress+dt/foot.duration);foot.plant.lerpVectors(foot.from,foot.to,easeBody(foot.progress));foot.plant.y+=Math.sin(Math.PI*foot.progress)*(.055+Math.min(speed,3)*.018)*root.scale.y;}
  return {feet:feet.map(f=>f.plant.clone()),stance:feet.map(f=>f.progress===1),speed,velocity:velocity.clone(),turnRate:turn/Math.max(dt,.001)};
 }
 return {reset,update};
}

export function seatingFrame(from,to,t,sitting){
 const progress=easeBody(t),bend=sitting?easeBody((t-.25)/.75):1-easeBody(t/.7);
 const position=from.clone().lerp(to,progress);if(sitting){const approach=easeBody(t/.55);position.x=T.MathUtils.lerp(from.x,to.x,approach);position.z=T.MathUtils.lerp(from.z,to.z,approach);position.y=T.MathUtils.lerp(from.y,to.y,easeBody((t-.25)/.75));}return {position,seated: bend,lean:Math.sin(Math.PI*T.MathUtils.clamp(t,0,1))*.18};
}
