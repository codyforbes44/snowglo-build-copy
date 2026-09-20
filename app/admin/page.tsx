import type {Metadata} from 'next';
import {requireSiteUser} from '@/app/site-auth';
import {registerMember} from '@/lib/membership';
import {can} from '@/lib/access-policy';
import {isSiteOwner} from '@/lib/admin-owner';
import AdminPanel from './panel';
import '../membership.css';
export const dynamic='force-dynamic';
export const metadata:Metadata={title:'Community admin | Xspaces',robots:{index:false,follow:false}};
export default async function AdminPage(){
 const user=await requireSiteUser('/admin');
 // registerMember runs first because it performs the one-time owner binding
 // for the configured bootstrap email; the stable-ID check below then sees a
 // just-bound owner on their very first sign-in.
 let member;try{member=await registerMember(user);}catch{return <main className="membership-page"><section className="membership-empty"><h1>Community management is unavailable.</h1><p>Please try again in a moment.</p><a href="/admin">Try again</a><a href="/">Return to the island</a></section></main>;}
 // Owner identity comes from the single source in lib/admin-owner.ts: the
 // stable provider-issued user ID pinned in site_owner, never email equality.
 if(!(await isSiteOwner(user))){
  return <main className="membership-page"><section className="membership-empty"><h1>Admin access is limited to the site owner.</h1><p>Only the site owner can open admin ops. Visitors never see ops chrome on the island.</p><a href="/">Return to the island</a></section></main>;
 }
 if(!can(member,'admin'))return <main className="membership-page"><section className="membership-empty"><h1>Admin access is required.</h1><p>Your account does not have permission to manage this community.</p><a href="/account">View your account</a><a href="/">Return to the island</a></section></main>;
 return <AdminPanel initialActor={member}/>;
}
