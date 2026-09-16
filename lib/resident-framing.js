// Fit a resident to the actual preview size, including tall bodies and narrow screens.
export function residentFraming(view,height,aspect,fov=33){
 const scale=height/177.3;
 const bounds=view==='face'?{height:.35,width:.29,y:1.645}:view==='upper'?{height:.85,width:.82,y:1.38}:{height:1.84,width:1.03,y:.89};
 const halfFov=Math.tan(fov*Math.PI/360),distance=Math.max(bounds.height*scale/(2*halfFov),bounds.width*scale/(2*halfFov*Math.max(.15,aspect)))*1.13;
 return {target:[0,bounds.y*scale,.04],position:[0,bounds.y*scale,.04+distance]};
}
