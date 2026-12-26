// node tests/kort-rooms.mjs
import assert from 'node:assert/strict'
import { bot, view } from '../public/kort/rules.js'
import { dealPlan, lengths } from '../public/kort/dealing.js'
import { createRoom, updateRoom, snapshot } from '../supabase/functions/khasroy-kort/room.js'

const eq=assert.deepEqual
const keys=Array.from('abcde',c=>c.repeat(64))
const [owner,guest,partner,other,stranger]=keys
const players=[0,1,2,3]
const time=10000
const profile={name:'   Аль  Джан\n\tСовсемДлинноеИмя',avatar:13}
const create=()=>createRoom(owner,profile,time)
const poll=(room,at,who=owner)=>updateRoom(room,who,{op:'poll'},at)
const launch=room=>updateRoom(room,owner,{op:'start'},time)
const act=(room,who,action,at=room.readyAt)=>updateRoom(room,who,{op:'move',action},at)
const suggestion=room=>bot(view(room.game,room.game.turn),room.game.turn)

// The open thirteenth is part of the last four, not another lap.
// Every lap includes one full second from landing to the next motion.
for(const dealer of players){
  const order=players.map(i=>(dealer+i+1)%4)
  const full=dealPlan('full',dealer)
  const first=dealPlan('first',dealer)
  const rest=dealPlan('rest',dealer)
  eq(first.seq.length,1)
  eq(full.seq.length,12)
  assert(full.duration>5200)
  eq([...first.seq,...rest.seq].map(p=>[p.seat,p.n]),
    full.seq.map(p=>[p.seat,p.n]))
  for(const plan of [full,rest]){
    eq(plan.duration,lengths[plan.step])
    const counts=players.map(i=>plan.step==='rest'&&i===order[0]?5:0)
    const waves=[0,1,2].map(w=>plan.seq.filter(p=>p.wave===w))
    waves.forEach((packets,w)=>{
      eq(packets.map(p=>p.seat),plan.step==='rest'&&!w?order.slice(1):order)
      for(const p of packets){
        eq(p.n,w===0?5:4)
        eq(p.reveal,plan.step==='full'&&w===2)
        assert(p.land>p.handAt&&p.handAt>=p.start)
        counts[p.seat]+=p.n
      }
      eq(counts,Array(4).fill([5,9,13][w]))
      const land=packets.at(-1).land
      const next=waves[w+1]?.[0].start??plan.duration
      eq(next-land,1000)
      const late=dealPlan(plan.step,dealer,plan.duration-land-200)
      eq(late.offset,land+200)
      eq(late.seq,plan.seq)
    })
  }
}

for (const hash of [null,undefined,'',' ',{}]) {
  assert.throws(()=>createRoom(hash,{},time),/ключ/)
  assert.throws(()=>snapshot(create(),hash,time),/ключ/)
  assert.throws(()=>updateRoom(create(),hash,{op:'join'},time),/ключ/)
}
const lobby=create()
const me={name:'Аль Джан Совсе',avatar:13,bot:false}
eq(snapshot(lobby,owner,time),{players:[me,null,null,null],me:0,game:null,host:true,remaining:0,delay:0})
assert.equal(poll(lobby,time),lobby)
assert.equal(updateRoom(lobby,owner,{op:'join',name:'Смена',seat:3},time),lobby)
assert.throws(()=>updateRoom(lobby,stranger,{op:'poll'},time),/в комнату/)
assert.throws(()=>updateRoom(lobby,owner,{op:'bad'},time),/Неизвестное/)
assert.throws(()=>act(lobby,owner,{}),/нет активного/)
assert.throws(()=>updateRoom(lobby,partner,{op:'join',seat:0},time),/занято/)
for (const seat of [4,-1,'2',1.1,{}]) {
  assert.throws(()=>updateRoom(lobby,partner,{op:'join',seat},time),/место/)
  assert.throws(()=>updateRoom(lobby,owner,{op:'seat',seat},time),/место/)
}
const two=updateRoom(lobby,partner,{op:'join',name:'<>',avatar:13},time)
eq(snapshot(two,partner,time).me,2)
eq(snapshot(two,partner,time).host,false)
eq(two.players[2].name,'Игрок')
assert.throws(()=>updateRoom(two,partner,{op:'start'},time),/хозяин/)
assert.throws(()=>updateRoom(two,owner,{op:'seat',seat:2},time),/занято/)
const change=updateRoom(two,owner,{op:'seat',seat:3},time)
eq([change.host,change.players[0],change.players[3].hash],[3,null,owner])
eq([two.host,two.players[3],two.players[0].hash],[0,null,owner])
const handover=updateRoom(change,owner,{op:'leave'},time)
eq(handover.host,2)
eq(handover.players[3],null)
eq(snapshot(handover,owner,time).me,-1)
const assigned=updateRoom(two,guest,{op:'join',seat:3,avatar:9},time)
eq(snapshot(assigned,guest,time).me,3)
eq(assigned.players[3].avatar,9)
const three=updateRoom(two,guest,{op:'join',name:'🕹 Юсуф',avatar:-9},time)
const four=updateRoom(three,other,{op:'join',name:'Карим',avatar:6},time)
eq(four.players.map(p=>p.hash),keys.slice(0,4))
eq(four.players[1].name,'Юсуф')
assert.throws(()=>updateRoom(four,stranger,{op:'join'},time),/нет свободных/)
const avatars=four.players.map(p=>p.avatar)
eq(new Set(avatars).size,4)
assert(avatars.every(id=>[0,2,3,5,6,7,9,11,13].includes(id)))

