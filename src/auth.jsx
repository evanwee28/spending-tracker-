import React,{useEffect,useState} from 'react';
import {configured,hasSession,checkSession,sendCode,verifyCode,signOut} from './backend.js';
export default function AuthGate({children}){
 const [state,setState]=useState(configured?(hasSession()?'checking':'signin'):'unconfigured'),[email,setEmail]=useState(''),[code,setCode]=useState(''),[notice,setNotice]=useState(''),[busy,setBusy]=useState(false);
 useEffect(()=>{
  let active=true;
  function ended(){if(active){setState('signin');setCode('');setNotice('Please sign in again.');}}
  window.addEventListener('spending-session-ended',ended);
  if(configured&&hasSession())checkSession().then(()=>{if(active)setState('signedin')}).catch(e=>{if(active){setNotice(e.message);setState('signin')}});
  return()=>{active=false;window.removeEventListener('spending-session-ended',ended)};
 },[]);
 async function send(e){e?.preventDefault();if(busy)return;setBusy(true);setNotice('');
  try{await sendCode(email.trim());setState('code');setNotice('Check your email for your one-time sign-in code.')}
  catch(e){setNotice(e.message||'Could not send a code.')}finally{setBusy(false)}
 }
 async function confirm(e){e.preventDefault();if(busy)return;setBusy(true);setNotice('');
  try{await verifyCode(email.trim(),code.trim());await checkSession();setCode('');setState('signedin')}
  catch(e){setNotice(e.message||'Could not sign in.')}finally{setBusy(false)}
 }
 async function logout(){try{await signOut()}catch{}finally{setState('signin');setNotice('Signed out.');setCode('')}}
 if(state==='signedin')return children(logout);
 return <div className="auth-shell"><div className="auth-logo"><svg aria-hidden="true" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M16 10h5v4h-5a2 2 0 0 1 0-4Z"/></svg></div><h1>Spending</h1><p className="muted">Your private spending tracker.</p>{state==='checking'?<p>Checking your session…</p>:state==='unconfigured'?<div className="auth-card"><h2>Private tracker</h2><p>Open your private connection link to sign in. No financial data or live database configuration is stored on this public site.</p></div>:state==='code'?<form className="auth-card entry-form" onSubmit={confirm}><h2>Enter your code</h2><label>Email address<input type="email" value={email} disabled/></label><label>One-time code<input type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6,10}" maxLength="10" value={code} onChange={e=>setCode(e.target.value.replace(/[^0-9]/g,''))} required placeholder="000000"/></label><button className="primary full" disabled={busy} type="submit">{busy?'Verifying…':'Sign in'}</button>{notice&&<p className="field-help" role="status">{notice}</p>}<button type="button" className="quiet" disabled={busy} onClick={send}>Resend code</button><button type="button" className="quiet" onClick={()=>{setState('signin');setNotice('');setCode('')}}>Use another email</button></form>:<form className="auth-card entry-form" onSubmit={send}><h2>Sign in</h2><label>Email address<input type="email" autoComplete="email" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="you@example.com"/></label><button className="primary full" disabled={busy} type="submit">{busy?'Sending…':'Email me a sign-in code'}</button>{notice&&<p className="field-help" role="status">{notice}</p>}</form>}</div>;
}
