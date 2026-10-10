import {favoritePlaces} from './life-geometry.js';

export const pressPlaces=favoritePlaces;
export class PressError extends Error{constructor(message:string,public status=502){super(message);}}
export type PressEnv={
 XAI_API_KEY?:string;BFL_API_KEY?:string;HOTAPI_KEY?:string;FAL_KEY?:string;
 ZERNIO_API_KEY?:string;COMFY_API_KEY?:string;FIRECRAWL_API_KEY?:string;
};
export type PressAccount={id:string;platform:string;username:string;displayName:string};
export type PressInput={
 op:'probe'|'caption'|'still'|'still-poll'|'motion'|'motion-poll'|'draft';
 place?:string;title?:string;when?:string;caption?:string;imageUrl?:string;
 jobId?:string;pollingUrl?:string;accountIds?:string[];
};
type Deps={fetchImpl?:typeof fetch;sleep?:(ms:number)=>Promise<void>};
type ProviderBody={
 message?:string;detail?:unknown;error?:{message?:string};credits?:unknown;id?:unknown;polling_url?:unknown;status?:unknown;
 choices?:{message?:{content?:string|{text?:string}[]}}[];
 result?:{sample?:unknown};output?:{assets?:{url?:unknown}[];url?:unknown};
 accounts?:unknown[];data?:{remainingCredits?:unknown};post?:{_id?:unknown};_id?:unknown;
};
const bflHost=/^api(?:\.[a-z0-9-]+)*\.bfl\.ai$/;
const xaiModel='grok-4.20-non-reasoning';

