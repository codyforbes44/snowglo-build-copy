import assert from 'node:assert/strict';
import {registerHooks,createRequire} from 'node:module';
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
const root=fileURLToPath(new URL('../',import.meta.url)),ts=createRequire(import.meta.url)('typescript');
const sqlite=new DatabaseSync(':memory:');
for(const file of readdirSync(root+'drizzle').filter(f=>f.endsWith('.sql')).sort())sqlite.exec(readFileSync(root+'drizzle/'+file,'utf8'));
class Statement{
 constructor(sql,args=[]){this.sql=sql;this.args=args;}
 bind(...args){return new Statement(this.sql,args);}
 async first(){return sqlite.prepare(this.sql).get(...this.args)||null;}
 async all(){return {results:sqlite.prepare(this.sql).all(...this.args),meta:{changes:0}};}
 async run(){const r=sqlite.prepare(this.sql).run(...this.args);return {results:[],meta:{changes:Number(r.changes)}};}
 async execute(){return sqlite.prepare(this.sql).columns().length?this.all():this.run();}
}
let beforeBatch=null;
const db={prepare:sql=>new Statement(sql),async batch(statements){if(beforeBatch)beforeBatch(statements);sqlite.exec('BEGIN');try{const results=[];for(const statement of statements)results.push(await statement.execute());sqlite.exec('COMMIT');return results;}catch(e){sqlite.exec('ROLLBACK');throw e;}}};
globalThis.__accessTestEnv={DB:db,SNOWGLO_OWNER_EMAIL:'owner@example.test',GOOGLE_SESSION_SECRET:'test-session-secret-at-least-32-chars'};
globalThis.__accessTestHeaders=new Headers();
registerHooks({
 resolve(specifier,context,next){
  if(['cloudflare:workers','next/headers','next/navigation'].includes(specifier))return {url:'test:'+specifier,shortCircuit:true};
  if(specifier.startsWith('@/'))specifier=pathToFileURL(root+specifier.slice(2)).href;
  try{return next(specifier,context);}catch(error){if(specifier.startsWith('.')||specifier.startsWith('file:')){for(const extension of ['.ts','.js'])try{return next(specifier+extension,context);}catch{}}throw error;}
 },
 load(url,context,next){
  if(url==='test:cloudflare:workers')return {format:'module',source:'export const env=globalThis.__accessTestEnv;',shortCircuit:true};
  if(url==='test:next/headers')return {format:'module',source:'export async function headers(){return globalThis.__accessTestHeaders;}',shortCircuit:true};
  if(url==='test:next/navigation')return {format:'module',source:'export function redirect(url){throw new Error("Redirect: "+url);}',shortCircuit:true};
  if(url.startsWith('file:')&&url.endsWith('.json')&&!url.includes('/node_modules/'))return {format:'module',source:'export default '+readFileSync(fileURLToPath(url),'utf8')+';',shortCircuit:true};
  if(url.startsWith('file:')&&url.endsWith('.ts')&&!url.includes('/node_modules/'))return {format:'module',source:ts.transpileModule(readFileSync(fileURLToPath(url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText,shortCircuit:true};
  return next(url,context);
 }
});
const googleAuth=await import('../app/google-auth.ts');
const membership=await import('../lib/membership.ts'),policy=await import('../lib/access-policy.ts'),admin=await import('../app/api/admin/route.ts'),account=await import('../app/api/account/route.ts'),resident=await import('../app/api/resident/route.ts'),creations=await import('../app/api/creations/route.ts');
const {defaultResident}=await import('../lib/resident-data.ts');
async function identity(id,email){
 if(!id){globalThis.__accessTestHeaders=new Headers();return;}
 const sub=id.startsWith('google:')?id.slice('google:'.length):id;
 email=email||sub+'@example.test';
 const token=await googleAuth.issueGoogleSessionCookie(googleAuth.userFromGoogleClaims({sub,email,email_verified:true,name:email}));
 globalThis.__accessTestHeaders=new Headers({cookie:`${googleAuth.GOOGLE_SESSION_COOKIE}=${token}`});
}
function req(path,body,extra={}){return new Request('https://snowglo.test'+path,{method:body===undefined?'GET':path==='/api/admin'?'PATCH':path==='/api/resident'?'PUT':'POST',headers:{origin:'https://snowglo.test','content-type':'application/json',...extra},body:body===undefined?undefined:JSON.stringify(body)});}
async function json(response,status=200){assert.equal(response.status,status,await response.clone().text());return response.json();}
async function member(id,email){await identity(id,email);return membership.currentMember();}
const change=(target,role,status='active')=>({action:'member',id:target.id,role,status,revision:target.revision});


const life=await import('../app/api/life/route.ts'),service=await import('../lib/room-service.ts'),model=await import('../lib/shared-room.ts'),logic=await import('../lib/world-life.ts');
const alice=await member('alice'),bob=await member('bob');
const send=async(m,body,status=200)=>{await identity(m?.id||null);return json(await life.POST(req('/api/life',body)),status);};
const get=async(m)=>{await identity(m?.id||null);return json(await life.GET());};
const command=(op,revision,extra={})=>({op,revision,commandId:crypto.randomUUID(),...extra});
await send(null,{op:'personal'},401);
let a=await get(alice);assert.equal(a.personal.revision,0);assert.equal((await get(null)).personal,null);
a=await send(alice,{op:'personal',revision:0,data:{favorites:['house','commons'],outfits:[{id:crypto.randomUUID(),name:'Evening',appearance:defaultResident}]}});assert.equal(a.personal.revision,1);assert.equal((await get(bob)).personal.outfits.length,0,'Wardrobes are private');assert.equal((await get(alice)).personal.outfits.length,1,'Wardrobe persists');await send(alice,{op:'personal',revision:0,data:{favorites:[],outfits:[]}},409);assert.equal((await get(alice)).personal.outfits.length,1);await send(alice,{op:'personal',revision:1,data:{favorites:['unknown'],outfits:[]}},400);
let revision=0;const f={id:crypto.randomUUID(),spot:'0',name:'Alice bench',kind:'bench',color:'ocean',builders:false};const first=command('furnish',revision,{furniture:f});a=await send(alice,first);revision=a.world.revision;assert.equal(a.world.furniture[0].owner,alice.id);assert(a.world.furniture[0].canManage);await send(alice,first);assert.equal((await get(alice)).world.furniture.length,1,'Retry is idempotent');await send(bob,command('furnish',revision,{furniture:{...f,name:'Stolen'}}),403);await send(bob,command('remove-furniture',revision,{id:f.id}),403);await send(bob,command('furnish',revision,{furniture:{...f,id:crypto.randomUUID()}}),409);
// A builder needs an explicit object grant, and cannot expand that grant.
sqlite.prepare("UPDATE members SET role='builder',revision=revision+1 WHERE id=?").run(bob.id);const builder=await member('bob');await send(builder,command('furnish',revision,{furniture:{...f,name:'Builder edit'}}),403);a=await send(alice,command('furnish',revision,{furniture:{...f,builders:true}}));revision=a.world.revision;await send(builder,command('furnish',revision,{furniture:{...f,builders:false}}),403);a=await send(builder,command('furnish',revision,{furniture:{...f,builders:true,color:'clay'}}));revision=a.world.revision;assert.equal(a.world.furniture[0].owner,alice.id);
await service.changeRoom(alice,(room,now)=>{model.joinRoom(room,alice,crypto.randomUUID(),defaultResident,model.defaultSocial(),now);const p=room.members[alice.id];p.pose={x:-9,y:0,z:12,yaw:0,pitch:0,gesture:'idle',level:0};model.objectCommand(room,p,{id:f.id,action:'sit',revision:0,commandId:crypto.randomUUID()},now,model.seatsFor([],room.life.furniture));});await send(alice,command('remove-furniture',revision,{id:f.id}),409);
await send(builder,command('environment',revision,{time:'sunset'}),403);a=await send(alice,command('environment',revision,{time:'sunset'}));revision=a.world.revision;assert.equal((await get(null)).world.environment.time,'sunset','Shared environment persists for visitors');
const event={id:crypto.randomUUID(),title:'Sunset meetup',place:'house',start:Date.now()+600000,capacity:4};a=await send(alice,command('gathering',revision,{gathering:event}));revision=a.world.revision;assert.equal(a.world.gatherings[0].count,1);a=await send(builder,command('rsvp',revision,{id:event.id,going:true}));revision=a.world.revision;assert.equal(a.world.gatherings[0].count,2);await send(builder,command('cancel-gathering',revision,{id:event.id}),403);
const carol=await member('carol'),dave=await member('dave'),eve=await member('eve');
for(const m of [carol,dave]){a=await send(m,command('rsvp',revision,{id:event.id,going:true}));revision=a.world.revision;}await send(eve,command('rsvp',revision,{id:event.id,going:true}),409);assert.equal((await get(null)).world.gatherings[0].count,4);assert(!('guests' in (await get(null)).world.gatherings[0]),'Public gathering does not expose guest IDs');
// Concurrent edits use the durable life revision, independent of heartbeat revisions.
const shared=(await service.readRoom()).room;const results=await Promise.allSettled([carol,dave].map(m=>service.changeRoom(m,(room,now)=>logic.changeLife(room,m,command('furnish',revision,{furniture:{...f,id:crypto.randomUUID(),spot:'1',name:'New seat'}}),now))));assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
await identity(alice.id);const bad=await life.POST(req('/api/life',{op:'personal'},{origin:'https://elsewhere.test'}));assert.equal(bad.status,403);
sqlite.prepare("UPDATE members SET status='suspended',revision=revision+1 WHERE id=?").run(eve.id);await send(eve,command('furnish',revision,{furniture:{...f,id:crypto.randomUUID(),spot:'2'}}),403);
console.log('Passed private wardrobe/favorites persistence, stale writes, active membership, ownership, explicit builder grants, idempotency, occupied seating protection, host lighting, public sync, RSVP capacity, cancellation permissions, concurrent furnishing claims, and origin checks. Real SQLite, simulated D1 and identity.');
