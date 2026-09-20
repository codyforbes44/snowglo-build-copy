import assert from 'node:assert/strict';
import {readFileSync,existsSync,statSync} from 'node:fs';
import {instantiateResident,defaultResident,root} from './world-fixture.mjs';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
const {residentSchema,bodyTypeKeys,bodyTypes}=await import('../lib/resident-data.ts');
const {AVATAR_BASES,avatarBaseKey}=await import('../lib/resident-model.js');

function glbPath(key){return root+'public/avatars/'+(key==='base'?'resident':'resident-'+key)+'.glb';}
function rawAsset(key){const f=readFileSync(glbPath(key)),len=f.readUInt32LE(12);return JSON.parse(f.subarray(20,20+len).toString());}
function jointNames(asset){return asset.skins[0].joints.map(i=>asset.nodes[i].name);}
function vertexCounts(asset){return asset.meshes.map(m=>asset.accessors[m.primitives[0].attributes.POSITION].count);}
function triCount(asset){let t=0;for(const m of asset.meshes)for(const p of m.primitives)t+=asset.accessors[p.indices].count/3;return t;}
async function loadBase(key){
 const file=readFileSync(glbPath(key)),jsonLength=file.readUInt32LE(12),asset=JSON.parse(file.subarray(20,20+jsonLength).toString()),binaryStart=20+jsonLength+8;
 asset.buffers[0].uri='data:application/octet-stream;base64,'+file.subarray(binaryStart).toString('base64');
 delete asset.images;delete asset.textures;
 asset.materials=asset.materials.map(m=>({name:m.name,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1]}}));
 return new GLTFLoader().parseAsync(JSON.stringify(asset),'');
}
function measure(avatar){let meshes=0,tris=0;avatar.root.traverse(o=>{if(o.isMesh){meshes++;const g=o.geometry;tris+=(g.index?g.index.count:g.attributes.position.count)/3;}});return {meshes,tris:Math.round(tris)};}

// 1. Schema: old stored records get safe defaults; bad values are rejected.
{
 const legacy={...defaultResident};delete legacy.bodyType;delete legacy.age;
 const parsed=residentSchema.parse(legacy);
 assert.equal(parsed.bodyType,'base','legacy records default to the original body');
 assert.equal(parsed.age,30,'legacy records default to age 30');
 assert.equal(residentSchema.parse(defaultResident).bodyType,'base');
 assert.throws(()=>residentSchema.parse({...defaultResident,bodyType:'ogre'}),'unknown body type rejected');
 assert.throws(()=>residentSchema.parse({...defaultResident,extra:'x'}),'strict mode still rejects unknown keys');
 assert.throws(()=>residentSchema.parse({...defaultResident,age:140}),'age range enforced');
}

// 2. Source registry: one entry per body type, every URL resolves to a real file.
{
 assert.deepEqual([...Object.keys(AVATAR_BASES)].sort(),[...bodyTypeKeys].sort());
 assert.deepEqual(bodyTypes.map(b=>b[0]),[...bodyTypeKeys]);
 for(const [key,base] of Object.entries(AVATAR_BASES)){
  assert.ok(existsSync(root+'public'+base.url),`missing avatar file ${base.url}`);
  assert.ok(base.label&&base.description,`registry entry ${key} has UI labels`);
 }
 assert.equal(avatarBaseKey('masculine'),'masculine');
 assert.equal(avatarBaseKey('bogus'),'base','unknown keys fall back to base');
 assert.equal(avatarBaseKey(undefined),'base','missing keys fall back to base');
}

// 3. Baked bases are skeleton-identical derivatives of resident.glb.
{
 const src=rawAsset('base'),srcJoints=jointNames(src),srcCounts=vertexCounts(src),srcTris=triCount(src);
 assert.equal(srcJoints.length,67,'source skeleton joint count');
 for(const key of ['masculine','athletic']){
  const asset=rawAsset(key);
  assert.deepEqual(jointNames(asset),srcJoints,`${key}: bone names identical to source`);
  assert.deepEqual(vertexCounts(asset),srcCounts,`${key}: vertex counts identical to source`);
  assert.equal(triCount(asset),srcTris,`${key}: triangle count identical to source`);
  assert.equal(asset.skins.length,1,`${key}: single skin`);
  const bytes=statSync(glbPath(key)).size;
  assert.ok(bytes>1e6&&bytes<12e6,`${key}: file size sane (${bytes} bytes)`);
 }
 console.log('source triangles per base:',srcTris);
}

