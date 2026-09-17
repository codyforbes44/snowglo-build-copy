import {currentMember,apiError,privateHeaders} from '@/lib/membership';
import {getSiteUser,siteAuthLinks} from '@/app/site-auth';
export async function GET(){
 try{
  const user=await getSiteUser();
  const links=siteAuthLinks('/account');
  return Response.json({member:await currentMember(),provider:user?.provider??null,...links},{headers:privateHeaders});
 }catch(e){return apiError(e);}
}
