import {worldDb} from '@/db/world';
import {requireCapability,memberSelect,apiError,privateHeaders,checkMutation,readJson,AccessError} from '@/lib/membership';
import {canManage,roles,type Member} from '@/lib/access-policy';
import {z} from 'zod';
const changeSchema=z.discriminatedUnion('action',[
 z.object({action:z.literal('member'),id:z.string().min(1).max(256),role:z.enum(roles),status:z.enum(['active','pending','suspended']),revision:z.number().int().nonnegative()}).strict(),
 z.object({action:z.literal('settings'),requireApproval:z.boolean(),revision:z.number().int().nonnegative()}).strict(),
]);
// Recheck the actor in the write itself so a concurrent suspension takes effect.
const actorGuard=`EXISTS (SELECT 1 FROM members actor LEFT JOIN site_owner own ON own.user_id=actor.id WHERE actor.id=? AND (own.user_id IS NOT NULL OR (actor.status='active' AND actor.role='admin')))`;
export async function GET(request:Request){
 try{const actor=await requireCapability('admin'),db=worldDb(),url=new URL(request.url);
  const q=(url.searchParams.get('q')||'').trim().slice(0,100),status=url.searchParams.get('status')||'all',page=Math.max(0,Math.min(100000,Number.parseInt(url.searchParams.get('page')||'0')||0));
  const statuses=['active','pending','suspended'];if(status!=='all'&&!statuses.includes(status))throw new AccessError('Unknown status filter.',400);
  const pattern='%'+q.replace(/[\\%_]/g,'\\$&')+'%';
  const where=" WHERE (m.name LIKE ? ESCAPE '\\' OR m.email LIKE ? ESCAPE '\\') AND (?='all' OR CASE WHEN o.user_id IS NOT NULL THEN 'active' ELSE m.status END=?)";
  const [users,count,settings,events,stats]=await db.batch([
   db.prepare(memberSelect+where+' ORDER BY m.joined_at DESC,m.id LIMIT 30 OFFSET ?').bind(pattern,pattern,status,status,page*30),
   db.prepare('SELECT COUNT(*) AS total FROM members m LEFT JOIN site_owner o ON o.user_id=m.id'+where).bind(pattern,pattern,status,status),
   db.prepare("SELECT require_approval AS requireApproval,revision FROM community_settings WHERE id='community'"),
   db.prepare('SELECT actor_name AS actorName,target_name AS targetName,action,detail,occurred_at AS occurredAt FROM access_events ORDER BY occurred_at DESC LIMIT 30'),
   db.prepare("SELECT COUNT(*) AS total,SUM(CASE WHEN o.user_id IS NOT NULL OR m.status='active' THEN 1 ELSE 0 END) AS active,SUM(CASE WHEN o.user_id IS NULL AND m.status='pending' THEN 1 ELSE 0 END) AS pending,SUM(CASE WHEN o.user_id IS NULL AND m.status='suspended' THEN 1 ELSE 0 END) AS suspended FROM members m LEFT JOIN site_owner o ON o.user_id=m.id"),
  ]);
  return Response.json({actor,users:users.results,total:(count.results[0] as {total:number}).total,page,settings:settings.results[0],events:events.results,stats:stats.results[0]},{headers:privateHeaders});
 }catch(e){return apiError(e);}
}
export async function PATCH(request:Request){
 try{checkMutation(request);const actor=await requireCapability('admin'),parsed=changeSchema.safeParse(await readJson(request));
  if(!parsed.success)throw new AccessError('Please check the role and access settings.',400);
  const data=parsed.data,db=worldDb(),now=new Date().toISOString();let update:D1PreparedStatement,targetName:string,detail:string;
  if(data.action==='member'){
   const target=await db.prepare(memberSelect+' WHERE m.id=?').bind(data.id).first<Member>();
   if(!target)throw new AccessError('Member not found.',404);
   if(!canManage(actor,target,data.role))throw new AccessError('You cannot change this member’s access. Only the owner can manage admins.');
   update=db.prepare(`UPDATE members SET role=?,status=?,revision=revision+1 WHERE id=? AND id<>? AND revision=? AND id NOT IN (SELECT user_id FROM site_owner) AND ${actorGuard} AND (EXISTS(SELECT 1 FROM site_owner WHERE user_id=?) OR (role<>'admin' AND ?<>'admin'))`).bind(data.role,data.status,data.id,actor.id,data.revision,actor.id,actor.id,data.role);
   targetName=target.name;detail=`${target.role} / ${target.status} → ${data.role} / ${data.status}`;
  }else{
   update=db.prepare(`UPDATE community_settings SET require_approval=?,revision=revision+1 WHERE id='community' AND revision=? AND ${actorGuard}`).bind(data.requireApproval?1:0,data.revision,actor.id);
   targetName='New members';detail=data.requireApproval?'Admin approval required':'Join automatically as Residents';
  }
  const result=await db.batch([update,db.prepare('INSERT INTO access_events(id,actor_id,actor_name,target_name,action,detail,occurred_at) SELECT ?,?,?,?,?,?,? WHERE changes()=1').bind(crypto.randomUUID(),actor.id,actor.name,targetName,data.action,detail,now)]);
  if(!result[0].meta.changes)throw new AccessError('Access changed while you were editing. Refresh and try again.',409);
  return Response.json({ok:true},{headers:privateHeaders});
 }catch(e){return apiError(e);}
}
