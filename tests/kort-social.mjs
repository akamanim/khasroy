// node tests/kort-social.mjs
import assert from 'node:assert/strict'
import {createRoom,updateRoom,snapshot} from '../supabase/functions/khasroy-kort/room.js'
import {accountFor} from '../supabase/functions/khasroy-kort/account.js'
import {lengths,roundTime} from '../public/kort/dealing.js'
import {catalog} from '../public/kort/catalog.js'

const time=650000, a='first-seat', b='friend-seat'
const acct={id:'account-id',gear:['rifle','rose']}
const pair=createRoom(a,{format:'pair',avatar:2,name:'А'},time,acct)
assert.deepEqual(pair.players.map(p=>p?.bot),[false,true,undefined,true])
assert.equal(pair.game,null)
assert.throws(()=>updateRoom(pair,b,{op:'join'},time,acct),/аккаунт/)
const live=updateRoom(pair,b,{op:'join',avatar:2,name:'Б',gear:['crown'],accountId:'fake'},time)
assert.equal(live.readyAt,time+lengths.full)
assert.equal(new Set(live.players.map(p=>p.avatar)).size,4)
const other=snapshot(live,b,time)
assert.equal(other.me,2)
assert.deepEqual(other.players[0].gear,acct.gear)
assert.equal(other.players[2].gear,undefined)
assert(!JSON.stringify(other).includes('account-id'))
assert(!JSON.stringify(other).includes(a))
for(const token of [a,b]){
  const g=snapshot(live,token,time).game
  assert.deepEqual(g.up,live.game.hands.map(h=>h[12]))
  assert.equal(g.trump,g.up[g.holder][1])
  assert.equal(g.hand.length,13)
  assert.equal(g.hands,undefined)
}
const emoji=updateRoom(live,b,{op:'emotion',action:'clap',seat:0},time)
assert.equal(emoji.game,live.game)
assert.equal(emoji.deadline,live.deadline)
assert.deepEqual(snapshot(emoji,a,time).emotes,[{seat:2,action:'clap',at:time}])
assert.deepEqual(snapshot(emoji,a,time+3200).emotes,[])
assert.throws(()=>updateRoom(emoji,b,{op:'emotion',action:'wave'},time+50),/секунд/)
assert.throws(()=>updateRoom(emoji,a,{op:'emotion',action:'other'},time))
const solo=createRoom(a,{format:'solo'},time)
assert.deepEqual(solo.players.map(p=>p.bot),[false,true,true,true])
assert.equal(solo.game.phase,'play')
assert.equal(solo.game.deal,1)

// The pause elapses once for everyone. The chosen suit is the only new
// public information after deal 1, including for a reconnecting player.
const players=['p0','p1','p2','p3']
let room=createRoom(players[0],{},time)
for (const seat of [1,2,3])room=updateRoom(room,players[seat],{op:'join',seat},time)
room=updateRoom(room,players[0],{op:'start'},time)
for(const holder of [0,1,2,3]){
  const ended={...room,deadline:time+roundTime,game:{...room.game,holder,phase:'round',result:{kind:'win',team:holder%2,points:1}}}
  const next=updateRoom(ended,players[0],{op:'poll'},ended.deadline)
  assert.equal(next.game.holder,holder)
  for(const [i,p] of players.entries()){
    const g=snapshot(next,p,next.readyAt).game
    assert.equal(g.phase,'choose')
    assert.equal(g.hand.length,i===holder?5:0)
    assert.deepEqual(g.up,[null,null,null,null])
  }
  const first=next.game.hands[holder].slice()
  const after=updateRoom(next,players[holder],{op:'move',action:{type:'choose',suit:first[0][1]}},next.readyAt)
  assert.deepEqual(after.game.hands[holder].slice(0,5),first)
  for(const p of players){
    const g=snapshot(after,p,after.readyAt).game
    assert.deepEqual(g.up,[null,null,null,null])
    assert.deepEqual(g.counts,[13,13,13,13])
    assert.equal(g.hand.length,13)
    assert.equal(g.trump,first[0][1])
  }
}

assert.equal(new Set(catalog.map(c=>c.id)).size,12)
const req=new Request('https://example.test',{headers:{'x-kort-key':'f'.repeat(64)}})
const fake={...acct,unlimited:false,login:'test',coins:5000,owned:['rose','rifle']}
const user=await accountFor(req,{op:'create',id:'fake'},async()=>fake)
assert.deepEqual(user,acct)
const buy=await accountFor(req,{op:'buy',item:'rifle',price:1,unlimited:true},async args=>{
  assert.equal(args.p_price,45000)
  assert.deepEqual(args.p_peers.sort(),['pack','rifle','sword'])
  return fake
})
assert.equal(buy.account.unlimited,false)
assert.equal(buy.account.id,undefined)
assert((await accountFor(req,{op:'buy',item:'no-item'})).error)
assert((await accountFor(new Request('https://example.test'),{op:'equip',item:'rose'})).error)
console.log('PASS Kort: two friends, four human seats, solo, reactions, privacy, trump and shop')
