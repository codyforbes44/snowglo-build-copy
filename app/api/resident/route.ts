import {worldDb} from '@/db/world';
import {residentSchema,usesFounderCosmetics} from '@/lib/resident-data';
import {currentMember,requireCapability,apiError,privateHeaders,checkMutation,readJson,AccessError} from '@/lib/membership';
import {can} from '@/lib/access-policy';
const cookieName='snowglo_resident';
async function key(identity:string){return Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(identity))),b=>b.toString(16).padStart(2,'0')).join('');}
async function guestKey(request:Request){const token=request.headers.get('cookie')?.split(';').map(c=>c.trim()).find(c=>c.startsWith(cookieName+'='))?.slice(cookieName.length+1);return token&&/^[a-f0-9]{64}$/.test(token)?key('guest:'+token):null;}
export async function GET(request:Request){
 try{const member=await currentMember(),scope=member?'account':'browser',guest=await guestKey(request);
  if(member&&!can(member,'resident'))return Response.json({resident:null,scope},{headers:privateHeaders});
  const owner=member?await key('user:'+member.id):guest;
  if(!owner)return Response.json({resident:null,scope},{headers:privateHeaders});
  const db=worldDb(),headers=new Headers(privateHeaders);
  if(member&&guest){
   // Carry a browser resident into the account without replacing an existing account resident.
   await db.prepare('INSERT INTO residents(owner_key,appearance,updated_at) SELECT ?,appearance,updated_at FROM residents WHERE owner_key=? ON CONFLICT(owner_key) DO NOTHING').bind(owner,guest).run();
   headers.set('Set-Cookie',`${cookieName}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0${new URL(request.url).protocol==='https:'?'; Secure':''}`);
  }
  const row=await db.prepare('SELECT appearance,updated_at FROM residents WHERE owner_key=?').bind(owner).first<{appearance:string;updated_at:string}>();
  return Response.json({resident:row?residentSchema.parse(JSON.parse(row.appearance)):null,scope,updatedAt:row?.updated_at},{headers});
 }catch(e){return apiError(e);}
}
export async function PUT(request:Request){
 try{checkMutation(request);const member=await requireCapability('resident'),valid=residentSchema.safeParse(await readJson(request));
  if(!valid.success)throw new AccessError('Please enter a name of 2–32 characters and check your appearance settings.',400);
  // Founder-Pass exclusives are enforced server-side: client-side hiding is
  // not enforcement, anyone can POST. The free tier keeps everything it has
  // today — this gate only blocks the founder-exclusive surfaces.
  if(usesFounderCosmetics(valid.data)&&!can(member,'founder'))throw new AccessError('That look is exclusive to Founder Pass holders.',403);
  const updatedAt=new Date().toISOString();
  await worldDb().prepare('INSERT INTO residents(owner_key,appearance,updated_at) VALUES (?,?,?) ON CONFLICT(owner_key) DO UPDATE SET appearance=excluded.appearance,updated_at=excluded.updated_at').bind(await key('user:'+member.id),JSON.stringify(valid.data),updatedAt).run();
  return Response.json({resident:valid.data,scope:'account',updatedAt},{headers:privateHeaders});
 }catch(e){return apiError(e);}
}
