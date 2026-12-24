// This module is packaged only in the edge function.
export class Fail extends Error {
  status: number;
  constructor(message:string, status=400){super(message);this.status=status}
}
export async function db(path:string, method='GET', body?:unknown):Promise<any>{
  const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
  const r=await fetch(Deno.env.get('SUPABASE_URL')+'/rest/v1/'+path,{
    method,
    headers:{'apikey':key,'Authorization':'Bearer '+key,'content-type':'application/json','Prefer':'return=representation'},
    body:body===undefined?undefined:JSON.stringify(body),
    signal:AbortSignal.timeout(6500)
  })
  if(!r.ok){
    console.error('Khasroy Poker storage',r.status,method,path.split('?')[0].slice(0,60))
    throw new Error('Storage not available')
  }
  const text=await r.text()
  return text?JSON.parse(text):null
}
