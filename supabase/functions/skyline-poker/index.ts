import {account,findAccount} from './accounts.ts'
import {roomOp} from './room.ts'
import {Fail} from './store.ts'

const cors=new Set(['https://khasroy.vercel.app','http://127.0.0.1:4173','http://localhost:3000'])
const accountOps=new Set(['register','login','guest','logout','profile','me','buy','equip','bonus','claim','style'])
const roomOps=new Set(['create','join','info','list','leave','poll','bot','unbot','chat','deal','act','peek','rebuy'])
Deno.serve(async req=>{
  const origin=req.headers.get('origin')||''
  const headers={
    'access-control-allow-origin':cors.has(origin)?origin:'https://khasroy.vercel.app',
    'access-control-allow-methods':'POST, OPTIONS',
    'access-control-allow-headers':'content-type, x-sky-session',
    'access-control-max-age':'600','vary':'Origin','cache-control':'private, no-store',
    'x-content-type-options':'nosniff'
  }
  const send=(data:unknown,status=200)=>Response.json(data,{status,headers})
  if(origin&&!cors.has(origin))return send({error:'Недоступно.'},403)
  if(req.method==='OPTIONS')return new Response(null,{status:204,headers})
  if(req.method!=='POST'||!req.headers.get('content-type')?.startsWith('application/json'))return send({error:'Ожидается JSON.'},405)
  try{
    if(Number(req.headers.get('content-length'))>4096)throw new Fail('Запрос слишком длинный.',413)
    const reader=req.body?.getReader()
    if(!reader)throw new Fail('Заполните форму.')
    let n=0
    const data=new Uint8Array(4096)
    while(true){
      const {value,done}=await reader.read()
      if(done)break
      if(n+value.length>4096){await reader.cancel();throw new Fail('Запрос слишком длинный.',413)}
      data.set(value,n)
      n+=value.length
    }
    let body
    try{body=JSON.parse(new TextDecoder().decode(data.subarray(0,n)))}catch{throw new Fail('Проверьте запрос.')}
    const op=body?.op, token=req.headers.get('x-sky-session')||''
    const ip=(req.headers.get('cf-connecting-ip')||req.headers.get('x-forwarded-for')?.split(',')[0]||'unknown').trim()
    if(accountOps.has(op))return send(await account(op,body,token,ip))
    if(!roomOps.has(op))throw new Fail('Неизвестная команда.')
    const me=await findAccount(token)
    if(!me)throw new Fail('Сессия истекла. Войдите ещё раз.',401)
    return send(await roomOp(op,body,me))
  }catch(error){
    if(error instanceof Fail)return send({error:error.message},error.status)
    console.error('Khasroy Poker request failed',error instanceof Error?error.name:'unknown')
    return send({error:'Нет связи со столом. Повторите попытку.'},503)
  }
})
