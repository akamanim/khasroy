import { createRoom, updateRoom, snapshot, validRevision, stampRevision } from './room.js'
import { accountFor,walletOps } from './account.js'

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const origins = ['https://khasroy.vercel.app', 'http://localhost:4173', 'http://127.0.0.1:4173']
const ttl = 6 * 60 * 60 * 1000
const expiry = () => new Date(Date.now() + ttl).toISOString()

async function db(query:string, method='GET', body?:unknown, resource='kort_tables') {
  const key = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!
  const res = await fetch(Deno.env.get('SUPABASE_URL') + '/rest/v1/' + resource + '?' + query, {
    method, headers:{apikey:key, Authorization:'Bearer '+key,
      'Content-Type':'application/json', Prefer:'return=representation'},
    body:body === undefined ? undefined : JSON.stringify(body),
    signal:AbortSignal.timeout(6500)
  })
  if (res.status===409 && method==='POST') { await res.text(); return [] }
  if (!res.ok) throw Error('Storage error ' + res.status)
  const value=await res.text()
  return value ? JSON.parse(value) : null
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get('origin') || ''
  const headers = {
    'Access-Control-Allow-Origin': origins.includes(origin) ? origin : origins[0],
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'x-kort-session, x-kort-key, content-type',
    'Access-Control-Max-Age':'86400', 'Vary':'Origin',
    'Content-Type': 'application/json; charset=utf-8', 'Cache-Control':'no-store'
  }
  const reply = (obj:unknown,status=200) => new Response(JSON.stringify(obj),{headers,status})
  const fail = (error:string,status=400) => reply({error},status)
  if (origin && !origins.includes(origin)) return fail('Источник недоступен',403)
  if (req.method==='OPTIONS') return new Response(null,{headers,status:204})
  if (req.method!=='POST') return fail('Нужен POST',405)
  // This random session secret, never the invitation code, is the seat credential.
  const secret = req.headers.get('x-kort-session') || ''
  if (!/^[0-9a-f]{64}$/.test(secret)) return fail('Обнови страницу для входа',401)
  if (Number(req.headers.get('content-length'))>2048) return fail('Запрос слишком большой',413)
  const text = await req.text()
  if(text.length>2048) return fail('Запрос слишком большой',413)
  let body
  try {body=JSON.parse(text)} catch {return fail('Проверь запрос')}
  if(!['create','join','poll','start','leave','move','seat','emotion',...walletOps].includes(body?.op)) return fail('Неизвестное действие')
  const digest = await crypto.subtle.digest('SHA-256',new TextEncoder().encode(secret))
  const hash = Array.from(new Uint8Array(digest),n=>n.toString(16).padStart(2,'0')).join('')
  try {
    const account=walletOps.includes(body.op)||body.op==='create'||body.op==='join'
      ?await accountFor(req,body,(args:object)=>db('','POST',args,'rpc/kort_wallet')):null
    if(account?.error)return fail(account.error,account.error.includes('в аккаунт')?401:400)
    if(walletOps.includes(body.op))return reply(account)
    if(body.op==='create'){
      const room=createRoom(hash,body,Date.now(),account)
      // Reclaim expired private game data without requiring a background worker.
      await db('select=code&expires_at=lt.'+new Date().toISOString(),'DELETE')
      for(let i=0;i<3;i++){
        const code=Array.from(crypto.getRandomValues(new Uint8Array(8)),v=>alphabet[v%32]).join('')
        const rows = await db('select=rev','POST',{code,state:room,expires_at:expiry()})
        if(rows.length) return reply({code,rev:1,...snapshot(room,hash,Date.now())})
      }
      return fail('Не удалось выдать код. Попробуй ещё раз',503)
    }
    const code=body.code
    if(typeof code!=='string'||!/^[A-HJ-NP-Z2-9]{8}$/.test(code)) return fail('В коде комнаты восемь знаков')
    for(let attempt=0;attempt<4;attempt++){
      const [row] = await db('code=eq.'+code+'&select=rev,state,expires_at')
      if(!row||Date.parse(row.expires_at)<Date.now()) return fail('Комната закрыта. Проверь код или создай новую',404)
      const {state,rev}=row
      const now=Date.now()
      if(!validRevision(state,rev,body)) return fail('Стол уже изменился. Повтори действие',409)
      const expired = state.game && state.deadline && now>=state.deadline && body.op==='move' &&
        (body.action?.type!=='play' || !state.game.table.length ||
          state.players[state.game.turn]?.hash===hash || state.game.phase!=='play')
      let next
      try {next=updateRoom(state,hash,expired ? {op:'poll'} : body,now,account)}
      catch(e){return fail(e instanceof Error && /[а-яё]/i.test(e.message)?e.message:'Недоступное действие',400)}
      if(next===state) return reply({code,rev,...snapshot(state,hash,now)})
      stampRevision(state,next,rev,body.op)
      const empty=next.host===-1
      const rows=await db('code=eq.'+code+'&rev=eq.'+rev+'&select=rev',empty?'DELETE':'PATCH',
        empty?undefined:{state:next,rev:rev+1,expires_at:expiry()})
      if(!rows.length) continue
      if(body.op==='leave') return reply({left:true})
      return reply({code,rev:rev+1,...snapshot(next,hash,Date.now())})
    }
    return fail('Стол обновляется. Попробуй ещё раз',409)
  } catch {return fail('Стол временно недоступен. Попробуй ещё раз',503)}
})
