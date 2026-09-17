import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRequire,registerHooks} from 'node:module';
import {fileURLToPath,pathToFileURL} from 'node:url';
import * as Three from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
const root=fileURLToPath(new URL('../',import.meta.url)),require=createRequire(import.meta.url),ts=require('typescript');
class EventSurface{
 constructor(){this.listeners=new Map();this.style={};this.captures=new Set();}
 addEventListener(name,fn){if(!this.listeners.has(name))this.listeners.set(name,new Set());this.listeners.get(name).add(fn);}
 removeEventListener(name,fn){this.listeners.get(name)?.delete(fn);}
 fire(type,event={}){for(const fn of this.listeners.get(type)||[])fn({type,target:this,preventDefault(){},...event});}
 setAttribute(){} closest(){return null;} setPointerCapture(id){this.captures.add(id);} hasPointerCapture(id){return this.captures.has(id);} releasePointerCapture(id){this.captures.delete(id);this.fire('lostpointercapture',{pointerId:id});}
 getBoundingClientRect(){return {left:0,top:0,width:1280,height:720};} remove(){}
}
const canvasContext=new Proxy({createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),createLinearGradient:()=>({addColorStop(){}}),createRadialGradient:()=>({addColorStop(){}})}, {get:(o,p)=>o[p]||(()=>{})});
globalThis.document=Object.assign(new EventSurface(),{pointerLockElement:null,createElement:()=>({width:0,height:0,getContext:()=>canvasContext})});
globalThis.window=new EventSurface();globalThis.matchMedia=()=>({matches:true});globalThis.devicePixelRatio=1;globalThis.ResizeObserver=class{constructor(fn){this.fn=fn;}observe(){this.fn();}disconnect(){}};
globalThis.ProgressEvent=class{constructor(type,data){this.type=type;Object.assign(this,data);}};
let renderer;
class XRSession extends EventSurface{
 constructor(){super();this.visibilityState='visible';this.frameRate=90;this.inputSources=[{handedness:'left',gamepad:{axes:[0,0,0,0]}},{handedness:'right',gamepad:{axes:[0,0,0,0]}}];this.reference=new EventSurface();this.ended=false;this.floorSupported=true;}
 async requestReferenceSpace(type){if(type==='local-floor'&&!this.floorSupported)throw new Error('No floor');return this.reference;}
 async end(){if(this.ended)return;this.ended=true;renderer.xr.isPresenting=false;this.fire('end');renderer.xr.session=null;}
}
let nextSession=null;
Object.defineProperty(globalThis,'navigator',{value:{userAgent:'Node test',xr:{isSessionSupported:async()=>true,requestSession:async()=>{if(nextSession instanceof Error)throw nextSession;return nextSession;}}},configurable:true});
class Renderer{
 constructor(){renderer=this;this.domElement=new EventSurface();this.shadowMap={};this.capabilities={getMaxAnisotropy:()=>1};const controllers=[new Three.Group(),new Three.Group()];this.xr={enabled:false,isPresenting:false,session:null,getController:i=>controllers[i],getSession(){return this.session;},getReferenceSpace(){return this.session?.reference;},setReferenceSpaceType(type){this.referenceType=type;},setFramebufferScaleFactor(v){this.scale=v;},setFoveation(v){this.foveation=v;},async setSession(session){this.session=session;this.isPresenting=true;}};}
 setPixelRatio(v){this.pixelRatio=v;}setSize(){}setAnimationLoop(fn){this.loop=fn;}dispose(){}
 render(scene,camera){scene.updateMatrixWorld(true);this.scene=scene;this.camera=camera;}
}
globalThis.__interactionTest={Renderer,TextureLoader:class{load(){return new Three.Texture();}},Clock:class{getDelta(){return 1/60;}}};
const threeUrl=pathToFileURL(root+'node_modules/three/build/three.module.js').href;
registerHooks({resolve(specifier,context,next){
 if(specifier==='three'&&(context.parentURL?.endsWith('/lib/scene.js')||context.parentURL?.endsWith('/lib/environment.js')))return {url:'test:three',shortCircuit:true};
 if(specifier==='./environment'&&context.parentURL?.endsWith('/lib/scene.js'))return {url:'test:environment',shortCircuit:true};
 if(specifier==='./resident-model'&&context.parentURL?.endsWith('/lib/remote-residents.js'))return {url:'test:remote-resident',shortCircuit:true};
 if(specifier==='./resident-model'&&context.parentURL?.endsWith('/lib/scene.js'))return {url:'test:resident',shortCircuit:true};
 try{return next(specifier,context);}catch(e){if(specifier.startsWith('.'))for(const ext of ['.js','.ts'])try{return next(specifier+ext,context);}catch{}throw e;}
},load(url,context,next){
 if(url==='test:three')return {format:'module',shortCircuit:true,source:`export * from '${threeUrl}';export const WebGLRenderer=globalThis.__interactionTest.Renderer,TextureLoader=globalThis.__interactionTest.TextureLoader,Clock=globalThis.__interactionTest.Clock;`};
 if(url==='test:environment')return {format:'module',shortCircuit:true,source:`import {buildEnvironment as build} from '${pathToFileURL(root+'lib/environment.js').href}';export function buildEnvironment(...args){const world=build(...args);globalThis.__interactionTest.world=world;return world;}`};
 if(url==='test:remote-resident')return {format:'module',shortCircuit:true,source:'export async function createResident(value){return globalThis.__interactionTest.createRemoteResident(value);}'};
 if(url==='test:resident')return {format:'module',shortCircuit:true,source:'export async function createResident(value){return globalThis.__interactionTest.createResident(value);}'};
 if(url.endsWith('.json')&&!url.includes('/node_modules/'))return {format:'json',shortCircuit:true,source:readFileSync(fileURLToPath(url),'utf8')};
 if(url.endsWith('.ts')&&!url.includes('/node_modules/'))return {format:'module',shortCircuit:true,source:ts.transpileModule(readFileSync(fileURLToPath(url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText};
 return next(url,context);
}});
const {createWorld}=await import('../lib/scene.js'),{instantiateResident}=await import('../lib/resident-model.js'),{defaultResident}=await import('../lib/resident-data.ts');
const {residentEyeHeight,seatEyeHeight,standingSpot,isTap}=await import('../lib/interaction-model.js'),{walkable}=await import('../lib/navigation-model.js');
// Keep the actual mesh, skeleton and animation; omit image decoding and GPU drawing only.
const glb=readFileSync(root+'public/avatars/resident.glb'),jsonLength=glb.readUInt32LE(12),asset=JSON.parse(glb.subarray(20,20+jsonLength).toString()),binaryStart=20+jsonLength+8;
asset.buffers[0].uri='data:application/octet-stream;base64,'+glb.subarray(binaryStart).toString('base64');delete asset.images;delete asset.textures;
asset.materials=asset.materials.map(m=>({name:m.name,pbrMetallicRoughness:{baseColorFactor:[1,1,1,1]}}));
const source=await new GLTFLoader().parseAsync(JSON.stringify(asset),'');let avatar;
globalThis.__interactionTest.remotes=[];globalThis.__interactionTest.createRemoteResident=value=>{const a=instantiateResident(source,value);globalThis.__interactionTest.remotes.push(a);return a;};
globalThis.__interactionTest.createResident=value=>(avatar=instantiateResident(source,value));

export {Three,EventSurface,XRSession,renderer,source,avatar,createWorld,instantiateResident,defaultResident,residentEyeHeight,seatEyeHeight,standingSpot,isTap,walkable,root};
export function useXRSession(value){nextSession=value;}
