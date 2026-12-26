// node tests/kort-early.mjs
import assert from 'node:assert/strict'
import {start,move,view,legal,declarations} from '../public/kort/rules.js'
import {trickTime} from '../public/kort/dealing.js'
import {createRoom,updateRoom,snapshot} from '../supabase/functions/khasroy-kort/room.js'

const seats=[0,1,2,3],keys=seats.map(i=>'seat-'+i),time=10000
const play=card=>({type:'play',card})
const act=(room,i,action,now)=>updateRoom(room,keys[i],{op:'move',action},now)
const poll=(room,now)=>updateRoom(room,keys[0],{op:'poll'},now)
let lobby=createRoom(keys[0],{},time)
for(const seat of [1,2,3])lobby=updateRoom(lobby,keys[seat],{op:'join',seat},time)
function fixture(leader=0){
  const hands=seats.map(i=>[['QH','KC'],['AH','2D'],['JD','2S'],['9H','8C']][(i-leader+4)%4])
  const game={...start({random:()=>.5}),turn:leader,holder:leader,trump:'S',hands,up:hands.map(h=>h[0])}
  return {...lobby,game,readyAt:time,deadline:time+35000}
}

// Rotate the leader through every seat. All six reply orders must give
// the same winner for a cut or discard, including ordinary clockwise play.
for(const leader of seats)for(const cut of [false,true]){
  const pending=[1,2,3].map(i=>(leader+i)%4)
  const winner=pending[cut?1:0]
  const cards=['QH','AH',cut?'2S':'JD','9H']
  for(const first of pending)for(const second of pending){
    if(second===first)continue
    const last=pending.find(i=>i!==first&&i!==second)
    let room=fixture(leader),game=room.game,now=time
    for(const seat of [leader,first,second,last]){
      const card=cards[(seat-leader+4)%4],action=play(card)
      const before=room
      assert.ok(legal(view(game,seat),seat).includes(card))
      game=move(game,seat,action)
      room=act(room,seat,action,now+=100)
      assert.deepEqual(room.game,game)
      assert.deepEqual(game.table.at(-1),{seat,card,call:null})
      assert.equal(game.hands[seat].length,1)
      for(const i of seats){
        const snap=snapshot(room,keys[i],now).game
        assert.deepEqual(snap.table,game.table)
        assert.deepEqual(snap.hand,game.hands[i])
        const replied=game.table.some(t=>t.seat===i)
        assert.equal(legal(snap,i).length>0,!replied)
      }
      if(seat!==last){
        assert.equal(game.turn,pending.find(i=>!game.table.some(t=>t.seat===i)))
        assert.deepEqual(game.tricks,[0,0])
        assert.equal(room.deadline,seat===before.game.turn?now+35000:before.deadline)
      }
    }
    assert.equal(game.phase,'trick')
    assert.equal(game.turn,winner)
    assert.deepEqual(game.tricks,winner%2?[0,1]:[1,0])
    assert.equal(room.deadline,now+trickTime)
    assert.throws(()=>act(room,winner,play(game.hands[winner][0]),now+1))
    const settled=poll(room,room.deadline).game
    assert.deepEqual(settled,move(game,winner,{type:'next'}))
    assert.deepEqual(settled.history,[{winner,table:game.table}])
    assert.equal(settled.phase,'play')
    assert.equal(settled.turn,winner)
    for(const i of seats)assert.equal(legal(settled,i).length,i===winner?1:0)
  }
}

const initial=fixture()
assert.throws(()=>act(initial,3,play('9H'),time))
const led=act(initial,0,play('QH'),time)
assert.deepEqual(legal(led.game,3),['9H'])
assert.deepEqual(legal(led.game,2),['JD','2S'])
assert.deepEqual(declarations(led.game,2,'2S'),[])
assert.throws(()=>act(led,3,play('8C'),time+1))
assert.throws(()=>act(led,2,{...play('2S'),call:'tsar'},time+1))
assert.throws(()=>act(led,3,{...play('AH'),seat:1},time+1))
assert.throws(()=>act(led,3,{type:'redeal'},time+1))
assert.throws(()=>act(led,0,play('KC'),time+1))
const early=act(led,3,{...play('9H'),seat:1},time+100)
assert.equal(early.game.table.at(-1).seat,3)
assert.equal(early.game.up[3],null)
assert.throws(()=>act(early,3,play('8C'),time+101))
assert.throws(()=>move(early.game,3,play('8C')))

// The pending player may wait. Two fast replies neither restart their
// clock nor cause a second card to be taken from a seat on timeout.
const waiting=act(early,2,play('2S'),led.deadline-2)
assert.equal(waiting.deadline,led.deadline)
assert.equal(poll(waiting,led.deadline-1),waiting)
const timedOut=poll(waiting,led.deadline)
assert.equal(timedOut.game.phase,'trick')
assert.equal(timedOut.game.turn,2)
assert.deepEqual(timedOut.game.table.map(t=>t.seat),[0,3,2,1])
assert.deepEqual(timedOut.game.hands.map(h=>h.length),[1,1,1,1])
const botRoom=updateRoom(led,keys[1],{op:'leave'},time)
const third=act(botRoom,2,play('2S'),time+100)
assert.equal(third.deadline,botRoom.deadline)
const skipped=poll(third,botRoom.deadline)
assert.equal(skipped.game.turn,3)
assert.equal(skipped.deadline,botRoom.deadline+35000)
console.log('PASS Kort: all 48 local and online reply cases, seat ownership, suit, single play and clocks')
