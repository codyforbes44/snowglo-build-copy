import {walkable,groundHeight} from './navigation-model';
export const INTERACTION_REACH=3.4;
export const residentScale=(height=172)=>height/177.3;
export const residentEyeHeight=(height=172)=>1.651*residentScale(height);
export const residentHipHeight=(height=172)=>.9709803462*residentScale(height);
export function seatEyeHeight(seat,height=172){return seat.y+residentEyeHeight(height)-residentHipHeight(height);}
export function isTap(pointer,event,now){return !pointer.multi&&!pointer.dragged&&now-pointer.started<650&&Math.hypot(event.clientX-pointer.startX,event.clientY-pointer.startY)<=8;}
export function seatDistance(position,seat){return Math.hypot(position.x-seat.x,position.z-seat.z);}
export function canReachSeat(position,seat,reach=INTERACTION_REACH){return seatDistance(position,seat)<=reach;}
/** @param {{x:number,z:number}|null} [fallback] */
export function standingSpot(seat,collisions=[],platforms=[],fallback=null){
 const heading=seat.exitYaw??seat.yaw,forward={x:-Math.sin(heading),z:-Math.cos(heading)},right={x:Math.cos(heading),z:-Math.sin(heading)};
 const candidates=[];
 for(const distance of [1.35,1.8,2.2])for(const side of [0,-.8,.8])candidates.push({x:seat.x+forward.x*distance+right.x*side,z:seat.z+forward.z*distance+right.z*side});
 if(fallback&&seatDistance(fallback,seat)<=5)candidates.push(fallback);
 return candidates.filter(p=>walkable(p.x,p.z,collisions)).map(p=>({...p,y:groundHeight(p.x,p.z,platforms)})).find(p=>Math.abs(p.y-seat.floor)<.7)||null;
}
export function clampSeatedYaw(yaw,seatYaw){const relative=Math.atan2(Math.sin(yaw-seatYaw),Math.cos(yaw-seatYaw));return seatYaw+Math.max(-1.3,Math.min(1.3,relative));}
