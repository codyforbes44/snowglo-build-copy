import {walkable,groundHeight} from './navigation-model';
// Keep a small body clearance around destinations and never target furniture, water or roofs.
export function teleportDestination(hit,origin,collisions,platforms){
 if(!hit?.point||!hit.normal||hit.normal.y<.75||![hit.point.x,hit.point.y,hit.point.z,hit.normal.y,origin?.x,origin?.z].every(Number.isFinite))return null;
 const {x,z}=hit.point,y=groundHeight(x,z,platforms),distance=Math.hypot(x-origin.x,z-origin.z);
 if(distance<.45||distance>12||Math.abs(hit.point.y-y)>.18)return null;
 for(const [dx,dz] of [[0,0],[.22,0],[-.22,0],[0,.22],[0,-.22]])if(!walkable(x+dx,z+dz,collisions))return null;
 return {x,y,z,distance};
}
export function clearTeleportPath(origin,destination,blockedAt){
 const length=Math.hypot(destination.x-origin.x,destination.z-origin.z),steps=Math.max(1,Math.ceil(length/.18));
 for(let i=1;i<=steps;i++){const t=i/steps;if(blockedAt(origin.x+(destination.x-origin.x)*t,origin.z+(destination.z-origin.z)*t))return false;}
 return true;
}
