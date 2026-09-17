import type {Metadata} from 'next';
import {requireChatGPTUser} from '@/app/chatgpt-auth';
import {registerMember} from '@/lib/membership';
import {can} from '@/lib/access-policy';
import {isSoleOwner, SOLE_OWNER_EMAIL} from '@/lib/admin-sole-owner';
import AdminPanel from './panel';
import '../../membership.css';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Community admin | Xspaces',robots:{index:false,follow:false}};
export default async function AdminPage(){
 const user=await requireChatGPTUser('/admin');
 if(!isSoleOwner(user.email)){
  return <main className="membership-page"><section className="membership-empty"><h1>Admin access is limited to the sole owner.</h1><p>Only {SOLE_OWNER_EMAIL} can open admin ops. Visitors never see ops chrome on the island.</p><a href="/">Return to the island</a></section></main>;
 }
 let member;try{member=await registerMember(user);}catch{return <main className="membership-page"><section className="membership-empty"><h1>Community management is unavailable.</h1><p>Please try again in a moment.</p><a href="/admin">Try again</a><a href="/">Return to the island</a></section></main>;}
 if(!can(member,'admin'))return <main className="membership-page"><section className="membership-empty"><h1>Admin access is required.</h1><p>Your account does not have permission to manage this community.</p><a href="/account">View your account</a><a href="/">Return to the island</a></section></main>;
 return <AdminPanel initialActor={member}/>;
}
