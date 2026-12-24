import assert from 'node:assert/strict'
import {openHands,finale} from '../public/poker/finale.js'
globalThis.document={querySelectorAll:()=>[]}
const {emoji,titles}=await import('../public/poker/art.js')
const players=[['4d','4h'],['7s','6c'],['8h','2s']].map((cards,i)=>({id:'p'+i,cards,folded:i===2,win:i?0:60}))
const game={phase:'end',showdown:true,board:['4s','Ac','Ks','Jh','Th'],players}
const result=openHands(game)
assert.deepEqual(result.map(p=>p.id),['p0','p1'])
assert.equal(result[0].hand.label,'Тройка')
assert.equal(result[0].hand.marks,97)
for(const state of [null,{...game,showdown:false},{...game,phase:'river'},{...game,board:game.board.slice(0,4)},{...game,players:players.slice(0,1)},{...game,players:[players[0],{...players[1],cards:[]}]}])assert.deepEqual(openHands(state),[])
const ceremony=finale(game,1,2.34)
assert.equal(ceremony.frame(2.35).id,'')
assert.equal(ceremony.frame(3.4).id,'p0')
assert.equal(ceremony.frame(6.6).id,'')
assert(ceremony.poseAt(players[0])>2.34)
const walked=finale({...game,showdown:false},23,17)
assert.equal(walked.frame(24).id,'p0')
assert.equal(walked.frame(24).board,0)
for(let n=2;n<=6;n++){
 const players=Array.from({length:n},(_,i)=>({id:'id'+i,win:60,folded:false}))
 const split=finale({...game,players},10,10.98)
 const seen=new Set()
 for(let t=10;t<21;t+=.033){
  const {id,pct}=split.frame(t)
  if(id)seen.add(id)
  assert(pct>=0&&pct<=1)
 }
 assert.deepEqual([...seen],players.map(p=>p.id))
}
assert.equal(emoji.length,22)
assert.equal(new Set(titles).size,22)
console.log('PASS Public hand selection and highlights, winner closeups on contested and uncalled pots, split awards for 2–6 seats, 22 emotions')
