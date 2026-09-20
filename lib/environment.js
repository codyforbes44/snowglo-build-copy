import * as T from 'three';
import {furnitureGeometry,furnitureColors} from './life-geometry.js';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {contactShadow} from './contact-shadow';
import { Sky } from 'three/examples/jsm/objects/Sky.js';
import { Water } from 'three/examples/jsm/objects/Water.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import { plots } from './world-data';
import {buildHouseObjects} from './natural-objects';
import { islandRadius } from './navigation-model';
import {FOG_COLOR} from './scene-palette';

export function buildEnvironment(scene,renderer){
 let disposed=false,authoredFurniture=null,assetStatus='loading',detailLevel='balanced';const contacts=[];let environmentTarget=null,pmrem=null;let foliageBlades=null,foliageShrubs=null;
 let seed=8128;const rand=()=>((seed=seed*16807%2147483647)-1)/2147483646;
 const textures=[],resources=[],sway=[],lights=[],flames=[],collisions=[],platforms=[],seats=new Map();
 const material=(color,roughness=.85)=>new T.MeshStandardMaterial({color,roughness});
 const loader=new T.TextureLoader();
 function texture(url,repeat){const t=loader.load(url);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(repeat,repeat);t.colorSpace=T.SRGBColorSpace;t.anisotropy=Math.min(8,renderer.capabilities.getMaxAnisotropy());textures.push(t);return t;}
 const sandTex=texture('/textures/sand.webp',22),rockTex=texture('/textures/limestone.webp',2);
 const sand=new T.MeshStandardMaterial({color:'#e0d6bd',map:sandTex,bumpMap:sandTex,bumpScale:.065,roughness:1,vertexColors:true,envMapIntensity:.35});
 const stone=new T.MeshStandardMaterial({color:'#cfc8b4',map:rockTex,bumpMap:rockTex,bumpScale:.16,roughness:.96,envMapIntensity:.32});
 const white=material('#eee9dc'),wood=material('#a78458'),dark=material('#34403a'),fabric=material('#dcd6c7'),teal=material('#446b64'),leaf=material('#537742');
 white.roughness=.78;white.envMapIntensity=.28;wood.metalness=.05;wood.envMapIntensity=.85;fabric.envMapIntensity=.22;teal.envMapIntensity=.2;
 function canvasTexture(draw,size=256){const c=document.createElement('canvas');c.width=c.height=size;draw(c.getContext('2d'),size);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;textures.push(t);return t;}
 const timber=canvasTexture((c,s)=>{c.fillStyle='#b7a080';c.fillRect(0,0,s,s);for(let i=0;i<240;i++){c.strokeStyle=`rgba(57,36,18,${rand()*.16})`;c.beginPath();const y=rand()*s;c.moveTo(0,y);c.bezierCurveTo(s*.3,y+rand()*3,s*.7,y-rand()*3,s,y);c.stroke();}for(let y=0;y<s;y+=64){c.fillStyle='#665748';c.fillRect(0,y,s,1);}});timber.wrapS=timber.wrapT=T.RepeatWrapping;wood.map=timber;wood.bumpMap=timber;wood.bumpScale=.035;
 const cloth=canvasTexture((c,s)=>{c.fillStyle='#e3ded1';c.fillRect(0,0,s,s);c.strokeStyle='#bfb7a72e';for(let i=0;i<s;i+=3){c.beginPath();c.moveTo(i,0);c.lineTo(i,s);c.moveTo(0,i);c.lineTo(s,i);c.stroke();}});cloth.wrapS=cloth.wrapT=T.RepeatWrapping;fabric.map=cloth;fabric.bumpMap=cloth;fabric.bumpScale=.014;
 const oakColor=texture('/materials/oak_veneer_01/oak_veneer_01_diff_1k.jpg',1),oakNormal=texture('/materials/oak_veneer_01/oak_veneer_01_nor_gl_1k.jpg',1),oakRough=texture('/materials/oak_veneer_01/oak_veneer_01_rough_1k.jpg',1),linenNormal=texture('/materials/rough_linen/rough_linen_nor_gl_1k.jpg',4),linenRough=texture('/materials/rough_linen/rough_linen_rough_1k.jpg',4);
 for(const t of [oakNormal,oakRough,linenNormal,linenRough])t.colorSpace=T.NoColorSpace;
 wood.map=oakColor;wood.bumpMap=null;wood.normalMap=oakNormal;wood.normalScale=new T.Vector2(.35,.35);wood.roughnessMap=oakRough;wood.roughness=.85;
 fabric.bumpMap=null;fabric.normalMap=linenNormal;fabric.normalScale=new T.Vector2(.22,.22);fabric.roughnessMap=linenRough;fabric.roughness=.98;teal.normalMap=linenNormal;teal.normalScale=new T.Vector2(.2,.2);teal.roughnessMap=linenRough;
 let parent=scene;
 function box(x,y,z,w,h,d,m,shadow=true){const q=new T.Mesh(new T.BoxGeometry(w,h,d),m);q.position.set(x,y,z);q.castShadow=shadow;q.receiveShadow=true;parent.add(q);return q;}
 function seating(id,label,meshes,x,y,z,yaw,floor=0,exitYaw=yaw){const entry={id,label,x,y,z,yaw,floor,exitYaw,meshes};seats.set(id,entry);for(const mesh of meshes)mesh.userData.seatId=id;return entry;}
 function tagSeat(id,mesh){mesh.userData.seatId=id;seats.get(id).meshes.push(mesh);return mesh;}
 function cyl(x,y,z,rt,rb,h,m,n=16){const q=new T.Mesh(new T.CylinderGeometry(rt,rb,h,n),m);q.position.set(x,y,z);q.castShadow=true;q.receiveShadow=true;parent.add(q);return q;}
 function sphere(x,y,z,r,m,sx=1,sy=1,sz=1){const q=new T.Mesh(new T.SphereGeometry(r,16,10),m);q.position.set(x,y,z);q.scale.set(sx,sy,sz);q.castShadow=true;parent.add(q);return q;}
 function beam(a,b,r,m){const start=new T.Vector3(...a),end=new T.Vector3(...b),delta=end.clone().sub(start);const q=new T.Mesh(new T.CylinderGeometry(r,r,delta.length(),7),m);q.position.copy(start.add(end).multiplyScalar(.5));q.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),delta.normalize());q.castShadow=true;parent.add(q);return q;}
 // ---- Static geometry batching (perf FIX 5) ----
 // Fire-and-forget parts are recorded per (material, shadow flags) with their
 // baked world transform, then merged into ONE mesh per group at flush time.
 // Visuals stay identical: same geometries, transforms, materials, shadow flags.
 const batchedParts=[];
 const _bM=new T.Matrix4(),_bQ=new T.Quaternion(),_bE=new T.Euler(),_bP=new T.Vector3(),_bS=new T.Vector3();
 function batchGeo(geo,material,castShadow,receiveShadow,px=0,py=0,pz=0,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1){
  _bE.set(rx,ry,rz);_bQ.setFromEuler(_bE);_bP.set(px,py,pz);_bS.set(sx,sy,sz);_bM.compose(_bP,_bQ,_bS);
  batchedParts.push({geo,matrix:_bM.clone(),material,castShadow,receiveShadow});
 }
 // Mirror box()/cyl()/sphere()/beam() shadow defaults: box & cyl cast+receive,
 // sphere & beam cast only.
 function batchBox(x,y,z,w,h,d,m,shadow=true){batchGeo(new T.BoxGeometry(w,h,d),m,shadow,true,x,y,z);}
 function batchCyl(x,y,z,rt,rb,h,m,n=16){batchGeo(new T.CylinderGeometry(rt,rb,h,n),m,true,true,x,y,z);}
 function batchSphere(x,y,z,r,m,sx=1,sy=1,sz=1,ry=0,rz=0){batchGeo(new T.SphereGeometry(r,16,10),m,true,false,x,y,z,0,ry,rz,sx,sy,sz);}
 function batchBeam(a,b,r,m){const start=new T.Vector3(...a),end=new T.Vector3(...b),delta=end.clone().sub(start);_bQ.setFromUnitVectors(new T.Vector3(0,1,0),delta.clone().normalize());_bP.copy(start).add(end).multiplyScalar(.5);_bM.compose(_bP,_bQ,_bS.set(1,1,1));batchedParts.push({geo:new T.CylinderGeometry(r,r,delta.length(),7),matrix:_bM.clone(),material:m,castShadow:true,receiveShadow:false});}
 const _batchMatIds=new WeakMap();let _batchMatSeq=0;
 function flushBatches(){
  const groups=new Map();
  for(const p of batchedParts){let id=_batchMatIds.get(p.material);if(id===undefined){id=_batchMatSeq++;_batchMatIds.set(p.material,id);}const key=id+'|'+(p.castShadow?1:0)+(p.receiveShadow?1:0);let g=groups.get(key);if(!g){g={material:p.material,castShadow:p.castShadow,receiveShadow:p.receiveShadow,geos:[]};groups.set(key,g);}p.geo.applyMatrix4(p.matrix);g.geos.push(p.geo);}
  batchedParts.length=0;
  for(const g of groups.values()){if(!g.geos.length)continue;const merged=mergeGeometries(g.geos,false);for(const geo of g.geos)geo.dispose();if(!merged)continue;const mesh=new T.Mesh(merged,g.material);mesh.castShadow=g.castShadow;mesh.receiveShadow=g.receiveShadow;scene.add(mesh);resources.push(merged);}
 }
 function finalizeStaticBatches(){
  if(palmRingMatrices.length){const m=new T.InstancedMesh(ringGeometry,wood,palmRingMatrices.length);palmRingMatrices.forEach((mt,i)=>m.setMatrixAt(i,mt));scene.add(m);}
  if(palmFrondSets.length){let total=0;for(const r of palmFrondSets)total+=r.base.length;palmFrondsMesh=new T.InstancedMesh(frondGeo,frondMat,total);palmFrondsMesh.castShadow=true;scene.add(palmFrondsMesh);updatePalmFronds(0);}
  if(rockMatrices.length){const m=new T.InstancedMesh(rockGeo,stone,rockMatrices.length);rockMatrices.forEach((mt,i)=>m.setMatrixAt(i,mt));m.castShadow=true;m.receiveShadow=true;scene.add(m);}
  if(mountainMatrices.length){const m=new T.InstancedMesh(rockGeo,stone,mountainMatrices.length);mountainMatrices.forEach((mt,i)=>m.setMatrixAt(i,mt));m.receiveShadow=true;scene.add(m);}
  flushBatches();
 }
 const mat=material;
 // The island slopes into the water; color transitions preserve a broad sandy beach.
 const terrain=new T.PlaneGeometry(120,140,90,105);terrain.rotateX(-Math.PI/2);terrain.translate(0,0,36);const pos=terrain.attributes.position,colors=[];
 for(let i=0;i<pos.count;i++){const x=pos.getX(i),z=pos.getZ(i);const r=islandRadius(x,z),shore=.96+Math.sin(x*.17+z*.1)*.018;let y=r>shore?-1.6-(r-shore)*7:r>.88?-.03-(r-.88)*12:0;y+=r>.87&&r<shore?Math.sin(x*.6)*.045:0;pos.setY(i,y);const grass=T.MathUtils.smoothstep(z,8,21)*(1-T.MathUtils.smoothstep(r,.7,.87));const col=new T.Color('#e8debf').lerp(new T.Color('#67865a'),grass);col.multiplyScalar(.93+rand()*.12);colors.push(col.r,col.g,col.b);}
 terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3));terrain.computeVertexNormals();const ground=new T.Mesh(terrain,sand);ground.receiveShadow=true;scene.add(ground);
 // Physical sky scattering and mirrored ocean, using an inline generated normal field.
 const sky=new Sky();sky.scale.setScalar(6000);scene.add(sky);const su=sky.material.uniforms;su.turbidity.value=1.5;su.rayleigh.value=.58;su.mieCoefficient.value=.002;su.mieDirectionalG.value=.72;su.sunPosition.value.setFromSphericalCoords(1,T.MathUtils.degToRad(98),T.MathUtils.degToRad(220));
 const normalBytes=new Uint8Array(128*128*4);for(let y=0;y<128;y++)for(let x=0;x<128;x++){const i=(y*128+x)*4,a=x*Math.PI/16,b=y*Math.PI/16;normalBytes[i]=128+Math.sin(a+b)*45+Math.sin(a*2-b)*18;normalBytes[i+1]=128+Math.cos(a+b)*45-Math.cos(a*2-b)*18;normalBytes[i+2]=245;normalBytes[i+3]=255;}
 const normalMap=new T.DataTexture(normalBytes,128,128);normalMap.wrapS=normalMap.wrapT=T.RepeatWrapping;normalMap.needsUpdate=true;textures.push(normalMap);
 const water=new Water(new T.PlaneGeometry(2000,2000),{textureWidth:512,textureHeight:512,waterNormals:normalMap,sunDirection:new T.Vector3(-.5,.08,-.3),sunColor:'#8ecae6',waterColor:'#08141c',distortionScale:2.3,fog:true});water.rotation.x=-Math.PI/2;water.position.y=-.32;scene.add(water);
 let reflectionStep=0,reflectionEvery=2;const renderReflection=water.onBeforeRender;
 water.onBeforeRender=function(...args){if(reflectionStep++%reflectionEvery===0)renderReflection.apply(this,args);};
 // Cheap fallback water for XR / reduced quality (perf FIX 6): same plane with a
 // simple normal-scrolled standard material — no scene re-render. The full
 // planar reflector stays only for desktop high quality; toggled dynamically
 // from setDetail(), which scene.js calls on XR session start/end and on every
 // quality change (renderer.xr.isPresenting + quality governor).
 let simpleWater=null,inXRMode=false,waterReflective=true;
 function ensureSimpleWater(){if(simpleWater)return simpleWater;const nTex=normalMap.clone();nTex.needsUpdate=true;textures.push(nTex);const m=new T.MeshStandardMaterial({color:'#0d2836',roughness:.3,metalness:.05,transparent:true,opacity:.93,normalMap:nTex,normalScale:new T.Vector2(.55,.55),envMapIntensity:.6});resources.push(m);simpleWater=new T.Mesh(water.geometry,m);simpleWater.rotation.x=-Math.PI/2;simpleWater.position.y=-.32;return simpleWater;}
 function applyWaterMode(){const want=detailLevel==='high'&&!inXRMode;if(want===waterReflective)return;waterReflective=want;if(want){if(simpleWater)scene.remove(simpleWater);if(!water.parent)scene.add(water);}else{scene.remove(water);scene.add(ensureSimpleWater());}}
 function setDetail(level,inXR=false){detailLevel=level;inXRMode=inXR;for(const c of contacts)c.mesh.visible=level!=='performance';if(authoredFurniture)authoredFurniture.traverse(o=>{if(o.isMesh)o.castShadow=level!=='performance';});reflectionEvery=level==='performance'?8:level==='balanced'?(inXR?4:2):(inXR?3:1);reflectionStep=0;if(foliageBlades)foliageBlades.visible=level==='high'&&!inXR;if(foliageShrubs)foliageShrubs.visible=level!=='performance';for(const s of sway){if(s.palm)s.palm.hidden=inXR&&level==='performance';else if(s.object)s.object.visible=!(inXR&&level==='performance');}const size=level==='performance'?1024:level==='high'&&!inXR?2048:1024;if(sun.shadow.mapSize.x!==size){sun.shadow.map?.dispose();sun.shadow.map=null;sun.shadow.mapSize.set(size,size);sun.shadow.needsUpdate=true;}applyWaterMode();}
 const ambient=new T.HemisphereLight('#1e3a5c','#1a1230',0.58);scene.add(ambient);const sun=new T.DirectionalLight('#c8e7ff',0.36);sun.position.set(-28,8,-24);sun.target.position.set(0,0,10);sun.castShadow=true;sun.shadow.mapSize.set(2048,2048);Object.assign(sun.shadow.camera,{left:-42,right:42,top:44,bottom:-44,near:1,far:135});sun.shadow.normalBias=.035;sun.shadow.bias=-.00005;sun.shadow.radius=3;scene.add(sun,sun.target);
 // Soft cloud banks beyond the playable shore.
 const cloudTex=canvasTexture((c,s)=>{for(let i=0;i<32;i++){const x=35+rand()*(s-70),y=65+rand()*(s-130),r=25+rand()*45;const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,'rgba(255,255,255,.22)');g.addColorStop(1,'rgba(255,255,255,0)');c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);}});
 const cloudGroup=new T.Group();scene.add(cloudGroup);for(let i=0;i<24;i++){const m=new T.Sprite(new T.SpriteMaterial({map:cloudTex,color:'#8aa0c4',transparent:true,opacity:.14,depthWrite:false,fog:true}));const a=i*Math.PI*2/24;m.position.set(Math.cos(a)*420,90+rand()*35,Math.sin(a)*420);m.scale.set(110+rand()*90,65,1);cloudGroup.add(m);}
 // Detailed pinnate palm fronds, shared alpha geometry and a curved trunk.
 const palmMap=canvasTexture((c,s)=>{c.strokeStyle='#8c9d5c';c.lineWidth=2;c.beginPath();c.moveTo(s/2,0);c.lineTo(s/2,s);c.stroke();for(let i=0;i<50;i++){const y=i*s/50,w=Math.sin(i/50*Math.PI)*s*.47;for(const dir of [-1,1]){c.fillStyle=i%3?'#5e843a':'#739848';c.beginPath();c.moveTo(s/2,y);c.quadraticCurveTo(s/2+dir*w*.7,y+9,s/2+dir*w,y+30);c.quadraticCurveTo(s/2+dir*w*.6,y+19,s/2,y+5);c.fill();}}},512);
 const frondMat=new T.MeshStandardMaterial({map:palmMap,side:T.DoubleSide,alphaTest:.32,roughness:.85,color:'#c1d69c'});
 const frondGeo=new T.PlaneGeometry(1.85,4.8,4,18);const fp=frondGeo.attributes.position;for(let i=0;i<fp.count;i++){const t=(fp.getY(i)+2.4)/4.8;fp.setY(i,t*4.8);fp.setZ(i,Math.sin(t*Math.PI)*.85-t*t*.5);}frondGeo.computeVertexNormals();resources.push(frondGeo,frondMat);
 const ringGeometry=new T.TorusGeometry(.136,.012,3,9);resources.push(ringGeometry);
 // Batched palms (perf FIX 5): trunks merge with the static batches, rings and
 // fronds each become ONE InstancedMesh for all palms. Crown sway is preserved
 // by recomposing per-palm instance matrices every frame — identical math to the
 // old per-palm Groups (T(origin)·Rx·Rz·base). Dynamic palms built by place() /
 // previewPlace() (parent!==scene) keep the original per-palm objects.
 const palmRingMatrices=[],palmFrondSets=[];let palmFrondsMesh=null;
 const _pE=new T.Euler(),_pQ=new T.Quaternion(),_pM=new T.Matrix4(),_pM2=new T.Matrix4(),_pOne=new T.Vector3(1,1,1);
 function palm(x,z,h){
  const points=[];for(let i=0;i<7;i++)points.push(new T.Vector3(x+Math.sin(i/6)*.7,i*h/6,z+Math.sin(i/6*1.2)*.25));
  const curve=new T.CatmullRomCurve3(points),transform=new T.Object3D();
  if(parent!==scene){
   const trunk=new T.Mesh(new T.TubeGeometry(curve,12,.13,8,false),wood);trunk.castShadow=true;parent.add(trunk);
   const rings=new T.InstancedMesh(ringGeometry,wood,13);for(let i=1;i<14;i++){transform.position.copy(curve.getPoint(i/14));transform.rotation.set(Math.PI/2,0,0);transform.updateMatrix();rings.setMatrixAt(i-1,transform.matrix);}parent.add(rings);
   const crown=new T.Group();crown.position.copy(points.at(-1));parent.add(crown);const fronds=new T.InstancedMesh(frondGeo,frondMat,11);
   for(let i=0;i<11;i++){transform.position.set(0,0,0);transform.rotation.set(-Math.PI/2+.1+(i%3)*.1,i*Math.PI*2/11+rand()*.2,0,'YXZ');transform.scale.setScalar(.8+rand()*.3);transform.updateMatrix();fronds.setMatrixAt(i,transform.matrix);}fronds.castShadow=true;crown.add(fronds);sway.push({object:crown,phase:rand()*6});return crown;
  }
  batchGeo(new T.TubeGeometry(curve,12,.13,8,false),wood,true,false);
  for(let i=1;i<14;i++){transform.position.copy(curve.getPoint(i/14));transform.rotation.set(Math.PI/2,0,0);transform.updateMatrix();palmRingMatrices.push(transform.matrix.clone());}
  const base=[];for(let i=0;i<11;i++){transform.position.set(0,0,0);transform.rotation.set(-Math.PI/2+.1+(i%3)*.1,i*Math.PI*2/11+rand()*.2,0,'YXZ');transform.scale.setScalar(.8+rand()*.3);transform.updateMatrix();base.push(transform.matrix.clone());}
  const rec={origin:points.at(-1).clone(),phase:rand()*6,base,hidden:false,rx:0,rz:0};
  palmFrondSets.push(rec);sway.push({object:null,palm:rec,phase:rec.phase});return null;
 }
 function updatePalmFronds(t){
  if(!palmFrondsMesh)return;let n=0;
  for(const rec of palmFrondSets){
   let rx=rec.rx,rz=rec.rz;
   if(t!==null&&!rec.hidden){rz=Math.sin(t*.5+rec.phase)*.025;rx=Math.cos(t*.4+rec.phase)*.016;rec.rx=rx;rec.rz=rz;}
   if(rec.hidden)_pM.makeScale(0,0,0);else{_pE.set(rx,0,rz);_pQ.setFromEuler(_pE);_pM.compose(rec.origin,_pQ,_pOne);}
   for(let i=0;i<rec.base.length;i++){_pM2.multiplyMatrices(_pM,rec.base[i]);palmFrondsMesh.setMatrixAt(n++,_pM2);}
  }
  palmFrondsMesh.instanceMatrix.needsUpdate=true;
 }
 const shrubMat=material('#5c7745');const shrubGeo=new T.IcosahedronGeometry(1,1);const shrubPositions=[];
 for(let i=0;i<420;i++){const x=(rand()-.5)*90,z=rand()*93-9,r=islandRadius(x,z);if(r>.85||r<.2||Math.abs(x)<4||Math.abs(z-26)<3||Math.abs(z-42)<3||Math.abs(z-57)<3||Math.abs(x)<9&&z<13||plots.some(p=>Math.hypot(x-p.x,z-p.z)<6.8))continue;shrubPositions.push([x,.28+rand()*.45,z,.35+rand()*.75]);}
 const shrubs=new T.InstancedMesh(shrubGeo,shrubMat,shrubPositions.length);const dummy=new T.Object3D();shrubPositions.forEach(([x,y,z,s],i)=>{dummy.position.set(x,y,z);dummy.scale.set(s,s*.8,s);dummy.rotation.set(rand(),rand()*6,rand());dummy.updateMatrix();shrubs.setMatrixAt(i,dummy.matrix);shrubs.setColorAt(i,new T.Color().setHSL(.22+rand()*.05,.24+rand()*.16,.25+rand()*.1));});shrubs.castShadow=true;shrubs.receiveShadow=true;scene.add(shrubs);foliageShrubs=shrubs;
 const rockGeo=new T.IcosahedronGeometry(1,2);const rp=rockGeo.attributes.position;for(let i=0;i<rp.count;i++){const v=new T.Vector3().fromBufferAttribute(rp,i);v.multiplyScalar(1+Math.sin(v.x*8+v.z*6)*.12);rp.setXYZ(i,v.x,v.y,v.z);}rockGeo.computeVertexNormals();resources.push(rockGeo);
 // Rocks as instanced meshes (perf FIX 5): one for shore rocks (cast+receive),
 // one for the distant mountains (receive only, castShadow=false as before).
 // rand() call order is unchanged so the island looks identical.
 const rockMatrices=[],mountainMatrices=[];
 const _rE=new T.Euler(),_rQ=new T.Quaternion(),_rM=new T.Matrix4(),_rP=new T.Vector3(),_rS=new T.Vector3();
 function rock(x,y,z,sx,sy,sz,isMountain=false){_rE.set(0,rand()*6,0);_rQ.setFromEuler(_rE);_rP.set(x,y,z);_rS.set(sx,sy,sz);_rM.compose(_rP,_rQ,_rS);(isMountain?mountainMatrices:rockMatrices).push(_rM.clone());}
 for(let i=0;i<100;i++){const a=i*Math.PI*2/100;const x=Math.cos(a)*43,z=36+Math.sin(a)*51;if(z< -6||x< -27&&z<3)continue;rock(x,-.1,z,1.2+rand()*1.4,.45+rand()*1.1,1.1+rand()*1.4);}
 for(let i=0;i<14;i++){const x=85+i*12,z=150+Math.sin(i)*20;rock(x,8+rand()*12,z,14+rand()*12,18+rand()*30,17+rand()*10,true);}
 // Fine grasses outside the clear paths and construction plots.
 const bladeGeo=new T.BufferGeometry();bladeGeo.setAttribute('position',new T.Float32BufferAttribute([-.035,0,0,.035,0,0,.045,.45,.04,0,.8,.09],3));bladeGeo.setIndex([0,1,2,0,2,3]);bladeGeo.computeVertexNormals();const grassMat=new T.MeshStandardMaterial({color:'#78804b',side:T.DoubleSide,roughness:1});const blades=new T.InstancedMesh(bladeGeo,grassMat,shrubPositions.length*9);shrubPositions.forEach(([x,y,z,s],i)=>{for(let j=0;j<9;j++){dummy.position.set(x+(rand()-.5)*2,.02,z+(rand()-.5)*2);dummy.rotation.set(0,rand()*6,0);dummy.scale.setScalar(.5+rand()*.8);dummy.updateMatrix();blades.setMatrixAt(i*9+j,dummy.matrix);}});scene.add(blades);foliageBlades=blades;
 // Timber platform and open ocean-facing pavilion.
 const slatMat=mat('#8f7153'),stripeMat=mat('#d4ccb9'),rugMat=mat('#b6b5a2');
 batchBox(0,.3,3,13,.6,15,wood);for(let z=-4.3;z<10.4;z+=.32)batchBox(0,.613,z,12.9,.025,.014,slatMat,false);
 batchBox(0,.15,-4.85,5,.3,1,wood);batchBox(0,.03,-5.55,5,.15,.5,wood);
 batchBox(-3.4,2.3,10,5.2,3.4,.22,white);batchBox(3.4,2.3,10,5.2,3.4,.22,white);batchBox(0,3.7,10,1.6,.6,.22,white);batchBox(-5.9,2.3,6,.22,3.4,8,white);batchBox(5.9,2.3,6,.22,3.4,8,white);
 // Vertical timber battens break up the blank side walls facing the spawn approach.
 for(const sx of [-1,1])for(let z=2.3;z<=9.8;z+=.62)batchBox(sx*6.06,2.3,z,.1,3.2,.14,wood);
 const glass=new T.MeshStandardMaterial({color:'#b4e2e2',transparent:true,opacity:.12,roughness:.05,metalness:.1,side:T.DoubleSide});
 for(const x of [-5.7,5.7]){batchBox(x,2.2,.8,.14,3.2,3.5,glass,false);batchBox(x,2.2,-1,.14,3.3,.14,dark);}
 // Sheer linen curtains soften the glass corners and drift in the island breeze.
 const sheer=new T.MeshStandardMaterial({color:'#f4efe4',transparent:true,opacity:.32,roughness:.9,side:T.DoubleSide,depthWrite:false});
 const curtainGeo=new T.PlaneGeometry(3.3,2.85,1,6);resources.push(sheer,curtainGeo);
 for(const sx of [-1,1]){
  batchGeo(new T.CylinderGeometry(.025,.025,3.7,8),dark,true,true,sx*5.52,3.62,.8,Math.PI/2,0,0);
  const pivot=new T.Group();pivot.position.set(sx*5.52,3.6,.8);pivot.name='beach-house-curtain-'+(sx<0?'west':'east');scene.add(pivot);
  const panel=new T.Mesh(curtainGeo,sheer);panel.rotation.y=Math.PI/2;panel.position.y=-1.45;pivot.add(panel);
  sway.push({object:pivot,phase:rand()*6});
 }
 for(const x of [-5.7,0,5.7]){batchBox(x,2.25,-1,.18,3.3,.18,wood);if(x!==0)batchBox(x,2.25,9.8,.18,3.3,.18,wood);}
 batchBox(0,4,4.5,12.5,.22,11.7,white);for(let z=-1;z<10;z+=1.2)batchBox(0,3.83,z,12,.22,.12,wood);
 // Wood fascia caps the roof slab; rafter tails dress the eaves like a coastal pavilion.
 batchBox(0,4,-1.35,12.5,.28,.12,wood);batchBox(0,4,10.35,12.5,.28,.12,wood);
 batchBox(-6.25,4,4.5,.12,.28,11.7,wood);batchBox(6.25,4,4.5,.12,.28,11.7,wood);
 // (South eave keeps the pergola's own rhythm; tails dress the east/west eaves.)
 for(let z=-1;z<=10;z+=.85){batchBox(-6.42,3.8,z,.55,.14,.12,wood);batchBox(6.42,3.8,z,.55,.14,.12,wood);}
 // Pergola shades the terrace without obscuring the horizon.
 for(const x of [-5.7,5.7])batchBox(x,2.25,-4,.16,3.3,.16,wood);batchBox(0,3.88,-4,12,.18,.2,wood);for(let x=-5.8;x<6;x+=.47)batchBox(x,3.94,-2.6,.12,.14,3.3,wood);
 // Woven rug and sectional sofa.
 batchBox(-2,.64,4.8,5,.035,3.6,rugMat);for(let x=-4.4;x<.5;x+=.18)batchBox(x,.663,4.8,.022,.007,3.4,stripeMat,false);
 const sofaBase=box(-2,1.01,7,4.6,.62,1.35,fabric),sofaBack=box(-2,1.55,7.55,4.6,.75,.28,fabric);seating('house-sofa','Living room sofa',[sofaBase,sofaBack],-.15,1.455,6.9,0,.62);for(const x of [-4.25,.25])tagSeat('house-sofa',box(x,1.35,7,.22,.85,1.4,fabric));for(let x=-3.6;x<0;x+=1.15){const cushion=box(x,1.37,6.9,1.09,.17,1.1,white);cushion.userData.seatId='house-sofa';seats.get('house-sofa').meshes.push(cushion);const p=box(x,1.72,7.27,.65,.52,.22,x<-2?teal:wood);p.rotation.z=.12;tagSeat('house-sofa',p);}
 seating('house-chaise','Living room chaise',[box(-3.6,1.06,5.65,1.3,.65,1.9,fabric)],-3.6,1.385,5.65,0,.62);
 // A striped throw draped over the chaise; tagged so the seat target stays whole.
 const chaiseThrow=new T.Mesh(new T.BoxGeometry(1.0,.035,.85),stripeMat);
 chaiseThrow.name='beach-house-chaise-throw';
 chaiseThrow.position.set(-3.6,1.41,5.45);chaiseThrow.rotation.y=.18;chaiseThrow.receiveShadow=true;scene.add(chaiseThrow);
 tagSeat('house-chaise',chaiseThrow);resources.push(chaiseThrow.geometry);
 const tableFallback=[cyl(-1.6,1.07,4.5,1.04,1.04,.13,wood,48),cyl(-1.6,.84,4.5,.42,.55,.4,dark)];batchBox(-1.8,1.16,4.5,.55,.06,.4,white);batchCyl(-1.25,1.29,4.4,.13,.16,.27,teal);batchSphere(-1.25,1.49,4.4,.17,leaf,1.3,.65,1.1);
 // A small stack of books styles the coffee table beside the cup.
 batchBox(-1.12,1.165,4.78,.36,.045,.26,teal);batchBox(-1.1,1.21,4.76,.3,.04,.22,white);
 // A licensed authored model replaces only the visuals; interaction anchors stay fixed.
 if(renderer.isWebGLRenderer)new GLTFLoader().loadAsync('/furniture/modern_coffee_table_01_1k.glb').then(gltf=>{const object=gltf.scene;object.rotation.y=Math.PI/2;object.updateMatrixWorld(true);const bounds=new T.Box3().setFromObject(object),size=bounds.getSize(new T.Vector3()),center=bounds.getCenter(new T.Vector3()),holder=new T.Group();holder.add(object);object.position.sub(new T.Vector3(center.x,bounds.min.y,center.z));holder.scale.set(2.08/size.x,.52/size.y,1.5/size.z);holder.position.set(-1.6,.62,4.5);holder.traverse(o=>{if(o.isMesh){o.castShadow=detailLevel!=='performance';o.receiveShadow=true;}});if(disposed){holder.traverse(o=>{o.geometry?.dispose();if(o.material){for(const v of Object.values(o.material))if(v?.isTexture)v.dispose();o.material.dispose();}});return;}authoredFurniture=holder;scene.add(holder);for(const o of tableFallback)o.visible=false;assetStatus='ready';}).catch(()=>{assetStatus='unavailable';});else assetStatus='ready';
 // Kitchen island, cabinets, sink, shelves.
 batchBox(3.7,1.81,8.9,3.65,.1,1.6,wood);
 batchBox(3.6,1.23,5.5,2.8,1.2,1.1,wood);batchBox(3.6,1.88,5.5,3.05,.12,1.3,white);batchBox(3.4,1.946,5.5,.8,.013,.55,dark);batchCyl(3.75,2.13,5.8,.025,.025,.37,dark);batchBox(3.64,2.3,5.8,.23,.04,.04,dark);
 for(const x of [2.7,4.45]){seating('kitchen-stool-'+x,'Kitchen stool',[cyl(x,1.23,4.25,.32,.32,.11,wood)],x,1.285,4.25,Math.PI,.62,0);for(const dx of [-.2,.2])for(const dz of [-.2,.2])tagSeat('kitchen-stool-'+x,box(x+dx,.92,4.25+dz,.045,.6,.045,dark));}
 for(const x of [2.7,4.5]){batchCyl(x,3.45,5.5,.018,.018,.7,dark);batchCyl(x,3.06,5.5,.13,.35,.35,wood);}
 for(const y of [2.65,3.15]){batchBox(3.6,y,9.7,3.7,.07,.35,wood);for(let x=2.1;x<5;x+=.65)batchCyl(x,y+.16,9.65,.09,.1,.27,white);}
 // Art and plants.
 batchBox(-2.1,2.65,9.84,2.5,1.45,.06,wood);batchBox(-2.1,2.65,9.79,2.3,1.25,.02,mat('#c5d5ce'));batchBox(-2.1,2.4,9.77,2.3,.45,.02,teal);batchSphere(-2.65,2.91,9.73,.21,mat('#e0b778'),1,1,.1);
 function plant(x,z){batchCyl(x,.95,z,.28,.2,.65,white);for(let i=0;i<9;i++){const a=i*2.4;batchSphere(x+Math.cos(a)*.25,1.5+i*.065,z+Math.sin(a)*.25,.38,leaf,.45,1.6,.2,a,Math.cos(a)*.6);}}
 plant(-5,8.8);plant(5,2);plant(-5,1.3);
 // Terrace loungers, side table, linen cushions.
 for(const x of [-3.8,3.8]){const loungerBase=box(x,.9,-2.4,1.25,.18,2.2,wood),loungerCushion=box(x,1.03,-2.5,1.12,.12,1.9,fabric);const backrest=new T.Group();backrest.position.set(x,1.09,-1.98);scene.add(backrest);const back=box(x,1.09,-1.53,1.12,.12,.9,fabric);backrest.attach(back);backrest.rotation.x=-1.04;const seat=seating('ocean-lounger-'+x,'Ocean lounger',[loungerBase,loungerCushion,back],x,1.09,-3.05,0,.62);seat.backrest=backrest;for(const dx of [-.45,.45])for(const dz of [-.8,.8])tagSeat('ocean-lounger-'+x,box(x+dx,.76,-2.4+dz,.09,.33,.09,dark));}
 batchCyl(2.6,.97,-2.7,.35,.35,.12,white);batchCyl(2.6,.77,-2.7,.09,.09,.35,wood);
 const objectSystem=buildHouseObjects(scene,{wood,white,dark,fabric,teal,collisions,seats});
 // Terraced planting frames the house without blocking the doors.
 for(const x of [-7.1,7.1]){collisions.push([x-.6,x+.6,-3,9]);batchBox(x,.28,3,1.1,.5,12,white);for(let z=-2;z<9;z+=.65)batchSphere(x,.77,z,.46,shrubMat,1,.9,1);}
 for(const [x,z,h] of [[-10,-1,8.4],[10,2,9.5],[-13,11,9.3],[15,-4,9],[-12,18,8],[12,18,8.5],[-12,34,9],[12,34,8],[-30,22,10],[30,22,9],[-30,44,9],[30,44,10],[-4,50,8],[28,57,9],[-28,59,8],[-18,-5,7.5],[26,3,10],[32,10,9],[-35,35,8],[34,57,8]])palm(x,z,h);
 const pathMat=material('#d6c9ad'),moss=material('#64805b');pathMat.map=rockTex;pathMat.bumpMap=rockTex;pathMat.bumpScale=.04;
 batchBox(0,.025,38,3,.05,53,pathMat,false);for(const z of [26,42,57])batchBox(0,.027,z,z===57?25:48,.055,2.5,pathMat,false);
 // Stepping stones guide the spawn approach around the east planter to the house.
 for(const [sx,sz] of [[9.6,-6.6],[8.7,-5.4],[7.9,-4.4],[7,-4.1]])batchCyl(sx,.035,sz,.42,.48,.07,stone,9);
 // A pergola over the commons, with a clear passage through the center.
 batchCyl(0,.06,26,7.5,7.5,.12,stone,64);for(let k=0;k<8;k++){const a=k*Math.PI/4,x=Math.cos(a)*5.2,z=26+Math.sin(a)*5.2;const seat=box(x,.6,z,2,.15,.62,wood);seat.rotation.y=-a+Math.PI/2;const back=box(x+Math.cos(a)*.3,1,z+Math.sin(a)*.3,2,.7,.1,wood);back.rotation.y=-a+Math.PI/2;const supports=[];for(const delta of [-.65,.65])supports.push(beam([x+Math.sin(a)*delta,.1,z-Math.cos(a)*delta],[x+Math.sin(a)*delta,.58,z-Math.cos(a)*delta],.055,dark));const angle=-a+Math.PI/2,rx=Math.abs(Math.cos(angle))*1.05+Math.abs(Math.sin(angle))*.45,rz=Math.abs(Math.sin(angle))*1.05+Math.abs(Math.cos(angle))*.45;collisions.push([x-rx,x+rx,z-rz,z+rz]);seating('commons-bench-'+k,'Commons bench',[seat,back,...supports],x,.675,z,Math.PI/2-a);}
 for(const dx of [-4,4])for(const dz of [-4,4])batchBox(dx,2.15,26+dz,.16,4.3,.16,wood);for(let x=-4.2;x<=4.2;x+=.55)batchBox(x,4.35,26,.13,.14,8.5,wood);for(const z of [22,30])batchBox(0,4.25,z,8.5,.18,.16,wood);
 // Lanterns batched (perf FIX 5): dark parts merge, glow panes merge into one mesh
 // sharing a single glow material (setTime() animates one material, same value
 // it used to write to each of the 27 individual materials).
 const lanternGlow=new T.MeshStandardMaterial({color:'#fff4c8',emissive:'#ffd180',emissiveIntensity:.6});lights.push(lanternGlow);resources.push(lanternGlow);
 function lantern(x,z,y=1){batchCyl(x,y*.45,z,.032,.04,y*.9,dark,8);batchBox(x,y,z,.16,.24,.16,dark);batchBox(x,y,z,.12,.17,.17,lanternGlow,false);}
 for(let z=13;z<65;z+=7){lantern(-2,z);lantern(2,z+2);}for(let x=-29;x<=-11;x+=4)lantern(x,-9.35,1.2);
 for(const [x,z] of [[-5.1,-3.8],[5.1,-3.8],[0,-5.35]])lantern(x,z,1.35);
 lantern(-30.2,-12.2,1.35);lantern(-30.2,-18.6,1.35);lantern(-21.4,-8.1,1.2);
 // The kitchen pendants read as real fixtures: warm glow panes share the lantern
 // glow material, so setTime() animates them with the rest of the island lighting.
 for(const x of [2.7,4.5])batchBox(x,2.86,5.5,.22,.035,.22,lanternGlow,false);
 const deckFill=new T.PointLight('#7ee8ff',2.1,13,2);deckFill.position.set(0,2.55,-3.1);deckFill.castShadow=false;scene.add(deckFill);
 const jettyFill=new T.PointLight('#c4b5fd',1.7,12,2);jettyFill.position.set(-30,2.35,-16);jettyFill.castShadow=false;scene.add(jettyFill);
 // Planked jetty with rope rails and stone approach; all elevations match walking rules.
 batchBox(-21,.28,-8,20,.24,2.4,wood);batchBox(-30,.28,-15,2.4,.24,16.4,wood);for(let z=-22.7;z<-7;z+=.32)batchBox(-30,.414,z,2.35,.012,.018,dark,false);
 for(let z=-22;z<-8;z+=2.4){for(const x of [-31.15,-28.85]){batchCyl(x,.2,z,.095,.095,1.8,wood,8);if(z<-10.4)batchBeam([x,.9,z],[x,.9,z+2.4],.025,fabric);}}
 seating('waterfront-bench','Waterfront bench',[box(-30,.9,-21.4,1.5,.15,.65,wood),box(-30,1.27,-21.7,1.5,.65,.12,wood)],-30,.975,-21.4,Math.PI,.42);collisions.push([-30.9,-29.1,-22.0,-20.95]);for(let i=0;i<10;i++)rock(-12+i*.9,-.1,-5.8,1.1,.35,.55);
 finalizeStaticBatches();
 // Three clearly spaced navigation points remain part of the world itself.
 const markers=new Map(),markerGeo=new T.RingGeometry(.28,.34,32);function marker(id,x,z,color='#b5efd9'){const m=new T.Mesh(markerGeo,new T.MeshBasicMaterial({color,transparent:true,opacity:.75,side:T.DoubleSide,depthWrite:false}));m.rotation.x=-Math.PI/2;m.position.set(x,.04,z);scene.add(m);markers.set(id,m);return m;}
 marker('house',10,-7,'#22d3ee');marker('commons',0,18,'#a78bfa');marker('shore',-30,-16,'#22d3ee');
 const plotRings=[];plots.forEach((p,i)=>{const ring=new T.Mesh(new T.RingGeometry(5.7,5.76,48),new T.MeshBasicMaterial({color:'#f4e9c4',transparent:true,opacity:.5,side:T.DoubleSide}));ring.rotation.x=-Math.PI/2;ring.position.set(p.x,.025,p.z);scene.add(ring);plotRings.push(ring);marker('plot-'+i,p.x,p.z-6);});
 const creationNames=new Map(),added=new Map();let preview=null;
 function place(c,temporary=false){const p=plots[c.plot];if(!p)return null;const group=new T.Group();parent=group;const x=p.x,z=p.z;
 if(c.kind==='pavilion'){box(x,.25,z,7,.45,7,wood);for(const dx of [-3,3])for(const dz of [-3,3])box(x+dx,1.95,z+dz,.18,3.4,.18,wood);box(x,3.8,z,7.6,.2,7.6,white);for(let dz=-3;dz<=3;dz+=1)box(x,3.65,z+dz,7,.16,.1,wood);const cushion=box(x,1,z+2,4,.4,1,fabric),back=box(x,1.4,z+2.5,4,.7,.15,fabric);if(!temporary)seating(c.id+'-sofa',c.name+' sofa',[cushion,back],x+1.2,1.2,z+2,0,.48);cyl(x,.82,z,.9,.9,.15,wood);cyl(x,.53,z,.18,.18,.45,dark);if(!temporary){platforms.push([x,z,.48,3.5]);collisions.push([x-2.2,x+2.2,z+1.35,z+2.8],[x-1.05,x+1.05,z-1.05,z+1.05]);}}
 else if(c.kind==='garden'){cyl(x,.08,z,4.7,4.7,.16,stone,40);cyl(x,.23,z,2.5,2.5,.32,moss,32);for(let i=0;i<18;i++){const a=i*Math.PI/9;sphere(x+Math.cos(a)*1.8,.47,z+Math.sin(a)*1.8,.33,i%2?fabric:leaf,1,.75,1);}palm(x,z,5);for(const dx of [-3.4,3.4]){const gardenSeat=box(x+dx,.55,z,.65,.15,2.6,wood),gardenBase=box(x+dx,.3,z,.45,.5,2.3,dark);if(!temporary){seating(c.id+'-bench-'+dx,c.name+' bench',[gardenSeat,gardenBase],x+dx,.625,z,dx>0?Math.PI/2:-Math.PI/2,0,dx>0?-Math.PI/2:Math.PI/2);collisions.push([x+dx-.45,x+dx+.45,z-1.4,z+1.4]);}}if(!temporary)collisions.push([x-2.6,x+2.6,z-2.6,z+2.6]);}
 else{cyl(x,.08,z,4.7,4.7,.16,stone,40);cyl(x,.25,z,1.1,1.1,.4,dark);const fire=new T.MeshStandardMaterial({color:'#ffb866',emissive:'#ff982f',emissiveIntensity:2});for(let k=0;k<5;k++){const f=sphere(x+(rand()-.5)*.45,.68,z+(rand()-.5)*.45,.24,fire,.5,1.4+rand(),.5);if(!temporary)flames.push(f);}for(let k=0;k<6;k++){const a=k*Math.PI/3;const seat=box(x+Math.cos(a)*3,.5,z+Math.sin(a)*3,1.7,.5,.7,wood);seat.rotation.y=-a+Math.PI/2;if(!temporary){const sx=x+Math.cos(a)*3,sz=z+Math.sin(a)*3;seating(c.id+'-seat-'+k,c.name+' seat',[seat],sx,.75,sz,Math.PI/2-a);const rx=Math.abs(Math.cos(seat.rotation.y))*.95+Math.abs(Math.sin(seat.rotation.y))*.45,rz=Math.abs(Math.sin(seat.rotation.y))*.95+Math.abs(Math.cos(seat.rotation.y))*.45;collisions.push([sx-rx,sx+rx,sz-rz,sz+rz]);}}if(!temporary)collisions.push([x-1.2,x+1.2,z-1.2,z+1.2]);}
 parent=scene;scene.add(group);if(temporary){group.traverse(o=>{if(o.isMesh){o.material=o.material.clone();o.material.transparent=true;o.material.opacity=.65;o.material.depthWrite=false;o.castShadow=false;}});}return group;}
 const furnishings=new Map();
 function setFurnishings(list){const ids=new Set(list.map(f=>f.id));for(const [id,old]of furnishings)if(!ids.has(id)){old.group.removeFromParent();old.group.traverse(o=>o.geometry?.dispose());old.material.dispose();const i=collisions.indexOf(old.bounds);if(i>=0)collisions.splice(i,1);seats.delete(id);furnishings.delete(id);}
 for(const f of list){const signature=JSON.stringify([f.spot,f.name,f.kind,f.color,f.ownerName]),old=furnishings.get(f.id);if(old?.signature===signature)continue;const g=furnitureGeometry(f);if(!g)continue;let entry=seats.get(f.id);if(old){old.group.removeFromParent();old.group.traverse(o=>o.geometry?.dispose());old.material.dispose();const i=collisions.indexOf(old.bounds);if(i>=0)collisions.splice(i,1);}
 const group=new T.Group(),mat=fabric.clone();mat.color.set(furnitureColors[f.color]);parent=group;const {x,z}=g,w=f.kind==='bench'?1.7:.9;const base=box(x,.32,z,w,.55,.8,wood),cushion=box(x,.6,z,w,.08,.82,mat),back=box(x,.93,z+.38,w,.65,.12,mat);if(f.kind==='armchair')for(const dx of [-.48,.48])box(x+dx,.77,z,.12,.42,.8,wood);parent=scene;scene.add(group);const meshes=[];group.traverse(o=>{if(o.isMesh){o.userData.seatId=f.id;meshes.push(o);}});const next={...g,label:f.name+' · '+f.ownerName,personal:true,meshes};if(entry)Object.assign(entry,next);else seats.set(f.id,next);collisions.push(g.bounds);furnishings.set(f.id,{group,material:mat,bounds:g.bounds,signature});}}
 function setCreations(list){for(const c of list){if(!plots[c.plot])continue;creationNames.set(c.plot,c.name);if(!added.has(c.id)){added.set(c.id,place(c));plotRings[c.plot].visible=false;}}}
 function clearPreview(){if(!preview)return;scene.remove(preview);for(let i=sway.length-1;i>=0;i--)if(sway[i].object&&preview.getObjectById(sway[i].object.id))sway.splice(i,1);preview.traverse(o=>{if(o.isMesh)o.material.dispose();});preview=null;}
 function previewPlace(plot,kind){clearPreview();if(Number.isInteger(plot)&&plots[plot]&&!creationNames.has(plot))preview=place({plot,kind},true);}
 for(const seat of seats.values()){const c=contactShadow(scene,seat.id==='house-sofa'?4.8:1.5,seat.id==='house-sofa'?1.6:1.2,.3);c.mesh.position.set(seat.id==='house-sofa'?-2:seat.x,seat.floor+.024,seat.z);c.mesh.rotation.z=-seat.yaw;contacts.push(c);}
 const tableContact=contactShadow(scene,2.3,1.65,.34);tableContact.mesh.position.set(-1.6,.675,4.5);contacts.push(tableContact);
 const indoorFill=new T.PointLight('#ffe8cc',6.5,12,2);indoorFill.position.set(0,3.45,5);scene.add(indoorFill);const windowFill=new T.HemisphereLight('#67e8f9','#a78bfa',.2);scene.add(windowFill);
 const lightingScene=new T.Scene(),lightingSky=sky.clone();lightingSky.scale.setScalar(100);lightingScene.add(lightingSky);if(renderer.isWebGLRenderer)pmrem=new T.PMREMGenerator(renderer);
 let lightingDirection=new T.Vector3(),shadowCenter=new T.Vector3(0,0,4);
 function bakeLight(){if(!pmrem)return;const target=pmrem.fromScene(lightingScene,.035,.1,1000);environmentTarget?.dispose();environmentTarget=target;scene.environment=target.texture;}
 function updateLighting(position){const center=new T.Vector3(Math.round(position.x/4)*4,0,Math.round(position.z/4)*4);if(center.distanceToSquared(shadowCenter)<1)return;shadowCenter.copy(center);sun.target.position.copy(center);sun.position.copy(center).addScaledVector(lightingDirection,75);Object.assign(sun.shadow.camera,{left:-20,right:20,top:20,bottom:-20});sun.shadow.camera.updateProjectionMatrix();sun.shadow.needsUpdate=true;}
 function setTime(value){
  // Shared-life keys stay day/sunset/blue. 'day' is void night (cyan moonlight), not Tidehaven noon.
  const evening=value==='sunset',blue=value==='blue';
  const elevation=blue?-22:evening?-6:-18;
  const direction=new T.Vector3().setFromSphericalCoords(1,T.MathUtils.degToRad(90-elevation),T.MathUtils.degToRad(evening?250:220));
  lightingDirection.copy(direction);
  su.sunPosition.value.copy(direction);
  su.turbidity.value=evening?3.1:2.2;
  su.rayleigh.value=blue?.22:evening?.38:.24;
  su.mieCoefficient.value=evening?.004:.0024;
  su.mieDirectionalG.value=.72;
  const lu=lightingSky.material.uniforms;
  lu.sunPosition.value.copy(direction);
  lu.turbidity.value=su.turbidity.value;
  lu.rayleigh.value=su.rayleigh.value;
  lu.mieCoefficient.value=su.mieCoefficient.value;
  lu.mieDirectionalG.value=su.mieDirectionalG.value;
  sun.target.position.copy(shadowCenter);
  sun.position.copy(shadowCenter).addScaledVector(direction,75);
  sun.intensity=blue?.16:evening?.4:.28;
  sun.color.set(evening?'#ffb38a':blue?'#9bd4ff':'#c8e7ff');
  ambient.color.set(blue?'#14243c':evening?'#2a1828':'#1e3a5c');
  ambient.groundColor.set(blue?'#12081c':evening?'#1a0e18':'#1a1230');
  ambient.intensity=blue?.42:evening?.58:.52;
  sand.color.set(blue?'#6f6a62':evening?'#9a8870':'#7d7466');
  white.color.set(blue?'#b4b0a6':evening?'#d2c4b0':'#c4bfb2');
  pathMat.color.set(blue?'#7a7266':evening?'#a08a6c':'#8a7f6e');
  stone.color.set(blue?'#8a867c':'#9a9486');
  if(scene.fog)scene.fog.color.setHex(FOG_COLOR);
  if(waterReflective){
   water.material.uniforms.sunDirection.value.copy(direction);
   water.material.uniforms.sunColor.value.set(evening?'#ffc9a0':'#67e8f9');
   water.material.uniforms.waterColor.value.set(blue?'#050b12':evening?'#0a1018':'#061018');
   water.material.uniforms.distortionScale.value=evening?1.8:1.35;
  }else if(simpleWater){simpleWater.material.color.set(blue?'#0a1c28':evening?'#0e222e':'#0d2836');}
  for(const l of lights)l.emissiveIntensity=blue?3.4:evening?3:2.6;
  indoorFill.intensity=blue?9:evening?8:7.2;
  indoorFill.color.set(evening?'#ffd4a8':'#ffe8cc');
  windowFill.color.set('#67e8f9');
  windowFill.groundColor.set('#a78bfa');
  windowFill.intensity=blue?.26:evening?.18:.22;
  deckFill.intensity=blue?1.6:evening?2.4:2.15;
  jettyFill.intensity=blue?1.3:evening?1.9:1.7;
  for(const m of cloudGroup.children)if(m.material)m.material.opacity=blue?.06:evening?.14:.1;
  bakeLight();
 }
 setTime('day');
 return {setFurnishings,get assetStatus(){return assetStatus;},updateLighting,objectSystem,collisions,platforms,seats,setDetail,creationNames,setCreations,previewPlace,clearPreview,setTime,markers,update(t,reduced){if(waterReflective)water.material.uniforms.time.value=reduced?0:t*.45;else if(simpleWater){simpleWater.material.normalMap.offset.set((t*.02)%1,(t*.013)%1);}updatePalmFronds(reduced?null:t);if(!reduced){for(const s of sway){if(s.palm)continue;s.object.rotation.z=Math.sin(t*.5+s.phase)*.025;s.object.rotation.x=Math.cos(t*.4+s.phase)*.016;}for(let i=0;i<flames.length;i++)flames[i].scale.y=1.4+Math.sin(t*5+i)*.3;cloudGroup.rotation.y=t*.0007;}},dispose(){disposed=true;for(const f of furnishings.values())f.material.dispose();environmentTarget?.dispose();pmrem?.dispose();scene.environment=null;for(const c of contacts)c.dispose();if(authoredFurniture)authoredFurniture.traverse(o=>{if(o.material)for(const v of Object.values(o.material))if(v?.isTexture)v.dispose();});objectSystem.dispose();clearPreview();textures.forEach(t=>t.dispose());resources.forEach(r=>r.dispose());}};
}
