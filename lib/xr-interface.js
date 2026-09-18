import * as T from 'three';
// World-space VR menu. Panel meters stay 1.15 so existing controller-ray tests keep their UV math.
export const XR_MENU_PANEL_M=1.15;
export const XR_MENU_DISTANCE_M=1.62;
export const XR_PRIMARY_HIT={x:42,y:300,w:940,h:110};
export const XR_CHOICE_HIT={w:460,h:92,row:98};
export const XR_CLOSE_HIT={x:880,y:16,w:128,h:128};
// A world-space interface remains usable when browser overlays are absent in immersive VR.
export function createXRInterface(scene){
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1024;const ctx=canvas.getContext('2d');
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
 const panel=new T.Mesh(new T.PlaneGeometry(XR_MENU_PANEL_M,XR_MENU_PANEL_M),new T.MeshBasicMaterial({map:texture,transparent:true,depthTest:false,depthWrite:false}));panel.name='Snowglo VR menu';panel.renderOrder=1000;panel.visible=false;panel.userData.interface=true;scene.add(panel);
 let buttons=[],signature='',opened=false;
 function place(position,direction){const forward=direction.clone();forward.y=0;if(forward.length()<.01)forward.set(0,0,-1);forward.normalize();panel.position.copy(position).addScaledVector(forward,XR_MENU_DISTANCE_M);panel.position.y-=.18;panel.lookAt(position.x,panel.position.y,position.z);panel.updateMatrixWorld(true);}
 function draw(state){const key=JSON.stringify(state);if(key===signature)return;signature=key;const meet=state.theme==='void';ctx.clearRect(0,0,1024,1024);ctx.fillStyle=meet?'#0b0d14f5':'#15363bf5';ctx.fillRect(0,0,1024,1024);ctx.strokeStyle=meet?'#22d3ee':'#a1c6b7';ctx.lineWidth=3;ctx.strokeRect(2,2,1020,1020);ctx.textAlign='left';ctx.fillStyle=meet?'#22d3ee':'#bedec5';ctx.font='26px sans-serif';ctx.fillText((state.eyebrow||(meet?'XSPACES · MEET AN AGENT':'XSPACES · COMFORT & MOVEMENT')).slice(0,42),42,58);ctx.fillStyle='#f0f6eb';ctx.font='42px sans-serif';ctx.fillText((state.title||'Make yourself comfortable').slice(0,42),42,124);ctx.font='29px sans-serif';ctx.fillStyle=meet?'#cbd5e1':'#c6dccc';
  const words=(state.message||'Point at a button and press the trigger.').split(' ');let line='',y=175;for(const word of words){if((line+word).length>53){ctx.fillText(line,42,y);y+=39;line='';}line+=word+' ';}ctx.fillText(line,42,y);
  buttons=[{id:state.primary||'resume',label:state.primaryLabel||'Continue exploring',x:XR_PRIMARY_HIT.x,y:XR_PRIMARY_HIT.y,w:XR_PRIMARY_HIT.w,h:XR_PRIMARY_HIT.h}];
  const choices=state.customChoices?state.choices:state.contextual?[...(state.secondary||[]).map(s=>[s.id,s.label]),['comfort','Comfort & movement'],['resume','Close menu']]:[['movement',state.movement==='teleport'?'Movement: teleport':'Movement: smooth'],['turn',state.turn==='snap'?'Turning: snap':'Turning: smooth'],['height','Calibrate eye height'],['reach','Seat reach: '+state.reach.toFixed(1)+' m'],['posture',state.seatedPlay?'VR posture: seated':'VR posture: standing'],['social','People & voice'],['audio','Sound & vibration'],['island','My island'],['resume','Close menu'],['exit','Exit VR']];
  choices.forEach(([id,label],i)=>buttons.push({id,label,x:42+(i%2)*480,y:412+Math.floor(i/2)*XR_CHOICE_HIT.row,w:XR_CHOICE_HIT.w,h:XR_CHOICE_HIT.h}));
  buttons.push({id:state.closeAction||'resume',label:'×',x:XR_CLOSE_HIT.x,y:XR_CLOSE_HIT.y,w:XR_CLOSE_HIT.w,h:XR_CLOSE_HIT.h,glyph:'x'});
  for(const button of buttons){
   if(button.glyph==='x'){
    ctx.fillStyle=meet?'#1e1b4b':'#2b5054';ctx.fillRect(button.x,button.y,button.w,button.h);
    ctx.strokeStyle=meet?'#22d3ee':'#a1c6b7';ctx.lineWidth=4;ctx.strokeRect(button.x+2,button.y+2,button.w-4,button.h-4);
    ctx.strokeStyle='#e2e8f0';ctx.lineWidth=12;ctx.lineCap='round';ctx.beginPath();
    ctx.moveTo(button.x+36,button.y+36);ctx.lineTo(button.x+button.w-36,button.y+button.h-36);
    ctx.moveTo(button.x+button.w-36,button.y+36);ctx.lineTo(button.x+36,button.y+button.h-36);ctx.stroke();
    continue;
   }
   ctx.fillStyle=button.id===state.primary?(meet?'#22d3ee':'#d3e9ce'):(meet?'#1e1b4b':'#2b5054');ctx.fillRect(button.x,button.y,button.w,button.h);ctx.fillStyle=button.id===state.primary?(meet?'#05060a':'#244b3b'):'#edf5ec';ctx.font=button.h>=110?'32px sans-serif':'30px sans-serif';ctx.textAlign='center';ctx.fillText(button.label,button.x+button.w/2,button.y+Math.round(button.h*0.62));
  }
  ctx.fillStyle=meet?'#94a3b8':'#b7d1c2';ctx.font='25px sans-serif';ctx.textAlign='center';ctx.fillText('Squeeze a controller grip to reopen or reposition this menu.',512,953);texture.needsUpdate=true;
 }
 return {panel,get open(){return opened;},show(position,direction){opened=true;panel.visible=true;place(position,direction);},hide(){opened=false;panel.visible=false;},draw,pick(raycaster){if(!panel.visible)return null;const hit=raycaster.intersectObject(panel)[0];if(!hit?.uv)return null;const x=hit.uv.x*1024,y=(1-hit.uv.y)*1024;const hits=buttons.filter(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);return hits.at(-1)?.id||'panel';},dispose(){panel.removeFromParent();panel.geometry.dispose();panel.material.dispose();texture.dispose();}};
}
