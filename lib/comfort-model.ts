export type ComfortPreferences={movement:'smooth'|'teleport';xrMovement:'smooth'|'teleport';turn:'snap'|'smooth';turnAngle:30|45;eyeHeight:number;reach:number;seatedPlay:boolean;showBody:boolean;objectSounds:boolean;haptics:boolean;effectsVolume:number;vignette:boolean;reducedMotion:boolean;quality:'auto'|'performance'|'balanced'|'high';speed:number};
export type PerformanceStatus={quality:string;automatic:boolean;fps:number;target:number;assets?:string};
export const defaultComfort:ComfortPreferences={movement:'smooth',xrMovement:'teleport',turn:'snap',turnAngle:30,eyeHeight:0,reach:3.4,seatedPlay:false,showBody:true,objectSounds:true,haptics:true,effectsVolume:40,vignette:true,reducedMotion:false,quality:'auto',speed:2.7};
export const comfortStorageKey='snowglo.comfort.v1';
export function sanitizeComfort(value:unknown):ComfortPreferences{
 const p=(value&&typeof value==='object'?value:{}) as Partial<ComfortPreferences>,finite=(v:unknown,min:number,max:number,fallback:number)=>typeof v==='number'&&Number.isFinite(v)?Math.max(min,Math.min(max,v)):fallback;
 return {movement:p.movement==='teleport'?'teleport':'smooth',xrMovement:p.xrMovement==='smooth'?'smooth':'teleport',turn:p.turn==='smooth'?'smooth':'snap',turnAngle:p.turnAngle===45?45:30,eyeHeight:p.eyeHeight===0||p.eyeHeight===undefined?0:finite(p.eyeHeight,80,200,0),reach:finite(p.reach,1.5,4,3.4),seatedPlay:p.seatedPlay===true,showBody:p.showBody!==false,objectSounds:p.objectSounds!==false,haptics:p.haptics!==false,effectsVolume:finite(p.effectsVolume,0,100,40),vignette:p.vignette!==false,reducedMotion:p.reducedMotion===true,quality:['auto','performance','balanced','high'].includes(p.quality||'')?p.quality!: 'auto',speed:finite(p.speed,1,4,2.7)};
}
export function readComfort(storage:Pick<Storage,'getItem'>|null,reduced=false){try{const saved=storage?.getItem(comfortStorageKey);return saved?sanitizeComfort(JSON.parse(saved)):{...defaultComfort,reducedMotion:reduced};}catch{return {...defaultComfort,reducedMotion:reduced};}}
export function writeComfort(storage:Pick<Storage,'setItem'>|null,value:ComfortPreferences){try{storage?.setItem(comfortStorageKey,JSON.stringify(sanitizeComfort(value)));return !!storage;}catch{return false;}}
// Sample whole frame intervals, including missed frames. Use hysteresis to avoid oscillation.
export function createQualityGovernor(){
 let previous=0,sum=0,count=0,slow=0,windowStart=0,cooldown=0,stable=0;
 return {reset(){previous=0;sum=0;count=0;slow=0;windowStart=0;cooldown=0;stable=0;},sample(now:number,target:number,level:number,active=true){
  if(!active||!Number.isFinite(now)){previous=0;sum=0;count=0;slow=0;windowStart=0;stable=0;return null;}
  if(!previous){previous=now;windowStart=now;return null;}const ms=now-previous;previous=now;
  if(ms<=0||ms>250){sum=0;count=0;slow=0;windowStart=now;stable=0;return null;}
  sum+=ms;count++;if(ms>1000/target*1.35)slow++;
  if(now-windowStart<2500||count<30)return null;
  const mean=sum/count,fps=Math.round(1000/mean),over=slow/count;sum=0;count=0;slow=0;windowStart=now;let next=level;
  if(mean>1000/target*1.18||over>.2){stable=0;if(now>=cooldown&&level>0){next=level-1;cooldown=now+7000;}}
  else if(mean<=1000/target*1.04){stable+=2500;if(stable>=25000&&now>=cooldown&&level<2){next=level+1;stable=0;cooldown=now+12000;}}
  else stable=0;
  return {level:next,fps,target};
 }};
}
