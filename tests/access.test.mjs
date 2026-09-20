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
globalThis.__accessTestEnv={DB:db,SNOWGLO_OWNER_EMAIL:'owner@example.test',GOOGLE_CLIENT_ID:'test-client.apps.googleusercontent.com',GOOGLE_CLIENT_SECRET:'test-google-secret',GOOGLE_SESSION_SECRET:'test-session-secret-at-least-32-chars'};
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
  if(url.startsWith('file:')&&url.endsWith('.ts')&&!url.includes('/node_modules/'))return {format:'module',source:ts.transpileModule(readFileSync(fileURLToPath(url),'utf8'),{compilerOptions:{module:ts.ModuleKind.ESNext,target:ts.ScriptTarget.ES2022}}).outputText,shortCircuit:true};
  return next(url,context);
 }
});
const membership=await import('../lib/membership.ts'),policy=await import('../lib/access-policy.ts'),admin=await import('../app/api/admin/route.ts'),account=await import('../app/api/account/route.ts'),resident=await import('../app/api/resident/route.ts'),creations=await import('../app/api/creations/route.ts');
const googleAuth=await import('../app/google-auth.ts');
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

await identity(null);
assert.equal((await json(await account.GET())).member,null);
await json(await admin.GET(req('/api/admin')),401);
await json(await admin.PATCH(req('/api/admin',{action:'member',id:'anonymous',role:'admin',status:'active',revision:0})),401);
await json(await resident.PUT(req('/api/resident',{})),401);
await json(await creations.POST(req('/api/creations',{})),401);

const early=await member('first-visitor');assert.equal(early.role,'resident');assert.equal(early.status,'active');
await json(await admin.GET(req('/api/admin')),403);
assert.equal(sqlite.prepare('SELECT count(*) AS n FROM site_owner').get().n,0,'First visitor must not become owner');
const owner=await member('owner');assert.equal(owner.role,'owner');
assert.equal(sqlite.prepare('SELECT user_id FROM site_owner').get().user_id,'google:owner');
const sameEmail=await member('other-id','owner@example.test');
assert.notEqual(sameEmail.role,'owner','Ownership remains bound to stable ID');
const administrator=await member('administrator'),builder=await member('builder'),viewer=await member('viewer');
await identity('owner');
await json(await admin.PATCH(req('/api/admin',change(administrator,'admin'))));
await json(await admin.PATCH(req('/api/admin',change(builder,'builder'))));
await json(await admin.PATCH(req('/api/admin',change(viewer,'viewer'))));
await json(await admin.PATCH(req('/api/admin',change(owner,'resident','suspended'))),403);
await identity('administrator');
await json(await admin.GET(req('/api/admin')));
await json(await admin.PATCH(req('/api/admin',change(early,'admin'))),403);
await json(await admin.PATCH(req('/api/admin',change(owner,'resident'))),403);
await json(await admin.PATCH(req('/api/admin',change(await member('administrator'),'resident'))),403);
await identity('first-visitor');
await json(await admin.PATCH(req('/api/admin',change(viewer,'admin'))),403);
await identity('owner');
await json(await admin.PATCH(req('/api/admin',change(early,'builder'),{origin:'https://attacker.test'})),403);
await json(await admin.PATCH(req('/api/admin',change(early,'builder'),{'sec-fetch-site':'cross-site'})),403);
await json(await admin.PATCH(req('/api/admin',change(early,'builder'),{origin:''})),403);

const look={...defaultResident,name:'Test Resident'};
await identity('first-visitor');
await json(await resident.PUT(req('/api/resident',look)));
assert.equal((await json(await resident.GET(req('/api/resident')))).resident.name,'Test Resident');
await identity('builder');assert.equal((await json(await resident.GET(req('/api/resident')))).resident,null,'Residents must be isolated');
await json(await creations.POST(req('/api/creations',{plot:0,name:'Shared Garden',creator:'Builder',kind:'garden'})),201);
assert.equal(sqlite.prepare('SELECT owner_id FROM creations WHERE plot=0').get().owner_id,'google:builder');
await identity('first-visitor');await json(await creations.POST(req('/api/creations',{plot:1,name:'Not allowed',creator:'Resident',kind:'garden'})),403);
await identity('viewer');await json(await resident.PUT(req('/api/resident',look)),403);
await identity('owner');
const first=await membership.registerMember({userId:'google:first-visitor',email:'first-visitor@example.test',displayName:'First Visitor',fullName:null});
await json(await admin.PATCH(req('/api/admin',change(first,'resident','suspended'))));
await json(await admin.PATCH(req('/api/admin',change(first,'builder'))),409,'Stale revisions must fail');
await identity('first-visitor');await json(await resident.PUT(req('/api/resident',look)),403);
assert.equal((await json(await resident.GET(req('/api/resident')))).resident,null);
await identity('owner');await json(await admin.PATCH(req('/api/admin',{action:'settings',requireApproval:true,revision:0})));
const pending=await member('new-member');assert.equal(pending.status,'pending');
await json(await resident.PUT(req('/api/resident',look)),403);
await identity('administrator');await json(await admin.PATCH(req('/api/admin',change(pending,'resident','active'))));
await identity('new-member');await json(await resident.PUT(req('/api/resident',look)));

