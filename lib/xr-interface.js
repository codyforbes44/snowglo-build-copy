import * as T from 'three';
// A world-space interface remains usable when browser overlays are absent in immersive VR.
export function createXRInterface(scene){
 const canvas=document.createElement('canvas');canvas.width=1024;canvas.height=1024;const ctx=canvas.getContext('2d');
 const texture=new T.CanvasTexture(canvas);texture.colorSpace=T.SRGBColorSpace;
 const panel=new T.Mesh(new T.PlaneGeometry(1.15,1.15),new T.MeshBasicMaterial({map:texture,transparent:true,depthTest:false,depthWrite:false}));panel.name='Snowglo VR menu';panel.renderOrder=1000;panel.visible=false;panel.userData.interface=true;scene.add(panel);
 let buttons=[],signature='',opened=false;
 function place(position,direction){const forward=direction.clone();forward.y=0;if(forward.length()<.01)forward.set(0,0,-1);forward.normalize();panel.position.copy(position).addScaledVector(forward,1.8);panel.position.y-=.18;panel.lookAt(position.x,panel.position.y,position.z);panel.updateMatrixWorld(true);}
 function draw(state){const key=JSON.stringify(state);if(key===signature)return;signature=key;ctx.clearRect(0,0,1024,1024);ctx.fillStyle='#15363bf5';ctx.fillRect(0,0,1024,1024);ctx.strokeStyle='#a1c6b7';ctx.lineWidth=3;ctx.strokeRect(2,2,1020,1020);ctx.textAlign='left';ctx.fillStyle='#bedec5';ctx.font='26px sans-serif';ctx.fillText('SNOWGLO · COMFORT & MOVEMENT',42,58);ctx.fillStyle='#f0f6eb';ctx.font='42px sans-serif';ctx.fillText((state.title||'Make yourself comfortable').slice(0,42),42,124);ctx.font='29px sans-serif';ctx.fillStyle='#c6dccc';
  const words=(state.message||'Point at a button and press the trigger.').split(' ');let line='',y=175;for(const word of words){if((line+word).length>53){ctx.fillText(line,42,y);y+=39;line='';}line+=word+' ';}ctx.fillText(line,42,y);
  buttons=[{id:state.primary||'resume',label:state.primaryLabel||'Continue exploring',x:42,y:300,w:940,h:94}];
  const choices=state.customChoices?state.choices:state.contextual?[...(state.secondary||[]).map(s=>[s.id,s.label]),['comfort','Comfort & movement'],['resume','Close menu']]:[['movement',state.movement==='teleport'?'Movement: teleport':'Movement: smooth'],['turn',state.turn==='snap'?'Turning: snap':'Turning: smooth'],['height','Calibrate eye height'],['reach','Seat reach: '+state.reach.toFixed(1)+' m'],['posture',state.seatedPlay?'VR posture: seated':'VR posture: standing'],['social','People & voice'],['audio','Sound & vibration'],['island','My island'],['resume','Close menu'],['exit','Exit VR']];
  choices.forEach(([id,label],i)=>buttons.push({id,label,x:42+(i%2)*480,y:412+Math.floor(i/2)*98,w:460,h:82}));
  for(const button of buttons){ctx.fillStyle=button.id===state.primary?'#d3e9ce':'#2b5054';ctx.fillRect(button.x,button.y,button.w,button.h);ctx.fillStyle=button.id===state.primary?'#244b3b':'#edf5ec';ctx.font='28px sans-serif';ctx.textAlign='center';ctx.fillText(button.label,button.x+button.w/2,button.y+52);}
  ctx.fillStyle='#b7d1c2';ctx.font='25px sans-serif';ctx.fillText('Squeeze a controller grip to reopen or reposition this menu.',512,953);texture.needsUpdate=true;
 }
 return {panel,get open(){return opened;},show(position,direction){opened=true;panel.visible=true;place(position,direction);},hide(){opened=false;panel.visible=false;},draw,pick(raycaster){if(!panel.visible)return null;const hit=raycaster.intersectObject(panel)[0];if(!hit?.uv)return null;const x=hit.uv.x*1024,y=(1-hit.uv.y)*1024;return buttons.find(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)?.id||'panel';},dispose(){panel.removeFromParent();panel.geometry.dispose();panel.material.dispose();texture.dispose();}};
}
