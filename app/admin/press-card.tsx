'use client';
import {useState} from 'react';
import {Clapperboard,ImageIcon,LoaderCircle,Send} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Input} from '@/components/ui/input';
import {Select,SelectTrigger,SelectValue,SelectContent,SelectItem} from '@/components/ui/select';
import {favoritePlaces} from '@/lib/life-geometry.js';
type PressAccount={id:string;platform:string;username:string;displayName:string};
const pressPlaces=favoritePlaces as {id:string;name:string}[];
type Confirm={op:'still'|'motion'|'draft';summary:string};
type Probe={providers:Record<string, {ok:boolean;detail?:string;credits?:number;accounts?:PressAccount[]}>};
const labels:Record<string,string>={xai:'xAI',bfl:'FLUX',hotapi:'HotAPI',fal:'fal.ai',zernio:'Zernio',comfy:'Comfy',firecrawl:'Firecrawl',manychat:'ManyChat'};
async function post(body:Record<string,unknown>){
 const response=await fetch('/api/press',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
 const data=await response.json() as {error?:string}&Record<string,unknown>;
 if(!response.ok)throw new Error(data.error||'The press card could not be made.');
 return data;
}
export default function PressCard(){
 const [place,setPlace]=useState('shore'),[title,setTitle]=useState(''),[when,setWhen]=useState(''),[caption,setCaption]=useState('');
 const [imageUrl,setImageUrl]=useState(''),[videoUrl,setVideoUrl]=useState(''),[job,setJob]=useState<{jobId:string;pollingUrl?:string;kind:'still'|'motion'}|null>(null);
 const [accounts,setAccounts]=useState<PressAccount[]>([]),[selected,setSelected]=useState<string[]>([]),[probe,setProbe]=useState<Probe|null>(null);
 const [busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState(''),[confirm,setConfirm]=useState<Confirm|null>(null);
 const card=()=>({place,title,when,caption,imageUrl:imageUrl||undefined});
 async function run(body:Record<string,unknown>){
  setBusy(true);setError('');setNotice('');
  try{return await post(body);}catch(reason){setError(reason instanceof Error?reason.message:'The press card could not be made.');return null;}
  finally{setBusy(false);}
 }
 async function check(){const data=await run({op:'probe'}) as Probe|null;if(!data)return;setProbe(data);setAccounts(data.providers.zernio?.accounts||[]);setNotice('Connections checked.');}
 async function write(){const data=await run({op:'caption',...card()});if(data&&typeof data.caption==='string'){setCaption(data.caption);setNotice('Caption ready. Edit it before rendering.');}}
 async function still(){
  const data=await run({op:'still',...card()});if(!data)return;
  if(typeof data.caption==='string')setCaption(data.caption);
  if(data.status==='ready'&&typeof data.imageUrl==='string'){setImageUrl(data.imageUrl);setJob(null);setNotice('Frame ready. The link expires in about ten minutes.');}
  else if(typeof data.jobId==='string'){setJob({kind:'still',jobId:data.jobId,pollingUrl:typeof data.pollingUrl==='string'?data.pollingUrl:undefined});setNotice('The frame is still rendering.');}
 }
 async function motion(){
  const data=await run({op:'motion',...card(),imageUrl});if(!data)return;
  if(data.status==='ready'&&typeof data.videoUrl==='string'){setVideoUrl(data.videoUrl);setJob(null);setNotice('Clip ready.');}
  else if(typeof data.jobId==='string'){setJob({kind:'motion',jobId:data.jobId});setNotice('The clip is still rendering.');}
 }
 async function poll(){
  if(!job)return;
  const data=await run(job.kind==='still'?{op:'still-poll',jobId:job.jobId,pollingUrl:job.pollingUrl,caption}:{op:'motion-poll',jobId:job.jobId});
  if(!data)return;
  if(data.status==='ready'&&typeof data.imageUrl==='string'){setImageUrl(data.imageUrl);setJob(null);setNotice('Frame ready. The link expires in about ten minutes.');}
  if(data.status==='ready'&&typeof data.videoUrl==='string'){setVideoUrl(data.videoUrl);setJob(null);setNotice('Clip ready.');}
  if(data.status==='pending')setNotice('Still rendering. Check again in a moment.');
 }
 async function draft(){
  const data=await run({op:'draft',caption,title,imageUrl:imageUrl||undefined,accountIds:selected});
  if(data)setNotice('Draft saved in Zernio. Nothing was published.');
 }
 async function commit(){const action=confirm;setConfirm(null);if(action?.op==='still')await still();if(action?.op==='motion')await motion();if(action?.op==='draft')await draft();}
 return <section className="membership-card press-card"><Clapperboard size={28}/><h2>Press card</h2><p>Write a caption, render one lantern-hour frame, and save a Zernio draft. Rendering spends FLUX credits. A clip spends HotAPI credits. Drafts are not published.</p>
  <div className="press-providers" aria-label="Press connections">{probe?Object.entries(probe.providers).map(([name,item])=><span key={name}>{labels[name]||name}: {item.ok?item.credits!==undefined?item.credits:'ready':'unavailable'}</span>):<span>Connections have not been checked.</span>}</div>
  <div className="press-fields"><label htmlFor="press-place">Place</label><Select value={place} onValueChange={setPlace}><SelectTrigger id="press-place"><SelectValue/></SelectTrigger><SelectContent>{pressPlaces.map(item=><SelectItem key={item.id} value={item.id}>{item.name}</SelectItem>)}</SelectContent></Select>
   <label htmlFor="press-title">Title</label><Input id="press-title" value={title} maxLength={80} onChange={event=>setTitle(event.target.value)} placeholder="Lantern hour at the waterfront"/>
   <label htmlFor="press-when">When</label><Input id="press-when" value={when} maxLength={80} onChange={event=>setWhen(event.target.value)} placeholder="Tonight, blue hour"/>
   <label htmlFor="press-caption">Caption</label><textarea id="press-caption" value={caption} maxLength={600} onChange={event=>setCaption(event.target.value)}/>
  </div>
  {accounts.length>0&&<fieldset className="press-accounts"><legend>Zernio drafts</legend>{accounts.map(account=><label key={account.id}><input type="checkbox" checked={selected.includes(account.id)} onChange={event=>setSelected(current=>event.target.checked?[...current,account.id]:current.filter(id=>id!==account.id))}/>{account.platform} · {account.username}</label>)}</fieldset>}
  <div className="press-card-actions">
   <Button type="button" variant="outline" onClick={check} disabled={busy}>Check connections</Button>
   <Button type="button" variant="outline" onClick={write} disabled={busy}><Send/>Write caption</Button>
   <Button type="button" onClick={()=>setConfirm({op:'still',summary:'This spends Black Forest Labs credits on one 1216×640 frame.'})} disabled={busy}><ImageIcon/>Render frame</Button>
   {imageUrl&&<Button type="button" variant="outline" onClick={()=>setConfirm({op:'motion',summary:'This spends HotAPI credits on a 2 second clip of this frame.'})} disabled={busy}>Make a 2 second clip</Button>}
   {job&&<Button type="button" variant="outline" onClick={poll} disabled={busy}>Check render</Button>}
   <Button type="button" variant="outline" onClick={()=>setConfirm({op:'draft',summary:selected.length?`This saves a Zernio draft for ${selected.length} selected account${selected.length===1?'':'s'}. It does not publish.`:'This saves a Zernio draft with no accounts selected. It does not publish.'})} disabled={busy||!caption}>Save Zernio draft</Button>
  </div>
  {busy&&<p role="status" className="admin-loading"><LoaderCircle className="animate-spin"/>Working…</p>}
  {error&&<p className="admin-error" role="alert">{error}</p>}
  {notice&&<p role="status">{notice}</p>}
  {confirm&&<div className="press-confirm" role="alertdialog" aria-label="Confirm press action"><p>{confirm.summary}</p><Button type="button" variant="outline" onClick={()=>setConfirm(null)}>Cancel</Button><Button type="button" onClick={commit}>Continue</Button></div>}
  {/* eslint-disable-next-line @next/next/no-img-element -- provider links expire within minutes and are not site assets */}
  {imageUrl&&<img className="press-card-frame" src={imageUrl} alt="Rendered press frame"/>}
  {videoUrl&&<video className="press-card-frame" src={videoUrl} controls/>}
 </section>;
}
