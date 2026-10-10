import assert from 'node:assert/strict';
import {registerHooks,createRequire} from 'node:module';
import {readFileSync,readdirSync} from 'node:fs';
import {fileURLToPath,pathToFileURL} from 'node:url';
import {DatabaseSync} from 'node:sqlite';
const root=fileURLToPath(new URL('../',import.meta.url)),ts=createRequire(import.meta.url)('typescript');
const sqlite=new DatabaseSync(':memory:');
for(const file of readdirSync(root+'drizzle').filter(name=>name.endsWith('.sql')).sort())sqlite.exec(readFileSync(root+'drizzle/'+file,'utf8'));
class Statement{
 constructor(sql,args=[]){this.sql=sql;this.args=args;}
 bind(...args){return new Statement(this.sql,args);}
 async first(){return sqlite.prepare(this.sql).get(...this.args)||null;}
 async all(){return {results:sqlite.prepare(this.sql).all(...this.args),meta:{changes:0}};}
 async run(){const result=sqlite.prepare(this.sql).run(...this.args);return {results:[],meta:{changes:Number(result.changes)}};}
 async execute(){return sqlite.prepare(this.sql).columns().length?this.all():this.run();}
}
const db={prepare:sql=>new Statement(sql),async batch(statements){sqlite.exec('BEGIN');try{const results=[];for(const statement of statements)results.push(await statement.execute());sqlite.exec('COMMIT');return results;}catch(error){sqlite.exec('ROLLBACK');throw error;}}};
globalThis.__accessTestEnv={DB:db,SNOWGLO_OWNER_EMAIL:'owner@example.test',GOOGLE_CLIENT_ID:'test-client.apps.googleusercontent.com',GOOGLE_CLIENT_SECRET:'test-google-secret',GOOGLE_SESSION_SECRET:'test-session-secret-at-least-32-chars',XAI_API_KEY:'test-xai',BFL_API_KEY:'test-bfl',HOTAPI_KEY:'test-hot',ZERNIO_API_KEY:'test-zernio'};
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
const studio=await import('../lib/press-studio.ts');
const press=await import('../app/api/press/route.ts');
const googleAuth=await import('../app/google-auth.ts');
const env={XAI_API_KEY:'test-xai',BFL_API_KEY:'test-bfl',HOTAPI_KEY:'test-hot',FAL_KEY:'test-fal',ZERNIO_API_KEY:'test-zernio',COMFY_API_KEY:'test-comfy',FIRECRAWL_API_KEY:'test-fire'};
const polling='https://api.bfl.ai/v1/get_result?id=job1';
function queue(responses){
 const calls=[];
 const fetchImpl=async(url,init)=>{calls.push({url:String(url),init});const next=responses.shift();if(!next)throw new Error('Unexpected '+url);return new Response(JSON.stringify(next.body),{status:next.status||200,headers:{'content-type':'application/json'}});};
 return {calls,deps:{fetchImpl,sleep:async()=>{}}};
}
async function identity(id,email){
 if(!id){globalThis.__accessTestHeaders=new Headers();return;}
 const sub=id.startsWith('google:')?id.slice('google:'.length):id;
 email=email||sub+'@example.test';
 const token=await googleAuth.issueGoogleSessionCookie(googleAuth.userFromGoogleClaims({sub,email,email_verified:true,name:email}));
 globalThis.__accessTestHeaders=new Headers({cookie:`${googleAuth.GOOGLE_SESSION_COOKIE}=${token}`});
}
function req(body){return new Request('https://snowglo.test/api/press',{method:body?'POST':'GET',headers:{origin:'https://snowglo.test','content-type':'application/json'},body:body?JSON.stringify(body):undefined});}

await assert.rejects(()=>studio.runPress({},{op:'caption',place:'shore'}),/xAI is not configured/);
const caption=queue([{body:{choices:[{message:{content:'Lantern hour on the waterfront.'}}]}}]);
assert.equal((await studio.runPress(env,{op:'caption',place:'shore',title:'Gathering'},caption.deps)).caption,'Lantern hour on the waterfront.');
assert.equal(JSON.parse(caption.calls[0].init.body).model,'grok-4.20-non-reasoning');
await assert.rejects(()=>studio.runPress(env,{op:'caption',place:'nowhere'},queue([]).deps),/Choose an island place/);

