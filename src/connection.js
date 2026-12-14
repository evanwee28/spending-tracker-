export function validGateway(value){
 try {
  const u=new URL(value);
  if(u.protocol!=='https:'||!u.hostname.endsWith('.supabase.co')||!/^\/functions\/v1\/spending-gateway\/?$/.test(u.pathname)||u.username||u.password||u.port||u.search||u.hash)return null;
  return u.origin+'/functions/v1/spending-gateway';
 } catch {return null}
}

// Only accept a private gateway or a tracker link from the current website.
export function parseConnection(value,origin){
 const input=String(value||'').trim();
 const direct=validGateway(input);
 if(direct)return direct;
 try{
  const u=new URL(input);
  if(u.origin!==origin||u.username||u.password)return null;
  return validGateway(new URLSearchParams(u.hash.slice(1)).get('gateway'));
 }catch{return null}
}
