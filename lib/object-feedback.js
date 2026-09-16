import {soundPath} from './acoustic-model.js';
// Feedback is best effort: missing audio or vibration never blocks an interaction.
export function pulseController(source, enabled=true, strength=.25, duration=45) {
 if(!enabled)return false;
 const actuator=source?.gamepad?.hapticActuators?.[0]||source?.gamepad?.vibrationActuator;
 try {
  const result=actuator?.pulse?actuator.pulse(strength,duration):actuator?.playEffect?.('dual-rumble',{duration,startDelay:0,strongMagnitude:strength,weakMagnitude:strength*.7});
  result?.catch?.(()=>{});return !!result;
 } catch {return false;}
}

export function createObjectAudio() {
 let context=null,master=null,room=null,wet=null,enabled=true,volume=.4,disposed=false;
 const nodes=new Set();
 function unlock(){
  if(!enabled||disposed)return;
  try {if(!context){const Audio=globalThis.AudioContext||globalThis.webkitAudioContext;if(!Audio)return;context=new Audio();master=context.createGain();master.gain.value=volume;master.connect(context.destination);room=context.createConvolver();const ir=context.createBuffer(2,Math.floor(context.sampleRate*.65),context.sampleRate);for(let c=0;c<2;c++){const d=ir.getChannelData(c);for(let i=0;i<d.length;i++)d[i]=(Math.random()*2-1)*Math.exp(-i/context.sampleRate*9)*.15;}room.buffer=ir;wet=context.createGain();wet.gain.value=0;room.connect(wet).connect(master);}context.resume()?.catch(()=>{});}catch{}
 }
 function play(kind,position,listener,direction,doorOpen=false){
  if(!enabled||disposed)return;unlock();if(!context||context.state!=='running')return;
  try {
   const now=context.currentTime,profile=kind==='door'?[.65,180,.08]:kind==='drawer'?[.42,540,.065]:kind==='fabric'?[.23,750,.075]:kind==='ceramic'?[.19,1800,.14]:[.045,1400,.09];
   const [duration,freq,loudness]=profile,path=listener?soundPath(position,listener,doorOpen):{cutoff:18000,occlusion:0,reverb:0};wet.gain.value=path.reverb;const gain=context.createGain(),filter=context.createBiquadFilter(),panner=context.createPanner();
   panner.panningModel='HRTF';panner.distanceModel='inverse';panner.refDistance=1;panner.maxDistance=16;panner.rolloffFactor=.7;
   panner.positionX.value=position.x;panner.positionY.value=position.y;panner.positionZ.value=position.z;
   if(listener){const l=context.listener;l.positionX.value=listener.x;l.positionY.value=listener.y;l.positionZ.value=listener.z;if(direction){l.forwardX.value=direction.x;l.forwardY.value=direction.y;l.forwardZ.value=direction.z;l.upX.value=0;l.upY.value=1;l.upZ.value=0;}}
   filter.type=kind==='ceramic'?'bandpass':'lowpass';filter.frequency.setValueAtTime(Math.min(freq,path.cutoff),now);filter.Q.value=kind==='ceramic'?6:.6;
   gain.gain.setValueAtTime(.0001,now);gain.gain.exponentialRampToValueAtTime(loudness*(1-path.occlusion),now+.012);gain.gain.exponentialRampToValueAtTime(.0001,now+duration);
   const buffer=context.createBuffer(1,Math.ceil(context.sampleRate*duration),context.sampleRate),data=buffer.getChannelData(0);
   for(let i=0;i<data.length;i++){const t=i/context.sampleRate;data[i]=kind==='ceramic'?Math.sin(t*freq*Math.PI*2)*.6+Math.sin(t*freq*1.43*Math.PI*2)*.3:(Math.random()*2-1)*(kind==='door'?.55+.45*Math.sin(t*34):1);}
   const source=context.createBufferSource();source.buffer=buffer;source.connect(filter).connect(gain).connect(panner).connect(master);panner.connect(room);nodes.add(source);
   source.onended=()=>{nodes.delete(source);source.disconnect();filter.disconnect();gain.disconnect();panner.disconnect();};source.start(now);
  }catch{}
 }
 return {unlock,play,set(enabledValue,volumeValue=.4){enabled=!!enabledValue;volume=Math.max(0,Math.min(1,volumeValue));if(master)master.gain.value=enabled?volume:0;},dispose(){disposed=true;for(const n of nodes)try{n.stop();}catch{}nodes.clear();context?.close()?.catch(()=>{});}};
}
