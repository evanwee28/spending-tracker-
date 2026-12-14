import { CONNECTION_STORAGE, SESSION_STORAGE } from './config.js';
let gateway=null, refreshPromise=null;
function validGateway(value){
 try {
  const u=new URL(value);
  if(u.protocol!=='https:'||!u.hostname.endsWith('.supabase.co')||!/^\/functions\/v1\/spending-gateway\/?$/.test(u.pathname)||u.username||u.password||u.port||u.search||u.hash)return null;
  return u.origin+'/functions/v1/spending-gateway';
 } catch {return null}
}
try {
 const provided=new URLSearchParams(location.hash.slice(1)).get('gateway');
 const old=validGateway(localStorage.getItem(CONNECTION_STORAGE));
 if(provided!==null){
  const candidate=validGateway(provided);
  if(candidate&&candidate!==old)sessionStorage.removeItem(SESSION_STORAGE);
  gateway=candidate||old;
  if(gateway)localStorage.setItem(CONNECTION_STORAGE,gateway);
  // Connection addresses never persist in the browser's URL or referrer.
  history.replaceState(null,'',location.pathname+location.search);
 }else gateway=old;
}catch{/* Storage may be disabled. */}
export const configured=Boolean(gateway);
function session(){
 try{const s=JSON.parse(sessionStorage.getItem(SESSION_STORAGE)||'null');return s?.gateway===gateway&&typeof s.access_token==='string'&&typeof s.refresh_token==='string'?s:null}catch{return null}
}
function saveSession(s){
 if(!s||typeof s.access_token!=='string'||typeof s.refresh_token!=='string')throw Error('Unable to sign in.');
 sessionStorage.setItem(SESSION_STORAGE,JSON.stringify({...s,gateway}));
 return s;
}
function clearSession(){try{sessionStorage.removeItem(SESSION_STORAGE)}catch{};window.dispatchEvent(new Event('spending-session-ended'))}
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
export function sendCode(email){return call({action:'send_code',email})}
export async function verifyCode(email,code){return saveSession(await call({action:'verify_code',email,code}))}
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
