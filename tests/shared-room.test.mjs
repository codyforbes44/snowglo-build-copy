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

const api=await import('../app/api/room/route.ts'),voiceApi=await import('../app/api/room/voice/route.ts'),model=await import('../lib/shared-room.ts'),service=await import('../lib/room-service.ts');
const residents=[];for(let i=0;i<9;i++)residents.push(await member('pilot-'+i));
const sessions=residents.map(()=>crypto.randomUUID()),post=async(i,data)=>{await identity(residents[i].id);return api.POST(req('/api/room',{session:sessions[i],...data}));};
await identity(null);await json(await api.GET(),401);
let snap;for(let i=0;i<8;i++){snap=await json(await post(i,{op:'join',appearance:{...defaultResident,name:'Resident '+i}}));assert.equal(snap.members.length,i+1);assert.equal(snap.me.muted,false);assert.equal(snap.members.find(p=>p.id===snap.me.id).voice,false);}
await json(await post(8,{op:'join',appearance:defaultResident}),409);
assert.equal(new Set(snap.members.map(p=>p.peerSession)).size,8);assert(snap.members.every(p=>!('session'in p)),'Other residents never receive resume tokens');
await identity(residents[0].id);await json(await api.POST(req('/api/room',{op:'join',session:crypto.randomUUID(),appearance:defaultResident})),409);
// Eight simultaneous claims reach the same persisted room through independent CAS loops.
const seat='commons-bench-0',seats=model.seatsFor();
const commands=residents.slice(0,8).map(()=>crypto.randomUUID());
const result=await Promise.allSettled(residents.slice(0,8).map((m,i)=>service.changeRoom(m,(room,now)=>{const p=room.members[m.id];p.pose={x:3.8,y:0,z:26,yaw:0,pitch:0,gesture:'idle',level:0};model.objectCommand(room,p,{id:seat,action:'sit',revision:0,commandId:commands[i]},now,seats);})));assert.equal(result.filter(r=>r.status==='fulfilled').length,1,'Only one seat claimant succeeds');
let saved=(await service.readRoom()).room,winner=saved.objects[seat].holder,index=residents.findIndex(r=>r.id===winner);assert.equal(Object.values(saved.members).filter(p=>p.seat===seat).length,1);assert.equal(saved.objects[seat].revision,1);
await service.changeRoom(residents[index],(room,now)=>model.objectCommand(room,room.members[winner],{id:seat,action:'sit',revision:0,commandId:commands[index]},now,seats));assert.equal((await service.readRoom()).room.objects[seat].revision,1,'A replay cannot sit twice');
const resumed=await json(await post(index,{op:'join',appearance:defaultResident}));assert.equal(resumed.me.seat,seat,'Rejoining the same browser recovers its seat');assert.equal(resumed.me.pose.x,seats.get(seat).x);
await json(await post(index,{op:'release'}));assert.equal((await service.readRoom()).room.objects[seat].holder,null);
// Cups, doors, drawers and lamps use the same compare-and-swap boundary.
const cup='house-coffee-cup';const cups=await Promise.allSettled(residents.slice(0,8).map(m=>service.changeRoom(m,(room,now)=>{const p=room.members[m.id];p.pose={x:-1.6,y:.62,z:2.99,yaw:0,pitch:0,gesture:'idle',level:0};model.objectCommand(room,p,{id:cup,action:'pickup',revision:0,commandId:crypto.randomUUID()},now,seats);})));assert.equal(cups.filter(r=>r.status==='fulfilled').length,1);saved=(await service.readRoom()).room;winner=saved.objects[cup].holder;index=residents.findIndex(r=>r.id===winner);assert.equal(saved.objects[cup].coaster,null);
await json(await post(index,{op:'release'}));saved=(await service.readRoom()).room;assert.equal(saved.objects[cup].holder,null);assert.equal(saved.objects[cup].coaster,cup+'-coaster');
const pose=(x,z,y=.62)=>({x,y,z,yaw:0,pitch:0,gesture:'idle',level:0});
for(const [id,action,p] of [['house-garden-door','open',pose(.6,9.05)],['house-reading-lamp','on',pose(-4.2,3.7)],['house-kitchen-drawer','open',pose(3.5,7.15)]]){const value=await json(await post(0,{op:'object',id,action,revision:0,commandId:crypto.randomUUID(),pose:p}));assert.equal(value.objects[id].state,1);}
await json(await post(1,{op:'object',id:'house-garden-door',action:'close',revision:1,commandId:crypto.randomUUID(),pose:pose(20,25,0)}),409);
// Expiry releases held state, hands off host, and allows a waiting ninth participant.
await service.changeRoom(residents[0],(room,now)=>{room.members[residents[7].id].seen=now-model.LEASE_MS-1;const o=model.emptyObject();o.holder=residents[7].id;room.objects[seat]=o;});
const ninth=await json(await post(8,{op:'join',appearance:defaultResident}));assert.equal(ninth.members.length,8);assert.equal(ninth.objects[seat].holder,null);await json(await post(7,{op:'heartbeat',sequence:1,pose:pose(0,1)}),410);
// Preferences persist atomically. Blocks filter presence and reject signaling in both directions.
let prefs={muted:[residents[1].id],blocked:[{id:residents[2].id,name:'Resident 2'}],space:1.4,deafened:true};const blocked=await json(await post(0,{op:'preferences',preferences:prefs}));assert(!blocked.members.some(m=>m.id===residents[2].id));assert.deepEqual(await service.socialPreferences(residents[0].id),prefs);
saved=(await service.readRoom()).room;await json(await post(2,{op:'signal',commandId:crypto.randomUUID(),target:residents[0].id,targetSession:saved.members[residents[0].id].peerSession,signal:{type:'restart'}}),403);
const signalId=crypto.randomUUID();await json(await post(1,{op:'signal',commandId:signalId,target:residents[3].id,targetSession:saved.members[residents[3].id].peerSession,signal:{type:'restart'}}));
let recipient=await json(await post(3,{op:'heartbeat',sequence:100,pose:pose(.2,2),voice:false}));assert.equal(recipient.signals[0].id,signalId);assert.equal(recipient.signals[0].fromSession,saved.members[residents[1].id].peerSession);recipient=await json(await post(3,{op:'heartbeat',sequence:101,pose:pose(.2,2),voice:false,ack:[signalId]}));assert.equal(recipient.signals.length,0);
await json(await post(1,{op:'host',action:'lock',value:true}),403);
await json(await post(0,{op:'host',action:'mute',target:residents[1].id,value:true}));const muted=await json(await post(1,{op:'heartbeat',sequence:100,pose:pose(0,1),voice:true}));assert.equal(muted.me.muted,true);assert.equal(muted.members.find(p=>p.id===muted.me.id).voice,false);
await json(await post(0,{op:'host',action:'remove',target:residents[1].id}));await json(await post(1,{op:'heartbeat',sequence:101,pose:pose(0,1)}),410);await json(await post(1,{op:'join',appearance:defaultResident}),403);
await json(await post(0,{op:'host',action:'admit',target:residents[1].id}));await json(await post(0,{op:'host',action:'lock',value:true}));await json(await post(1,{op:'join',appearance:defaultResident}),423);await json(await post(0,{op:'host',action:'lock',value:false}));await json(await post(1,{op:'join',appearance:defaultResident}));
// A room host cannot mute or remove the site owner, including through mute-all.
await service.changeRoom(residents[0],room=>{room.members[residents[1].id].role='owner';model.moderate(room,residents[0],{action:'mute-all',value:true},Date.now());assert.equal(room.members[residents[1].id].muted,false);assert.throws(()=>model.moderate(room,residents[0],{action:'remove',target:residents[1].id},Date.now()),/own host access/);});
// Membership revocation removes presence on the next room mutation and denies voice credentials.
sqlite.prepare("UPDATE members SET status='suspended', revision=revision+1 WHERE id=?").run(residents[4].id);await json(await post(0,{op:'heartbeat',sequence:500,pose:pose(0,1)}));assert.equal((await service.readRoom()).room.members[residents[4].id],undefined);await identity(residents[4].id);await json(await voiceApi.POST(req('/api/room/voice',{session:sessions[4]})),403);
await identity(residents[0].id);const direct=await json(await voiceApi.POST(req('/api/room/voice',{session:sessions[0]})));assert.equal(direct.relay,false);assert(direct.iceServers[0].urls.includes('stun:'));
// Cross-origin mutation and forged sessions fail even for signed-in residents.
await json(await api.POST(req('/api/room',{op:'leave',session:sessions[0]},{origin:'https://evil.test'})),403);await identity(residents[1].id);await json(await api.POST(req('/api/room',{op:'leave',session:sessions[0]})),410);
console.log('Passed eight-resident capacity; simultaneous seat and cup claims; command replay; seat recovery; object authority; expiry cleanup; persistent block/mute/space; reciprocal block signaling; signal acknowledgements; host and membership controls; CSRF; session isolation; direct voice configuration.');sqlite.close();
