import {worldDb} from '@/db/world';
import {type ChatGPTUser} from '@/app/chatgpt-auth';
import {getSiteUser} from '@/app/site-auth';
import {can,accessMessage,type Capability,type Member} from './access-policy';
import {ownerBootstrapEmail} from './admin-owner';
export const privateHeaders={'Cache-Control':'private, no-store','Vary':'Cookie, oai-authenticated-user-id'};
export class AccessError extends Error{constructor(message:string,public status=403){super(message);}}
export const memberSelect=`SELECT m.id,m.email,m.name,CASE WHEN o.user_id IS NOT NULL THEN 'owner' ELSE m.role END AS role,CASE WHEN o.user_id IS NOT NULL THEN 'active' ELSE m.status END AS status,m.joined_at AS joinedAt,m.last_seen AS lastSeen,m.revision,m.founder_pass AS founderPass,m.founder_pass_at AS founderPassAt FROM members m LEFT JOIN site_owner o ON o.user_id=m.id`;
export async function currentMember():Promise<Member|null>{
 const user=await getSiteUser();
 return user?registerMember(user):null;
}
export async function registerMember(user:ChatGPTUser):Promise<Member>{
 const db=worldDb(),now=new Date().toISOString();
 // The owner bootstrap email is the single configured value from
 // lib/admin-owner.ts. It binds the immutable owner identity once; every
 // authorization check below uses the stable site-scoped user ID, never email.
 const ownerEmail=ownerBootstrapEmail();
 const email=user.email.trim().toLowerCase();
 const queries=[db.prepare("INSERT INTO community_settings(id,require_approval,revision) VALUES ('community',0,0) ON CONFLICT(id) DO NOTHING"),db.prepare(`INSERT INTO members(id,email,name,role,status,joined_at,last_seen,revision) VALUES (?,?,?,'resident',CASE WHEN (SELECT require_approval FROM community_settings WHERE id='community')=1 THEN 'pending' ELSE 'active' END,?,?,0) ON CONFLICT(id) DO UPDATE SET email=excluded.email,name=excluded.name,last_seen=excluded.last_seen`).bind(user.userId,user.email,user.displayName,now,now)];
 // Only the verified site owner's email can bind the immutable owner identity.
 // Subsequent authorization uses the stable Site-scoped user ID, never email.
 if(ownerEmail&&email===ownerEmail)queries.push(db.prepare("INSERT INTO site_owner(id,user_id) VALUES ('primary',?) ON CONFLICT(id) DO NOTHING").bind(user.userId));
 // Sole admin may sign in with ChatGPT or Google. If site_owner is already bound
 // to a different provider id, grant admin so /admin and admin APIs still work.
 if(ownerEmail&&email===ownerEmail)queries.push(db.prepare("UPDATE members SET role='admin',status='active' WHERE id=? AND id NOT IN (SELECT user_id FROM site_owner)").bind(user.userId));
 await db.batch(queries);
 const member=await db.prepare(memberSelect+' WHERE m.id=?').bind(user.userId).first<Member>();
 if(!member)throw new Error('Membership unavailable');
 return member;
}
export async function requireCapability(action:Capability){
 const member=await currentMember();
 if(!can(member,action))throw new AccessError(accessMessage(member,action),member?403:401);
 return member!;
}
export function apiError(error:unknown){
 if(error instanceof AccessError)return Response.json({error:error.message},{status:error.status,headers:privateHeaders});
 console.error('Membership operation failed',error);
 return Response.json({error:'This service is temporarily unavailable. Please try again.'},{status:503,headers:privateHeaders});
}
export function checkMutation(request:Request){
 if(request.headers.get('sec-fetch-site')==='cross-site'||request.headers.get('origin')!==new URL(request.url).origin)throw new AccessError('This request is not allowed.');
 if(!request.headers.get('content-type')?.includes('application/json'))throw new AccessError('Expected JSON.',415);
}
export async function readJson(request:Request,max=4096){
 const text=await request.text();if(text.length>max)throw new AccessError('The request is too large.',413);
 try{return JSON.parse(text);}catch{throw new AccessError('Please check the submitted details.',400);}
}
