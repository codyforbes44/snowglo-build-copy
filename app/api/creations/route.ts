import {worldDb} from '@/db/world';
import {z} from 'zod';
import {requireCapability,apiError,checkMutation} from '@/lib/membership';
const schema=z.object({plot:z.number().int().min(0).max(7),name:z.string().trim().min(2).max(48),creator:z.string().trim().min(2).max(32),kind:z.enum(['pavilion','garden','firepit'])}).strict();
export async function GET(){try{const r=await worldDb().prepare('SELECT id,plot,name,creator,kind,created_at FROM creations ORDER BY created_at ASC').all();return Response.json({creations:r.results},{headers:{'Cache-Control':'no-store'}});}catch(e){console.error('World load failed',e);return Response.json({error:'The world could not sync. Please try again.'},{status:503});}}
export async function POST(request:Request){
 let member;try{checkMutation(request);member=await requireCapability('create');}catch(e){return apiError(e);}
 if(request.headers.get('origin')&&request.headers.get('origin')!==new URL(request.url).origin)return Response.json({error:'This request is not allowed.'},{status:403});
 if(!request.headers.get('content-type')?.includes('application/json'))return Response.json({error:'Expected a creation.'},{status:415});
 let raw;try{const body=await request.text();if(body.length>2048)return Response.json({error:'The creation is too long.'},{status:413});raw=JSON.parse(body);}catch{return Response.json({error:'Please check your creation.'},{status:400});}
 const valid=schema.safeParse(raw);if(!valid.success)return Response.json({error:'Choose a plot, a place type, and names of at least 2 characters.'},{status:400});
 const c={...valid.data,id:crypto.randomUUID(),created_at:new Date().toISOString()};
 try{const db=worldDb();const result=await db.prepare('INSERT INTO creations (id,plot,name,creator,kind,created_at,owner_id) VALUES (?,?,?,?,?,?,?) ON CONFLICT(plot) DO NOTHING').bind(c.id,c.plot,c.name,c.creator,c.kind,c.created_at,member.id).run();if(!result.meta.changes)return Response.json({error:'Someone has already created on that plot. Please choose another.'},{status:409});return Response.json({creation:c},{status:201});}catch(e){console.error('World save failed',e);return Response.json({error:'Your place could not be saved. Your details are still here; please try again.'},{status:503});}
}
