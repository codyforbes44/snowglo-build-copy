'use client';
import {Armchair,DoorOpen,Lightbulb,Coffee,Archive,Footprints,X,LoaderCircle} from 'lucide-react';
import {Button} from '@/components/ui/button';

export type ObjectInteraction={id:string;kind:string;label:string;seated:boolean;distance:number;canSit:boolean;canAct:boolean;action:string;actionLabel:string;state:string;reason:string|null;busy:boolean;approaching:boolean;canApproach:boolean;guidance:string;secondary:{action:string;label:string}|null};
export default function ObjectActions({value,activity,onAct,onApproach,onCancel,onDismiss,onStand,canStand}:{value:ObjectInteraction;activity:string|null;onAct:(action?:string)=>void;onApproach:()=>void;onCancel:()=>void;onDismiss:()=>void;onStand:()=>void;canStand:boolean}){
 const Icon=({door:DoorOpen,lamp:Lightbulb,drawer:Archive,cup:Coffee} as Record<string,typeof Armchair>)[value.kind]||Armchair;
 return <section className="object-interaction hud" aria-label={value.label+' actions'} aria-busy={value.busy}>
  <div><Icon/><span className="eyebrow">{value.state}</span>{!value.seated&&<Button variant="ghost" size="icon" aria-label="Dismiss object actions" onClick={onDismiss}><X/></Button>}</div>
  <h2>{value.label}</h2>
  <p className="object-status" role="status">{activity||value.reason||value.guidance}</p>
  {value.canApproach&&!value.busy&&<p className="object-guidance"><Footprints size={17}/>{value.guidance}</p>}
  {value.approaching?<Button className="object-action" onClick={onCancel}>Stop here</Button>:<Button className="object-action" onClick={()=>value.canApproach?onApproach():onAct()} disabled={value.busy||(!value.canAct&&!value.canApproach)}>{value.busy?<LoaderCircle className="spin"/>:value.canApproach?<Footprints/>:<Icon/>}{activity||(value.canApproach?'Move closer':value.actionLabel)}</Button>}
  {value.secondary&&<Button variant="outline" className="object-secondary" disabled={value.busy} onClick={()=>onAct(value.secondary!.action)}><Armchair/>{value.secondary.label}</Button>}
  {canStand&&!value.seated&&<Button variant="outline" className="object-secondary" disabled={value.busy} onClick={onStand}>Stand up</Button>}
  <small>{value.busy?'Your action is in progress':value.canApproach?`${value.distance.toFixed(1)} m away · You choose when to approach`:value.seated?'E or movement keys to stand':'Tap to choose · E to use · Esc to dismiss'}</small>
 </section>;
}
