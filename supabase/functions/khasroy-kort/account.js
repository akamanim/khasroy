import {catalog} from '../../../public/kort/catalog.js'
const bytesToHex=buf=>Array.from(new Uint8Array(buf),x=>x.toString(16).padStart(2,'0')).join('')
const hash=async s=>bytesToHex(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(s)))
export const walletOps=['login','register','me','logout','buy','equip']
export async function accountFor(req,data,rpc){
  const direct=walletOps.includes(data.op),op=direct?data.op:'me'
  const isNew=op==='login'||op==='register'
  const token=isNew?bytesToHex(crypto.getRandomValues(new Uint8Array(32))):req.headers.get('x-kort-key')
  if(!token||!/^[a-f0-9]{64}$/.test(token)){
    if(op==='buy'||op==='equip')return {error:'Сначала войди в аккаунт'}
    return direct?{account:null}:null
  }
  const args={p_op:op,p_ticket:await hash(token)}
  if(isNew){
    const name=String(data.login||'').trim().toLowerCase()
    if(!/^[a-z0-9_]{3,24}$/.test(name))return {error:'Логин от 3 до 24 символов. Используй латиницу, цифры и _'}
    if(typeof data.password!=='string'||data.password.length<8||data.password.length>96)
      return {error:'Пароль от 8 до 96 символов'}
    Object.assign(args,{p_name:name,p_proof:await hash(data.password),
      p_client:await hash(req.headers.get('cf-connecting-ip')||req.headers.get('x-forwarded-for')?.split(',')[0]||'shared')})
  }
  if(op==='buy'||op==='equip'){
    const product=catalog.find(p=>p.id===data.item)
    if(!product)return {error:'Такого предмета нет'}
    Object.assign(args,{p_item:product.id,p_price:product.price,p_peers:catalog.filter(p=>p.slot===product.slot).map(p=>p.id)})
  }
  const result=await rpc(args)
  if(!result){
    if(!['logout','me'].includes(op))return {error:'Войди в аккаунт заново'}
    return direct?{account:null}:null
  }
  if(result.error)return {error:result.error}
  if(!direct)return {id:result.id,gear:result.gear}
  const {login,coins,unlimited,owned,gear}=result
  return {account:{login,coins,unlimited,owned,gear},...(isNew?{token}:{})}
}
