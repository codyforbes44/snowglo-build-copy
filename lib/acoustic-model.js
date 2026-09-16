const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a));return t*t*(3-2*t);};
export function roomAmount(p){if(!p)return 0;return (1-smooth(5.15,6.35,Math.abs(p.x)))*smooth(-.6,2.1,p.z)*(1-smooth(9.5,10.7,p.z));}
export function surfaceAt(p){if(roomAmount(p)>.45&&p.x>-4.5&&p.x<.5&&p.z>3&&p.z<6.6)return 'rug';if(Math.abs(p.x)<6.5&&p.z>=-5.7&&p.z<=10.5||p.x<-10.8&&p.x>-31.2&&p.z>=-23&&p.z<=-6.8||p.y>.3)return 'wood';return 'sand';}
export function soundPath(source,listener,doorOpen=false){const inside=roomAmount(listener),outside=Math.abs(roomAmount(source)-inside);let wall=0;const steps=16;for(let i=1;i<steps;i++){const x=source.x+(listener.x-source.x)*i/steps,z=source.z+(listener.z-source.z)*i/steps;if((Math.abs(x)>5.45&&Math.abs(x)<6.15&&z>1.7&&z<10.35)||(z>9.7&&z<10.35&&(Math.abs(x)>.95||!doorOpen)))wall=1;}
 return {inside,occlusion:wall? .66:outside*.28,cutoff:wall?1250:18000-outside*6500,reverb:inside*.2};}
export function stepInterval(speed){return .52/Math.max(.65,Math.min(1.65,speed/2.7));}
