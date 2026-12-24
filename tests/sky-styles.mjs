// In-process edge function with mocked PostgREST. No network requests.
import assert from 'node:assert/strict'
const url='https://offline.invalid'
let handler, writes=0, active=true, revoke=false
globalThis.Deno={
 env:{get:k=>k==='SUPABASE_URL'?url:'test'},
 serve:fn=>{handler=fn}
}
await import('../supabase/functions/skyline-poker/index.ts')
const token='a'.repeat(64)
const owner={id:'one',name:'Owner',avatar:0,color:0,item:0,registered:true,balance:900,owned:[],bonusAt:0,ownedSkins:[1,2,4],skin:0}
globalThis.fetch=async(path,options)=>{
 const target=new URL(path),q=target.searchParams
 assert.equal(target.origin,url)
 const fields=q.get('select')
 assert(fields.includes('ownedSkins:owned_skins'))
 assert(fields.includes(',skin'))
 if(target.pathname==='/rest/v1/sky_sessions'){
  assert.equal(options.method,'GET')
  return Response.json(active?[{me:owner}]:[])
 }
 assert.equal(target.pathname,'/rest/v1/sky_accounts')
 assert.equal(options.method,'PATCH')
 assert.equal(q.get('id'),'eq.'+owner.id)
 const patch=JSON.parse(options.body)
 if('skin' in patch){
  assert.deepEqual(Object.keys(patch),['skin'])
  assert.equal(q.get('owned_skins'),patch.skin?'cs.{'+patch.skin+'}':null)
  if(revoke)owner.ownedSkins=[]
  if(patch.skin&&!owner.ownedSkins.includes(patch.skin))return Response.json([])
 }else{
  assert.deepEqual(Object.keys(patch).sort(),['avatar','color'])
 }
 writes++
 Object.assign(owner,patch)
 return Response.json([owner])
}
async function request(body,status=200,session=token){
 const response=await handler(new Request(url,{
  method:'POST',headers:{'x-sky-session':session,'content-type':'application/json'},body:JSON.stringify(body)
 }))
 assert.equal(response.status,status)
 return response.json()
}
const style=(skin,status=200)=>request({op:'style',skin,id:'other',ownedSkins:[3],owned_skins:[3],balance:999999},status)
await request({op:'style',skin:0},401,'')
active=false
await style(1,401)
active=true
for(const bad of [undefined,null,false,'1',{},[],0.5,-1,5])await style(bad,400)
await style(3,403)
await request({op:'grant',skin:3},400)
assert.equal(writes,0)
for(const skin of [1,2,4]){
 const {me}=await style(skin)
 assert.equal(me.skin,skin)
 assert.equal(me.id,'one')
 assert.deepEqual(me.ownedSkins,[1,2,4])
 assert.equal(me.balance,900)
 assert.deepEqual((await request({op:'me'})).me,me)
}
const {me}=await request({op:'profile',avatar:5,skin:3,owned_skins:[3],ownedSkins:[3]})
assert.equal(me.avatar,5)
assert.equal(me.skin,4)
assert.deepEqual(me.ownedSkins,[1,2,4])
assert.equal((await style(0)).me.skin,0)
revoke=true
await style(1,403)
assert.equal(owner.skin,0)
assert.equal(writes,5)
assert.equal((await style(0)).me.skin,0)
console.log('PASS Skin API, expired sessions, malformed selections, ownership, race with revocation and profile isolation')
