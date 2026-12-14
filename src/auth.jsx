import React,{useEffect,useState} from 'react';
import {configured,hasSession,checkSession,signIn,signOut,signInError,connect} from './backend.js';
export default function AuthGate({children}){
 const [state,setState]=useState(configured?(hasSession()?'checking':'signin'):'unconfigured'),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[notice,setNotice]=useState(signInError),[busy,setBusy]=useState(false),[connection,setConnection]=useState('');
 useEffect(()=>{
  let active=true;
  function ended(){if(active){setState('signin');setPassword('');setNotice('Please sign in again.');}}
  window.addEventListener('spending-session-ended',ended);
  if(configured&&hasSession())checkSession().then(()=>{if(active)setState('signedin')}).catch(e=>{if(active){setNotice(e.message);setState('signin')}});
  return()=>{active=false;window.removeEventListener('spending-session-ended',ended)};
 },[]);
 async function submit(e){e.preventDefault();if(busy)return;setBusy(true);setNotice('');
  try{await signIn(email.trim(),password);await checkSession();setPassword('');setState('signedin')}
  catch(e){setNotice(e.message||'Could not sign in.')}finally{setBusy(false)}
 }
 function connectTracker(e){e.preventDefault();setNotice('');try{connect(connection);setConnection('');setState('signin')}catch(err){setNotice(err.message)}}
 async function logout(){try{await signOut()}catch{}finally{setState('signin');setNotice('Signed out.');setPassword('')}}
 if(state==='signedin')return children(logout);
 return <div className="auth-shell"><div className="auth-logo"><svg aria-hidden="true" viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" strokeWidth="1.6"><rect x="3" y="5" width="18" height="14" rx="3"/><path d="M16 10h5v4h-5a2 2 0 0 1 0-4Z"/></svg></div><h1>Spending</h1><p className="muted">Your private spending tracker.</p>{state==='checking'?<p>Checking your session…</p>:state==='unconfigured'?<form className="auth-card entry-form" onSubmit={connectTracker}><h2>Connect your tracker</h2><p>Paste your private connection link once on this device to sign in. Only use a link you received during your original tracker setup.</p><label>Private connection link<textarea rows="2" value={connection} onChange={e=>setConnection(e.target.value)} autoCapitalize="none" autoCorrect="off" spellCheck={false} placeholder="Paste your private link here" required/></label><button className="primary full" type="submit">Connect</button>{notice&&<p className="field-help" role="status">{notice}</p>}</form>:<form className="auth-card entry-form" onSubmit={submit}><h2>Sign in</h2><label>Email address<input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required placeholder="you@example.com"/></label><label>Password<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} required placeholder="Your password"/></label><button className="primary full" disabled={busy} type="submit">{busy?'Signing in…':'Sign in'}</button>{notice&&<p className="field-help" role="status">{notice}</p>}</form>}</div>;
}
