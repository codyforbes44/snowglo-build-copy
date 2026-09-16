import {z} from 'zod';
import {worldDb} from '@/db/world';
import {currentMember,requireCapability,apiError,privateHeaders,checkMutation,readJson} from '@/lib/membership';
import {can} from '@/lib/access-policy';
import {readRoom,changeRoom} from '@/lib/room-service';
import {LifeError,changeLife,lifeView,personalSchema,emptyPersonal} from '@/lib/world-life';
import {favoritePlaces} from '@/lib/life-geometry.js';
const fail=(e:unknown)=>e instanceof LifeError?Response.json({error:e.message},{status:e.status,headers:privateHeaders}):e instanceof z.ZodError?Response.json({error:'Please check the names, dates, and options.'},{status:400,headers:privateHeaders}):apiError(e);
export async function GET(){try{const m=await currentMember(),member=can(m,'resident')?m:null,{room}=await readRoom(),row=member?await worldDb().prepare('SELECT data,revision FROM resident_life WHERE user_id=?').bind(member.id).first<{data:string;revision:number}>():null;return Response.json({world:lifeView(room,member),personal:member?{...(row?personalSchema.parse(JSON.parse(row.data)):emptyPersonal()),revision:row?.revision||0}:null},{headers:privateHeaders});}catch(e){return fail(e);}}
export async function POST(request:Request){try{checkMutation(request);const m=await requireCapability('resident'),input=z.object({op:z.enum(['personal','furnish','remove-furniture','environment','gathering','rsvp','cancel-gathering'])}).passthrough().parse(await readJson(request,50000)) as any;
 if(input.op==='personal'){
 const data=personalSchema.parse(input.data),revision=z.number().int().min(0).parse(input.revision);if(data.favorites.some(p=>!favoritePlaces.some(f=>f.id===p))||new Set(data.favorites).size!==data.favorites.length||new Set(data.outfits.map(o=>o.id)).size!==data.outfits.length)throw new LifeError('Please check your saved items.',400);
 const db=worldDb();await db.prepare('INSERT INTO resident_life(user_id,data,revision) VALUES (?,?,0) ON CONFLICT(user_id) DO NOTHING').bind(m.id,JSON.stringify(emptyPersonal())).run();const r=await db.prepare("UPDATE resident_life SET data=?,revision=revision+1 WHERE user_id=? AND revision=? AND EXISTS (SELECT 1 FROM members WHERE id=? AND revision=?)").bind(JSON.stringify(data),m.id,revision,m.id,m.revision).run();if(!r.meta.changes)throw new LifeError('Your saved items changed in another tab. Reload them before saving again.');return Response.json({personal:{...data,revision:revision+1}},{headers:privateHeaders});
 }
 const {room}=await changeRoom(m,(room,now)=>changeLife(room,m,input,now));return Response.json({world:lifeView(room,m)},{headers:privateHeaders});
 }catch(e){return fail(e);}}
