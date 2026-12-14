import { CONNECTION_STORAGE, SESSION_STORAGE } from './config.js';
import {validGateway,parseConnection} from './connection.js';
let gateway=null, refreshPromise=null, memorySession=null;
function readStorage(kind,key){try{return window[kind].getItem(key)}catch{return null}}
function writeStorage(kind,key,value){try{window[kind].setItem(key,value);return true}catch{return false}}
function removeStorage(kind,key){try{window[kind].removeItem(key)}catch{}}
function rememberGateway(){writeStorage('localStorage',CONNECTION_STORAGE,gateway);writeStorage('sessionStorage',CONNECTION_STORAGE,gateway)}
export function connect(value){const candidate=parseConnection(value,location.origin);if(!candidate)throw Error('Paste your original private tracker connection link.');if(candidate!==gateway){memorySession=null;removeStorage('sessionStorage',SESSION_STORAGE)}gateway=candidate;rememberGateway();return true}
// Decode only the issuer to locate the already-authorized callback's gateway.
 // Authorization is always verified remotely; decoded JWT claims are not trusted.
function callbackGateway(token){
 try{
  const b64=token.split('.')[1].replace(/-/g,'+').replace(/_/g,'/');
  const claims=JSON.parse(atob(b64));
  const issuer=new URL(claims.iss);
  if(issuer.pathname!=='/auth/v1'||issuer.search||issuer.hash||issuer.username||issuer.password)return null;
  return validGateway(issuer.origin+'/functions/v1/spending-gateway');
 }catch{return null}
}
export let signInError='';
try {
 const hash=new URLSearchParams(location.hash.slice(1));
 const provided=hash.get('gateway'),token=hash.get('access_token'),refreshToken=hash.get('refresh_token');
 const old=validGateway(readStorage('localStorage',CONNECTION_STORAGE))||validGateway(readStorage('sessionStorage',CONNECTION_STORAGE));
 const callback=token&&refreshToken?callbackGateway(token):null;
 if(provided!==null){
  const candidate=validGateway(provided);
  if(candidate&&candidate!==old)removeStorage('sessionStorage',SESSION_STORAGE);
  gateway=candidate||old;
 }else gateway=old||callback;
 if(gateway)rememberGateway();
 if(token||refreshToken){
  if(callback&&callback===gateway&&token&&refreshToken){
   saveSession({access_token:token,refresh_token:refreshToken,expires_at:Number(hash.get('expires_at'))||Math.floor(Date.now()/1000)+(Number(hash.get('expires_in'))||3600)});
  }else signInError='The sign-in link belongs to a different connection. Open your original private tracker link.';
 }
 if(hash.has('error')||hash.has('error_code'))signInError='This sign-in link is invalid or expired. Request a new one.';
 // Strip access/refresh tokens and connection addresses immediately.
 if(provided!==null||token||refreshToken||hash.has('error')||hash.has('error_code'))history.replaceState(null,'',location.pathname+location.search);
}catch{
 signInError='Your browser could not save the connection. Enable storage and reopen the private link.';
 try{history.replaceState(null,'',location.pathname+location.search)}catch{}
}
window.addEventListener('hashchange',()=>{if(new URLSearchParams(location.hash.slice(1)).has('gateway'))location.reload()});
export const configured=Boolean(gateway);
function session(){
 try{const s=memorySession||JSON.parse(readStorage('sessionStorage',SESSION_STORAGE)||'null');return s?.gateway===gateway&&typeof s.access_token==='string'&&typeof s.refresh_token==='string'?s:null}catch{return null}
}
function saveSession(s){
 if(!s||typeof s.access_token!=='string'||typeof s.refresh_token!=='string')throw Error('Unable to sign in.');
 memorySession={...s,gateway};writeStorage('sessionStorage',SESSION_STORAGE,JSON.stringify(memorySession));
 return s;
}
function clearSession(){memorySession=null;removeStorage('sessionStorage',SESSION_STORAGE);window.dispatchEvent(new Event('spending-session-ended'))}
async function call(body,token){
 if(!gateway)throw Error('Open your private connection link first.');
 const response=await fetch(gateway,{method:'POST',headers:{'Content-Type':'application/json',...(token?{Authorization:'Bearer '+token}:{})},body:JSON.stringify(body),credentials:'omit',cache:'no-store',referrerPolicy:'no-referrer'});
 let data;try{data=await response.json()}catch{throw Error('The tracker service is unavailable.')}
 if(!response.ok){const e=Error(data?.error||'Unable to complete the request.');e.status=response.status;throw e}
 return data;
}
async function refresh(){
 const s=session();if(!s)throw Error('Sign in to access your tracker.');
 if(!refreshPromise)refreshPromise=call({action:'refresh',refresh_token:s.refresh_token}).then(saveSession).catch(e=>{if(e.status===401)clearSession();throw e}).finally(()=>{refreshPromise=null});
 return refreshPromise;
}
async function authenticated(body){
 let s=session();if(!s)throw Error('Sign in to access your tracker.');
 if(Number(s.expires_at||0)<Date.now()/1000+45)s=await refresh();
 try{return await call(body,s.access_token)}catch(e){
  if(e.status!==401)throw e;
  if(session()?.access_token===s.access_token)s=await refresh();else s=session();
  if(!s)throw Error('Sign in to access your tracker.');
  try{return await call(body,s.access_token)}catch(second){if(second.status===401)clearSession();throw second}
 }
}
export function hasSession(){return !!session()}
export function checkSession(){return authenticated({action:'session'})}
export async function signIn(email,password){return saveSession(await call({action:'sign_in',email,password}))}
export async function signOut(){
 const s=session();try{if(s)await call({action:'logout'},s.access_token)}finally{clearSession()}
}
export async function request(method='GET',body){
 if(method==='GET'){
  const rows=[];let offset=0;
  while(true){const page=await authenticated({action:'list',offset});if(!Array.isArray(page))throw Error('Invalid transaction response.');rows.push(...page);if(page.length<1000)break;offset+=1000}
  return rows;
 }
 if(method==='POST')return authenticated({action:'add',transactions:body.transactions,mode:body.mode});
 if(method==='PATCH')return authenticated({action:'edit',id:body.id,transaction:body.transaction});
 if(method==='DELETE')return authenticated({action:'delete',id:body.id});
 throw Error('Unsupported operation.');
}
