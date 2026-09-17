'use client';
import {useEffect,useState,useCallback} from 'react';
import {ShieldCheck,LogOut,UserRound,ArrowUpRight,RefreshCw} from 'lucide-react';
import {Button} from '@/components/ui/button';
import {Dialog,DialogContent,DialogHeader,DialogTitle,DialogDescription} from '@/components/ui/dialog';
import {can,roleLabels,roleDescriptions,type Member} from '@/lib/access-policy';

type AccountPayload={member:Member|null;provider?:'chatgpt'|'google'|null;error?:string};
const providerLabels={chatgpt:'ChatGPT',google:'Google'} as const;

export function useAccount(){
 const [member,setMember]=useState<Member|null>(null),[provider,setProvider]=useState<'chatgpt'|'google'|null>(null),[loading,setLoading]=useState(true),[error,setError]=useState('');
 const refresh=useCallback(async()=>{setLoading(true);setError('');try{const r=await fetch('/api/account',{cache:'no-store'}),d=await r.json() as AccountPayload;if(!r.ok)throw new Error(d.error);setMember(d.member);setProvider(d.provider??null);}catch{setError('Your account could not load. Please try again.');}finally{setLoading(false);}},[]);
 useEffect(()=>{
  // Refresh on mount and when the tab is focused after SIWC/Google return.
  // eslint-disable-next-line react-hooks/set-state-in-effect
  refresh();
  const onFocus=()=>refresh();
  window.addEventListener('focus',onFocus);
  return()=>window.removeEventListener('focus',onFocus);
 },[refresh]);
 return {member,provider,loading,error,refresh};
}

export default function AccountMenu({account,open,onOpenChange,reason}:{account:ReturnType<typeof useAccount>;open:boolean;onOpenChange:(v:boolean)=>void;reason:string}){
 const {member,provider,loading,error,refresh}=account;
 if(!member){
  return (
   <Button asChild variant="ghost" className="world-account-button">
    <a href="/signin?return_to=%2F" target="_top" aria-label="Sign in">
     <UserRound/><span>Sign in</span>
    </a>
   </Button>
  );
 }
 return <>
  <Button variant="ghost" className="world-account-button" onClick={()=>onOpenChange(true)} aria-label="Your account">
   <UserRound/><span>Account</span>
  </Button>
  <Dialog open={open} onOpenChange={onOpenChange}>
   <DialogContent className="account-dialog">
    <DialogHeader>
     <span className="account-eyebrow">YOUR MEMBERSHIP</span>
     <DialogTitle>Your place in the world.</DialogTitle>
     <DialogDescription>Your identity and community access.</DialogDescription>
    </DialogHeader>
    {loading?<p role="status">Loading your account…</p>:error?<div role="alert"><p>{error}</p><Button onClick={refresh}><RefreshCw/>Try again</Button></div>:<>
     <div className="account-identity">
      <strong>{member.name}</strong>
      <span>{member.email}</span>
      {provider?<span className="account-provider">Signed in with {providerLabels[provider]}</span>:null}
      <div>
       <span className="access-badge">{roleLabels[member.role]}</span>
       <span className={'access-badge status-'+member.status}>{member.status}</span>
      </div>
     </div>
     {reason&&<p className="account-notice">{reason}</p>}
     <p>{member.status==='pending'?'An admin will review your membership. You can explore while you wait.':member.status==='suspended'?'Your account activities are suspended. Contact a community admin for help.':roleDescriptions[member.role]}</p>
     <div className="account-actions">
      <Button asChild variant="outline"><a href="/account"><UserRound/>Account details<ArrowUpRight/></a></Button>
      {can(member,'admin')&&<Button asChild><a href="/admin"><ShieldCheck/>Manage community<ArrowUpRight/></a></Button>}
      <Button asChild variant="ghost"><a href="/auth/signout?return_to=%2F" target="_top"><LogOut/>Sign out</a></Button>
     </div>
    </>}
   </DialogContent>
  </Dialog>
 </>;
}
