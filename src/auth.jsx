import React,{useEffect,useState} from 'react';
import {configured,hasSession,checkSession,sendLink,signOut,signInError} from './backend.js';
export default function AuthGate({children}){
 const [state,setState]=useState(configured?(hasSession()?'checking':'signin'):'unconfigured'),[email,setEmail]=useState(''),[notice,setNotice]=useState(signInError),[busy,setBusy]=useState(false);
 useEffect(()=>{
  let active=true;
  function ended(){if(active){setState('signin');setNotice('Please sign in again.');}}
  window.addEventListener('spending-session-ended',ended);
  if(configured&&hasSession())checkSession().then(()=>{if(active)setState('signedin')}).catch(e=>{if(active){setNotice(e.message);setState('signin')}});
  return()=>{active=false;window.removeEventListener('spending-session-ended',ended)};
 },[]);
 async function send(e){e?.preventDefault();if(busy)return;setBusy(true);setNotice('');
  try{await sendLink(email.trim());setState('sent');setNotice('If this is your authorized email, a secure one-time link will arrive shortly.')}
  catch(e){setNotice(e.message||'Could not send a sign-in link.')}finally{setBusy(false)}
 }
 async function logout(){try{await signOut()}catch{}finally{setState('signin');setNotice('Signed out.')}}
 if(state==='signedin')return children(logout);
 return <div className="auth-shell"><div className="auth-logo"><svg aria-hidden="true" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M16 10h5v4h-5a2 2 0 0 1 0-4Z"/></svg></div><h1>Spending</h1><p className="muted">Your private spending tracker.</p>{state==='checking'?<p>Checking your session…</p>:state==='unconfigured'?<div className="auth-card"><h2>Private tracker</h2><p>Open your private connection link to sign in. No financial data or live database configuration is stored on this public site.</p>{notice&&<p role="status">{notice}</p>}</div>:state==='sent'?<div className="auth-card entry-form"><h2>Check your inbox</h2><p>{notice}</p><p>Open the sign-in link in your email to return to your tracker. If it's your first sign-in, the email may say “Confirm signup.”</p><button type="button" className="primary full" disabled={busy} onClick={send}>{busy?'Sending…':'Resend link'}</button><button type="button" className="quiet" onClick={()=>{setState('signin');setNotice('')}}>Use another email</button></div>:<form className="auth-card entry-form" onSubmit={send}><h2>Sign in</h2><label>Email address<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="you@example.com"/></label><button className="primary full" disabled={busy} type="submit">{busy?'Sending…':'Email me a sign-in link'}</button>{notice&&<p className="field-help" role="status">{notice}</p>}</form>}</div>;
}
