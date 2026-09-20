import * as T from 'three';
import {contactShadow} from './contact-shadow';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import {clone} from 'three/examples/jsm/utils/SkeletonUtils.js';
import {createFootPlanner,solveLimb,setWorldQuaternion} from './body-motion';
import {skinTones,hairColors,eyeColors,outfitColors,defaultResident,bodyTypes} from './resident-data';

let sharedMaps=null,mapUsers=0;
// Two-octave procedural skin detail: fine pores over low-frequency mottling.
// Used as a bump map; deterministic (seeded) and tileable for web use.
function skinDetailTexture(){
 const S=256,data=new Uint8Array(S*S*4);
 let seed=731;const rnd=()=>{seed=seed*16807%2147483647;return (seed-1)/2147483646;};
 const G=8,grid=[];for(let i=0;i<(G+1)*(G+1);i++)grid.push(rnd());
 const at=(x,y)=>grid[Math.min(G,y)*(G+1)+Math.min(G,x)];
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){
  const gx=x/S*G,gy=y/S*G,x0=Math.floor(gx),y0=Math.floor(gy),fx=gx-x0,fy=gy-y0,sx=fx*fx*(3-2*fx),sy=fy*fy*(3-2*fy);
  const blotch=at(x0,y0)*(1-sx)*(1-sy)+at(x0+1,y0)*sx*(1-sy)+at(x0,y0+1)*(1-sx)*sy+at(x0+1,y0+1)*sx*sy;
  const pore=rnd();
  const v=Math.max(0,Math.min(255,128+(pore-.5)*46+(blotch-.5)*30)),i=(y*S+x)*4;
  data[i]=data[i+1]=data[i+2]=v;data[i+3]=255;
 }
 const t=new T.DataTexture(data,S,S);t.wrapS=t.wrapT=T.RepeatWrapping;t.repeat.set(14,14);t.magFilter=t.minFilter=T.LinearFilter;t.needsUpdate=true;return t;
}
function retainMaps(){if(!sharedMaps){sharedMaps={strand:strandTexture(),iris:irisTexture(),pores:skinDetailTexture(),veins:scleraTexture()};}mapUsers++;return sharedMaps;}
function releaseMaps(){if(--mapUsers===0){for(const t of Object.values(sharedMaps))t.dispose();sharedMaps=null;}}
const axisX=new T.Vector3(1,0,0),axisY=new T.Vector3(0,1,0),axisZ=new T.Vector3(0,0,1);
// Shared catchlight disc — one tiny studio reflection per eye. Never disposed (module lifetime).
const catchlightGeometry=new T.CircleGeometry(.0023,12);
// Phase 5 — multi-base avatar family. Every base is a deterministic,
// scripted bake of the CC0 resident.glb (scripts/bake-avatar-bases.py):
// identical skeleton, bone names, skinning, UVs and node hierarchy —
// only the body proportions differ. The analytic face-morph pipeline
// (deformFace) and the name-coupled animate() system work unchanged.
export const AVATAR_BASES=Object.fromEntries(bodyTypes.map(([key,label,description])=>[
 key,
 {url:key==='base'?'/avatars/resident.glb':`/avatars/resident-${key}.glb`,label,description},
]));
export function avatarBaseKey(value){return AVATAR_BASES[value]?value:'base';}
const sourcePromises=new Map();
export function loadResidentSource(key='base',onProgress){
 if(typeof key==='function'){onProgress=key;key='base';}
 key=avatarBaseKey(key);
 let p=sourcePromises.get(key);
 if(!p){
  p=new GLTFLoader().loadAsync(AVATAR_BASES[key].url,onProgress).then(g=>{prepareSharedAvatar(g);return g;}).catch(e=>{sourcePromises.delete(key);throw e;});
  sourcePromises.set(key,p);
 }
 return p;
}
function strandTexture(){
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=512;const ctx=canvas.getContext('2d');
 let seed=19;const random=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646;};
 for(let i=0;i<360;i++){const x=random()*256,shade=120+random()*135;ctx.strokeStyle=`rgba(${shade},${shade},${shade},${.2+random()*.65})`;ctx.lineWidth=.25+random()*1.5;ctx.beginPath();ctx.moveTo(x,0);ctx.bezierCurveTo(x+random()*12-6,180,x+random()*10-5,340,x+random()*18-9,480+random()*32);ctx.stroke();}
 ctx.globalCompositeOperation='destination-in';let fade=ctx.createLinearGradient(0,0,0,512);fade.addColorStop(0,'#fff');fade.addColorStop(.65,'#fff');fade.addColorStop(1,'transparent');ctx.fillStyle=fade;ctx.fillRect(0,0,256,512);
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t;
}
function irisTexture(){
 const canvas=document.createElement('canvas');canvas.width=512;canvas.height=512;const ctx=canvas.getContext('2d'),data=ctx.createImageData(512,512);
 const band=(r,c,w)=>{const d=(r-c)/w;return Math.max(0,1-d*d);};
 for(let y=0;y<512;y++)for(let x=0;x<512;x++){const dx=(x-255.5)/255.5,dy=(y-255.5)/255.5,r=Math.hypot(dx,dy),a=Math.atan2(dy,dx),i=(y*512+x)*4;
  // Radial fibers across several angular octaves, riding a gentle radial swell.
  const fiber=Math.sin(a*173+Math.sin(a*47)*3+r*9)*.09+Math.sin(a*291-r*21)*.065+Math.sin(a*89+r*15)*.10+Math.sin(a*523+r*31)*.045;
  let value=.78+fiber+Math.sin(r*23+a*3)*.045;
  // Collarette: the darker jagged ring where iris fibers bunch near the pupil.
  value*=1-band(r,.44,.06)*(.18+.14*Math.sin(a*36+1.2));
  // Fuchs' crypts: a few darker radial wedges in the mid band.
  const crypt=Math.pow(Math.max(0,Math.sin(a*7+1.3)),3)*band(r,.46,.20);
  value*=1-crypt*.22;
  // Pupil edge fade, then the dark limbal ring at the outer rim.
  value*=T.MathUtils.smoothstep(r,.265,.32);
  value*=1-T.MathUtils.smoothstep(r,.86,1)*.85;
  if(r<.27)value=.012;
  const color=Math.round(T.MathUtils.clamp(value,0,1)*255);data.data[i]=color;data.data[i+1]=color;data.data[i+2]=color;data.data[i+3]=255;
 }ctx.putImageData(data,0,0);const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;return t;
}
function scleraTexture(){
 // Faint vascular detail over a bright sclera base — keeps eye whites from
 // reading as flat plastic under strong light.
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=256;const ctx=canvas.getContext('2d');
 ctx.fillStyle='#f1ece2';ctx.fillRect(0,0,256,256);
 let seed=41;const random=()=>{seed=(seed*16807)%2147483647;return(seed-1)/2147483646;};
 for(let i=0;i<46;i++){
  const x0=random()*256,y0=random()*256;ctx.strokeStyle=`rgba(196,116,104,${.05+random()*.10})`;ctx.lineWidth=.5+random()*.9;ctx.beginPath();ctx.moveTo(x0,y0);
  let x=x0,y=y0;for(let s=0;s<4;s++){x+=(random()-.5)*46;y+=(random()-.5)*46;ctx.quadraticCurveTo(x+(random()-.5)*20,y+(random()-.5)*20,x,y);}
  ctx.stroke();
 }
 const t=new T.CanvasTexture(canvas);t.colorSpace=T.SRGBColorSpace;return t;
}
function makeHair(texture){
 const group=new T.Group(),material=new T.MeshPhysicalMaterial({map:texture,color:'#211711',roughness:.48,metalness:0,side:T.DoubleSide,alphaTest:.13,transparent:false,sheen:.9,sheenRoughness:.38,sheenColor:new T.Color('#675546')});
 const {positions,uvs,indices}=hairStrandData();
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geometry.setIndex(indices);geometry.computeVertexNormals();
 const mesh=new T.Mesh(geometry,material);mesh.castShadow=true;group.add(mesh);group.userData.original=geometry.attributes.position.array.slice();
 const sheenTint={value:new T.Color('#675546')};material.userData.sheenTint=sheenTint;
 material.onBeforeCompile=shader=>applyHairAniso(shader,sheenTint);material.customProgramCacheKey=()=>'resident-hair-aniso';
 return {group,mesh,material};
}
function makeSkirt(){
 const {pos,uv,ind}=skirtGridData();
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ind);g.computeVertexNormals();return new T.Mesh(g,new T.MeshPhysicalMaterial({color:'#17191d',roughness:.52,metalness:0,sheen:1,sheenRoughness:.5,sheenColor:new T.Color('#827c76'),side:T.DoubleSide}));
}
// Phase 5: Kajiya-Kay style anisotropic hair highlight. Strands run roughly
// downward in object space, so a constant object-space tangent gives the
// characteristic streak that sweeps as the view moves. uHairLightDir is a
// fixed world-space approximation of the dominant key light.
function applyHairAniso(shader,sheenTint){
 shader.uniforms.uHairLightDir={value:new T.Vector3(-.37,.55,.74).normalize()};
 shader.uniforms.uHairSheenTint=sheenTint;
 shader.vertexShader='varying vec3 vHairTangent;\nvarying vec3 vHairWorldPos;\n'+shader.vertexShader.replace('#include <fog_vertex>','#include <fog_vertex>\nvHairTangent=normalize(mat3(modelMatrix)*vec3(0.0,-1.0,0.0));\nvHairWorldPos=(modelMatrix*vec4(transformed,1.0)).xyz;');
 shader.fragmentShader='varying vec3 vHairTangent;\nvarying vec3 vHairWorldPos;\nuniform vec3 uHairLightDir;\nuniform vec3 uHairSheenTint;\n'+shader.fragmentShader.replace('#include <lights_fragment_end>','#include <lights_fragment_end>\n{\n vec3 hV=normalize(vHairWorldPos-cameraPosition);\n vec3 hH=normalize(uHairLightDir-hV);\n vec3 hT=normalize(vHairTangent);\n float hTH=dot(hT,hH);\n float hSin=sqrt(clamp(1.0-hTH*hTH,0.0,1.0));\n reflectedLight.directSpecular+=uHairSheenTint*(pow(hSin,42.0)*.55+pow(hSin,7.0)*.12);\n}');
}
// Shared avatar geometry for remote peers. One copy of every base geometry is
// built once; remote peers get independent bone hierarchies and Skeletons via
// SkeletonUtils.clone() but share the vertex buffers. Per-peer shape variation
// (face, hair, outfit, skirt pose) is driven through relative morph targets
// with per-mesh morphTargetInfluences, so shared geometry is never mutated.
const residentMorphNames={faceWidth:'resFaceWidth',jaw:'resJaw',nose:'resNose',lips:'resLips',eyeSize:'resEyeSize',tail:'resTailCollapse',ease:'resClothEase',top:'resClothTop',hairFace:'resHairFace',hairBob:'resHairBob',skirtSeat:'resSkirtSeat',skirtRecline:'resSkirtRecline'};
let preparedAvatars=new WeakSet(),sharedHairGeometry=null,sharedSkirtGeometry=null,sharedEyeGeometries=null;
const tailCollapsePoint=[0,1.62,.03],clothCollapsePoint=[0,1.0,.026];
function appendResidentMorph(geometry,name,displacement){const attr=new T.Float32BufferAttribute(displacement,3);attr.name=name;(geometry.morphAttributes.position=geometry.morphAttributes.position||[]).push(attr);}
function faceDisplacement(base,count,param){
 const out=new Float32Array(count*3),p={faceWidth:50,jaw:50,nose:50,lips:50,eyeSize:50};
 p[param]=51;
 for(let i=0;i<count;i++){const x=base[i*3],y=base[i*3+1],z=base[i*3+2];if(y<1.515)continue;const d=deformFace(x,y,z,p);out[i*3]=d[0]-x;out[i*3+1]=d[1]-y;out[i*3+2]=d[2]-z;}
 return out;
}
function collapseDisplacement(base,count,yThresh,point){
 const out=new Float32Array(count*3);
 for(let i=0;i<count;i++){if(base[i*3+1]>yThresh)continue;out[i*3]=point[0]-base[i*3];out[i*3+1]=point[1]-base[i*3+1];out[i*3+2]=point[2]-base[i*3+2];}
 return out;
}
function morphIndices(mesh){
 const dict=mesh.morphTargetDictionary||{},idx={};
 for(const name of Object.values(residentMorphNames))if(dict[name]!==undefined)idx[name]=dict[name];
 if(!mesh.morphTargetInfluences)mesh.morphTargetInfluences=[];
 const need=mesh.geometry.morphAttributes.position?mesh.geometry.morphAttributes.position.length:0;
 while(mesh.morphTargetInfluences.length<need)mesh.morphTargetInfluences.push(0);
 return idx;
}
function hairStrandData(){
 const positions=[],uvs=[],indices=[],strands=[];let vertex=0;
 function strip(curve,right,width,strand,segments,jitter){
  for(let j=0;j<=segments;j++){const t=j/segments,p=curve.getPoint(t);p.x+=Math.sin(t*10+strand)*jitter*t;const w=width*(.35+Math.sin(Math.PI*t*.8)*.65);for(let s=0;s<2;s++){positions.push(p.x+right.x*w*(s-.5),p.y,p.z+right.z*w*(s-.5));uvs.push(s,t);strands.push(strand);}if(j<segments){const k=vertex+j*2;indices.push(k,k+2,k+1,k+1,k+2,k+3);}}
  vertex+=(segments+1)*2;
 }
 for(let layer=0;layer<3;layer++)for(let i=0;i<42;i++){
  const a=.62+(i/41)*(Math.PI*2-1.24),side=Math.sin(a),back=Math.cos(a),wave=Math.sin(i*7.13)*.013;
  const roots=new T.Vector3(side*.035,1.766+layer*.004,.025+back*.053);
  const curve=new T.CatmullRomCurve3([roots,new T.Vector3(side*(.083+layer*.006),1.69,.029+back*.105),new T.Vector3(side*(.109+layer*.009),1.53,.025+back*.125),new T.Vector3(side*(.147+layer*.009),1.30+wave,.01+back*.14),new T.Vector3(side*(.14+layer*.01)+wave,1.13+Math.sin(i*2.3)*.045,.03+back*.115)]);
  strip(curve,new T.Vector3(back,0,-side),.027+layer*.003,layer*42+i,20,.007);
 }
 // Flyaway layer: sparse, longer, finer strands that break the solid-cap read.
 for(let i=0;i<24;i++){
  const a=.9+(i/23)*(Math.PI*2-1.8),side=Math.sin(a),back=Math.cos(a),out=.16+((i*53)%10)/10*.05,len=.55+((i*37)%10)/10*.18;
  const curve=new T.CatmullRomCurve3([new T.Vector3(side*.04,1.77,.02+back*.055),new T.Vector3(side*.10,1.68,.03+back*.11),new T.Vector3(side*(.10+out*.4),1.52,.02+back*.13),new T.Vector3(side*(.13+out),1.52-len*.6,.03+back*.12),new T.Vector3(side*(.12+out*1.1)+Math.sin(i*3.7)*.02,1.52-len,.04+back*.10)]);
  strip(curve,new T.Vector3(back,0,-side),.012,126+i,16,.012);
 }
 return {positions,uvs,indices,strands};
}
function buildSharedHairGeometry(){
 const {positions,uvs,indices,strands}=hairStrandData();
 const geometry=new T.BufferGeometry();geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3));geometry.setAttribute('uv',new T.Float32BufferAttribute(uvs,2));geometry.setAttribute('aStrand',new T.Float32BufferAttribute(strands,1));geometry.setIndex(indices);geometry.computeVertexNormals();geometry.morphTargetsRelative=true;
 const base=geometry.attributes.position.array,count=geometry.attributes.position.count;
 const face=new Float32Array(count*3),bob=new Float32Array(count*3);
 for(let i=0;i<count;i++){face[i*3]=base[i*3]*.002;const x=(1.6-base[i*3+1])/.45,t=x<=0?0:x>=1?1:x*x*(3-2*x);bob[i*3+1]=t*.29;}
 appendResidentMorph(geometry,residentMorphNames.hairFace,face);
 appendResidentMorph(geometry,residentMorphNames.hairBob,bob);
 return geometry;
}
function skirtGridData(){
 const rows=30,cols=96,pos=[],uv=[],ind=[];
 for(let y=0;y<=rows;y++){const t=y/rows,h=1.083-t*.99;const width=.185+.032*Math.sin(Math.min(1,t*2)*Math.PI/2)+t*t*.065,depth=.134+.018*Math.sin(Math.min(1,t*2)*Math.PI/2)+t*t*.027;
  for(let i=0;i<=cols;i++){const a=i/cols*Math.PI*2,fold=Math.sin(a*14+t*3)*.007*t+Math.sin(a*27-t*2)*.003*t;pos.push(Math.sin(a)*(width+fold),h,.026+Math.cos(a)*(depth+fold));uv.push(i/cols,t);if(y<rows&&i<cols){const k=y*(cols+1)+i;ind.push(k,k+cols+1,k+1,k+1,k+cols+1,k+cols+2);}}
 }
 return {pos,uv,ind};
}
function skirtShape(base,count,mode){
 const out=new Float32Array(base.length);
 for(let i=0;i<count;i++){const x=base[i*3],y=base[i*3+1],z=base[i*3+2],drop=Math.max(0,.98-y);
  const sy=y<.98?(drop<.43?.98+(z-.026)*.65:.98-(drop-.43)):y,sz=y<.98?(drop<.43?.026+drop:.456+(z-.026)*.75):z;
  out[i*3]=x;
  if(mode===0){out[i*3+1]=sy;out[i*3+2]=sz;}
  else{out[i*3+1]=y<.98?.98+(z-.026)*.65-drop*.08:sy;out[i*3+2]=y<.98?.026+drop:sz;}
 }
 return out;
}
function morphedNormals(ind,positions){
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(Array.from(positions),3));g.setIndex(ind.slice());g.computeVertexNormals();return g.attributes.normal.array;
}
function buildSharedSkirtGeometry(){
 const {pos,uv,ind}=skirtGridData();
 const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));g.setIndex(ind);g.computeVertexNormals();g.morphTargetsRelative=true;
 const base=g.attributes.position.array,baseNormal=g.attributes.normal.array,count=g.attributes.position.count;
 const seated=skirtShape(base,count,0),reclined=skirtShape(base,count,1);
 const dSeat=new Float32Array(base.length),dRecline=new Float32Array(base.length);
 for(let i=0;i<base.length;i++){dSeat[i]=seated[i]-base[i];dRecline[i]=reclined[i]-base[i];}
 appendResidentMorph(g,residentMorphNames.skirtSeat,dSeat);
 appendResidentMorph(g,residentMorphNames.skirtRecline,dRecline);
 const nSeat=morphedNormals(ind,seated),nRecline=morphedNormals(ind,reclined);
 const ndSeat=new Float32Array(baseNormal.length),ndRecline=new Float32Array(baseNormal.length);
 for(let i=0;i<baseNormal.length;i++){ndSeat[i]=nSeat[i]-baseNormal[i];ndRecline[i]=nRecline[i]-baseNormal[i];}
 g.morphAttributes.normal=[new T.Float32BufferAttribute(ndSeat,3),new T.Float32BufferAttribute(ndRecline,3)];
 return g;
}
function buildSharedEyeGeometries(){
 const sclera=new T.SphereGeometry(.017,16,12);
 const iris=new T.SphereGeometry(.0174,16,12,0,Math.PI*2,0,Math.asin(.0067/.0174));
 iris.rotateX(Math.PI/2);const iv=iris.attributes.position,iu=iris.attributes.uv;
 for(let i=0;i<iv.count;i++)iu.setXY(i,iv.getX(i)/.0134+.5,iv.getY(i)/.0134+.5);
 // Cornea dome: a clear bulge over the iris that catches a wet specular highlight.
 const cornea=new T.SphereGeometry(.0184,24,12,0,Math.PI*2,0,Math.asin(.0082/.0184));
 cornea.rotateX(Math.PI/2);
 // Tear-line crescent: a glossy meniscus along the lower lid margin.
 const tear=new T.TorusGeometry(.0105,.0009,8,24,1.9);
 tear.rotateZ(-Math.PI/2-.95);
 return {sclera,iris,cornea,tear};
}
function ensureSharedGeometries(){
 if(!sharedHairGeometry)sharedHairGeometry=buildSharedHairGeometry();
 if(!sharedSkirtGeometry)sharedSkirtGeometry=buildSharedSkirtGeometry();
 if(!sharedEyeGeometries)sharedEyeGeometries=buildSharedEyeGeometries();
}
function prepareSharedAvatar(gltf){
 if(preparedAvatars.has(gltf.scene))return;preparedAvatars.add(gltf.scene);
 gltf.scene.traverse(o=>{
  if(!o.isMesh)return;
  const g=o.geometry,base=g.attributes.position.array,count=g.attributes.position.count;
  const isClothes=o.name.includes('casualsuit'),isPonytail=o.name.includes('ponytail');
  if(!isClothes){
   for(const param of ['faceWidth','jaw','nose','lips','eyeSize'])appendResidentMorph(g,residentMorphNames[param],faceDisplacement(base,count,param));
   if(isPonytail)appendResidentMorph(g,residentMorphNames.tail,collapseDisplacement(base,count,1.59,tailCollapsePoint));
  }else{
   appendResidentMorph(g,residentMorphNames.ease,new Float32Array(g.attributes.normal.array));
   appendResidentMorph(g,residentMorphNames.top,collapseDisplacement(base,count,1.068,clothCollapsePoint));
  }
  const dict=o.morphTargetDictionary||(o.morphTargetDictionary={}),total=g.morphAttributes.position.length;
  if(!o.morphTargetInfluences)o.morphTargetInfluences=[];
  for(let i=0;i<total;i++){const name=g.morphAttributes.position[i].name;if(name&&dict[name]===undefined)dict[name]=i;while(o.morphTargetInfluences.length<=i)o.morphTargetInfluences.push(0);}
 });
 ensureSharedGeometries();
}
function deformFace(x,y,z,p){
 if(y<1.515)return [x,y,z];
 const head=Math.exp(-Math.pow((y-1.64)/.145,4)),front=T.MathUtils.smoothstep(z,.035,.11),jaw=Math.exp(-Math.pow((y-1.55)/.048,2)),nose=Math.exp(-Math.pow(x/.021,2)-Math.pow((y-1.616)/.035,2))*front;
 x*=1+(p.faceWidth-50)*.0025*head+(p.jaw-50)*.0024*jaw;
 z+=(p.nose-50)*.00037*nose;
 const lip=Math.exp(-Math.pow(x/.036,4)-Math.pow((y-1.582)/.016,2))*front;
 z+=(p.lips-50)*.00015*lip;y+=(y-1.582)*(p.lips-50)*.005*lip;
 const eye=Math.exp(-Math.pow((Math.abs(x)-.032)/.025,4)-Math.pow((y-1.65)/.023,4))*front;
 y+=(y-1.65)*(p.eyeSize-50)*.004*eye;
 return [x,y,z];
}
export function instantiateResident(source,initial=defaultResident,options={}){
 const sharedGeometry=!!options.sharedGeometry;ensureSharedGeometries();
 const maps=retainMaps();const root=new T.Group(),model=clone(source.scene);root.add(model);root.name='Resident';model.updateMatrixWorld(true);
 const bones={},meshList=[],originals=new Map(),materials=[],textures=[];
 model.traverse(o=>{if(o.isBone)bones[o.name]=o;if(o.isMesh){if(!sharedGeometry)o.geometry=o.geometry.clone();o.material=o.material.clone();o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;meshList.push(o);if(!sharedGeometry)originals.set(o,o.geometry.attributes.position.array.slice());materials.push(o.material);}});
 const find=name=>meshList.find(m=>m.name.includes(name));
 const body=find('Human')&&meshList.find(m=>m.name==='Human'),clothes=find('casualsuit'),eyes=find('high-poly'),ponytail=find('ponytail'),teeth=find('teeth');
 const rest={};for(const [name,b]of Object.entries(bones))rest[name]={q:b.quaternion.clone(),p:b.position.clone(),parent:b.parent.getWorldQuaternion(new T.Quaternion())};
 function turn(name,axis,angle){const b=bones[name],r=rest[name];if(!b||!r)return;const delta=new T.Quaternion().setFromAxisAngle(axis,angle);b.quaternion.copy(r.parent.clone().invert().multiply(delta).multiply(r.parent).multiply(r.q));}
 if(body){const old=body.material;body.material=new T.MeshPhysicalMaterial({map:old.map,bumpMap:maps.pores,bumpScale:.00035,roughness:.52,metalness:0,clearcoat:.05,clearcoatRoughness:.6,sheen:.32,sheenRoughness:.55,sheenColor:new T.Color('#d9a184')});materials.push(body.material);}
 if(eyes){eyes.material=new T.MeshPhysicalMaterial({map:eyes.material.map,roughness:.28,clearcoat:1,clearcoatRoughness:.08,metalness:0,alphaTest:.5,side:T.DoubleSide});materials.push(eyes.material);}
 if(teeth){
  // Gum line, per-tooth shade variation and inner-mouth darkening, derived
  // from the mesh bounds at runtime so no asset assumptions are baked in.
  teeth.geometry.computeBoundingBox();const tb=teeth.geometry.boundingBox;
  teeth.material=new T.MeshPhysicalMaterial({map:teeth.material.map,color:'#fbf8f1',roughness:.24,metalness:0,clearcoat:.6,clearcoatRoughness:.22});
  teeth.material.onBeforeCompile=shader=>{
   shader.uniforms.uGumY={value:tb.max.y};shader.uniforms.uToothMinX={value:tb.min.x};shader.uniforms.uToothW={value:Math.max(1e-5,(tb.max.x-tb.min.x)/8)};
   shader.vertexShader='varying vec3 toothLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ntoothLocal=position;');
   shader.fragmentShader='varying vec3 toothLocal;\nuniform float uGumY;\nuniform float uToothMinX;\nuniform float uToothW;\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\n'+
    'float gumLine=smoothstep(uGumY-.004,uGumY-.0005,toothLocal.y);\n'+
    'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.60,.31,.27),gumLine*.85);\n'+
    'float toothId=floor((toothLocal.x-uToothMinX)/uToothW);\n'+
    'float toothShade=.94+.06*fract(sin(toothId*12.9898)*43758.5453);\n'+
    'diffuseColor.rgb*=mix(toothShade,1.0,gumLine);\n'+
    'float innerMouth=1.0-smoothstep(-.012,.012,toothLocal.z);\n'+
    'diffuseColor.rgb*=1.0-innerMouth*.45;\n');
  };
  teeth.material.customProgramCacheKey=()=>'resident-teeth-v1';
  materials.push(teeth.material);
 }
 if(clothes){const old=clothes.material;clothes.material=new T.MeshPhysicalMaterial({normalMap:old.normalMap,normalScale:new T.Vector2(.55,.55),roughness:.35,sheen:1,sheenColor:new T.Color('#706c65'),sheenRoughness:.4,side:T.DoubleSide});materials.push(clothes.material);}
 const capIndex=[],topIndex=[];let originalHairIndex=null,originalClothesIndex=null;
 if(!sharedGeometry){
  originalHairIndex=ponytail?.geometry.index?.array.slice();originalClothesIndex=clothes?.geometry.index?.array.slice();
  if(ponytail&&originalHairIndex){const p=ponytail.geometry.attributes.position;for(let i=0;i<originalHairIndex.length;i+=3){const a=originalHairIndex.slice(i,i+3);if([...a].every(v=>p.getY(v)>1.59))capIndex.push(...a);}}
  if(clothes&&originalClothesIndex){const p=clothes.geometry.attributes.position;for(let i=0;i<originalClothesIndex.length;i+=3){const a=originalClothesIndex.slice(i,i+3);if([...a].some(v=>p.getY(v)>1.068))topIndex.push(...a);}}
 }
 const strandMap=maps.strand;let hair,hairStrandLimit=null;
 if(sharedGeometry){
  hairStrandLimit={value:150};
  const hairMaterial=new T.MeshPhysicalMaterial({map:strandMap,color:'#211711',roughness:.48,metalness:0,side:T.DoubleSide,alphaTest:.13,transparent:false,sheen:.9,sheenRoughness:.38,sheenColor:new T.Color('#675546')});
  hairMaterial.onBeforeCompile=shader=>{shader.uniforms.uHairStrandLimit=hairStrandLimit;const sheenTint={value:new T.Color('#675546')};hairMaterial.userData.sheenTint=sheenTint;applyHairAniso(shader,sheenTint);shader.vertexShader='attribute float aStrand;\nuniform float uHairStrandLimit;\nvarying float vStrand;\n'+shader.vertexShader.replace('#include <morphtarget_vertex>','#include <morphtarget_vertex>\nvStrand=aStrand;\nif(aStrand>=uHairStrandLimit)transformed=vec3(0.0);');shader.fragmentShader='varying float vStrand;\n'+shader.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nfloat strandShade=.9+.1*fract(sin(vStrand*12.9898)*43758.5453);\ndiffuseColor.rgb*=strandShade*mix(.8,1.06,vMapUv.y);');};
  hairMaterial.customProgramCacheKey=()=>'resident-hair-lod-v2';
  const hairGroup=new T.Group(),hairMesh=new T.Mesh(sharedHairGeometry,hairMaterial);hairMesh.castShadow=true;hairGroup.add(hairMesh);hair={group:hairGroup,mesh:hairMesh,material:hairMaterial};
 }else hair=makeHair(strandMap);
 root.add(hair.group);materials.push(hair.material);
 const skirt=sharedGeometry?new T.Mesh(sharedSkirtGeometry,new T.MeshPhysicalMaterial({color:'#17191d',roughness:.52,metalness:0,sheen:1,sheenRoughness:.5,sheenColor:new T.Color('#827c76'),side:T.DoubleSide})):makeSkirt();
 skirt.name='Resident skirt';const skirtRest=sharedGeometry?null:skirt.geometry.attributes.position.array.slice();let lastReclineAmount=0,lastSeatAmount=-1,skirtMorphIdx=null;skirt.castShadow=true;skirt.receiveShadow=true;root.add(skirt);materials.push(skirt.material);
 if(sharedGeometry)skirtMorphIdx={seat:skirt.morphTargetDictionary[residentMorphNames.skirtSeat],recline:skirt.morphTargetDictionary[residentMorphNames.skirtRecline]};
 // Separate sclera and iris surfaces keep the eye whites intact under all lighting.
 // A clear cornea dome plus a catchlight disc give the wet, reflective look of a real eye.
 const eyeUnits=[];
 const sclera=new T.MeshPhysicalMaterial({map:maps.veins,roughness:.3,clearcoat:1,clearcoatRoughness:.1});
 const irisMap=maps.iris;
 const irisMaterial=new T.MeshPhysicalMaterial({map:irisMap,color:eyeColors[initial.eyes].color,roughness:.3,clearcoat:1,clearcoatRoughness:.08,side:T.DoubleSide});
 // Phase 5: parallax iris. The iris print sits slightly behind the cornea
 // dome, so the sampled UV shifts with the view angle — cheap depth.
 irisMaterial.onBeforeCompile=shader=>{
  shader.uniforms.uIrisParallax={value:.16};
  shader.vertexShader='varying vec2 vIrisLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvIrisLocal=position.xy;');
  shader.fragmentShader='varying vec2 vIrisLocal;\nuniform float uIrisParallax;\n'+shader.fragmentShader.replace('#include <map_fragment>',
   'vec2 irisOff=uIrisParallax*normalize(vViewPosition.xy+vec2(1e-5))*(length(vIrisLocal)/.0134);\n'+
   'vec4 sampledDiffuseColor=texture2D(map,vMapUv-irisOff);\n'+
   'diffuseColor*=sampledDiffuseColor;\n');
 };
 irisMaterial.customProgramCacheKey=()=>'resident-iris-v2';
 const corneaMaterial=new T.MeshPhysicalMaterial({color:'#ffffff',transparent:true,opacity:.15,roughness:.05,metalness:0,clearcoat:1,clearcoatRoughness:.05,depthWrite:false});
 const catchlightMaterial=new T.MeshBasicMaterial({color:'#ffffff',transparent:true,opacity:.85,toneMapped:false,depthWrite:false});
 const tearMaterial=new T.MeshPhysicalMaterial({color:'#ffffff',transparent:true,opacity:.45,roughness:.05,metalness:0,clearcoat:1,clearcoatRoughness:.05,depthWrite:false});
 materials.push(sclera,irisMaterial,corneaMaterial,catchlightMaterial,tearMaterial);
 const headMatrix=bones.Head.matrixWorld.clone().invert();
 if(eyes)eyes.visible=false;
 for(const side of [-1,1]){
  const unit=new T.Group(),ball=new T.Mesh(sharedEyeGeometries.sclera,sclera),iris=new T.Mesh(sharedEyeGeometries.iris,irisMaterial),cornea=new T.Mesh(sharedEyeGeometries.cornea,corneaMaterial),catchlight=new T.Mesh(catchlightGeometry,catchlightMaterial),tear=new T.Mesh(sharedEyeGeometries.tear,tearMaterial);
  cornea.renderOrder=10;catchlight.renderOrder=11;catchlight.position.set(-side*.0048,.0062,.0186);
  tear.renderOrder=9;tear.position.set(0,-.0085,.0152);
  unit.add(ball,iris,cornea,catchlight,tear);unit.position.set(side*.032,1.651,.129);root.add(unit);bones.Head.attach(unit);eyeUnits.push({unit,side,rotation:unit.quaternion.clone()});
 }
 // Dark mouth interior: reads as depth behind the teeth when the jaw opens.
 // It sits inside the closed head volume, so it stays hidden until the mouth opens.
 const mouthCavity=new T.Mesh(new T.CircleGeometry(.024,20),new T.MeshBasicMaterial({color:'#200d0b'}));
 mouthCavity.scale.set(1,.55,1);mouthCavity.position.set(0,1.576,.092);root.add(mouthCavity);bones.Head.attach(mouthCavity);
 materials.push(mouthCavity.material);
 const jewelry=new T.MeshPhysicalMaterial({color:'#d5b16c',metalness:.93,roughness:.22});materials.push(jewelry);
 const earrings=new T.Group();for(const side of [-1,1]){const e=new T.Mesh(new T.TorusGeometry(.014,.002,8,28),jewelry);e.position.set(side*.077,1.603,.024);e.rotation.y=Math.PI/2;earrings.add(e);}root.add(earrings);
 const necklace=new T.Group();const points=[];for(let i=0;i<=64;i++){const a=i/64*Math.PI*2;points.push(new T.Vector3(Math.sin(a)*.083,1.453-Math.max(0,Math.cos(a))*.083,.015+Math.cos(a)*.105));}necklace.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points),64,.0013,5,false),jewelry));const pendant=new T.Mesh(new T.SphereGeometry(.006,12,12),jewelry);pendant.position.set(0,1.371,.127);pendant.scale.y=1.4;necklace.add(pendant);root.add(necklace);
 root.updateMatrixWorld(true);bones.Head.attach(hair.group);bones.Head.attach(earrings);bones.Spine2.attach(necklace);
 const hairRest={p:hair.group.position.clone(),q:hair.group.quaternion.clone()};
 const restFeet=['LeftFoot','RightFoot'].map(name=>root.worldToLocal(bones[name].getWorldPosition(new T.Vector3())));
 const planner=createFootPlanner(),fullBodyIndex=body?.geometry.index?Array.from(body.geometry.index.array):[],bodyIndices=new Map(),clothesIndices=new Map();
 let config={...defaultResident,...initial},previousConfig=null,age=0,walkPhase=0,firstPerson=false,headCut=1.49,gazeYaw=0,gazePitch=0,reachAmount=0,reachPoint=null,handInfluence=[0,0],handPose=[null,null],bodyState={stance:[true,true],seated:0,reach:0};
 // Idle saccade state: subtle eye darts every few seconds while at rest.
 let saccadeYaw=0,saccadePitch=0,saccadeFromYaw=0,saccadeFromPitch=0,saccadeT=1,nextSaccade=2.5;
 // Natural blink: stochastic timing and duration instead of a fixed period.
 let blinkT=1,blinkDur=.16,nextBlink=2.2;
 function filteredIndex(mesh,indices){const p=mesh.geometry.attributes.position;return indices.filter((v,i)=>{const start=i-i%3;return indices.slice(start,start+3).every(n=>p.getY(n)<headCut);});}
 function refreshBodyView(){
  if(sharedGeometry){for(const mesh of meshList)if(mesh!==body&&mesh!==clothes)mesh.visible=mesh!==eyes;hair.group.visible=config.hair!=='ponytail';earrings.visible=config.earrings&&detail!=='performance';for(const {unit}of eyeUnits)unit.visible=true;return;}
  if(body){const key=String(headCut);if(firstPerson&&!bodyIndices.has(key))bodyIndices.set(key,filteredIndex(body,fullBodyIndex));if(bodyIndices.size>5)bodyIndices.delete(bodyIndices.keys().next().value);body.geometry.setIndex(firstPerson?bodyIndices.get(key):fullBodyIndex);}
  if(clothes){const index=config.outfit==='casual'?Array.from(originalClothesIndex):topIndex,key=config.outfit+headCut;if(firstPerson&&!clothesIndices.has(key))clothesIndices.set(key,filteredIndex(clothes,index));if(clothesIndices.size>5)clothesIndices.delete(clothesIndices.keys().next().value);clothes.geometry.setIndex(firstPerson?clothesIndices.get(key):index);}
  for(const mesh of meshList)if(mesh!==body&&mesh!==clothes)mesh.visible=!firstPerson&&mesh!==eyes;
  hair.group.visible=!firstPerson&&config.hair!=='ponytail';earrings.visible=!firstPerson&&config.earrings&&detail!=='performance';for(const {unit}of eyeUnits)unit.visible=!firstPerson;
 }
 function setFirstPerson(value,cut=1.49){cut=Math.round(T.MathUtils.clamp(cut,.8,1.49)*40)/40;if(firstPerson===value&&headCut===cut)return;firstPerson=value;headCut=cut;refreshBodyView();}
 function resetMotion(){planner.reset();reachAmount=0;reachPoint=null;}

 // Skin shading: freckles, lip tint, eyelid crease + lash-line definition,
 // low-frequency mottling, T-zone sheen, and faint translucency on thin features.
 const eyeUniform={value:new T.Color(eyeColors[0].color)},skinUniform={value:0};
 // Phase 5 skin shading: wrap-lighting SSS approximation + age-driven wrinkle
 // detail. Wrap diffuse lets light bleed around the terminator (the cheap
 // SSS look); the scatter term adds a warm tint where light wrapped past the
 // direct-lit region, strongest on thin features. Wrinkles are computed
 // procedurally from bind-space position (forehead lines, nasolabial folds,
 // crow's feet) — no UV-island assumptions — and deepen with the age param.
 const wrapGLSL='uniform float uWrapLight;\nuniform vec3 uSSSColor;\n'+
 'void RE_Direct_Physical_Wrap(const in IncidentLight directLight,const in vec3 geometryPosition,const in vec3 geometryNormal,const in vec3 geometryViewDir,const in vec3 geometryClearcoatNormal,const in PhysicalMaterial material,inout ReflectedLight reflectedLight){\n'+
 ' float rawNL=dot(geometryNormal,directLight.direction);\n'+
 ' float dotNL=saturate(rawNL);\n'+
 ' float wrapped=clamp((rawNL+uWrapLight)/(1.0+uWrapLight),0.0,1.0);\n'+
 ' wrapped=wrapped*wrapped*(3.0-2.0*wrapped);\n'+
 ' vec3 wrappedIrradiance=wrapped*directLight.color;\n'+
 ' vec3 directIrradiance=dotNL*directLight.color;\n'+
 ' #ifdef USE_CLEARCOAT\n'+
 ' float dotNLcc=saturate(dot(geometryClearcoatNormal,directLight.direction));\n'+
 ' vec3 ccIrradiance=dotNLcc*directLight.color;\n'+
 ' clearcoatSpecularDirect+=ccIrradiance*BRDF_GGX_Clearcoat(directLight.direction,geometryViewDir,geometryClearcoatNormal,material);\n'+
 ' #endif\n'+
 ' #ifdef USE_SHEEN\n'+
 ' sheenSpecularDirect+=directIrradiance*BRDF_Sheen(directLight.direction,geometryViewDir,geometryNormal,material.sheenColor,material.sheenRoughness);\n'+
 ' #endif\n'+
 ' reflectedLight.directSpecular+=directIrradiance*BRDF_GGX(directLight.direction,geometryViewDir,geometryNormal,material);\n'+
 ' reflectedLight.directDiffuse+=wrappedIrradiance*BRDF_Lambert(material.diffuseColor);\n'+
 ' float scatter=clamp(wrapped-dotNL,0.0,1.0);\n'+
 ' reflectedLight.directDiffuse+=directLight.color*scatter*uSSSColor*BRDF_Lambert(material.diffuseColor);\n'+
 '}\n';
 if(body){body.material.onBeforeCompile=shader=>{
  shader.uniforms.residentFreckles=skinUniform;
  shader.uniforms.uWrapLight={value:.45};
  shader.uniforms.uSSSColor={value:new T.Color('#8a3b22')};
  const wrinkleUniform={value:(initial&&initial.age!=null?initial.age:30)/100};
  shader.uniforms.uWrinkles=wrinkleUniform;body.material.userData.wrinkleUniform=wrinkleUniform;
  const noiseGLSL='float residentHash(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}\nfloat residentNoise(vec2 p){vec2 i=floor(p);vec2 f=fract(p);vec2 u=f*f*(3.0-2.0*f);return mix(mix(residentHash(i),residentHash(i+vec2(1.0,0.0)),u.x),mix(residentHash(i+vec2(0.0,1.0)),residentHash(i+vec2(1.0,1.0)),u.x),u.y);}\n';
  shader.vertexShader='varying vec3 residentLocal;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nresidentLocal=position;');
  shader.fragmentShader=('varying vec3 residentLocal;\nuniform float residentFreckles;\nuniform float uWrinkles;\n'+noiseGLSL+shader.fragmentShader)
   .replace('#include <lights_physical_pars_fragment>','#include <lights_physical_pars_fragment>\n'+wrapGLSL)
   .replace(/RE_Direct\(/g,'RE_Direct_Physical_Wrap(')
   .replace('#include <map_fragment>','#include <map_fragment>\n'+
    'float faceMask=smoothstep(1.60,1.62,residentLocal.y)*(1.0-smoothstep(1.66,1.68,residentLocal.y))*smoothstep(.10,.135,residentLocal.z);\n'+
    'float grain=residentHash(floor(residentLocal.xy*1700.0));\n'+
    'float freckles=step(.962,grain)*faceMask*residentFreckles;\n'+
    'diffuseColor.rgb*=1.0-freckles*.35;\n'+
    'float mottle=residentNoise(residentLocal.xy*vec2(90.0,60.0))*0.6+residentNoise(residentLocal.xy*vec2(23.0,17.0))*0.4;\n'+
    'diffuseColor.rgb*=1.0+(mottle-0.5)*0.07;\n'+
    'float exA=(abs(residentLocal.x)-.032)/.028;\n'+
    'float eyA=(residentLocal.y-1.662)/.012;\n'+
    'float eyeBand=exp(-exA*exA)*exp(-eyA*eyA)*smoothstep(.09,.115,residentLocal.z);\n'+
    'diffuseColor.rgb*=1.0-eyeBand*.10;\n'+
    'float lxA=(abs(residentLocal.x)-.032)/.024;\n'+
    'float lyA=(residentLocal.y-1.6535)/.0045;\n'+
    'float lashLine=exp(-lxA*lxA)*exp(-lyA*lyA)*smoothstep(.10,.12,residentLocal.z);\n'+
    'diffuseColor.rgb*=1.0-lashLine*.16;\n'+
    'vec2 lipUV=vec2(residentLocal.x/.034,(residentLocal.y-1.582)/.017);\n'+
    'float lipZone=exp(-dot(lipUV,lipUV))*smoothstep(.085,.12,residentLocal.z);\n'+
    'diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.04,.78,.74),lipZone*.55);\n'+
    'float fhBand=smoothstep(1.638,1.652,residentLocal.y)*(1.0-smoothstep(1.700,1.716,residentLocal.y))*smoothstep(.06,.10,residentLocal.z);\n'+
    'float fhLines=(.5+.5*sin(residentLocal.y*360.0+sin(residentLocal.x*70.0)*2.0))*fhBand;\n'+
    'float nasoX=(abs(residentLocal.x)-.030)/.007;\n'+
    'float nasoY=(residentLocal.y-1.600)/.018;\n'+
    'float naso=exp(-nasoX*nasoX)*exp(-nasoY*nasoY)*smoothstep(.05,.09,residentLocal.z);\n'+
    'float crowX=(abs(residentLocal.x)-.048)/.006;\n'+
    'float crowY=(residentLocal.y-1.652)/.010;\n'+
    'float crow=exp(-crowX*crowX)*exp(-crowY*crowY);\n'+
    'float wrinkle=clamp(fhLines*.8+naso+crow*.8,0.0,1.0)*uWrinkles;\n'+
    'diffuseColor.rgb*=1.0-wrinkle*.13;\n')
   .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>\n'+
    'float faceZone=smoothstep(1.52,1.60,residentLocal.y)*smoothstep(.08,.13,residentLocal.z);\n'+
    'float lipY=(residentLocal.y-1.582)/.017;\n'+
    'float lipX=residentLocal.x/.034;\n'+
    'float lipZoneR=exp(-lipY*lipY)*exp(-lipX*lipX*lipX*lipX);\n'+
    'float tX=residentLocal.x/.045;\n'+
    'float tY=(residentLocal.y-1.63)/.035;\n'+
    'float tZone=exp(-tX*tX)*exp(-tY*tY)*smoothstep(.09,.12,residentLocal.z);\n'+
    'float nX=residentLocal.x/.02;\n'+
    'float nY=(residentLocal.y-1.616)/.03;\n'+
    'tZone+=exp(-nX*nX)*exp(-nY*nY)*smoothstep(.08,.11,residentLocal.z);\n'+
    'roughnessFactor=clamp(roughnessFactor-faceZone*.06-lipZoneR*.12-tZone*.10+wrinkle*.18,.24,.95);\n')
   .replace('#include <emissivemap_fragment>','#include <emissivemap_fragment>\n'+
    'float sNX=residentLocal.x/.022;\n'+
    'float sNY=(residentLocal.y-1.616)/.028;\n'+
    'float thinMask=exp(-sNX*sNX)*exp(-sNY*sNY)*smoothstep(.07,.10,residentLocal.z);\n'+
    'float eX=(abs(residentLocal.x)-.078)/.012;\n'+
    'float eY=(residentLocal.y-1.63)/.03;\n'+
    'thinMask+=exp(-eX*eX)*exp(-eY*eY);\n'+
    'totalEmissiveRadiance+=vec3(.45,.13,.08)*thinMask*.05;\n');
 };body.material.customProgramCacheKey=()=>'resident-skin-v4';}
 const morphOf=new Map();
 function setMorph(mesh,name,value){const i=morphOf.get(mesh)?.[name];if(i!==undefined)mesh.morphTargetInfluences[i]=value;}
 if(sharedGeometry){for(const m of meshList)morphOf.set(m,morphIndices(m));morphOf.set(hair.mesh,morphIndices(hair.mesh));}
 function configure(value){
  config={...defaultResident,...value};const p=config;root.scale.setScalar(p.height/177.3);model.scale.set(1+(p.build-50)*.0027,1,1+(p.build-50)*.002);const width=model.scale.x;
  if(body){const c=new T.Color(skinTones[p.skin].color),base=new T.Color('#f1c9ad');body.material.color.setRGB(c.r/base.r,c.g/base.g,c.b/base.b);if(body.material.userData.wrinkleUniform)body.material.userData.wrinkleUniform.value=(p.age??30)/100;}eyeUniform.value.set(eyeColors[p.eyes].color);irisMaterial.color.copy(eyeUniform.value);skinUniform.value=p.freckles/100;
  if(ponytail){ponytail.visible=true;if(sharedGeometry)setMorph(ponytail,residentMorphNames.tail,p.hair==='ponytail'?0:1);else if(previousConfig?.hair!==p.hair)ponytail.geometry.setIndex(p.hair==='ponytail'?Array.from(originalHairIndex):capIndex);ponytail.material.color.set(hairColors[p.hairColor].color);}
  hair.group.visible=p.hair!=='ponytail';hair.material.color.set(hairColors[p.hairColor].color);hair.material.sheenColor.set(hairColors[p.hairColor].color).multiplyScalar(1.9);if(hair.material.userData.sheenTint)hair.material.userData.sheenTint.value.set(hairColors[p.hairColor].color).multiplyScalar(.8);
  if(previousConfig?.hair!==p.hair||previousConfig?.faceWidth!==p.faceWidth){if(sharedGeometry){setMorph(hair.mesh,residentMorphNames.hairFace,p.faceWidth-50);setMorph(hair.mesh,residentMorphNames.hairBob,p.hair==='bob'?1:0);}else{const ha=hair.mesh.geometry.attributes.position,base=hair.group.userData.original;for(let i=0;i<ha.count;i++){const y=base[i*3+1],t=T.MathUtils.smoothstep(1.6-y,0,.45);ha.setXYZ(i,base[i*3]*(1+(p.faceWidth-50)*.002),p.hair==='bob'?y+t*.29:y,base[i*3+2]);}ha.needsUpdate=true;hair.mesh.geometry.computeVertexNormals();}}
  if(clothes){if(sharedGeometry){setMorph(clothes,residentMorphNames.ease,p.outfit==='casual'?.0025:.005);setMorph(clothes,residentMorphNames.top,p.outfit==='casual'?0:1);}else{if(!previousConfig||previousConfig.outfit!==p.outfit){const a=clothes.geometry.attributes.position,n=clothes.geometry.attributes.normal,b=originals.get(clothes),ease=p.outfit==='casual'?.0025:.005;for(let i=0;i<a.count;i++)a.setXYZ(i,b[i*3]+n.getX(i)*ease,b[i*3+1]+n.getY(i)*ease,b[i*3+2]+n.getZ(i)*ease);a.needsUpdate=true;}if(previousConfig?.outfit!==p.outfit)clothes.geometry.setIndex(p.outfit==='casual'?Array.from(originalClothesIndex):topIndex);}clothes.material.color.set(outfitColors[p.outfitColor].color);clothes.material.roughness=p.outfit==='evening'?.52:p.outfit==='linen'?.88:.7;clothes.material.sheen=p.outfit==='evening'?1:.2;}
  skirt.visible=p.outfit!=='casual';skirt.material.color.set(outfitColors[p.outfitColor].color);skirt.material.roughness=p.outfit==='evening'?.52:.87;skirt.material.sheen=p.outfit==='evening'?1:.2;skirt.scale.set(width,1,model.scale.z);skirt.position.y=0;
  earrings.visible=p.earrings;necklace.visible=p.necklace;
  if(!previousConfig||['faceWidth','jaw','nose','lips','eyeSize'].some(k=>previousConfig[k]!==p[k])){if(sharedGeometry)for(const m of meshList){if(m===clothes)continue;setMorph(m,residentMorphNames.faceWidth,p.faceWidth-50);setMorph(m,residentMorphNames.jaw,p.jaw-50);setMorph(m,residentMorphNames.nose,p.nose-50);setMorph(m,residentMorphNames.lips,p.lips-50);setMorph(m,residentMorphNames.eyeSize,p.eyeSize-50);}else for(const m of meshList){if(m===clothes)continue;const a=m.geometry.attributes.position,b=originals.get(m);for(let i=0;i<a.count;i++){const pos=deformFace(b[i*3],b[i*3+1],b[i*3+2],p);a.setXYZ(i,...pos);}a.needsUpdate=true;m.geometry.computeVertexNormals();}for(const {unit,side}of eyeUnits){const pos=deformFace(side*.032,1.651,.129,p);unit.position.copy(new T.Vector3(...pos).applyMatrix4(headMatrix));unit.scale.set(1,1+(p.eyeSize-50)*.004,1);}}
  previousConfig={...p};planner.reset();refreshBodyView();
 }
 function animate(dt,speed=0,gesture='idle',reduced=false,context={}){
  age+=dt;const motion=config.motion&&!reduced,amount=T.MathUtils.clamp(context.seated??(gesture==='sit'?1:0),0,1),stride=Math.min(speed,1);
  walkPhase+=dt*Math.min(speed,2.5)*7.4;const swing=Math.sin(walkPhase)*.45*stride;
  for(const [name,b]of Object.entries(bones)){b.quaternion.copy(rest[name].q);b.position.copy(rest[name].p);}
  turn('LeftArm',axisZ,-.42);turn('RightArm',axisZ,.42);turn('LeftForeArm',axisX,.3);turn('RightForeArm',axisX,.3);
  turn('LeftUpLeg',axisX,T.MathUtils.lerp(swing,-Math.PI/2,amount));turn('RightUpLeg',axisX,T.MathUtils.lerp(-swing,-Math.PI/2,amount));
  turn('LeftLeg',axisX,T.MathUtils.lerp(Math.max(0,-Math.sin(walkPhase))*.5*stride,Math.PI/2,amount));turn('RightLeg',axisX,T.MathUtils.lerp(Math.max(0,Math.sin(walkPhase))*.5*stride,Math.PI/2,amount));
  const posture=motion?Math.sin(age*.65)*.003:0,breathing=motion?Math.sin(age*1.6)*.0018:0;
  if(amount<.01){bones.Hips.position.x+=posture;/* Keep the camera independent of breathing and footfall. */bones.Hips.position.y+=breathing-Math.min(stride,1)*.028;}
  // Slow weight shift while standing idle — the body never holds perfectly still.
  if(motion&&amount<.01&&stride<.05){const shift=Math.sin(age*.24);bones.Hips.position.x+=shift*.008;bones.Spine2.quaternion.multiply(new T.Quaternion().setFromAxisAngle(axisZ,-shift*.028));}
  let desiredYaw=motion?Math.sin(age*.35)*.035:0,desiredPitch=0;
  // Idle saccades: the eyes dart subtly every few seconds, like a real person at rest.
  if(motion&&!context.gaze&&gesture!=='wave'){
   if(age>nextSaccade){nextSaccade=age+1.6+Math.random()*3.4;saccadeFromYaw=saccadeYaw;saccadeFromPitch=saccadePitch;saccadeYaw=(Math.random()-.5)*.15;saccadePitch=(Math.random()-.5)*.09;saccadeT=0;}
   if(saccadeT<1){saccadeT=Math.min(1,saccadeT+dt*7);const e=saccadeT*saccadeT*(3-2*saccadeT);desiredYaw+=saccadeFromYaw+(saccadeYaw-saccadeFromYaw)*e;desiredPitch+=saccadeFromPitch+(saccadePitch-saccadeFromPitch)*e;}
   else{desiredYaw+=saccadeYaw;desiredPitch+=saccadePitch;}
  }
  if(context.gaze){const local=root.worldToLocal(context.gaze.clone()).sub(new T.Vector3(0,1.65,.12));desiredYaw=T.MathUtils.clamp(Math.atan2(local.x,local.z),-.7,.7);desiredPitch=T.MathUtils.clamp(Math.atan2(local.y,Math.hypot(local.x,local.z)),-.55,.4);}
  gazeYaw=T.MathUtils.lerp(gazeYaw,desiredYaw,1-Math.exp(-dt*7));gazePitch=T.MathUtils.lerp(gazePitch,desiredPitch,1-Math.exp(-dt*7));
  turn('Spine',axisX,-(context.recline||0)*.38);turn('Spine1',axisX,-(context.recline||0)*.28);
  turn('Spine2',axisX,-(context.recline||0)*.23+(context.lean||0)+(motion?Math.sin(age*1.6)*.007:0));
  // Chest breathing: the ribcage visibly rises and falls with each breath.
  if(motion){const breathPhase=Math.sin(age*1.6-Math.PI/2);bones.Spine1.quaternion.multiply(new T.Quaternion().setFromAxisAngle(axisX,breathPhase*.006));bones.Spine2.quaternion.multiply(new T.Quaternion().setFromAxisAngle(axisX,breathPhase*.004));}
  bones.Spine2.quaternion.multiply(new T.Quaternion().setFromAxisAngle(axisY,gazeYaw*.12)).multiply(new T.Quaternion().setFromAxisAngle(axisZ,context.sway||0));turn('Head',axisY,gazeYaw*.78);
  bones.Head.quaternion.multiply(new T.Quaternion().setFromAxisAngle(axisX,-gazePitch*.8));
  // Micro head drift: the head never holds perfectly still at rest.
  if(motion&&!context.gaze)bones.Head.quaternion.multiply(new T.Quaternion().setFromAxisAngle(axisY,Math.sin(age*.21+1.3)*.012)).multiply(new T.Quaternion().setFromAxisAngle(axisX,Math.sin(age*.17+2.1)*.008));
  root.updateMatrixWorld(true);
  const footQuaternions=['LeftFoot','RightFoot'].map(name=>bones[name].getWorldQuaternion(new T.Quaternion()));
  let footTargets,stance=[false,false];
  if(context.ground){
   if(amount>.01){planner.reset();footTargets=restFeet.map((v,i)=>{const p=root.localToWorld(new T.Vector3(v.x*model.scale.x,v.y,T.MathUtils.lerp(v.z,.39,amount))),hip=bones[i?'RightUpLeg':'LeftUpLeg'].getWorldPosition(new T.Vector3());p.y=Math.max(context.ground(p.x,p.z)+v.y*root.scale.y,hip.y-.72*root.scale.y);if(context.recline&&context.seatPose){const extended=root.localToWorld(new T.Vector3(v.x*model.scale.x,0,.85));extended.y=context.seatPose.y+.09;p.lerp(extended,context.recline);}return p;});}
   else {const gait=planner.update(dt,root,restFeet.map(v=>new T.Vector3(v.x*model.scale.x,v.y,v.z*model.scale.z)),context.ground,!context.paused,context.walkable);footTargets=gait.feet;stance=gait.stance;}
   if(amount<.01){let drop=0;for(let i=0;i<2;i++){const side=i?'Right':'Left',a=bones[side+'UpLeg'].getWorldPosition(new T.Vector3()),b=bones[side+'Leg'].getWorldPosition(new T.Vector3()),c=bones[side+'Foot'].getWorldPosition(new T.Vector3()),length=a.distanceTo(b)+b.distanceTo(c)-.025*root.scale.y,horizontal=Math.hypot(a.x-footTargets[i].x,a.z-footTargets[i].z);drop=Math.max(drop,a.y-footTargets[i].y-Math.sqrt(Math.max(.05,length*length-horizontal*horizontal)));}bones.Hips.position.y-=Math.min(.18,Math.max(0,drop))/root.scale.y;root.updateMatrixWorld(true);}
   for(let i=0;i<2;i++){const side=i?'Right':'Left',pole=new T.Vector3(0,0,1).applyQuaternion(root.quaternion);solveLimb(bones[side+'UpLeg'],bones[side+'Leg'],bones[side+'Foot'],footTargets[i],pole);setWorldQuaternion(bones[side+'Foot'],footQuaternions[i]);}
  }
  // Hands rest beside the body or on the lap, then blend toward a selected object.
  const handTargets=[-1,1].map((side,i)=>root.localToWorld(new T.Vector3(-side*.23*model.scale.x,T.MathUtils.lerp(.91,1.055,amount),T.MathUtils.lerp(.08+(i?-swing:swing)*.18,.31,amount))));
  if(context.reach){if(!reachPoint)reachPoint=context.reach.clone();else reachPoint.lerp(context.reach,1-Math.exp(-dt*9));}
  reachAmount=T.MathUtils.lerp(reachAmount,context.reach?1:0,1-Math.exp(-dt*7));
  const localReach=reachPoint?root.worldToLocal(reachPoint.clone()):null,reachSide=context.reachHand??(localReach?.x>0?0:1);
  if(reachPoint&&reachAmount>.005)handTargets[reachSide].lerp(reachPoint,reachAmount);
  if(context.carry){const i=context.carry.hand;handTargets[i].lerp(root.localToWorld(new T.Vector3(i?-.27:.27,1.18,.36)),context.carry.amount);}
  for(let i=0;i<2;i++){
   const side=i?'Right':'Left',tracked=context.hands?.[i];if(tracked)handPose[i]={position:tracked.position.clone(),quaternion:tracked.quaternion.clone()};handInfluence[i]=T.MathUtils.lerp(handInfluence[i],tracked?1:0,1-Math.exp(-dt*20));const target=handPose[i]?handTargets[i].clone().lerp(handPose[i].position,handInfluence[i]):handTargets[i],pole=new T.Vector3(i?-.65:.65,-.5,-.15).applyQuaternion(root.quaternion);
   solveLimb(bones[side+'Arm'],bones[side+'ForeArm'],bones[side+'Hand'],target,pole);
   if(handPose[i]&&handInfluence[i]>.01){const desired=handPose[i].quaternion.clone().multiply(new T.Quaternion().setFromAxisAngle(axisX,-Math.PI/2)),q=bones[side+'Hand'].getWorldQuaternion(new T.Quaternion()).slerp(desired,handInfluence[i]);setWorldQuaternion(bones[side+'Hand'],q);}
   const grip=context.carry?.hand===i?.68:tracked?.grip??(i===reachSide?reachAmount*.12:.12);
   const relaxedGrip=grip+(motion&&!tracked?Math.sin(age*.9+i*2.4)*.02:0);
   for(const finger of ['Index','Middle','Ring','Pinky'])for(let joint=1;joint<=3;joint++){const name=side+'Hand'+finger+joint;if(bones[name])bones[name].quaternion.multiply(new T.Quaternion().setFromAxisAngle(axisX,(joint===1?.55:.9)*relaxedGrip));}
  }
  if(gesture==='wave'&&!context.hands?.[1]&&!context.reach&&context.carry?.hand!==1){turn('RightArm',axisZ,-2.2);turn('RightForeArm',axisX,.4);turn('RightHand',axisZ,Math.sin(age*8)*.19);}
  if(Math.abs(amount-lastSeatAmount)>.002||Math.abs((context.recline||0)-lastReclineAmount)>.002){
   const recline=context.recline||0;
   if(sharedGeometry){const inf=skirt.morphTargetInfluences;inf[skirtMorphIdx.seat]=amount*(1-recline);inf[skirtMorphIdx.recline]=amount*recline;}
   else{const vertices=skirt.geometry.attributes.position;
   for(let i=0;i<vertices.count;i++){const x=skirtRest[i*3],y=skirtRest[i*3+1],z=skirtRest[i*3+2],drop=Math.max(0,.98-y),sy=y<.98?(drop<.43?.98+(z-.026)*.65:.98-(drop-.43)):y,sz=y<.98?(drop<.43?.026+drop:.456+(z-.026)*.75):z;const r=recline,ry=y<.98?.98+(z-.026)*.65-drop*.08:sy,rz=y<.98?.026+drop:sz;vertices.setXYZ(i,x,T.MathUtils.lerp(y,T.MathUtils.lerp(sy,ry,r),amount),T.MathUtils.lerp(z,T.MathUtils.lerp(sz,rz,r),amount));}
   vertices.needsUpdate=true;skirt.geometry.computeVertexNormals();}
   lastSeatAmount=amount;lastReclineAmount=recline;
  }
  let blink=0;
  if(motion){
   if(age>=nextBlink){nextBlink=age+2.2+Math.random()*3.8;blinkDur=.11+Math.random()*.13;blinkT=0;}
   if(blinkT<1){blinkT=Math.min(1,blinkT+dt/blinkDur);blink=Math.sin(blinkT*Math.PI);}
  }
  for(const side of ['Left','Right'])for(const [suffix,offset]of [['Top',-.012],['Bottom',.004]]){const name=side+'Orbicularis'+suffix;if(bones[name])bones[name].position.add(new T.Vector3(0,offset*blink,0).applyQuaternion(rest[name].parent.clone().invert()));}
  // Occasional subtle brow lift keeps the face from feeling frozen; a fuller lift on wave.
  const browRaise=(gesture==='wave'?.3:0)+(motion?Math.pow(Math.max(0,Math.sin(age*.29+1.7)),14)*.22:0);
  for(const m of meshList){const dict=m.morphTargetDictionary;if(!dict)continue;for(const name of ['eyeBlinkLeft','eyeBlinkRight'])if(dict[name]!==undefined)m.morphTargetInfluences[dict[name]]=blink;for(const name of ['mouthSmileLeft','mouthSmileRight'])if(dict[name]!==undefined)m.morphTargetInfluences[dict[name]]=config.smile/100*.6+(gesture==='wave'?.15:0);if(dict.browInnerUp!==undefined)m.morphTargetInfluences[dict.browInnerUp]=browRaise;}
  for(const eye of eyeUnits){eye.unit.scale.y=(1+(config.eyeSize-50)*.004)*(1-blink*.96);eye.unit.quaternion.copy(eye.rotation).multiply(new T.Quaternion().setFromEuler(new T.Euler(-gazePitch*.13,gazeYaw*.13,0)));}
  hair.group.position.copy(hairRest.p);hair.group.quaternion.copy(hairRest.q);if(motion)hair.group.quaternion.multiply(new T.Quaternion().setFromAxisAngle(axisZ,Math.sin(age*.9)*.003));
  if(bones.Jaw&&context.speaking)bones.Jaw.quaternion.multiply(new T.Quaternion().setFromAxisAngle(axisX,Math.min(.23,Math.max(0,context.speaking)*.23)));
  skirt.rotation.z=Math.sin(walkPhase)*.012*stride*(1-amount);skirt.position.x=bones.Hips.position.x-rest.Hips.p.x;skirt.position.y=bones.Hips.position.y-rest.Hips.p.y;
  root.updateMatrixWorld(true);bodyState={stance,seated:amount,reach:reachAmount,feet:footTargets?.map(v=>v.clone()),firstPerson};
 }
 const shadows=[contactShadow(root,.34,.48,.24),contactShadow(root,.34,.48,.24)];let detail='balanced';
 function setDetail(value='balanced',distance=0){detail=value;const low=value==='performance'||distance>14;if(sharedGeometry)hairStrandLimit.value=low?50:value==='balanced'?100:150;else hair.mesh.geometry.setDrawRange(0,Math.floor(hair.mesh.geometry.index.count*(low?1/3:value==='balanced'?2/3:1)/3)*3);for(const s of shadows)s.mesh.visible=!low&&distance<12;for(const mesh of meshList)mesh.castShadow=!low;earrings.visible=!firstPerson&&config.earrings&&!low;necklace.visible=config.necklace&&!low;}
 const animateBody=animate;function animateWithContact(...args){animateBody(...args);const context=args[4]||{};for(let i=0;i<2;i++){const foot=bones[i?'RightFoot':'LeftFoot'].getWorldPosition(new T.Vector3()),floor=context.ground?.(foot.x,foot.z);if(floor===undefined)continue;const height=Math.max(0,foot.y-floor-.075);shadows[i].mesh.position.copy(root.worldToLocal(new T.Vector3(foot.x,floor+.012,foot.z)));shadows[i].set(Math.max(0,.25-height*.9));}}
 function dispose(){releaseMaps();for(const s of shadows)s.dispose();if(!sharedGeometry){for(const m of meshList)m.geometry.dispose();hair.mesh.geometry.dispose();skirt.geometry.dispose();}earrings.traverse(o=>o.geometry?.dispose());necklace.traverse(o=>o.geometry?.dispose());mouthCavity.geometry.dispose();for(const m of new Set(materials))m.dispose();for(const t of textures)t.dispose();root.removeFromParent();}
 configure(config);animate(0);return {root,configure,animate:animateWithContact,setDetail,dispose,bones,meshes:meshList,setFirstPerson,resetMotion,get motionState(){return bodyState;}};
}
export async function createResident(config,onProgress){const options=onProgress&&typeof onProgress==='object'?onProgress:{};const key=avatarBaseKey(config&&config.bodyType);return instantiateResident(await loadResidentSource(key,typeof onProgress==='function'?onProgress:undefined),config,options);}
