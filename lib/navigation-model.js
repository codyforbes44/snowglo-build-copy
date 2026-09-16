// Shared spatial rules used by desktop, touch, and headset navigation.
export const houseObstacles = [
 [-6.15,-5.45,1.7,10.35],[5.45,6.15,1.7,10.35],
 [-6.15,-.95,9.7,10.35],[.95,6.15,9.7,10.35],
 [-4.6,.65,6.2,7.95],[-4.35,-2.85,4.5,6.35],
 [1.95,5.25,4.75,6.25],[1.55,5.65,8,9.65],[-2.8,-.4,3.35,5.65],
 [-4.65,-3, -3.7,-1.15],[3,4.65,-3.7,-1.15],
 ];
export function islandRadius(x,z){return Math.sqrt((x/47)**2+((z-36)/56)**2);}
export function walkable(x,z,extras=[]){
 const onPier=(x>=-31.15&&x<=-28.85&&z>=-23&&z<=-7)||(x>=-31.2&&x<=-10.8&&z>=-9.2&&z<=-6.8);
 if(!onPier&&(islandRadius(x,z)>.91||z< -12||z>78))return false;
 return ![...houseObstacles,...extras].some(([a,b,c,d])=>x>a&&x<b&&z>c&&z<d);
}
export function groundHeight(x,z,platforms=[]){
 if(x>=-31.2&&x<=-28.8&&z>=-23.2&&z<=-6.8)return .42;
 if(x>=-31.2&&x<=-10.8&&z>=-9.2&&z<=-6.8)return .42;
 if(Math.abs(x)<6.5&&z>=-4.5&&z<=10.5)return .62;
 if(Math.abs(x)<2.6&&z>=-5.7&&z< -4.5)return Math.max(.05,(-z<5.2)?.3:.15);
 for(const [cx,cz,h,r] of platforms)if(Math.abs(x-cx)<r&&Math.abs(z-cz)<r)return h;
 return 0;
}
export function slideMove(position,dx,dz,extras=[]){
 let {x,z}=position;
 if(walkable(x+dx,z+dz,extras)){x+=dx;z+=dz;}
 else {if(walkable(x+dx,z,extras))x+=dx;if(walkable(x,z+dz,extras))z+=dz;}
 return {x,z};
}
