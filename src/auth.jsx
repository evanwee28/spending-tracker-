import React,{useEffect,useState} from 'react';
import {supabase,configured} from './backend.js';
export default function AuthGate({children}){
 const [state,setState]=useState(configured?'checking':'unconfigured'),[email,setEmail]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{
  if(!supabase)return;
  let active=true,seq=0;
  const check=async session=>{
   const id=++seq;
   if(!active)return;
   if(!session){setState('signin');return;}
   const {data,error}=await supabase.rpc('can_access_spending');
   if(!active||id!==seq)return;
   if(error){setNotice('Could not verify your access. Try signing in again.');setState('denied');return;}
   setState(data===true?'signedin':'denied');
  };
  supabase.auth.getSession().then(({data})=>check(data.session));
  const {data:{subscription}}=supabase.auth.onAuthStateChange((event,session)=>{
   if(event==='SIGNED_OUT'){setState('signin');++seq;return;}
   // Avoid invoking the SDK inside its auth callback.
   if(event==='SIGNED_IN'||event==='INITIAL_SESSION'||event==='TOKEN_REFRESHED')setTimeout(()=>{if(active)check(session)},0);
  });
  return()=>{active=false;subscription.unsubscribe()};
 },[]);
 async function signIn(e){
  e.preventDefault();setBusy(true);setNotice('');
  try{
   const url=new URL(window.location.href);url.search='';url.hash='';
   const {error}=await supabase.auth.signInWithOtp({email:email.trim(),options:{emailRedirectTo:url.toString(),shouldCreateUser:true}});
   if(error)throw error;
   setNotice('Check your email for a sign-in link. Open it in the same browser.');
  }catch(error){setNotice(error.message||'Unable to send your sign-in link.')}finally{setBusy(false)}
 }
 const signOut=async()=>{await supabase?.auth.signOut();setState('signin')};
 if(state==='signedin')return children(signOut);
 return <div className="auth-shell"><div className="auth-logo"> <svg aria-hidden="true" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M16 10h5v4h-5a2 2 0 0 1 0-4Z"/></svg></div><h1>Spending</h1><p className="muted">Your private spending tracker.</p>{state==='checking'?<p>Checking your session…</p>:state==='unconfigured'?<div className="auth-card"><h2>Database connection required</h2><p>Connect the private database before entering any transactions. No financial data is stored here.</p></div>:state==='denied'?<div className="auth-card"><h2>Access restricted</h2><p>{notice||'This tracker is reserved for its owner.'}</p><button onClick={signOut} className="outline full">Sign out</button></div>:<form className="auth-card entry-form" onSubmit={signIn}><h2>Sign in</h2><label>Email address<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="you@example.com"/></label><button type="submit" className="primary full" disabled={busy}>{busy?'Sending…':'Email me a secure sign-in link'}</button>{notice&&<p role="status" className="field-help">{notice}</p>}</form>}</div>;
}
