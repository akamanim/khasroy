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
 assert.equal(stage.close,1)
 const flex=find('Riffle & bridge')[0]
 assert(flex.geometry.attributes.position.array.every(Number.isFinite))
 assert(flex.geometry.attributes.position.array.some((x,i)=>i%3===1&&x>.075))
 assert.equal(find('Pocket back').length,0)
 assert.equal(run(t+1.94+.199/2).close,1)
 const [flight]=pocketCheck(1)
 assert(flight.position.distanceTo(dealer.root.position.clone().add(new T.Vector3(...release)))<1e-6)
 send();rotate();send()
 run(t+2.44);rotate();send()
 assert.equal(run(t+5.4).close,0)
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
// Only the near edge should rise. Lifting the whole mesh or turning the
// local player's cards by PI once more would lift the wrong side.
assert.equal(pocketCheck(12).filter(m=>new T.Box3().setFromObject(m).max.y>.06).length,2)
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
const pitch=run(clock+.69)
assert.equal(pitch.mode,'deal')
assert.equal(pitch.close,1)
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
for(const narrow of [false,true]){
 const chairs=seats(narrow)
 dealer.layout(chairs,narrow)
 for(const {pos,id} of six){
  users.clear()
  const t=clock+.1
  users.set(id,{peek:t})
  const input={key:'check-'+narrow+pos,room:'A',online:true,players:six,me:id,marks:(1<<5)|2,
   game:{hand:pos+12,phase:'flop',board:community.slice(0,3),dealer:0}}
  dealer.sync(input,t)
  frame(t+.78)
  const backs=find('Pocket back')
  assert.equal(backs.length,12)
  const rims=find('Local combination')
  assert.equal(rims.length,2)
  assert.equal(rims.filter(m=>m.parent.name==='Community').length,1)
  const here=chairs[pos],seat=new T.Vector3(here.x,0,here.z)
  let elevated=0
  for(const group of backs){
   const back=group.children[0]
   assert.equal(back.name,'Card back')
   assert(!group.children.some(child=>child.name.startsWith('Card ' )&&child.name!=='Card back'))
   if(group.position.distanceTo(seat)>1.04){
    assert.equal(group.children.length,1)
    assert(new T.Box3().setFromObject(group).max.y<.02)
    continue
   }
   elevated++
   const near=new T.Vector3(),far=new T.Vector3()
   const p=back.geometry.attributes.position
   for(let i=0;i<p.count;i++){
    const point=new T.Vector3().fromBufferAttribute(p,i).applyMatrix4(back.matrixWorld)
    if(!i||point.y>near.y)near.copy(point)
    if(!i||point.y<far.y)far.copy(point)
   }
   assert(near.y>.08&&far.y<.016)
   assert(near.distanceTo(seat)<far.distanceTo(seat),'wrong direction at seat '+pos)
  }
  assert.equal(elevated,2)
  const marked=rims.find(m=>m.parent.name==='Pocket back').parent
  assert(marked.position.distanceTo(seat)<1)
  dealer.sync({...input,marks:0},t+2)
  frame(t+2.1)
  assert.equal(find('Local combination').length,0)
  for(const group of backs)assert(new T.Box3().setFromObject(group.children[0]).max.y<.02)
 }
}
console.log('PASS Near-edge curl and private gold outlines at all six seats on both screen layouts')
console.log('PASS Lia: 2–6 seats, button order, pitch origin, hands, sound cues, folds, street changes, collection, resize, skip, privacy, room updates and reconnect')

