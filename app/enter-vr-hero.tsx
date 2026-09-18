'use client';
import {Glasses} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {describeWebXrState} from '@/lib/webxr-capability';

/** Primary visitor CTA — calls existing engine.enterVR(); does not replace XR spine. */
export default function EnterVrHero({
  ready,
  vr,
  vrKnown=true,
  headsetUA=false,
  embedded=false,
  inVR,
  vrStarting,
  lastError='',
  onEnter,
  onGuide,
}:{
  ready:boolean;
  vr:boolean;
  vrKnown?:boolean;
  headsetUA?:boolean;
  embedded?:boolean;
  inVR:boolean;
  vrStarting:boolean;
  lastError?:string;
  onEnter:()=>void;
  onGuide:()=>void;
}){
  if(!ready||inVR) return null;
  const copy=describeWebXrState({supported:vr,known:vrKnown,headsetUA,embedded,xr:vr||headsetUA||!vrKnown});
  const showStatus=!!lastError||!!copy.status;
  return (
    <div className="enter-vr-hero hud">
      <p className="enter-vr-kicker">HEADSET WHEN YOU WANT IT</p>
      <Button className="vr-button" disabled={vrStarting} onClick={onEnter}>
        <Glasses/>
        <span>{vrStarting?'Starting VR…':copy.label}</span>
      </Button>
      {showStatus?(
        <div className="enter-vr-status" role="status">
          <strong>{lastError?'VR did not start':copy.status}</strong>
          <p>{lastError||copy.hint}</p>
        </div>
      ):(
        <p className="enter-vr-hint">{copy.hint}</p>
      )}
      <p className="enter-vr-presence">Walk toward a glowing agent to Talk or Wave — no sign-in needed.</p>
      <button type="button" className="enter-vr-guide" onClick={onGuide}>How to explore</button>
    </div>
  );
}
