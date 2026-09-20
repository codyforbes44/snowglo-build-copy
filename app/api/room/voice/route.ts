import {env} from 'cloudflare:workers';
import {z} from 'zod';
import {roomMember,readRoom} from '@/lib/room-service';
import {requireSession,LEASE_MS,RoomError} from '@/lib/shared-room';
import {apiError,privateHeaders,checkMutation,readJson} from '@/lib/membership';
const voiceInputSchema=z.object({session:z.string().uuid()}).strict();
export async function POST(request:Request){try{checkMutation(request);const member=await roomMember(),input=voiceInputSchema.parse(await readJson(request)),{room}=await readRoom(),p=requireSession(room,member,input.session);if(Date.now()-p.seen>LEASE_MS)throw new RoomError('Join the room before connecting voice.',403);const config=env as unknown as Record<string,string|undefined>,key=config.SNOWGLO_TURN_KEY_ID,token=config.SNOWGLO_TURN_API_TOKEN;
 if(!key||!token)return Response.json({iceServers:[{urls:'stun:stun.cloudflare.com:3478'}],relay:false,expiresAt:Date.now()+3600000},{headers:privateHeaders});
 const response=await fetch('https://rtc.live.cloudflare.com/v1/turn/keys/'+encodeURIComponent(key)+'/credentials/generate-ice-servers',{method:'POST',headers:{Authorization:'Bearer '+token,'Content-Type':'application/json'},body:JSON.stringify({ttl:3600}),signal:AbortSignal.timeout(8000)});if(!response.ok)throw new Error('Voice relay unavailable');const data=await response.json() as {iceServers:RTCIceServer[]};if(!Array.isArray(data.iceServers))throw new Error('Invalid voice relay response');
 return Response.json({iceServers:data.iceServers,relay:true,expiresAt:Date.now()+3300000},{headers:privateHeaders});
 }catch(e){if(e instanceof RoomError)return Response.json({error:e.message},{status:e.status,headers:privateHeaders});if(e instanceof z.ZodError)return Response.json({error:'Please check the voice request.'},{status:400,headers:privateHeaders});return apiError(e);}}