export function configuredProviders(env:PressEnv){
 return {xai:Boolean(env.XAI_API_KEY),bfl:Boolean(env.BFL_API_KEY),hotapi:Boolean(env.HOTAPI_KEY),fal:Boolean(env.FAL_KEY),zernio:Boolean(env.ZERNIO_API_KEY),comfy:Boolean(env.COMFY_API_KEY),firecrawl:Boolean(env.FIRECRAWL_API_KEY),manychat:false};
}
function key(value:string|undefined,name:string){if(!value)throw new PressError(`${name} is not configured on this server.`,503);return value;}
function placeOf(id?:string){const place=pressPlaces.find(item=>item.id===id);if(!place)throw new PressError('Choose an island place.',400);return place;}
function text(value:string|undefined,max:number){return (value||'').trim().slice(0,max);}
function sleepOf(deps?:Deps){return deps?.sleep||((ms:number)=>new Promise(resolve=>setTimeout(resolve,ms)));}
function fetchOf(deps?:Deps){return deps?.fetchImpl||fetch;}
async function send(deps:Deps|undefined,url:string,init:RequestInit,service:string){
 let response:Response;
 try{response=await fetchOf(deps)(url,{...init,signal:AbortSignal.timeout(20000)});}
 catch{throw new PressError(`${service} did not respond.`,504);}
 const raw=await response.text();
 let body:ProviderBody={};if(raw){try{body=JSON.parse(raw) as ProviderBody;}catch{body={message:raw.slice(0,180)};}}
 if(response.status===401||response.status===403)throw new PressError(`${service} rejected the server key.`,502);
 if(!response.ok)throw new PressError(String(body?.error?.message||body?.message||body?.detail||`${service} returned ${response.status}.`).slice(0,240),502);
 return body;
}
function publicHttps(value:string,label:string){
 let url:URL;try{url=new URL(value);}catch{throw new PressError(`${label} must be an https link.`,400);}
 const host=url.hostname.toLowerCase();
 if(url.protocol!=='https:'||url.username||url.password||host==='localhost'||host.endsWith('.local')||host.endsWith('.internal')||privateHost(host))throw new PressError(`${label} must be a public https link.`,400);
 return url.toString();
}
function privateHost(host:string){
 const match=/^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(host);
 if(!match)return host==='::1';
 const parts=match.slice(1).map(Number);if(parts.some(part=>part>255))return true;
 const [a,b]=parts;return a===10||a===127||a===0||(a===192&&b===168)||(a===172&&b>=16&&b<=31)||(a===169&&b===254);
}
function bflPollingUrl(value?:string){
 let url:URL;try{url=new URL(value||'');}catch{throw new PressError('The image job link is missing.',400);}
 if(url.protocol!=='https:'||!bflHost.test(url.hostname)||url.pathname!=='/v1/get_result')throw new PressError('The image job link is not a Black Forest Labs result.',400);
 return url.toString();
}
function jobId(value?:string){if(!value||!/^[A-Za-z0-9_-]{4,128}$/.test(value))throw new PressError('The render job is missing.',400);return value;}
function visualPrompt(place:string,caption:string){
 return `Night void, cyan and violet orbital marks, lantern-hour light over ${place}. ${caption} No text, no logo, no watermark.`.slice(0,1800);
}
async function writeCaption(env:PressEnv,input:PressInput,deps?:Deps){
 const place=placeOf(input.place);
 const body=await send(deps,'https://api.x.ai/v1/chat/completions',{method:'POST',headers:{Authorization:`Bearer ${key(env.XAI_API_KEY,'xAI')}`,'Content-Type':'application/json'},body:JSON.stringify({model:xaiModel,temperature:0.4,max_tokens:180,messages:[{role:'system',content:'You write one social caption for Xspaces, a night-void agent world. Mention the place and the lantern-hour light. Two or three sentences. No hashtag block and no brand wordmark.'},{role:'user',content:`Place: ${place.name}. Title: ${text(input.title,80)||place.name}. When: ${text(input.when,80)||'unscheduled'}.`}]})},'xAI');
 const content=body.choices?.[0]?.message?.content;
 const caption=(Array.isArray(content)?content.map(part=>part.text||'').join(''):String(content||'')).trim().slice(0,600);
 if(!caption)throw new PressError('xAI returned an empty caption.',502);
 return caption;
}
async function readStill(env:PressEnv,input:PressInput,deps?:Deps){
 const pollingUrl=bflPollingUrl(input.pollingUrl),id=jobId(input.jobId);
 const body=await send(deps,pollingUrl,{headers:{accept:'application/json','x-key':key(env.BFL_API_KEY,'Black Forest Labs')}},'Black Forest Labs');
 const status=String(body.status||'');
 if(status==='Ready'){const imageUrl=body.result?.sample;if(typeof imageUrl!=='string')throw new PressError('The image service finished without a link.',502);return {op:'still' as const,status:'ready' as const,imageUrl:publicHttps(imageUrl,'Image link'),jobId:id,pollingUrl,caption:text(input.caption,600)};}
 if(/error|fail|moderat/i.test(status))throw new PressError('The image service rejected this frame.',502);
 return {op:'still' as const,status:'pending' as const,jobId:id,pollingUrl,caption:text(input.caption,600)};
}
async function renderStill(env:PressEnv,input:PressInput,deps?:Deps){
 const place=placeOf(input.place);
 const caption=text(input.caption,600)||await writeCaption(env,input,deps);
 const submitted=await send(deps,'https://api.bfl.ai/v1/flux-2-pro',{method:'POST',headers:{accept:'application/json','Content-Type':'application/json','x-key':key(env.BFL_API_KEY,'Black Forest Labs')},body:JSON.stringify({prompt:visualPrompt(place.name,caption),width:1216,height:640,output_format:'jpeg'})},'Black Forest Labs');
 const pollingUrl=bflPollingUrl(typeof submitted.polling_url==='string'?submitted.polling_url:undefined);
 const pending={...input,caption,jobId:String(submitted.id||new URL(pollingUrl).searchParams.get('id')||''),pollingUrl};
 let result=await readStill(env,pending,deps);
 if(result.status==='pending'){await sleepOf(deps)(1500);result=await readStill(env,pending,deps);}
 return {...result,caption};
}
async function readMotion(env:PressEnv,input:PressInput,deps?:Deps){
 const id=jobId(input.jobId);
 const body=await send(deps,`https://api.hotapi.ai/v1/tasks/${id}`,{headers:{Authorization:`Bearer ${key(env.HOTAPI_KEY,'HotAPI')}`}},'HotAPI');
 const status=String(body.status||'');
 if(status==='succeeded'){const videoUrl=body.output?.assets?.[0]?.url||body.output?.url;if(typeof videoUrl!=='string')throw new PressError('HotAPI finished without a clip link.',502);return {op:'motion' as const,status:'ready' as const,videoUrl:publicHttps(videoUrl,'Clip link'),jobId:id};}
 if(status==='failed'||status==='cancelled')throw new PressError('HotAPI rejected this clip.',502);
 return {op:'motion' as const,status:'pending' as const,jobId:id};
}
async function renderMotion(env:PressEnv,input:PressInput,deps?:Deps){
 const imageUrl=publicHttps(input.imageUrl||'','Image link');
 const submitted=await send(deps,'https://api.hotapi.ai/v1/wan-2.7-spicy',{method:'POST',headers:{Authorization:`Bearer ${key(env.HOTAPI_KEY,'HotAPI')}`,'Content-Type':'application/json'},body:JSON.stringify({prompt:visualPrompt(placeOf(input.place).name,text(input.caption,600)||'A slow lantern-hour view.'),image_url:imageUrl,duration_seconds:2,resolution:'720p',prompt_extend:false})},'HotAPI');
 const pending={...input,jobId:String(submitted.id||'')};
 let result=await readMotion(env,pending,deps);
 if(result.status==='pending'){await sleepOf(deps)(1500);result=await readMotion(env,pending,deps);}
 return result;
}
function readAccount(value:unknown):PressAccount|null{
 if(!value||typeof value!=='object')return null;
 const account=value as Record<string,unknown>;
 const id=String(account._id||''),platform=String(account.platform||'');
 if(!id||!platform)return null;
 return {id,platform,username:String(account.username||''),displayName:String(account.displayName||account.username||'')};
}
async function zernioAccounts(env:PressEnv,deps?:Deps):Promise<PressAccount[]>{
 const body=await send(deps,'https://zernio.com/api/v1/accounts',{headers:{Authorization:`Bearer ${key(env.ZERNIO_API_KEY,'Zernio')}`}},'Zernio');
 return (Array.isArray(body.accounts)?body.accounts:[]).slice(0,20).map(account=>readAccount(account)).filter((account):account is PressAccount=>Boolean(account));
}
async function saveDraft(env:PressEnv,input:PressInput,deps?:Deps){
 const caption=text(input.caption,600);if(!caption)throw new PressError('Write a caption before saving a draft.',400);
 const accounts=await zernioAccounts(env,deps);
 const selected=(input.accountIds||[]).map(id=>accounts.find(account=>account.id===id));
 if(selected.some(account=>!account))throw new PressError('Choose a connected Zernio account.',400);
 const payload:Record<string,unknown>={content:caption,isDraft:true,title:text(input.title,80)||undefined};
 if(input.imageUrl)payload.mediaItems=[{type:'image',url:publicHttps(input.imageUrl,'Image link')}];
 if(selected.length)payload.platforms=selected.map(account=>({platform:account!.platform,accountId:account!.id}));
 const body=await send(deps,'https://zernio.com/api/v1/posts',{method:'POST',headers:{Authorization:`Bearer ${key(env.ZERNIO_API_KEY,'Zernio')}`,'Content-Type':'application/json','Idempotency-Key':crypto.randomUUID()},body:JSON.stringify(payload)},'Zernio');
 const id=String(body.post?._id||body._id||body.id||'');
 return {op:'draft' as const,draft:true,id,accounts:selected.map(account=>`${account!.platform}:${account!.username}`)};
}
async function probe(env:PressEnv,deps?:Deps){
 const settled=async <T>(run:()=>Promise<T>)=>{try{return {ok:true as const,...await run()};}catch(error){return {ok:false as const,detail:error instanceof Error?error.message:'Unavailable'};}};
 const [xai,bfl,hotapi,fal,zernio,comfy,firecrawl]=await Promise.all([
  settled(async()=>{if(!env.XAI_API_KEY)throw new PressError('xAI is not configured on this server.',503);await send(deps,'https://api.x.ai/v1/models',{headers:{Authorization:`Bearer ${env.XAI_API_KEY}`}},'xAI');return {detail:xaiModel};}),
  settled(async()=>{const body=await send(deps,'https://api.bfl.ai/v1/credits',{headers:{accept:'application/json','x-key':key(env.BFL_API_KEY,'Black Forest Labs')}},'Black Forest Labs');return {credits:body.credits};}),
  settled(async()=>{if(!env.HOTAPI_KEY)throw new PressError('HotAPI is not configured on this server.',503);await send(deps,'https://api.hotapi.ai/v1/models',{headers:{Authorization:`Bearer ${env.HOTAPI_KEY}`}},'HotAPI');return {detail:'Image and video tasks'};}),
  settled(async()=>{if(!env.FAL_KEY)throw new PressError('fal.ai is not configured on this server.',503);await send(deps,'https://api.fal.ai/v1/models?limit=1',{headers:{Authorization:`Key ${env.FAL_KEY}`}},'fal.ai');return {detail:'Connected'};}),
  settled(async()=>({accounts:await zernioAccounts(env,deps)})),
  settled(async()=>{const body=await send(deps,'https://cloud.comfy.org/api/user',{headers:{'X-API-Key':key(env.COMFY_API_KEY,'Comfy Cloud')}},'Comfy Cloud');return {detail:body.status==='active'?'Active. Add workflow_api.json before running a graph.':String(body.status||'Connected')};}),
  settled(async()=>{const body=await send(deps,'https://api.firecrawl.dev/v2/team/credit-usage',{headers:{Authorization:`Bearer ${key(env.FIRECRAWL_API_KEY,'Firecrawl')}`}},'Firecrawl');return {credits:body.data?.remainingCredits};}),
 ]);
 return {op:'probe' as const,providers:{xai,bfl,hotapi,fal,zernio,comfy,firecrawl,manychat:{ok:false,detail:'No ManyChat API token is configured.'}}};
}
export async function runPress(env:PressEnv,input:PressInput,deps?:Deps){
 switch(input.op){
  case 'probe':return probe(env,deps);
  case 'caption':return {op:'caption' as const,caption:await writeCaption(env,input,deps)};
  case 'still':return renderStill(env,input,deps);
  case 'still-poll':return readStill(env,input,deps);
  case 'motion':return renderMotion(env,input,deps);
  case 'motion-poll':return readMotion(env,input,deps);
  case 'draft':return saveDraft(env,input,deps);
  default:{const neverOp:never=input.op;throw new PressError(`Unknown press action: ${String(neverOp)}`,400);}
 }
}
