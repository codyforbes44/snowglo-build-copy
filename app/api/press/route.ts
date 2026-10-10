import {env} from 'cloudflare:workers';
import {z} from 'zod';
import {requireCapability,apiError,privateHeaders,checkMutation,readJson,AccessError} from '@/lib/membership';
import {PressError,configuredProviders,runPress,type PressEnv} from '@/lib/press-studio';
const schema=z.object({
 op:z.enum(['probe','caption','still','still-poll','motion','motion-poll','draft']),
 place:z.string().max(40).optional(),
 title:z.string().max(80).optional(),
 when:z.string().max(80).optional(),
 caption:z.string().max(600).optional(),
 imageUrl:z.string().max(2000).optional(),
 jobId:z.string().max(128).optional(),
 pollingUrl:z.string().max(2000).optional(),
 accountIds:z.array(z.string().min(1).max(64)).max(6).optional(),
}).strict();
const fail=(error:unknown)=>error instanceof PressError?Response.json({error:error.message},{status:error.status,headers:privateHeaders}):apiError(error);
function secrets():PressEnv{
 const source=env as unknown as PressEnv;
 return {XAI_API_KEY:source.XAI_API_KEY,BFL_API_KEY:source.BFL_API_KEY,HOTAPI_KEY:source.HOTAPI_KEY,FAL_KEY:source.FAL_KEY,ZERNIO_API_KEY:source.ZERNIO_API_KEY,COMFY_API_KEY:source.COMFY_API_KEY,FIRECRAWL_API_KEY:source.FIRECRAWL_API_KEY};
}
export async function GET(){
 try{await requireCapability('admin');return Response.json({configured:configuredProviders(secrets())},{headers:privateHeaders});}
 catch(error){return fail(error);}
}
export async function POST(request:Request){
 try{
  checkMutation(request);
  await requireCapability('admin');
  const parsed=schema.safeParse(await readJson(request,8000));
  if(!parsed.success)throw new AccessError('Please check the press card details.',400);
  return Response.json(await runPress(secrets(),parsed.data),{headers:privateHeaders});
 }catch(error){return fail(error);}
}