await identity('owner');const data=await json(await admin.GET(req('/api/admin')));
assert.equal(data.stats.total,7);assert.equal(data.events.length,6,'Only successful changes create audit events');
assert.equal(data.users.find(u=>u.id==='google:owner').role,'owner');
assert.equal((await json(await admin.GET(req('/api/admin?q=%25')))).total,0,'Search treats wildcards as literal input');

// A revocation between authentication and write must also block the update.
await identity('administrator');const target=await membership.registerMember({userId:'google:viewer',email:'viewer@example.test',displayName:'Viewer',fullName:null});
beforeBatch=statements=>{if(statements[0]?.sql.startsWith('UPDATE members')){sqlite.prepare("UPDATE members SET status='suspended' WHERE id='google:administrator'").run();beforeBatch=null;}};
await json(await admin.PATCH(req('/api/admin',change(target,'resident'))),409);
assert.equal(sqlite.prepare("SELECT role FROM members WHERE id='google:viewer'").get().role,'viewer');
assert.equal(sqlite.prepare('SELECT count(*) AS n FROM access_events').get().n,6);

// Guest migration preserves the prior browser resident and never replaces an account resident.
const guestToken='a'.repeat(64),hash=async s=>Buffer.from(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s))).toString('hex');
const guestKey=await hash('guest:'+guestToken);
sqlite.prepare('INSERT INTO residents(owner_key,appearance,updated_at) VALUES (?,?,?)').run(guestKey,JSON.stringify({...look,name:'Browser Resident'}),new Date().toISOString());
await identity('builder');let migrated=await resident.GET(req('/api/resident',undefined,{cookie:'snowglo_resident='+guestToken}));
assert.equal((await json(migrated)).resident.name,'Browser Resident');assert(migrated.headers.get('set-cookie').includes('Max-Age=0'));
await identity('new-member');assert.equal((await json(await resident.GET(req('/api/resident',undefined,{cookie:'snowglo_resident='+guestToken})))).resident.name,'Test Resident');
await identity(null);assert.equal((await json(await creations.GET())).creations.length,1,'Public exploration remains available');
for(const role of ['viewer','resident','builder','admin','owner'])for(const status of ['pending','suspended'])for(const action of ['resident','create','admin'])assert.equal(policy.can({...owner,role,status},action),false);

await identity(null);
const googleToken=await googleAuth.issueGoogleSessionCookie(googleAuth.userFromGoogleClaims({sub:'999001',email:'visitor-google@example.test',email_verified:true,name:'Google Visitor'}));
globalThis.__accessTestHeaders=new Headers({cookie:`${googleAuth.GOOGLE_SESSION_COOKIE}=${googleToken}`});
const googleMember=await membership.currentMember();
assert.equal(googleMember.id,'google:999001');
assert.equal(googleMember.email,'visitor-google@example.test');
assert.equal(googleMember.name,'Google Visitor');
assert.equal(googleMember.role,'resident');
assert.equal((await json(await account.GET())).provider,'google');
await identity('builder');
assert.notEqual((await json(await resident.GET(req('/api/resident')))).resident?.name,'Google Visitor','Google and ChatGPT identities stay isolated');

const googleAdminToken=await googleAuth.issueGoogleSessionCookie(googleAuth.userFromGoogleClaims({sub:'999002',email:'codyforbes@gmail.com',email_verified:true,name:'Cody'}));
globalThis.__accessTestHeaders=new Headers({cookie:`${googleAuth.GOOGLE_SESSION_COOKIE}=${googleAdminToken}`});
const googleAdmin=await membership.currentMember();
assert.equal(googleAdmin.id,'google:999002');
assert.equal(googleAdmin.role,'resident','The old hardcoded admin email grants nothing; only the site_owner stable ID is owner');
await json(await admin.GET(req('/api/admin')),403);

sqlite.close();
console.log('Passed: anonymous denial; owner bootstrap and protection; role boundaries; CSRF; user data isolation; attributed creation; suspension and approval; stale revision and concurrent revocation; audit integrity; guest resident migration; public exploration; Google OIDC identity.');
