const ledger = "https://nuuoqazusehzauqpqnpb.supabase.co/functions/v1/spm-control-ledger";
export async function controlLedger(credential:string, body:object) {
  const response=await fetch(ledger,{method:"POST",redirect:"error",signal:AbortSignal.timeout(10000),
    headers:{"Content-Type":"application/json","X-SPM-Control-Service":credential},body:JSON.stringify(body)});
  if (!response.ok) throw new Error("admin_unavailable");
  return response.json();
}
