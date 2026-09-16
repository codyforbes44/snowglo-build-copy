export const furnishingSpots=Array.from({length:8},(_,i)=>({id:String(i),x:i%2?9:-9,z:[14,20,34,44][Math.floor(i/2)],name:['Palm walk','Commons south','Commons north','Garden walk'][Math.floor(i/2)]+(i%2?' · east':' · west')}));
export const furnitureColors={linen:'#dcd6c7',ocean:'#446b64',clay:'#ac7157'};
export function furnitureGeometry(f){const p=furnishingSpots[Number(f.spot)];if(!p)return null;return {...p,id:f.id,label:f.name,y:.64,floor:0,yaw:0,exitYaw:0,kind:'seat',bounds:[p.x-.95,p.x+.95,p.z-.6,p.z+.6]};}
export const favoritePlaces=[{id:'house',name:'Beach House'},{id:'interior',name:'Inside the house'},{id:'deck',name:'Ocean Deck'},{id:'commons',name:'The Commons'},{id:'shore',name:'Waterfront'},...Array.from({length:8},(_,i)=>({id:'plot-'+i,name:'Community plot '+(i+1)}))];
