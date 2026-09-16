import {currentMember,apiError,privateHeaders} from '@/lib/membership';
import {chatGPTSignInPath,chatGPTSignOutPath} from '@/app/chatgpt-auth';
export async function GET(){try{return Response.json({member:await currentMember(),signIn:chatGPTSignInPath('/account'),signOut:chatGPTSignOutPath('/')},{headers:privateHeaders});}catch(e){return apiError(e);}}