const game=launch(four)
assert.throws(()=>launch(game),/идёт матч/)
assert.throws(()=>updateRoom(game,guest,{op:'seat',seat:2},time),/нельзя/)
assert.throws(()=>updateRoom(game,stranger,{op:'join'},time),/идёт матч/)
eq(snapshot(game,stranger,time).game,null)
assert.equal(updateRoom(game,partner,{op:'join'},time),game)
eq(game.readyAt,time+lengths.full)
eq(game.deadline,time+lengths.full+35000)

for(const i of players) {
  const snap=snapshot(game,keys[i],time+200)
  eq([snap.delay,snap.remaining,snap.me,snap.host],[lengths.full-200,lengths.full-200+35000,i,i===0])
  eq(snap.game.hand,game.game.hands[i])
  assert(!('hands' in snap.game || 'deck' in snap.game))
  assert(!keys.some(k=>JSON.stringify(snap).includes(k)))
  snap.players[i].avatar=150
  snap.game.hand.pop()
  eq(game.game.hands[i].length,13)
  eq(game.players[i].avatar,avatars[i])
}
const first=game.game.turn
const action=suggestion(game)
const current=keys[first]
assert.throws(()=>act(game,current,action,game.readyAt-1),/окончания раздачи/)
assert.throws(()=>act(game,current,action,game.deadline),/вышло/)
assert.throws(()=>act(game,current,{type:'next'}),/перехода/)
assert.throws(()=>act(game,keys[(first+1)%4],{...action,seat:first}),/другого игрока/)
assert.throws(()=>act(game,current,{type:'play',card:'XX'}),/нельзя/)
const played=act(game,current,action)
eq(game.game.table.length,0)
assert(played.game.table.length===1 || played.game.phase==='choose')
const late=poll(game,game.deadline+100000)
eq(late.game.phase,played.game.phase)
eq(late.game.table,played.game.table)
eq(late.readyAt,game.deadline+100000+(played.game.phase==='choose'?lengths.first:0))
assert.equal(poll(late,game.deadline+100000),late)

// A departed player loses access to the hand and the replacement cannot
// shorten the deal animation or receive a player's 35-second turn.
const left=updateRoom(game,current,{op:'leave'},time+10)
eq(left.players[first].bot,true)
eq(left.players[first].avatar,avatars[first])
eq(left.deadline,game.readyAt+1250)
eq(left.host,first===0?1:0)
eq(snapshot(left,current,time).game,null)
assert.throws(()=>updateRoom(left,current,{op:'join'},time),/идёт матч/)
assert.throws(()=>poll(left,left.deadline,current),/в комнату/)
assert.equal(poll(left,left.deadline-1,keys[left.host]),left)
eq(poll(left,left.deadline,keys[left.host]).game.phase,played.game.phase)
let closing=left
for (const key of keys.slice(0,4)) if(key!==current) closing=updateRoom(closing,key,{op:'leave'},time+20)
eq(closing,{players:[null,null,null,null],game:null,host:-1,deadline:0,readyAt:0})

// Guaranteed timing coverage across deals even if an actual match ends in
// a first-deal at-kort. Engine scoring and deal order have their own tests.
const end={...game,game:{...game.game,phase:'round',result:{team:0,kind:'win',points:1}}}
const choose=poll(end,end.deadline)
eq(choose.game.phase,'choose')
eq(choose.readyAt,end.deadline+lengths.first)
const holder=keys[choose.game.holder]
eq(snapshot(choose,holder,end.deadline).game.hand.length,5)
assert.throws(()=>act(choose,holder,{type:'choose',suit:'13'}))
for(const key of keys.slice(0,4))if(key!==holder)eq(snapshot(choose,key,choose.readyAt).game.hand,[])
const rest=act(choose,holder,{type:'choose',suit:choose.game.hands[choose.game.holder][0][1]})
eq(rest.game.phase,'play')
eq(rest.readyAt,choose.readyAt+lengths.rest)
eq(rest.game.hand,undefined)
eq(snapshot(rest,holder,rest.readyAt).game.hand.length,13)

let solo=launch(lobby)
eq(solo.players.slice(1).map(p=>p.name),['Арсен','Ричард','Джеймс'])
let steps=0
let now=time
while(solo.game.phase!=='over') {
  assert(++steps<10000)
  const {game:g,readyAt,deadline}=solo
  const wait=({trick:3200,round:2200})[g.phase]??(solo.players[g.turn].bot?1250:35000)
  eq(deadline-readyAt,wait)
  assert.equal(poll(solo,deadline-1),solo)
  if(g.phase==='trick'||g.phase==='round') {
    assert.throws(()=>act(solo,owner,{type:'next'}),/перехода/)
  }
  now=deadline
  const prev=JSON.stringify(solo)
  const next=poll(solo,now)
  eq(JSON.stringify(solo),prev)
  const delay=next.game.phase==='choose'?lengths.first:g.phase==='choose'?lengths.rest:0
  eq(snapshot(next,owner,now).delay,delay)
  solo=JSON.parse(JSON.stringify(next))
}
eq(snapshot(solo,owner,now).remaining,0)
assert.equal(poll(solo,now+100000),solo)
const newGuest=updateRoom(solo,guest,{op:'join'},now)
eq(snapshot(newGuest,guest,now).game,null)
eq(newGuest.players[2].hash,guest)
const rematch=updateRoom(solo,owner,{op:'start'},now)
eq(rematch.game.scores,[0,0])
eq(rematch.readyAt,now+lengths.full)
eq(rematch.players,solo.players)
console.log('Kort room tests passed, including a full match of',steps,'clock-driven transitions')
