import { createClient } from '@supabase/supabase-js';
import { SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './config.js';
import { START, CATEGORIES, TYPES, iso, parseDate, categoryFor } from './model.js';
export const configured = Boolean(SUPABASE_URL && SUPABASE_PUBLISHABLE_KEY);
export const supabase = configured ? createClient(SUPABASE_URL,SUPABASE_PUBLISHABLE_KEY,{auth:{flowType:'pkce',autoRefreshToken:true,persistSession:true,detectSessionInUrl:true}}) : null;
const fields='id,date,description,cents,category,type';
const fail=error=>{if(error)throw new Error(error.message||'Unable to connect to the database.')};
function validate(t) {
 if(typeof t.date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(t.date)||isNaN(parseDate(t.date))||iso(parseDate(t.date))!==t.date||t.date<START)throw Error('Tracking begins on December 25, 2026.');
 const description=String(t.description||'').trim();
 const cents=t.cents;
 if(!description||description.length>200||!Number.isInteger(cents)||cents<1||cents>100000000||!CATEGORIES.includes(t.category)||!TYPES.includes(t.type))throw Error('Invalid transaction details.');
 return {date:t.date,description,cents,category:t.category,type:t.type};
}
async function user(){
 if(!supabase)throw Error('The private database has not been connected yet.');
 const { data,error }=await supabase.auth.getUser();fail(error);
 if(!data.user)throw Error('Sign in to access your tracker.');
 return data.user;
}
async function importID(t,n){
 const fingerprint=JSON.stringify([t.date,t.description.toLowerCase(),t.cents,t.category,t.type]);
 const bytes=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(fingerprint+'#'+n));
 return Array.from(new Uint8Array(bytes)).map(v=>v.toString(16).padStart(2,'0')).join('');
}
export async function request(method='GET',body){
 const owner=await user();
 // Each query is protected by database policies even without this additional user filter.
 if(method==='GET'){
  let rows=[],offset=0;
  while(true){
   const {data,error}=await supabase.from('transactions').select(fields).eq('user_id',owner.id).order('date',{ascending:false}).order('created_at',{ascending:false}).order('id').range(offset,offset+999);fail(error);
   rows.push(...data);if(data.length<1000)break;offset+=1000;
  }
  return rows;
 }
 if(method==='POST'){
  if(!Array.isArray(body.transactions)||body.transactions.length<1||body.transactions.length>500)throw Error('Add between 1 and 500 transactions at a time.');
  const occurrences=new Map(),records=[];
  for(const raw of body.transactions){
   const t=validate(raw),key=JSON.stringify([t.date,t.description.toLowerCase(),t.cents,t.category,t.type]),n=(occurrences.get(key)||0)+1;occurrences.set(key,n);
   records.push({...t,user_id:owner.id,id:body.mode==='manual'?crypto.randomUUID():await importID(t,n)});
  }
  const {data,error}=await supabase.from('transactions').upsert(records,{onConflict:'user_id,id',ignoreDuplicates:true}).select('id');fail(error);
  return {inserted:data.length,received:records.length};
 }
 if(method==='PATCH'){
  const t=validate(body.transaction);
  const {data,error}=await supabase.from('transactions').update(t).eq('user_id',owner.id).eq('id',body.id).select('id');fail(error);
  if(!data.length)throw Error('The transaction could not be found.');return {ok:true};
 }
 if(method==='DELETE'){
  const {data,error}=await supabase.from('transactions').delete().eq('user_id',owner.id).eq('id',body.id).select('id');fail(error);
  if(!data.length)throw Error('The transaction could not be found.');return {ok:true};
 }
 throw Error('Unsupported operation.');
}
