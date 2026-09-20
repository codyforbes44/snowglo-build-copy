'use client';
import {useState,useEffect,useRef,useReducer,type ReactNode} from 'react';
import {ArrowLeft,ArrowRight,Check,ChevronLeft,ChevronRight,RotateCcw,RotateCw,Undo2,Redo2,UserRound,ScanFace,Shirt,Scissors,Sun,Sunset,Lightbulb,ZoomIn,ZoomOut,LoaderCircle,Pause,Hand,Footprints,SlidersHorizontal} from 'lucide-react';
import {Dialog,DialogContent,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {AlertDialog,AlertDialogContent,AlertDialogHeader,AlertDialogTitle,AlertDialogDescription,AlertDialogFooter,AlertDialogAction,AlertDialogCancel} from '@/components/ui/alert-dialog';
import {Tabs,TabsList,TabsTrigger,TabsContent} from '@/components/ui/tabs';
import {Button} from '@/components/ui/button';
import {Popover,PopoverTrigger,PopoverContent} from '@/components/ui/popover';
import {Input} from '@/components/ui/input';
import {Slider} from '@/components/ui/slider';
import {Switch} from '@/components/ui/switch';
import {skinTones,hairColors,eyeColors,outfitColors,residentPresets,defaultResident,residentSchema,FOUNDER_HAIR,FOUNDER_OUTFIT,FOUNDER_HAIR_COLOR_INDEX,FOUNDER_OUTFIT_COLOR_INDEX,usesFounderCosmetics,type Resident} from '@/lib/resident-data';
import {createResidentEditor,residentEditorReducer,sameResident} from '@/lib/resident-editor';

type Studio={setConfig:(v:Resident)=>void;frame:(v:string,instant?:boolean)=>void;rotate:(v:boolean)=>void;turn:(v:number)=>void;zoom:(v:string)=>void;pose:(v:string)=>void;light:(v:string)=>void;dispose:()=>void};
type Props={initial:Resident|null;scope:string;onClose:()=>void;onSave:(v:Resident)=>void;isFounder?:boolean};
const sections=[['resident','Resident'],['face','Face'],['hair','Hair'],['style','Outfit'],['body','Body']];
const hairstyles=[['flowing','Long & flowing','Soft layers inspired by the reference'],['bob','Shoulder length','A shorter, softly layered cut'],['ponytail','Swept back','A practical style for exploring'],[FOUNDER_HAIR,'Founder\u2019s crest','Founder Pass exclusive \u2014 distinct silhouette arrives with the studio art update']];
const outfits=[['evening','Satin evening','Full length with a soft sheen'],['linen','Coastal linen','Breezy full length with a matte finish'],['casual','Everyday','Easy separates for island walks'],[FOUNDER_OUTFIT,'Founder\u2019s regalia','Founder Pass exclusive \u2014 distinct silhouette arrives with the studio art update']];
const faceRanges:[keyof Resident,string,[string,string]?][]=[['faceWidth','Face width',['Narrow','Wide']],['jaw','Jaw shape',['Soft','Defined']],['nose','Nose profile',['Subtle','Pronounced']],['lips','Lip fullness'],['eyeSize','Eye size'],['freckles','Freckles'],['smile','Resting smile']];
function Swatches({label,options,value,onChange,lockedIndexes}:{label:string;options:{name:string;color:string}[];value:number;onChange:(v:number)=>void;lockedIndexes?:number[]}){
 return <fieldset className="resident-field"><legend>{label}<span>{options[value].name}</span></legend><div className="resident-swatches">{options.map((o,i)=>{const isLocked=lockedIndexes?.includes(i)??false;return <button type="button" key={o.name} title={isLocked?`${o.name} — Founder Pass exclusive`:o.name} aria-label={`${label}: ${o.name}${isLocked?' (Founder Pass exclusive)':''}`} aria-pressed={value===i} disabled={isLocked} onClick={()=>onChange(i)}><span style={{backgroundColor:o.color}}>{value===i&&<Check size={17}/>}{isLocked&&<span className="founder-lock-tag">Founder</span>}</span></button>;})}</div></fieldset>;
}
function Range({label,value,onChange,onBegin,onEnd,min=0,max=100,unit='',ends}:{label:string;value:number;onChange:(v:number)=>void;onBegin:()=>void;onEnd:()=>void;min?:number;max?:number;unit?:string;ends?:[string,string]}){
 const id='resident-'+label.toLowerCase().replaceAll(' ','-');
 return <div className="resident-range"><div><label id={id}>{label}</label><output>{value}{unit}</output></div><Slider aria-labelledby={id} value={[value]} min={min} max={max} step={1} onPointerDownCapture={onBegin} onKeyDownCapture={onBegin} onValueChange={v=>onChange(v[0])} onValueCommit={onEnd} onPointerUp={onEnd} onPointerCancel={onEnd} onKeyUp={onEnd} onBlur={onEnd}/>{ends&&<small><span>{ends[0]}</span><span>{ends[1]}</span></small>}</div>;
}
function ChoiceList({options,value,onChange,icon,locked}:{options:string[][];value?:string;onChange:(v:string)=>void;icon:ReactNode;locked?:(key:string)=>boolean}){
 return <div className="resident-choice-list">{options.map(([key,title,description])=>{const isLocked=locked?.(key)??false;return <Button type="button" key={key} variant="outline" aria-pressed={value===undefined?undefined:value===key} disabled={isLocked} title={isLocked?'Exclusive to Founder Pass holders':undefined} onClick={()=>onChange(key)}>{icon}<span><strong>{title}</strong><small>{description}</small></span>{isLocked?<span className="founder-lock-tag">Founder</span>:value===key?<Check/>:value===undefined?<ArrowRight/>:null}</Button>;})}</div>;
}
export default function ResidentStudio({initial,scope,onClose,onSave,isFounder=false}:Props){
 const [editor,dispatch]=useReducer(residentEditorReducer,initial,createResidentEditor);
 const {draft}=editor;
 const [section,setSection]=useState('resident'),[ready,setReady]=useState(false),[previewError,setPreviewError]=useState(''),[saveError,setSaveError]=useState('');
 const [saving,setSaving]=useState<'stay'|'enter'|null>(null),[savedNotice,setSavedNotice]=useState(false),[view,setView]=useState('full'),[light,setLight]=useState('studio'),[rotate,setRotate]=useState(false),[pose,setPose]=useState('idle');
 const [reference,setReference]=useState(false),[discard,setDiscard]=useState(false),[previewTools,setPreviewTools]=useState(false),[retry,setRetry]=useState(0),[nameTouched,setNameTouched]=useState(false),[nameFocused,setNameFocused]=useState(false);
 const stage=useRef<HTMLDivElement>(null),dialog=useRef<HTMLDivElement>(null),scroll=useRef<HTMLDivElement>(null),nameInput=useRef<HTMLInputElement>(null),referenceButton=useRef<HTMLButtonElement>(null),engine=useRef<Studio|null>(null);
 const editorRef=useRef(editor),previewRef=useRef({view,light,rotate,pose}),request=useRef<AbortController|null>(null),busy=useRef(false),mounted=useRef(true);
 editorRef.current=editor;previewRef.current={view,light,rotate,pose};
 const dirty=!!editor.saved&&!sameResident(draft,editor.saved),changed=editor.saved?dirty:!sameResident(draft,defaultResident),needsSave=!editor.saved||dirty;
 const nameError=draft.name.trim().length<2?'Use at least 2 characters for your resident’s name.':'';
 const status=saving?'Saving…':needsSave?(changed?'Unsaved changes':'Not saved yet'):'All changes saved';
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;request.current?.abort();};},[]);
 useEffect(()=>{
  const viewport=window.visualViewport;
  function fit(){const el=dialog.current;if(!el)return;el.style.setProperty('--studio-height',`${viewport?.height??window.innerHeight}px`);el.style.setProperty('--studio-top',`${viewport?.offsetTop??0}px`);}
  fit();viewport?.addEventListener('resize',fit);viewport?.addEventListener('scroll',fit);window.addEventListener('resize',fit);
  return()=>{viewport?.removeEventListener('resize',fit);viewport?.removeEventListener('scroll',fit);window.removeEventListener('resize',fit);};
 },[]);
 useEffect(()=>{
  let alive=true;setReady(false);setPreviewError('');
  import('@/lib/resident-studio').then(async({createResidentStudio})=>{
   if(!alive||!stage.current)return;
   try{const studio=await createResidentStudio(stage.current,editorRef.current.draft,{onReady:()=>alive&&setReady(true),onError:()=>alive&&setPreviewError('The 3D preview could not load. You can keep editing and save your resident.')});
    if(!alive){studio.dispose();return;}engine.current=studio;
    const p=previewRef.current;studio.frame(p.view,true);studio.light(p.light);studio.pose(p.pose);studio.rotate(p.rotate);
   }catch{if(alive)setPreviewError('The 3D preview is unavailable. You can still edit and save your resident.');}
  }).catch(()=>alive&&setPreviewError('The 3D preview could not load. Please try again.'));
  return()=>{alive=false;engine.current?.dispose();engine.current=null;};
 },[retry]);
 useEffect(()=>{engine.current?.setConfig(draft);if(!draft.motion){setRotate(false);engine.current?.rotate(false);}},[draft]);
 useEffect(()=>{if(!changed)return;const prevent=(e:BeforeUnloadEvent)=>{e.preventDefault();e.returnValue='';};window.addEventListener('beforeunload',prevent);return()=>window.removeEventListener('beforeunload',prevent);},[changed]);
 function change(patch:Partial<Resident>){if(busy.current)return;dispatch({type:'change',patch});setSavedNotice(false);setSaveError('');}
 const begin=()=>dispatch({type:'begin'}),end=()=>dispatch({type:'end'});
 function frame(v:string){setView(v);engine.current?.frame(v);}
 function selectSection(v:string){end();setSection(v);scroll.current?.scrollTo({top:0});frame(v==='face'?'face':v==='hair'?'upper':'full');}
 function close(){if(busy.current)return;end();if(changed)setDiscard(true);else onClose();}
 function focusName(){setSection('resident');setNameTouched(true);setDiscard(false);requestAnimationFrame(()=>{scroll.current?.scrollTo({top:0});nameInput.current?.focus();});}
 async function save(enter=false){
  if(busy.current)return;end();setSaveError('');
  const current=editorRef.current;
  if(current.draft.name.trim().length<2){focusName();return;}
  if(current.saved&&sameResident(current.draft,current.saved)){if(enter)onClose();return;}
  const valid=residentSchema.safeParse(current.draft);if(!valid.success){setSaveError('Please check your appearance settings before saving.');return;}
  if(usesFounderCosmetics(valid.data)&&!isFounder){setSaveError('That look is exclusive to Founder Pass holders.');return;}
  busy.current=true;setSaving(enter?'enter':'stay');const controller=new AbortController();request.current=controller;
  const timer=setTimeout(()=>controller.abort(),25000);
  try{
   const response=await fetch('/api/resident',{method:'PUT',headers:{'Content-Type':'application/json'},body:JSON.stringify(valid.data),signal:controller.signal});
   const data=await response.json() as {resident?:unknown;error?:string};if(!response.ok)throw new Error(data.error||'Your resident could not be saved.');
   const resident=residentSchema.parse(data.resident);if(!mounted.current)return;
   dispatch({type:'saved',resident});setSavedNotice(true);onSave(resident);if(enter)onClose();
  }catch(e){if(mounted.current)setSaveError(controller.signal.aborted?'Saving took too long. Your changes are still here; please try again.':e instanceof Error?e.message:'Your resident could not be saved. Please try again.');}
  finally{clearTimeout(timer);request.current=null;busy.current=false;if(mounted.current)setSaving(null);}
 }
 function historyAction(type:'undo'|'redo'){if(busy.current)return;dispatch({type});setSavedNotice(false);setSaveError('');}
 return <><Dialog open onOpenChange={v=>!v&&close()}><DialogContent ref={dialog} className="resident-studio translate-x-0 translate-y-0" data-name-focused={nameFocused} showCloseButton={false}
  onOpenAutoFocus={e=>{e.preventDefault();dialog.current?.focus();}}
  onCloseAutoFocus={e=>{e.preventDefault();requestAnimationFrame(()=>document.querySelector<HTMLButtonElement>('.resident-nav')?.focus());}}
  onEscapeKeyDown={e=>{if(busy.current||reference||discard||previewTools)e.preventDefault();}}
  onKeyDown={e=>{if(!(e.metaKey||e.ctrlKey)||reference||discard)return;const key=e.key.toLowerCase();if(key==='s'){e.preventDefault();save(false);}else if(key==='z'&&!(e.target as HTMLElement).closest('input,textarea')){e.preventDefault();historyAction(e.shiftKey?'redo':'undo');}}}>
  <header className="resident-header"><Button id="resident-back" variant="ghost" onClick={close} disabled={!!saving} aria-label="Back to world"><ArrowLeft/><span>Back to world</span></Button><div><span className="eyebrow">XSPACES</span><DialogTitle>{editor.saved?'Edit your resident':'Create your resident'}</DialogTitle></div><span className="resident-draft-status" aria-live="polite">{!needsSave&&<Check size={15}/>}<span>{status}</span></span></header>
  <DialogDescription className="sr-only">Choose a starting look, customize your appearance, and save your resident. Use the preview to inspect your changes.</DialogDescription>
  <Popover open={previewTools} onOpenChange={setPreviewTools}><section className={'resident-viewport light-'+light} aria-label="Resident preview">
   <div className="resident-canvas" ref={stage}/>
   <div className="resident-preview-top"><div className="resident-view-switch" aria-label="Camera framing">{[['full','Full body'],['upper','Portrait'],['face','Face']].map(([v,label])=><Button key={v} variant="ghost" aria-pressed={view===v} onClick={()=>frame(v)} disabled={!ready}>{label}</Button>)}</div><Button ref={referenceButton} className="resident-reference-button" variant="ghost" onClick={()=>setReference(true)} aria-label="View avatar reference" title="View reference"><img src="/avatars/reference.jpg" alt=""/></Button></div>
   {!ready&&<div className="resident-loading" role="status">{previewError?<><p>{previewError}</p><Button variant="outline" onClick={()=>setRetry(v=>v+1)}>Retry preview</Button></>:<><LoaderCircle className="spin"/><span>Preparing your resident…</span></>}</div>}
   <div className="resident-preview-footer"><p>Drag to rotate · Scroll or pinch to zoom</p>
    <PopoverContent className="resident-preview-settings" id="resident-preview-settings" side="top" align="end" sideOffset={10} collisionPadding={12} aria-label="Preview lighting and movement"><div><span>Lighting</span><div>{[['studio','Studio',Lightbulb],['day','Daylight',Sun],['sunset','Sunset',Sunset]].map(([v,label,Icon])=>{const I=Icon as typeof Sun;return <Button key={String(v)} variant="ghost" aria-pressed={light===v} onClick={()=>{setLight(String(v));engine.current?.light(String(v));}}><I/>{String(label)}</Button>;})}</div></div><div><span>Movement</span><div>{[['idle','Stand',UserRound],['walk','Walk',Footprints],['wave','Wave',Hand]].map(([v,label,Icon])=>{const I=Icon as typeof UserRound;return <Button key={String(v)} variant="ghost" aria-pressed={pose===v} onClick={()=>{setPose(String(v));engine.current?.pose(String(v));}}><I/>{String(label)}</Button>;})}</div></div><Button variant="ghost" aria-pressed={rotate} disabled={!draft.motion} onClick={()=>{setRotate(!rotate);engine.current?.rotate(!rotate);}}>{rotate?<Pause/>:<RotateCw/>}{rotate?'Stop rotation':'Auto-rotate'}</Button></PopoverContent>
    <div className="resident-camera-tools"><Button variant="ghost" size="icon" title="Rotate left" aria-label="Rotate left" onClick={()=>engine.current?.turn(-Math.PI/6)} disabled={!ready}><ChevronLeft/></Button><Button variant="ghost" size="icon" title="Rotate right" aria-label="Rotate right" onClick={()=>engine.current?.turn(Math.PI/6)} disabled={!ready}><ChevronRight/></Button><span/><Button variant="ghost" size="icon" title="Zoom in" aria-label="Zoom in" onClick={()=>engine.current?.zoom('in')} disabled={!ready}><ZoomIn/></Button><Button variant="ghost" size="icon" title="Zoom out" aria-label="Zoom out" onClick={()=>engine.current?.zoom('out')} disabled={!ready}><ZoomOut/></Button><span/><PopoverTrigger asChild><Button variant="ghost" size="icon" title="Preview settings" aria-label="Lighting and movement settings" aria-expanded={previewTools} aria-controls="resident-preview-settings" disabled={!ready}><SlidersHorizontal/></Button></PopoverTrigger></div>
   </div>
  </section></Popover>
  <aside className="resident-controls" aria-label="Appearance editor"><div className="resident-panel-heading"><h2>Make it yours</h2><div><Button variant="ghost" size="icon" title="Undo" aria-label="Undo appearance change" disabled={!editor.past.length||!!saving} onClick={()=>historyAction('undo')}><Undo2/></Button><Button variant="ghost" size="icon" title="Redo" aria-label="Redo appearance change" disabled={!editor.future.length||!!saving} onClick={()=>historyAction('redo')}><Redo2/></Button></div></div>
   <Tabs value={section} onValueChange={selectSection} className="resident-tabs"><TabsList aria-label="Resident customization">{sections.map(([v,label])=><TabsTrigger key={v} value={v}>{label}</TabsTrigger>)}</TabsList>
    <div className="resident-scroll" ref={scroll}><fieldset disabled={!!saving} className="resident-form-fields">
     <TabsContent value="resident"><div className="resident-identity"><label htmlFor="resident-name">Resident name</label><Input ref={nameInput} id="resident-name" value={draft.name} onChange={e=>change({name:e.target.value})} onFocus={()=>{begin();setNameFocused(true);}} onBlur={()=>{end();setNameFocused(false);setNameTouched(true);}} autoComplete="nickname" maxLength={32} aria-invalid={nameTouched&&!!nameError} aria-describedby={nameTouched&&nameError?'resident-name-error resident-save-scope':'resident-save-scope'} placeholder="Choose your name"/>{nameTouched&&nameError&&<p id="resident-name-error" className="resident-inline-error" role="alert">{nameError}</p>}<p id="resident-save-scope">{scope==='account'?'Saved to your signed-in identity.':'Saved for this browser. Keep its cookies to return as this resident.'}</p></div><fieldset className="resident-field"><legend>Start with a look</legend><p className="resident-section-note">Choose a starting point, then make it your own.</p><ChoiceList options={residentPresets.map(p=>[p.name,p.name,p.description])} onChange={key=>{const p=residentPresets.find(p=>p.name===key);if(p)change({...p.value,name:draft.name});}} icon={<UserRound/>}/></fieldset><Button variant="outline" className="resident-next" onClick={()=>selectSection('face')}>Customize appearance<ArrowRight/></Button></TabsContent>
     <TabsContent value="face"><Swatches label="Skin tone" options={skinTones} value={draft.skin} onChange={skin=>change({skin})}/><Swatches label="Eye color" options={eyeColors} value={draft.eyes} onChange={eyes=>change({eyes})}/>{faceRanges.map(([key,label,ends])=><Range key={key} label={label} value={draft[key] as number} ends={ends} onBegin={begin} onEnd={end} onChange={value=>change({[key]:value})}/>)}</TabsContent>
     <TabsContent value="hair"><fieldset className="resident-field"><legend>Hairstyle</legend><ChoiceList options={hairstyles} value={draft.hair} onChange={hair=>change({hair:hair as Resident['hair']})} icon={<Scissors/>} locked={key=>!isFounder&&key===FOUNDER_HAIR}/></fieldset><Swatches label="Hair color" options={hairColors} value={draft.hairColor} onChange={hairColor=>change({hairColor})} lockedIndexes={isFounder?[]:[FOUNDER_HAIR_COLOR_INDEX]}/></TabsContent>
     <TabsContent value="style"><fieldset className="resident-field"><legend>Wardrobe</legend><ChoiceList options={outfits} value={draft.outfit} onChange={outfit=>change({outfit:outfit as Resident['outfit']})} icon={<Shirt/>} locked={key=>!isFounder&&key===FOUNDER_OUTFIT}/></fieldset><Swatches label="Fabric color" options={outfitColors} value={draft.outfitColor} onChange={outfitColor=>change({outfitColor})} lockedIndexes={isFounder?[]:[FOUNDER_OUTFIT_COLOR_INDEX]}/><div className="resident-toggle"><label htmlFor="resident-earrings">Gold hoops</label><Switch id="resident-earrings" checked={draft.earrings} onCheckedChange={earrings=>change({earrings})}/></div><div className="resident-toggle"><label htmlFor="resident-necklace">Fine gold necklace</label><Switch id="resident-necklace" checked={draft.necklace} onCheckedChange={necklace=>change({necklace})}/></div></TabsContent>
     <TabsContent value="body"><Range label="Height" value={draft.height} min={150} max={195} unit=" cm" onBegin={begin} onEnd={end} onChange={height=>change({height})}/><Range label="Body shape" value={draft.build} onBegin={begin} onEnd={end} onChange={build=>change({build})} ends={['Slender','Fuller']}/><div className="resident-toggle"><label htmlFor="resident-motion">Natural movement<small>Subtle breathing, blinking, and idle movement.</small></label><Switch id="resident-motion" checked={draft.motion} onCheckedChange={motion=>change({motion})}/></div><Button variant="ghost" className="resident-reset" onClick={()=>change({...defaultResident,name:draft.name})}><RotateCcw/>Reset appearance</Button><p className="resident-section-note">Reset keeps your name. You can undo it.</p></TabsContent>
    </fieldset></div>
   </Tabs>
  </aside>
  <footer className="resident-save-bar" aria-busy={!!saving}>{saveError&&<p className="resident-save-error" role="alert">{saveError}</p>}<div className="resident-save-summary"><strong>{draft.name.trim()||'Your resident'}</strong><span>{savedNotice?'Your resident is saved.':status}</span></div><div className="resident-save-actions"><Button variant="outline" onClick={()=>save(false)} disabled={!!saving||!needsSave}>{saving==='stay'?<LoaderCircle className="spin"/>:<Check/>}{saving==='stay'?'Saving…':'Save changes'}</Button><Button className="resident-enter" onClick={()=>save(true)} disabled={!!saving}>{saving==='enter'?<LoaderCircle className="spin"/>:<ArrowRight/>}{saving==='enter'?'Saving…':needsSave?'Save & enter world':'Return to world'}</Button></div></footer>
 </DialogContent>
 <Dialog open={reference} onOpenChange={setReference}><DialogContent className="resident-reference-dialog" onCloseAutoFocus={e=>{e.preventDefault();referenceButton.current?.focus();}}><DialogTitle>Avatar reference</DialogTitle><DialogDescription>The original appearance reference for your resident.</DialogDescription><img src="/avatars/reference.jpg" alt="AI avatar reference with long dark hair, hazel eyes, and a black satin dress"/></DialogContent></Dialog>
 <AlertDialog open={discard} onOpenChange={v=>{if(!busy.current)setDiscard(v);}}><AlertDialogContent className="resident-confirm"><AlertDialogHeader><AlertDialogTitle>Save before you leave?</AlertDialogTitle><AlertDialogDescription>{editor.saved?'Your changes haven’t been saved. You can save them now or return with your previous look.':'Your resident hasn’t been saved. Save it to use this look in the world.'}</AlertDialogDescription></AlertDialogHeader>{saveError&&<p className="resident-save-error" role="alert">{saveError}</p>}<AlertDialogFooter><AlertDialogCancel disabled={!!saving}>Keep editing</AlertDialogCancel><AlertDialogAction variant="outline" disabled={!!saving} onClick={onClose}>Discard changes</AlertDialogAction><AlertDialogAction disabled={!!saving} onClick={e=>{e.preventDefault();save(true);}}>{saving?<LoaderCircle className="spin"/>:null}Save & leave</AlertDialogAction></AlertDialogFooter></AlertDialogContent></AlertDialog>
 </Dialog></>;
}
