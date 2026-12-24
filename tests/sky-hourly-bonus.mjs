// Offline request-contract checks. Real balance and cooldown calculations are
// exercised separately in sky-hourly-bonus.sql. Never contact a live account.
import assert from 'node:assert/strict'
import {account} from '../supabase/functions/skyline-poker/accounts.ts'
const url='https://offline.invalid'
globalThis.Deno={env:{get:k=>k==='SUPABASE_URL'?url:'test'}}
const token='a'.repeat(64)
const owner={id:'one',name:'Guest',avatar:0,color:0,item:0,registered:false,balance:900,owned:[],bonusAt:0}
let permit=true,requests=0
globalThis.fetch=async(path,options)=>{
 const target=new URL(path)
 assert.equal(target.origin,url)
 if(target.pathname==='/rest/v1/sky_sessions'){
  assert.equal(options.method,'GET')
  assert.equal(target.searchParams.get('token_hash').length,67)
  const fields=target.searchParams.get('select')
  assert(fields.includes('bonusAt:bonus_at'))
  assert(!fields.includes('password'))
  return Response.json(permit?[{me:owner}]:[])
 }
 requests++
 assert.equal(options.method,'POST')
 const data=JSON.parse(options.body)
 assert.equal(data.p_player,owner.id)
 if(target.pathname==='/rest/v1/rpc/sky_hourly_bonus'){
  assert.deepEqual(Object.keys(data).sort(),['p_claim','p_player'])
  const now=1500000
  return Response.json({
   now, reserved:50, available:!data.p_claim, granted:data.p_claim,
   balance:data.p_claim?5900:900,bonusAt:data.p_claim?now+3600000:0,
  })
 }
 assert.equal(target.pathname,'/rest/v1/rpc/sky_trade')
 if(data.p_buy&&data.p_quote!==1000)return Response.json({status:'requote'})
 if(!data.p_buy)assert.equal(data.p_quote,null)
 return Response.json({status:'ok',me:{id:owner.id,item:data.p_item,balance:3200}})
}
const request=(op,body={})=>account(op,body,token,'')
const rejected=(promise,code)=>assert.rejects(promise,e=>e.status===code)
await rejected(account('claim',{},'',''),401)
permit=false
await rejected(request('claim'),401)
await rejected(request('bonus'),401)
assert.equal(requests,0)
permit=true
const status=await request('bonus',{p_claim:true})
assert.equal(status.available,true)
assert.equal(status.granted,false)
assert.equal(status.me.balance,900)
assert.equal(status.reserved,50)
const claim=await request('claim',{id:'other',p_player:'other',amount:5000000,now:9999999,bonusAt:1})
assert.equal(claim.me.id,owner.id)
assert.equal(claim.me.balance,5900)
assert.equal(claim.granted,true)
assert.equal(claim.available,false)
assert.equal(claim.me.bonusAt-claim.now,3600000)
for(const price of [undefined,null,'1000',-1,0,2.5,2000001])await rejected(request('buy',{item:1,price}),409)
assert.equal(requests,2)
await rejected(request('buy',{item:1,price:500}),409)
const buy=await request('buy',{item:1,price:1000})
assert.equal(buy.me.name,owner.name)
assert.equal(buy.me.balance,3200)
assert.equal(buy.me.item,1)
const equip=await request('equip',{item:0})
assert.equal(equip.me.item,0)
assert.equal(requests,5)
console.log('PASS Hourly bonus session ownership, read vs claim, profiles, expired sessions, malformed and outdated purchase quotes')
