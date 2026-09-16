import type {Metadata} from 'next';
import {requireChatGPTUser} from '@/app/chatgpt-auth';
import {registerMember} from '@/lib/membership';
import {can} from '@/lib/access-policy';
import AdminPanel from './panel';
import '../membership.css';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Community admin | Snowglo',robots:{index:false,follow:false}};
export default async function AdminPage(){
 const user=await requireChatGPTUser('/admin');
 let member;try{member=await registerMember(user);}catch{return <main className="membership-page"><section className="membership-empty"><h1>Community management is unavailable.</h1><p>Please try again in a moment.</p><a href="/admin">Try again</a><a href="/">Return to the island</a></section></main>;}
 if(!can(member,'admin'))return <main className="membership-page"><section className="membership-empty"><h1>Admin access is required.</h1><p>Your account does not have permission to manage this community.</p><a href="/account">View your account</a><a href="/">Return to the island</a></section></main>;
 return <AdminPanel initialActor={member}/>;
}