const pending=queue([{body:{id:'job1',polling_url:polling}},{body:{status:'Pending'}},{body:{status:'Pending'}}]);
const held=await studio.runPress(env,{op:'still',place:'shore',caption:'Lantern hour on the waterfront.'},pending.deps);
assert.equal(held.status,'pending');
assert.equal(JSON.parse(pending.calls[1].init.body||'null'),null);
assert.equal(pending.calls[1].init.headers['x-key'],'test-bfl');
const ready=queue([{body:{status:'Ready',result:{sample:'https://delivery.example/frame.jpg'}}}]);
assert.equal((await studio.runPress(env,{op:'still-poll',jobId:'job1',pollingUrl:polling,caption:held.caption},ready.deps)).imageUrl,'https://delivery.example/frame.jpg');
await assert.rejects(()=>studio.runPress(env,{op:'still-poll',jobId:'job1',pollingUrl:'https://169.254.169.254/v1/get_result'},queue([]).deps),/not a Black Forest Labs result/);
await assert.rejects(()=>studio.runPress(env,{op:'still-poll',jobId:'job1',pollingUrl:'https://api.bfl.ai.evil.com/v1/get_result?id=job1'},queue([]).deps),/not a Black Forest Labs result/);
const regional=queue([{body:{status:'Ready',result:{sample:'https://delivery.example/regional.jpg'}}}]);
assert.equal((await studio.runPress(env,{op:'still-poll',jobId:'job1',pollingUrl:'https://api.us2.bfl.ai/v1/get_result?id=job1'},regional.deps)).imageUrl,'https://delivery.example/regional.jpg');
await assert.rejects(()=>studio.runPress(env,{op:'motion',place:'shore',imageUrl:'http://127.0.0.1/frame.jpg'},queue([]).deps),/public https link/);

const motion=queue([{body:{id:'task_abc123'}},{body:{status:'succeeded',output:{assets:[{url:'https://cdn.example/clip.mp4'}]}}}]);
const clip=await studio.runPress(env,{op:'motion',place:'commons',caption:'Quiet commons.',imageUrl:'https://delivery.example/frame.jpg'},motion.deps);
assert.equal(clip.videoUrl,'https://cdn.example/clip.mp4');
assert.equal(JSON.parse(motion.calls[0].init.body).duration_seconds,2);

const accounts=[{_id:'acct-ig',platform:'instagram',username:'tidehaven'},{_id:'acct-x',platform:'twitter',username:'tide'}];
const draft=queue([{body:{accounts}},{body:{post:{_id:'post-1'}}}]);
const saved=await studio.runPress(env,{op:'draft',caption:'Lantern hour.',imageUrl:'https://delivery.example/frame.jpg',accountIds:['acct-ig']},draft.deps);
const posted=JSON.parse(draft.calls[1].init.body);
assert.equal(saved.draft,true);
assert.equal(posted.isDraft,true);
assert.equal(posted.publishNow,undefined);
assert.deepEqual(posted.platforms,[{platform:'instagram',accountId:'acct-ig'}]);
await assert.rejects(()=>studio.runPress(env,{op:'draft',caption:'Lantern hour.',accountIds:['missing']},queue([{body:{accounts}}]).deps),/connected Zernio account/);

await identity(null);
assert.equal((await press.GET()).status,401);
await identity('resident');
assert.equal((await press.GET()).status,403);
await identity('owner');
const status=await press.GET();
assert.equal(status.status,200);
const statusBody=await status.json();
assert.equal(statusBody.configured.xai,true);
assert.equal(statusBody.configured.manychat,false);
const denied=await press.POST(new Request('https://snowglo.test/api/press',{method:'POST',headers:{origin:'https://attacker.test','content-type':'application/json'},body:JSON.stringify({op:'caption',place:'shore'})}));
assert.equal(denied.status,403);
