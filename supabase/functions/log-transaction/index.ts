import postgres from 'npm:postgres@3.4.7';
const db = postgres(Deno.env.get('SUPABASE_DB_URL')!, {prepare:false,max:1,idle_timeout:20,connect_timeout:10});
const categories=['Dining','Groceries','Transportation','Shopping','Entertainment','Health & fitness','Subscriptions','Bills & utilities','Education','Travel','Other'];
const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'no-store','X-Content-Type-Options':'nosniff'};
const reply=(body:unknown,status=200)=>new Response(JSON.stringify(body),{status,headers});
const sha256=async (text:string)=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(text))),x=>x.toString(16).padStart(2,'0')).join('');
const today=()=>{const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'America/Toronto',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(new Date());return ['year','month','day'].map(k=>parts.find(p=>p.type===k)!.value).join('-');};
Deno.serve(async(req)=>{
 if(req.method!=='POST')return reply({ok:false,error:'Method not allowed'},405);
 const token=req.headers.get('X-Shortcut-Token')??'';
 if(!/^st_[0-9a-f]{64}$/.test(token))return reply({ok:false,error:'Unauthorized'},401);
 try{
  if(Number(req.headers.get('content-length')||0)>4096)return reply({ok:false,error:'Request too large'},413);
  const raw=await req.text();if(raw.length>4096)return reply({ok:false,error:'Request too large'},413);
  let b;try{b=JSON.parse(raw)}catch{return reply({ok:false,error:'Invalid JSON'},400);}
  if(!b||typeof b!=='object'||Array.isArray(b)||Object.keys(b).some(k=>!['type','amount','description','category','date','request_id'].includes(k)))return reply({ok:false,error:'Invalid fields'},400);
  const hash=await sha256(token);
  const result=await db.begin(async tx=>{
   await tx.unsafe('SET LOCAL ROLE tracker_shortcut');
   await tx`select set_config('tracker.shortcut_hash',${hash},true)`;
   const rows=await tx`select user_id from tracker_private.shortcut_tokens where token_hash=${hash} and revoked_at is null`;
   if(rows.length!==1)return {status:401,body:{ok:false,error:'Unauthorized'}};
   const type=b.type,description=typeof b.description==='string'?b.description.trim():'',category=b.category??(type==='Deposit'?'Other':undefined),date=b.date??today();
   const amount=typeof b.amount==='string'||typeof b.amount==='number'?String(b.amount):'';
   const cents=/^\d{1,7}(\.\d{1,2})?$/.test(amount)?Math.round(Number(amount)*100):0;
   const id=b.request_id??crypto.randomUUID();
   const parsed=typeof date==='string'?new Date(date+'T12:00:00Z'):new Date(NaN);
   if(!['Expense','Deposit'].includes(type)||!description||description.length>200||!categories.includes(category)||!Number.isInteger(cents)||cents<1||cents>100000000||typeof date!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(date)||date<'2000-01-01'||!Number.isFinite(parsed.valueOf())||parsed.toISOString().slice(0,10)!==date||typeof id!=='string'||!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id))return {status:400,body:{ok:false,error:'Invalid transaction details'}};
   const uid=rows[0].user_id;
   await tx`insert into tracker_private.transactions (id,user_id,date,description,cents,category,type) values (${'shortcut-'+id},${uid}::uuid,${date}::date,${description},${cents},${category},${type}) on conflict do nothing`;
   return {status:200,body:{ok:true}};
  });
  return reply(result.body,result.status);
 }catch{return reply({ok:false,error:'Unable to save transaction'},500);}
});