'use client';
import {Glasses} from 'lucide-react';
import {Button} from '@/components/ui/button';

/** Primary visitor CTA — calls existing engine.enterVR(); does not replace XR spine. */
export default function EnterVrHero({
  ready,
  vr,
  inVR,
  vrStarting,
  onEnter,
  onGuide,
}:{
  ready:boolean;
  vr:boolean;
  inVR:boolean;
  vrStarting:boolean;
  onEnter:()=>void;
  onGuide:()=>void;
}){
  if(!ready||inVR) return null;
  return (
    <div className="enter-vr-hero hud">
      <span className="eyebrow">TIDEHAVEN · VOID NIGHT</span>
      <h2>Step into the island.</h2>
      <p>Calm presence first. Talk to residents. Feel how we grew — then explore.</p>
      <Button className="vr-button" disabled={vrStarting} onClick={()=>vr?onEnter():onGuide()}>
        <Glasses/>
        <span>{vrStarting?'Starting VR…':vr?'Enter VR':'VR guide'}</span>
      </Button>
    </div>
  );
}
