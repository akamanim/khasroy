// node --experimental-strip-types tests/kort-concurrent.mjs
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {start} from '../public/kort/rules.js'
import {createRoom,updateRoom,stampRevision,validRevision} from '../supabase/functions/khasroy-kort/room.js'

const code='ABCDEFGH',sessions=['a','b','c','d'].map(c=>c.repeat(64))
const keys=sessions.map(s=>createHash('sha256').update(s).digest('hex'))
const reply=(rev,card)=>({op:'move',rev,action:{type:'play',card}})
let clock=10000
let room=createRoom(keys[0],{},clock)
for(const seat of [1,2,3])room=updateRoom(room,keys[seat],{op:'join',seat},clock)
const game={...start({random:()=>.5}),turn:0,holder:0,trump:'S',up:[null,null,null,null],
  hands:[['KH','KC'],['AH','AC'],['9H','9C'],['3H','4C']]}
room={...room,game,readyAt:clock,deadline:clock+35000}
const before=10
const led=updateRoom(room,keys[0],reply(before,'KH'),clock)
stampRevision(room,led,before,'move')
const opened=before+1
assert.equal(validRevision(led,opened,reply(before,'3H')),false)
assert.equal(validRevision(led,opened,reply(opened,'3H')),true)
const fast=updateRoom(led,keys[3],reply(opened,'3H'),clock+50)
stampRevision(led,fast,opened,'move')
assert.equal(validRevision(fast,opened+1,reply(opened,'9H')),true)
assert.equal(validRevision(fast,opened+1,{op:'move',rev:opened,action:{type:'redeal'}}),false)
for(const rev of [before,0,-1,opened+2,10.5,null,undefined,String(opened)]){
  assert.equal(validRevision(fast,opened+1,reply(rev,'9H')),false)
}

// Exercise the actual HTTP handler with a single in-memory row. Make all
// three reads finish before any write so that two updates must retry.
let row={state:led,rev:opened,expires_at:new Date(clock+3600000).toISOString()}
let handler,conflicts=0,readers=0
const barrier=Promise.withResolvers()
async function storage(url,{method,body}){
  const {origin,pathname,searchParams:q}=new URL(url)
  assert.equal(origin,'https://storage.invalid')
  assert.equal(pathname,'/rest/v1/kort_tables')
  assert.equal(q.get('code'),'eq.'+code)
  if(method==='GET'){
    const response=Response.json([row])
    if(readers>0){
      if(--readers===0)barrier.resolve()
      await barrier.promise
    }
    return response
  }
  assert.equal(method,'PATCH')
  if(q.get('rev')!=='eq.'+row.rev){
    conflicts++
    return Response.json([])
  }
  const next=JSON.parse(body)
  assert.equal(next.rev,row.rev+1)
  row=next
  return Response.json([{rev:row.rev}])
}
async function post(seat,body,status=200){
  const res=await handler(new Request('https://game.invalid/',{method:'POST',
    headers:{'x-kort-session':sessions[seat]},body:JSON.stringify({code,...body})}))
  const data=await res.json()
  assert.equal(res.status,status,data.error)
  if(status===200){
    assert.equal(data.me,seat)
    assert.equal(data.game.hands,undefined)
    assert.equal(data.game.deck,undefined)
  }
  return data
}

const original={fetch:globalThis.fetch,Deno:globalThis.Deno,now:Date.now}
try{
  globalThis.Deno={serve:fn=>{handler=fn},env:{get:name=>name==='SUPABASE_URL'?'https://storage.invalid':'test'}}
  globalThis.fetch=storage
  Date.now=()=>clock
  await import('../supabase/functions/khasroy-kort/index.ts')
  await post(3,reply(before,'3H'),409)
  assert.equal(row.rev,opened)
  readers=3
  const results=await Promise.all([3,2,1].map(i=>post(i,reply(opened,game.hands[i][0]))))
  assert.ok(conflicts>=2)
  assert.deepEqual(results.map(s=>s.rev).sort((a,b)=>a-b),[opened+1,opened+2,opened+3])
  assert.equal(row.state.game.phase,'trick')
  assert.deepEqual(row.state.game.tricks,[0,1])
  assert.equal(row.state.game.turn,1)
  assert.deepEqual(row.state.game.table.map(t=>t.seat).sort(),[0,1,2,3])
  assert.deepEqual(row.state.game.hands,[['KC'],['AC'],['9C'],['4C']])
  // Use otherwise legal cards to verify stale requests cannot start the
  // next trick or respond after its new lead, even for a waiting player.
  clock=row.state.deadline
  await post(0,{op:'poll'})
  await post(1,reply(opened,'AC'),409)
  const next=await post(1,reply(row.rev,'AC'))
  await post(3,reply(opened,'4C'),409)
  await post(3,reply(next.rev-1,'4C'),409)
  assert.equal(row.rev,next.rev)
  await post(3,reply(next.rev,'4C'))
  assert.deepEqual(row.state.game.table.map(t=>t.seat),[1,3])
  assert.equal(row.state.game.turn,2)
  console.log('PASS Kort: simultaneous POST replies, write retries, stale and pre-lead revisions')
}finally{
  Date.now=original.now
  globalThis.fetch=original.fetch
  if(original.Deno===undefined)delete globalThis.Deno
  else globalThis.Deno=original.Deno
}
