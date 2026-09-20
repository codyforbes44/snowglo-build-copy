import {z} from 'zod';
import {worldDb} from '@/db/world';
import {apiError,privateHeaders,checkMutation,readJson} from '@/lib/membership';
import {roomMember,readRoom,socialPreferences,changeRoom,roomCreations} from '@/lib/room-service';
import {ROOM_LIMIT,LEASE_MS,RoomError,reapRoom,joinRoom,requireSession,heartbeat,objectCommand,moderate,releaseObjects,roomView,seatsFor,peerAllowed,preferenceSchema,poseSchema,safeRoomKey} from '@/lib/shared-room';
import {residentSchema} from '@/lib/resident-data';
const signalSchema=z.discriminatedUnion('type',[z.object({type:z.enum(['offer','answer']),sdp:z.string().max(16000)}),z.object({type:z.literal('restart')})]);
const inputSchema=z.object({op:z.enum(['join','heartbeat','object','leave','release','preferences','host','signal']),session:z.string().uuid(),commandId:z.string().uuid().optional(),id:z.string().max(128).optional(),action:z.string().max(24).optional(),revision:z.number().int().min(0).optional(),sequence:z.number().int().min(0).optional(),target:z.string().max(128).optional(),targetSession:z.string().uuid().optional(),value:z.boolean().optional(),hand:z.enum(['left','right']).optional(),coaster:z.string().max(128).optional(),appearance:residentSchema.optional(),pose:poseSchema.optional(),voice:z.boolean().optional(),away:z.boolean().optional(),takeover:z.boolean().optional(),preferences:preferenceSchema.strict().optional(),signal:signalSchema.optional(),ack:z.array(z.string().uuid()).max(100).optional()});
function failure(e:unknown){if(e instanceof RoomError)return Response.json({error:e.message},{status:e.status,headers:privateHeaders});if(e instanceof z.ZodError)return Response.json({error:'Please check the room request.'},{status:400,headers:privateHeaders});return apiError(e);}
export async function GET(){try{const member=await roomMember(),{room}=await readRoom();return Response.json({count:Object.values(room.members).filter(p=>Date.now()-p.seen<LEASE_MS).length,limit:ROOM_LIMIT,locked:room.locked,preferences:await socialPreferences(member.id)},{headers:privateHeaders});}catch(e){return failure(e);}}
export async function POST(request:Request){try{
 checkMutation(request);const member=await roomMember(),input=inputSchema.parse(await readJson(request,24000)),prefs=input.op==='preferences'?preferenceSchema.parse(input.preferences):await socialPreferences(member.id),creations=await roomCreations();
 if(input.op==='signal'){
  const {room}=await readRoom(),p=requireSession(room,member,input.session),to=safeRoomKey(input.target)?room.members[input.target]:undefined;if(Date.now()-p.seen>LEASE_MS||!to||to.peerSession!==input.targetSession||Date.now()-to.seen>LEASE_MS||!peerAllowed(p,to))throw new RoomError('This voice connection is no longer available.',403);const signal=signalSchema.parse(input.signal);if(!input.commandId)throw new RoomError('Missing signal ID.',400);
  const queued=await worldDb().prepare('SELECT count(*) AS n FROM room_signals WHERE sender=? AND created_at>?').bind(p.id,Date.now()-10000).first<{n:number}>();if((queued?.n||0)>=40)throw new RoomError('Voice is connecting. Please wait a moment.',429);
  await worldDb().prepare('INSERT INTO room_signals(id,sender,recipient,session,payload,created_at) VALUES (?,?,?,?,?,?) ON CONFLICT(id) DO NOTHING').bind(input.commandId,p.id,to.id,to.session,JSON.stringify({from:p.id,fromSession:p.peerSession,signal}),Date.now()).run();return Response.json({ok:true},{headers:privateHeaders});
 }
 const {room,revision}=await changeRoom(member,(room,now)=>{
  const seats=seatsFor(creations,room.life?.furniture||[]);reapRoom(room,now);if(input.op==='join'){joinRoom(room,member,input.session,input.appearance,prefs,now,input.takeover);return;}
  const p=requireSession(room,member,input.session);p.role=member.role;
  if(input.op==='heartbeat'){if(input.sequence===undefined)throw new RoomError('Missing sequence.',400);heartbeat(room,p,input,now,seats);}
  if(input.op==='object'){if(!input.commandId||input.revision===undefined)throw new RoomError('Missing object revision.',400);if(input.pose)heartbeat(room,p,{...input,sequence:p.sequence+1},now,seats);objectCommand(room,p,input,now,seats);p.seen=now;}
  if(input.op==='release')releaseObjects(room,p.id);
  if(input.op==='leave'){releaseObjects(room,p.id);delete room.members[p.id];reapRoom(room,now);}
  if(input.op==='preferences'){p.blocked=prefs.blocked.map(p=>p.id);p.space=prefs.space;}
  if(input.op==='host')moderate(room,member,input,now);
 },input.op==='preferences'?prefs:undefined);
 if(input.op==='leave')return Response.json({ok:true},{headers:privateHeaders});
 const me=requireSession(room,member,input.session),db=worldDb();
 if(input.ack?.length)await db.prepare(`DELETE FROM room_signals WHERE recipient=? AND session=? AND id IN (${input.ack.map(()=>'?').join(',')})`).bind(member.id,input.session,...input.ack).run();
 const signals=(await db.prepare('SELECT id,payload FROM room_signals WHERE recipient=? AND session=? AND created_at>? ORDER BY created_at LIMIT 100').bind(member.id,input.session,Date.now()-60000).all<{id:string;payload:string}>()).results.map(r=>({id:r.id,...JSON.parse(r.payload)})).filter(r=>room.members[r.from]?.peerSession===r.fromSession&&peerAllowed(me,room.members[r.from]));
 if(input.op==='join'||(input.sequence||0)%30===0)await db.prepare('DELETE FROM room_signals WHERE created_at<?').bind(Date.now()-60000).run();
 return Response.json({...roomView(room,me,member,revision,prefs,Date.now()),signals},{headers:privateHeaders});
}catch(e){return failure(e);}}
