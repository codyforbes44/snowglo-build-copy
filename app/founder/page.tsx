'use client';
import {useEffect,useState} from 'react';
import Link from 'next/link';
import '../founder.css';

type Status={sold:number;cap:number;remaining:number;open:boolean;price:string;window_end:string|null;window_open:boolean|null;window_label:string};

export default function FounderPage(){
 const [status,setStatus]=useState<Status|null>(null);
 useEffect(()=>{
  fetch('/api/founder-pass/status').then(r=>r.json()).then(setStatus).catch(()=>setStatus(null));
 },[]);
 return <main className="founder-page">
  <p className="founder-eyebrow">Xspaces</p>
  <h1>Founder Pass</h1>
  <p className="founder-price">$79 <span>one-time — not a subscription</span></p>
  <p className="founder-lede">The first way to put money into Xspaces, for the people who were here before it was obvious. One payment, yours permanently.</p>
  <ul className="founder-benefits">
   <li><strong>Founder badge</strong> — a gold FOUNDER mark next to your name in the world.</li>
   <li><strong>Exclusive looks</strong> — a founder hairstyle, outfit, and gold color accents in the resident studio.</li>
   <li><strong>72-hour plot priority</strong> — when paid plots open, founders claim first during the priority window.</li>
   <li><strong>Founding member ledger</strong> — your pass is recorded on-chain-style in our ledger, in purchase order.</li>
  </ul>
  <div className="founder-status" aria-live="polite">
   {status===null
    ? <p>Checking availability…</p>
    : <>
       <p><strong>{status.remaining}</strong> of {status.cap} passes remaining.</p>
       {!status.open
        ? <p className="founder-closed">Sales are not open yet — checkout opens as soon as payment processing is connected. Nothing is being sold today.</p>
        : <a className="founder-cta" href="/api/founder-pass/checkout">Get the Founder Pass — $79</a>}
      </>}
  </div>
  <p className="founder-terms">Free exploration stays free, forever. Read the <Link href="/terms-founder-pass">Founder Pass terms &amp; 14-day refund policy</Link> before buying.</p>
 </main>;
}
