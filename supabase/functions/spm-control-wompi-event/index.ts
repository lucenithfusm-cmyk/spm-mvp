import {createClient} from "npm:@supabase/supabase-js@2.119.0";
const project="https://jogirmziqjlsttbbarcx.supabase.co";
const answer=(status:number)=>new Response(null,{status,headers:{"Cache-Control":"no-store"}});
const isId=(v:unknown)=>typeof v==="string"&&/^[A-Za-z0-9-]{5,100}$/.test(v);
const same=(a:string,b:string)=>{
  if(a.length!==b.length)return false;
  let different=0;for(let i=0;i<a.length;i++)different|=a.charCodeAt(i)^b.charCodeAt(i);
  return different===0;
};
async function verify(event:any,secret:string,header:string|null){
  const props=event?.signature?.properties, sum=event?.signature?.checksum;
  if(!Number.isSafeInteger(event?.timestamp)||typeof sum!=="string"||!/^[a-f0-9]{64}$/i.test(sum)||
     !Array.isArray(props)||props.length>20||!props.includes("transaction.id"))return false;
  let text="";
  for(const key of props){
    if(typeof key!=="string"||!/^transaction\.[a-zA-Z0-9_]{1,80}$/.test(key))return false;
    const field=key.slice("transaction.".length);
    if(!Object.hasOwn(event?.data?.transaction||{},field))return false;
    const value=event.data.transaction[field];
    if(!["string","number","boolean"].includes(typeof value))return false;
    text+=String(value);
  }
  const bytes=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text+event.timestamp+secret));
  const expected=Array.from(new Uint8Array(bytes),n=>n.toString(16).padStart(2,"0")).join("");
  return same(expected,sum.toLowerCase())&&(!header||same(expected,header.toLowerCase()));
}
Deno.serve(async req=>{
  if(req.method!=="POST")return answer(405);
  const secret=Deno.env.get("WOMPI_PROD_EVENTS_SECRET"),key=Deno.env.get("WOMPI_PROD_PRIVATE_KEY"),service=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if(!secret?.startsWith("prod_events_")||!key?.startsWith("prv_prod_")||!service||Deno.env.get("SUPABASE_URL")!==project)return answer(503);
  try{
    const raw=await req.text();if(raw.length>65536)return answer(413);
    let event;try{event=JSON.parse(raw);}catch{return answer(400);}
    if(!await verify(event,secret,req.headers.get("x-event-checksum")))return answer(401);
    const hint=event.data.transaction;
    if(event.event!=="transaction.updated"||event.environment!=="prod"||hint.status!=="APPROVED"||
      !/^SPM-CONTROL-\d{8}-[0-9A-F]{12}$/.test(hint.reference))return answer(204);
    if(!isId(hint.id))return answer(422);
    const response=await fetch("https://production.wompi.co/v1/transactions/"+hint.id,{headers:{Authorization:"Bearer "+key},redirect:"error",signal:AbortSignal.timeout(10000)});
    if(!response.ok)return answer(503);
    const tx=(await response.json()).data;
    if(tx?.id!==hint.id||tx.reference!==hint.reference||tx.status!=="APPROVED"||tx.currency!=="COP"||tx.amount_in_cents!==12900000||tx.payment_link_id)return answer(422);
    const db=createClient(project,service,{auth:{persistSession:false,autoRefreshToken:false}});
    const saved=await db.rpc("spm_control_live_note_approval",{p_reference:tx.reference,p_transaction:tx.id});
    if(saved.error)return answer(503);
    if(saved.data===true)await db.rpc("spm_control_live_dispatch",{p_check:false});
    return answer(204);
  }catch{return answer(503);}
});
