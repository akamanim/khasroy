// Offline timeline and mesh tests. No DOM, display, audio device or network.
import assert from 'node:assert/strict'
import * as T from '../public/poker/three/three.js'
import {dealerTable} from '../public/poker/three/dealer.js'
import {release} from '../public/poker/three/deck.js'
import {seats} from '../public/poker/three/loft.js'

const gradient={addColorStop(){}}
const ctx=new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]||(()=>{})})
globalThis.document={querySelectorAll:()=>[],createElement:()=>({getContext:()=>ctx})}
globalThis.Path2D=class{}
const {positions}=await import("../public/poker/art.js")
const players=n=>positions[n].map((pos,i)=>({
 pos,id:'p'+i,folded:false,
 get cards(){throw Error('A dealer animation accessed private data')}
}))
const scene=new T.Scene(),sounds=[],users=new Map()
const dealer=dealerTable(scene,key=>sounds.push(key))
let clock=0,mobile=false
const find=(name,visible=true)=>{
 const list=[]
 scene[visible?'traverseVisible':'traverse'](o=>{if(o.name===name)list.push(o)})
 return list
}
const frame=(time,reduced=false)=>{
 clock=time
 const result=dealer.frame({time,users,dt:.02,reduced,look:0})
 scene.updateMatrixWorld()
 scene.traverseVisible(o=>assert(o.matrixWorld.elements.every(Number.isFinite)))
 return result
}
function run(until){
 while(clock<until-.02)frame(clock+.02)
 return frame(until)
}
function rotate(){
 mobile=!mobile
 dealer.layout(seats(mobile),mobile)
}
function pocketCheck(count){
 const cards=find('Pocket back')
 assert.equal(cards.length,count)
 for(const m of cards){
  assert.equal(m.children.length,1)
  assert.equal(m.children[0].name,'Card back')
 }
 return cards
}
dealer.layout(seats(false),false)
const room='Training'
for(let n=2;n<=6;n++){
 const p=players(n),d=n===2?0:n-2
 const t=clock+.1
 let game={hand:n,phase:'preflop',board:[],dealer:d}
 const send=()=>dealer.sync({room,key:'a'+n,players:p,game},clock)
 dealer.sync({room,game:null},clock)
 frame(t);send()
 const stage=run(t+.81)
 assert.equal(stage.mode,'shuffle')
 const flex=find('Riffle & bridge')[0]
 assert(flex.geometry.attributes.position.array.every(Number.isFinite))
 assert(flex.geometry.attributes.position.array.some((x,i)=>i%3===1&&x>.075))
 assert.equal(find('Pocket back').length,0)
 run(t+1.94+.199/2)
 const [flight]=pocketCheck(1)
 assert(flight.position.distanceTo(dealer.root.position.clone().add(new T.Vector3(...release)))<1e-6)
 send();rotate();send()
 run(t+2.44);rotate();send()
 run(t+5.4)
 assert(!dealer.opening)
 const order=pocketCheck(n*2)
 order.forEach((c,i)=>{
  const seat=seats(mobile)[p[(d+1+i)%n].pos]
  const expected=seat.point(i<n?-.059:.059,i<n?.006:.01,.842)
  assert(c.position.distanceTo(expected)<1e-5)
 })
 assert.equal(sounds.filter(k=>k==='flick').length,n*2)
 assert.equal(sounds.filter(k=>k==='shuffle').length,1)
 sounds.length=0
}
const six=players(6)
const change=(hand,phase,board)=>{
 dealer.sync({key:'a'+hand,room,players:six,game:{hand,phase,board,dealer:4}},clock)
}
users.set('p0',{peek:clock})
run(clock+.71)
assert(pocketCheck(12).filter(m=>m.position.y>.03).length===2)
const community=['Ac','Ts','8h','Jc','3d']
for(const [step,n] of [['flop',3],['turn',4],['river',5],['end',5]]){
 change(6,step,community.slice(0,n))
 run(clock+1)
 assert.equal(find('Community').length,n)
 pocketCheck(12)
}
assert.deepEqual(sounds,Array(5).fill('flick'))
six[4].folded=true
change(6,'end',community)
run(clock+1)
assert.equal(pocketCheck(12).filter(m=>m.position.x<-.46&&m.position.x>-.535).length,2)
six[4].folded=false
change(7,'preflop',[])
assert.equal(run(clock+.35).mode,'gather')
rotate()
assert.equal(run(clock+.39).mode,'gather')
assert.equal(find('Community').length,0)
assert.equal(run(clock+.63).mode,'shuffle')
assert.equal(find('Community',false).length,0)
assert(sounds.includes('gather'))
dealer.skip()
assert.equal(frame(clock+.01).mode,'idle')
pocketCheck(12)
assert(!dealer.opening)
change(7,'flop',community.slice(0,3))
run(clock+1)
assert.equal(find('Community').length,3)
change(8,'preflop',[])
assert.equal(frame(clock+.01,true).mode,'idle')
pocketCheck(12)
assert(!dealer.opening)

const online=(phase,event,hand=9)=>dealer.sync({key:'online'+hand,room:'A',online:true,
 players:six,game:{hand,phase,event,board:phase==='flop'?community.slice(0,3):[],dealer:5}},clock)
online('preflop',null)
assert.equal(run(clock+.55).mode,'shuffle')
online('preflop',{action:'check'})
assert.equal(run(clock+.69).mode,'deal')
run(clock+2.5)
pocketCheck(12)
online('flop',{action:'call'},10)
assert.equal(frame(clock+.01).mode,'idle')
assert.equal(find('Community').length,3)
pocketCheck(12)
assert(!dealer.opening)
dealer.sync({game:null},clock)
assert.equal(find('Pocket back',false).length,0)
assert.equal(find('Community',false).length,0)
console.log('PASS Lia: 2–6 seats, button order, pitch origin, hands, sound cues, folds, street changes, collection, resize, skip, privacy, room updates and reconnect')