// 4. Measured per-avatar draw calls and triangles stay inside budget for every base.
for(const key of bodyTypeKeys){
 const src=await loadBase(key);
 const avatar=instantiateResident(src,{...defaultResident,bodyType:key,age:70});
 const {meshes,tris}=measure(avatar);
 console.log(`base=${key} draw calls=${meshes} triangles=${tris}`);
 assert.ok(meshes<=40,`draw call budget (${meshes})`);
 assert.ok(tris<140000,`triangle budget (${tris})`);
 // Face extremes stay finite on every base (analytic morph path).
 const extreme=instantiateResident(src,{...defaultResident,bodyType:key,faceWidth:100,jaw:100,nose:100,lips:100,eyeSize:100});
 extreme.root.traverse(o=>{if(o.isMesh){const p=o.geometry.attributes.position;for(let i=0;i<p.count;i++)assert.ok(Number.isFinite(p.getX(i)+p.getY(i)+p.getZ(i)),`${key}: finite positions under face extremes`);}});
 extreme.dispose();avatar.dispose();
}

// 5. Shader upgrades: the onBeforeCompile string surgery produces the new hooks.
{
 const src=await loadBase('base');
 const avatar=instantiateResident(src,{...defaultResident});
 const body=avatar.meshes.find(m=>m.name==='Human');
 const skinMock={uniforms:{},vertexShader:'#include <begin_vertex>\n#include <fog_vertex>',fragmentShader:'#include <map_fragment>\n#include <roughnessmap_fragment>\n#include <emissivemap_fragment>\n#include <lights_physical_pars_fragment>\nRE_Direct( directLight, geometryPosition, geometryNormal, geometryClearcoatNormal, material, reflectedLight );\n#include <lights_fragment_end>'};
 body.material.onBeforeCompile(skinMock);
 assert.ok(skinMock.fragmentShader.includes('RE_Direct_Physical_Wrap('),'skin wrap-lighting hook installed');
 assert.ok(!skinMock.fragmentShader.includes('RE_Direct('),'all direct-light calls redirected through the wrap function');
 assert.ok(skinMock.fragmentShader.includes('uWrinkles'),'age-driven wrinkle uniform declared');
 assert.ok(skinMock.uniforms.uWrinkles&&skinMock.uniforms.uWrinkles.value===.3,'wrinkle uniform initialized from age');
 assert.ok(skinMock.fragmentShader.includes('uSSSColor'),'SSS scatter tint uniform present');
 const hairMock={uniforms:{},vertexShader:'#include <fog_vertex>',fragmentShader:'#include <lights_fragment_end>'};
 let hairMat=null;avatar.root.traverse(o=>{if(o.isMesh&&o.material.customProgramCacheKey&&o.material.customProgramCacheKey()==='resident-hair-aniso')hairMat=o.material;});
 assert.ok(hairMat,'hair material carries the aniso program key');
 hairMat.onBeforeCompile(hairMock);
 assert.ok(hairMock.fragmentShader.includes('uHairSheenTint'),'Kajiya-Kay anisotropic highlight installed');
 let irisMat=null;avatar.root.traverse(o=>{if(o.isMesh&&o.material.customProgramCacheKey&&o.material.customProgramCacheKey()==='resident-iris-v2')irisMat=o.material;});
 assert.ok(irisMat,'iris material carries the parallax program key');
 const irisMock={uniforms:{},vertexShader:'#include <begin_vertex>',fragmentShader:'#include <map_fragment>'};
 irisMat.onBeforeCompile(irisMock);
 assert.ok(irisMock.fragmentShader.includes('uIrisParallax'),'iris parallax hook installed');
 assert.ok(irisMock.vertexShader.includes('vIrisLocal'),'iris local-coordinate varying installed');
 avatar.configure({...defaultResident,age:80});
 assert.equal(body.material.userData.wrinkleUniform.value,.8,'configure() drives wrinkles from age');
 avatar.dispose();
}
console.log('avatar bases: all assertions passed');
