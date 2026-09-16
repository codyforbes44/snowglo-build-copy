import {z} from 'zod';
import {residentSchema} from './resident-data';
import {can,type Member} from './access-policy';
import {furnishingSpots,furnitureGeometry,favoritePlaces} from './life-geometry.js';
import type {Room} from './shared-room';
export class LifeError extends Error{constructor(message:string,public status=409){super(message);}}
export const personalSchema=z.object({outfits:z.array(z.object({id:z.string().uuid(),name:z.string().trim().min(2).max(32),appearance:residentSchema})).max(12),favorites:z.array(z.string()).max(13)});
export const emptyPersonal=()=>({outfits:[],favorites:[]});
export const furnitureSchema=z.object({id:z.string().uuid(),spot:z.enum(['0','1','2','3','4','5','6','7']),name:z.string().trim().min(2).max(40),kind:z.enum(['bench','armchair']),color:z.enum(['linen','ocean','clay']),builders:z.boolean().default(false)});
export type Furniture=z.infer<typeof furnitureSchema>&{owner:string;ownerName:string};
export type Gathering={id:string;title:string;place:string;start:number;capacity:number;owner:string;hostName:string;guests:string[];cancelled:boolean};
export type WorldLife={revision:number;furniture:Furniture[];gatherings:Gathering[];environment:{time:string;changedBy:string};commands:string[]};
export function lifeOf(room:Room):WorldLife{return room.life||(room.life={revision:0,furniture:[],gatherings:[],environment:{time:'day',changedBy:''},commands:[]});}
export function mayEdit(member:Member,f:Furniture){return can(member,'resident')&&(member.id===f.owner||can(member,'admin')||f.builders&&can(member,'create'));}
export function changeLife(room:Room,member:Member,input:any,now:number){
 const life=lifeOf(room);if(!can(member,'resident'))throw new LifeError('Active resident access is required.',403);const command=z.string().uuid().parse(input.commandId),key=member.id+':'+command;if(life.commands.includes(key))return;if(input.revision!==life.revision)throw new LifeError('The island changed. Review the latest version and try again.');
 if(input.op==='furnish'||input.op==='remove-furniture'){
  const id=z.string().uuid().parse(input.id||input.furniture?.id),old=life.furniture.find(f=>f.id===id);if(old&&!mayEdit(member,old))throw new LifeError('Only the owner, an allowed builder, or an admin can edit this furniture.',403);if(!old&&input.op==='remove-furniture')throw new LifeError('This furniture has already been removed.',404);
  if(old&&(room.objects[id]?.holder||(room.objects[id]?.until||0)>now||Object.values(room.members).some(p=>p.seat===id)))throw new LifeError('Someone is sitting here. Wait until the seat is empty.');
  const f=input.op==='furnish'?furnitureSchema.parse(input.furniture):null;
  if(f){if(old&&member.id!==old.owner&&!can(member,'admin')&&f.builders!==old.builders)throw new LifeError('Only the owner or an admin can change editing access.',403);if(!old&&life.furniture.filter(f=>f.owner===member.id).length>=2)throw new LifeError('You can own two furnishings. Move or remove one first.');if(life.furniture.some(v=>v.id!==id&&v.spot===f.spot))throw new LifeError('Someone has furnished this spot. Choose another.');const p=furnishingSpots[Number(f.spot)];if(Object.values(room.members).some(m=>Math.hypot(m.pose.x-p.x,m.pose.z-p.z)<1.4))throw new LifeError('Someone is standing in this spot. Wait until it is clear.');}
  life.furniture=life.furniture.filter(f=>f.id!==id);if(f)life.furniture.push({...f,owner:old?.owner||member.id,ownerName:old?.ownerName||member.name});else delete room.objects[id];
 }else if(input.op==='environment'){
  if(!can(member,'admin')&&!(room.host===member.id&&room.members[member.id]&&now-room.members[member.id].seen<45000))throw new LifeError('Join as the live room host, or ask an admin to change shared lighting.',403);life.environment={time:z.enum(['day','sunset','blue']).parse(input.time),changedBy:member.name};
 }else if(input.op==='gathering'){
  const g=z.object({id:z.string().uuid(),title:z.string().trim().min(2).max(60),place:z.string(),start:z.number().int().min(now-60000).max(now+90*86400000),capacity:z.number().int().min(4).max(8)}).parse(input.gathering);if(!favoritePlaces.some(p=>p.id===g.place))throw new LifeError('Choose an island place.',400);if(life.gatherings.some(v=>v.id===g.id))throw new LifeError('This gathering already exists.');if(life.gatherings.filter(g=>!g.cancelled&&g.start+7200000>now).length>=20||life.gatherings.filter(g=>g.owner===member.id&&!g.cancelled&&g.start+7200000>now).length>=3)throw new LifeError('There are enough upcoming gatherings for now.');life.gatherings.push({...g,owner:member.id,hostName:member.name,guests:[member.id],cancelled:false});
 }else if(input.op==='rsvp'||input.op==='cancel-gathering'){
  const g=life.gatherings.find(g=>g.id===input.id);if(!g)throw new LifeError('This gathering is no longer listed.',404);if(input.op==='cancel-gathering'){if(g.owner!==member.id&&!can(member,'admin'))throw new LifeError('Only the organizer or an admin can cancel.',403);g.cancelled=true;}else{input.going=z.boolean().parse(input.going);if(g.cancelled||g.start+7200000<now)throw new LifeError('This gathering has ended.');if(member.id===g.owner&&!input.going)throw new LifeError('As organizer, cancel the gathering instead.');if(input.going&&!g.guests.includes(member.id)&&g.guests.length>=g.capacity)throw new LifeError('This gathering is full.');g.guests=g.guests.filter(id=>id!==member.id);if(input.going)g.guests.push(member.id);}
 }else throw new LifeError('Unknown island action.',400);
 life.gatherings=life.gatherings.filter(g=>g.start+7*86400000>now).slice(-40);life.revision++;life.commands.push(key);life.commands=life.commands.slice(-100);
}
export function lifeView(room:Room,member:Member|null){const life=lifeOf(room);return {revision:life.revision,furniture:life.furniture.map(f=>({...f,canEdit:!!member&&mayEdit(member,f),canManage:!!member&&(member.id===f.owner||can(member,'admin'))})),environment:life.environment,canEnvironment:!!member&&(can(member,'admin')||room.host===member.id&&!!room.members[member.id]&&Date.now()-room.members[member.id].seen<45000),gatherings:life.gatherings.filter(g=>g.start+7200000>Date.now()).map(({guests,...g})=>({...g,count:guests.length,going:!!member&&guests.includes(member.id),canManage:!!member&&(member.id===g.owner||can(member,'admin'))}))};}