// Until every public condition is met, even asking for a hand throws. This
// includes the winner of an uncontested pot after a complete five-card board.
users.clear()
dealer.sync({game:null},clock)
function state(key,players,game={},online=true){
 return {key,players,room:'test',online,game:{phase:'end',showdown:true,board:community,dealer:0,...game}}
}
for(const [key,game] of [['river',{phase:'river'}],['missing',{showdown:undefined}],
 ['folds',{showdown:false}],['partial',{board:community.slice(0,4)}],['solo',{}]]){
 const p=players(6)
 if(key==='solo')p.slice(1).forEach(x=>x.folded=true)
 dealer.sync(state(key,p,game),clock)
 frame(clock+.01)
 pocketCheck(12)
 assert.equal(find('Showdown',false).length,0)
}
const hands=[['Ad','As'],['Js','8s'],['Kc','Qh'],['Tc','Kh'],['2s','7h'],['Jd','4s']]
function printable(n,fold=-1){
 return players(n).map((p,i)=>i===fold?Object.assign(p,{folded:true}):
  {pos:p.pos,id:p.id,cards:hands[i],win:i===0?380:0})
}
function checkFaceUp(p){
 const seen=find('Showdown')
 const visible=p.filter(s=>!s.folded&&s.cards.length===2)
 assert.equal(seen.length,2*visible.length)
 const names=seen.map(m=>{
  const print=m.children.find(c=>c.name.startsWith('Card ')&&c.name!=='Card back')
  assert(print?.visible)
  const normal=new T.Vector3(0,1,0).transformDirection(print.matrixWorld)
  assert(normal.y>.999,'incorrect face orientation')
  return print.name.slice(5)
 })
 assert.deepEqual(names.sort(),visible.flatMap(s=>s.cards).sort())
 const boxes=seen.concat(find('Community')).map(m=>new T.Box3().setFromObject(m.children[0]))
 for(let i=0;i<boxes.length;++i)for(let j=0;j<i;++j){
  const a=boxes[i],b=boxes[j]
  assert(a.min.x>b.max.x||a.max.x<b.min.x||a.min.z>b.max.z||a.max.z<b.min.z,'overlapping cards')
 }
}
for(const narrow of [false,true]){
 dealer.layout(seats(narrow),narrow)
 for(let n=2;n<=6;++n){
  const key='show-'+narrow+n,online=n%2===0
  const hidden=players(n)
  const p=printable(n,n>2?1:-1)
  const prior=state(key,hidden,{phase:'river',showdown:false},online)
  const complete=state(key,p,{},online)
  dealer.sync(prior,clock)
  dealer.skip()
  frame(clock+.04)
  pocketCheck(2*n)
  const start=clock
  sounds.length=0
  dealer.sync(complete,start)
  const end=dealer.until
  assert(Math.abs(end-start-(online?.72:.86))<1e-6)
  frame(start+.01)
  assert(!find('Showdown').some(m=>m.children.some(o=>o.visible&&o.name!=='Card back')))
  assert.equal(run(start+.31).mode,'reveal')
  assert(find('Showdown').some(m=>m.position.y>.08))
  dealer.sync(complete,clock)
  assert.equal(dealer.until,end)
  run(end+.25)
  assert.deepEqual(sounds,['flick'])
  checkFaceUp(p)
  const marks=find('Local combination')
  assert.equal(marks.length,3)
  assert.deepEqual(marks.map(m=>m.parent.children.find(o=>o.name.startsWith('Card ')&&o.name!=='Card back').name).sort(),
   ['Card Ac','Card Ad','Card As'])
  dealer.layout(seats(!narrow),!narrow)
  frame(clock+.01)
  checkFaceUp(p)
  dealer.layout(seats(narrow),narrow)
  const next=state('after-'+key,hidden,{phase:'preflop',showdown:false,board:[]},online)
  dealer.sync(next,clock)
  assert.equal(frame(clock+.04).mode,'gather')
  run(clock+1.16)
  assert.equal(find('Showdown',false).length,0)
 }
}
const open=printable(6,5)
dealer.sync(state('reconnect',open),clock)
assert.equal(frame(clock+.01).mode,'idle')
checkFaceUp(open)
assert.equal(find('Pocket back').length,2)
// Split pot on a shared straight. Both hands turn over, but none of the
// pocket cards should get the viewer's old private highlight.
const split=printable(2)
split[0].win=split[1].win=150
dealer.sync({...state('split',split,{board:['2s','3d','4h','5c','6s']}),me:'p0',marks:127},clock)
frame(clock+.01)
checkFaceUp(split)
assert.equal(find('Local combination').length,5)
assert(find('Local combination').every(m=>m.parent.name==='Community'))
// Incomplete public packets must not turn up any private hands.
const missing=printable(6)
missing[1].cards=[]
dealer.sync(state('partial',missing),clock)
frame(clock+.01)
pocketCheck(12)
// A preflop all-in runs out the board first. Reduced motion skips to the
// same face-up result, without zoom, sound, or an extra reveal on the poll.
dealer.sync(state('all-in',players(6),{phase:'preflop',showdown:false,board:[]}),clock)
dealer.skip()
const runout=state('all-in',open)
dealer.sync(runout,clock)
assert(dealer.until>clock+1.6)
frame(clock+.2)
assert(!find('Showdown').some(m=>m.children.some(o=>o.visible&&o.name!=='Card back')))
sounds.length=0
assert.equal(frame(clock+.1,true).close,0)
checkFaceUp(open)
dealer.sync(runout,clock)
assert.equal(frame(clock+.25).mode,'idle')
checkFaceUp(open)
assert.deepEqual(sounds,[])
console.log('PASS Verified showdown only, face-up prints, split lanes, gold winners, collection, all-in, reconnect, reduced motion, online and local pitch camera')
