// Run offline with Node 22.13+ using node --experimental-strip-types tests/sky-holdem.mjs
import assert from "node:assert/strict"
import {randomInt} from "node:crypto"
import {createGame, move, nextHand, tick, view} from "../supabase/functions/skyline-poker/holdem.ts"
import {createGame as practiceGame, view as practiceView} from "../public/poker/training.js"
const players=(stacks, bot=false)=>stacks.map((stack,i)=>({id:'p'+i,name:'Гость '+i,bot,avatar:i,color:i,stack}))
const table=(...stacks)=>createGame(players(stacks),0)
const send=(g,act,n=0)=>move(g,g.players[g.turn].id,act,n,g.deadline-29999)
const opts=g=>view(g,g.players[g.turn].id).legal
const total=g=>g.players.reduce((s,p)=>s+p.stack+(g.phase==='end'?0:p.total),0)
const checkThrough=g=>{while(g.phase!=='end')send(g,opts(g).call?'call':'check')}
const rig=(g,board,hands)=>{
  const [a,b,c,d,e]=board.split(' ')
  g.deck=[e,'X',d,'X',c,b,a,'X']
  g.players.forEach((p,i)=>p.cards=hands[i].split(' '))
  const deck=[a,b,c,d,e,...g.players.flatMap(p=>p.cards)]
  assert.equal(deck.length,new Set(deck).size)
}
const full=g=>JSON.parse(JSON.stringify(g))
{
 const seated=players([5000,5000])
 Object.assign(seated[0],{skin:4,ownedSkins:[2,4]})
 for(const [start,show] of [[createGame,view],[practiceGame,practiceView]]){
   const g=start(seated,0)
   const seen=show(g,'p1')
   assert.deepEqual(seen.players.map(p=>p.skin),[4,0])
   assert.equal('ownedSkins' in seen.players[0],false)
   assert.equal('ownedSkins' in g.players[0],false)
   assert.deepEqual(seen.players[0].cards,[])
 }
}
{
 const g=table(5000,5000), before=full(g)
 assert.equal(g.dealer,0);assert.equal(g.small,0);assert.equal(g.big,1);assert.equal(g.turn,0)
 assert.deepEqual(opts(g),{call:25,min:100,max:5000,canRaise:true,canAllIn:true})
 assert.equal(view(g,'p0').players[0].cards.length,2)
 assert.equal(view(g,'p0').players[1].cards.length,0)
 assert.equal(view(g,'x').players.flatMap(p=>p.cards).length,0)
 assert.equal(view(g,'x').deck,undefined)
 assert.equal(view(g,'p1').legal,null)
 for(const n of [-5,0,51,99,5001,5001.25,NaN,null,true,"120"])assert.throws(()=>send(g,'raise',n))
 for(const act of ['check','xxx'])assert.throws(()=>send(g,act))
 assert.throws(()=>move(g,'p1','fold',0,1))
 assert.throws(()=>move(g,'p0','call',0,30000))
 assert.throws(()=>nextHand(g,50))
 assert.deepEqual(g,before)
 send(g,'call');assert.equal(g.turn,1);assert.equal(opts(g).call,0);assert.throws(()=>send(g,'call'))
 send(g,'check');assert.equal(g.phase,'flop');assert.equal(g.turn,1);assert.equal(g.board.length,3)
 send(g,'raise',150);assert.equal(opts(g).min,300);send(g,'call')
 assert.equal(g.phase,'turn');assert.equal(g.board.length,4);assert.equal(g.turn,1)
 checkThrough(g)
 assert.equal(g.phase,'end'); assert.equal(g.winners.length>0,true)
 for(const id of ['p0','p1','x']){
   const seen=view(g,id)
   assert.equal(seen.showdown,true)
   assert.deepEqual(seen.players.map(p=>p.cards),g.players.map(p=>p.cards))
   assert.deepEqual(practiceView(g,id),seen)
   seen.players[1].cards.length=0
   assert.equal(g.players[1].cards.length,2)
 }
 assert.equal(total(g),10000)
 assert.equal(view(g,'p0').pot,400)
 nextHand(g,900000);assert.equal(g.hand,2);assert.equal(g.turn,1);assert.equal(g.small,1);assert.equal(g.big,0)
 send(g,'fold');assert.equal(g.showdown,false);assert.equal(view(g,'p1').players[0].cards.length,0)
 assert.equal(view(g,'x').players.flatMap(p=>p.cards).length,0)
 assert.equal(total(g),10000)
 nextHand(g,900001,players([5000,5000,5000,5000]))
 assert.equal(g.dealer,2)
 assert.equal(g.turn,1)
 assert.equal(new Set([...g.deck,...g.players.flatMap(p=>p.cards)]).size,52)
 assert.equal(g.players[1].bet,0)
}
console.log('PASS Heads-up, legal actions, privacy, rejection, rotation, fresh deck')
{
 const g=table(5000,5000,5000)
 const a=full(g)
 tick(g,29999);assert.deepEqual(a,g)
 tick(g,30000);assert.equal(g.players[0].folded,true);assert.equal(g.turn,1)
 send(g,'call');assert.equal(g.turn,2);tick(g,g.deadline)
 assert.equal(g.turn,1);assert.equal(g.phase,'flop')
 assert.equal(g.players[2].folded,false)
 send(g,'fold');assert.equal(g.phase,'end');assert.equal(total(g),15000)
 assert.equal(g.winners[0],'p2')
}
console.log('PASS Idle player auto-check/fold, blind option')
{
 const g=table(5000,5000,5000)
 send(g,'fold');send(g,'fold')
 nextHand(g,500,g.players.slice(1))
 assert.equal(g.players[g.dealer].id,'p2')
 assert.equal(g.players[g.big].id,'p1')
}
{
 // A full raise, a short all-in, then an incomplete call. No re-raising permitted.
 const g=table(5000,280,5000)
 send(g,'raise',200);assert.equal(opts(g).min,350)
 send(g,'allin');assert.equal(opts(g).min,430)
 send(g,'call');assert.equal(opts(g).call,80)
 assert.equal(opts(g).canRaise,false);assert.equal(opts(g).canAllIn,false)
 assert.throws(()=>send(g,'allin'))
 assert.throws(()=>send(g,'raise',430))
 send(g,'call'); assert.equal(g.phase,'flop')
 checkThrough(g);assert.equal(total(g),10280)
 const h=table(5000,280,350)
 send(h,'raise',200);send(h,'allin');send(h,'allin')
 assert.equal(opts(h).call,150);assert.equal(opts(h).canRaise,false)
 send(h,'call');assert.equal(h.phase,'end');assert.equal(total(h),5630)
 const j=table(280,350,5000,5000)
 send(j,'raise',200);send(j,'allin');send(j,'allin');send(j,'call')
 assert.equal(opts(j).call,150);assert.equal(opts(j).canRaise,true);assert.equal(opts(j).min,500)
 send(j,'raise',500);send(j,'fold');assert.equal(j.phase,'end')
 assert.equal(total(j),10630)
}
console.log('PASS Incomplete raises, cumulative re-opening, no raising against all-in')
{
 const g=table(100,250,500)
 rig(g,'2c 5h 8s 9c Th',['As Ad','Ks Kd','Qs Qd'])
 send(g,'allin');send(g,'allin');send(g,'call')
 assert.deepEqual(g.players.map(p=>p.win),[300,300,0])
 assert.equal(total(g),850);assert.equal(g.showdown,true)
 assert.deepEqual(g.players.map(p=>p.stack),[300,300,250])
 const h=table(5000,100,2000)
 rig(h,'2c 5h 8s 9c Th',['As Ad','Ks Kd','Qs Qd'])
 send(h,'allin');send(h,'allin');send(h,'fold')
 assert.equal(view(h,'p2').players[2].cards.length,2)
 assert.equal(view(h,'p0').players[2].cards.length,0)
 assert.deepEqual(view(h,'x').players.flatMap(p=>p.cards),['As','Ad','Ks','Kd'])
 for (const player of h.players)assert.deepEqual(view(h,player.id).players.flatMap(p=>p.cards),
   h.players.flatMap(p=>!p.folded||p.id===player.id?p.cards:[]))
 assert.deepEqual(h.players.map(p=>p.win),[250,0,0])
 assert.deepEqual(h.players.map(p=>p.stack),[5150,0,1950])
 assert.equal(total(h),7100)
 const j=table(5000,5000,5000)
 rig(j,'2c 5h 8s 9c Th',['As Qd','Ks Kd','Ac Qc'])
 send(j,'raise',55+50);send(j,'fold');send(j,'call')
 // Both have the same best 5; pot 235, extra chip goes clockwise from the button to p2.
 checkThrough(j)
 assert.deepEqual(j.players.map(p=>p.win),[117,0,118]);assert.equal(total(j),15000)
 const k=table(9,18);assert.equal(k.phase,'end');assert.equal(total(k),27)
 const m=table(5000,15);assert.equal(m.phase,'end');assert.equal(total(m),5015)
 const n=table(100,30);assert.equal(opts(n).call,5);assert.equal(opts(n).canRaise,false)
 send(n,'call');assert.equal(n.phase,'end');assert.equal(total(n),130)
}
console.log('PASS Main and side pots, folded cards, uncalled return, odd-chip split, short blinds')
for(const [board,h1,h2,label,win] of [
 ['2s 5d 7h 8c Kd','Ah Td','Qc Jc','Старшая карта',0],
 ['2s 5d 7h 8c Kd','Ad Ah','Kh Td','Пара',0],
 ['9s 5d Kh 8c Kd','9h Ah','9c Qd','Две пары',0],
 ['9s 5d Kh 8c Kd','9h Ah','Kc Qd','Тройка',1],
 ['As 2d 3h 4c Kd','5h Ah','6c 5d','Стрит',1],
 ['Ac 2d 3h 4c Kd','5h Ah','Kh Ks','Стрит',0],
 ['2s 3s 6s 8c Kd','9s As','Ks Qs','Флеш',0],
 ['Kh Qs Ks Qd 2d','Qc Ac','Kc 2s','Фулл-хаус',1],
 ['Kh Qs Ks Qd 2d','Qc Qh','Kc 2s','Каре',0],
 ['Kh Ks Kc Kd 2d','Qc Qh','Ac 2s','Каре',1],
 ['As 2s 3s 4s Ad','Ah Ac','5s Jd','Стрит-флеш',1],
 ['As Ks Qs Js Ad','Ah Ac','Ts 5d','Роял-флеш',1],
 ['As Ks Qs Js Ts','Ah Ac','Th 5d','Роял-флеш',2],
]){
 const g=table(5000,5000)
 rig(g,board,[h1,h2]);checkThrough(g)
 assert.equal(total(g),10000)
 assert.equal(view(g,'p'+(win%2)).strength,label)
 if(win===2)assert.equal(g.winners.length,2);else assert.deepEqual(g.winners,['p'+win])
}
{
 // Even when all five cards are on the board, the river alone is not a showdown.
 const g=table(200,200)
 while(g.phase!=='river')send(g,opts(g).call?'call':'check')
 for(const read of [view,practiceView]){
   assert.equal(read(g,'x').showdown,false)
   assert.deepEqual(read({...g,showdown:true},'x').players.flatMap(p=>p.cards),[])
 }
 send(g,'raise',50);send(g,'fold')
 for(const read of [view,practiceView]){
   assert.equal(read(g,'x').showdown,false)
   assert.deepEqual(read({...g,showdown:true},'x').players.flatMap(p=>p.cards),[])
 }
}
console.log('PASS All hand categories, wheel, kickers, two trips, playing board')
for(let i=0;i<6000;i++){
 const n=randomInt(2,7)
 const stacks=Array.from({length:n},()=>randomInt(1,randomInt(100)<36 ? 95: 5100))
 const initial=stacks.reduce((s,x)=>s+x,0)
 let g=table(...stacks)
 for(let t=0;g.phase!=='end';++t){
   assert.ok(t<800)
   assert.equal(total(g),initial)
   const p=g.players[g.turn];assert.ok(!p.folded&&!p.allIn&&p.stack>0)
   assert.ok([...g.deck,...g.players.flatMap(p=>p.cards),...g.board].length<=52)
   const {min,max,call,canRaise,canAllIn}=opts(g)
   assert.ok(call>=0&&call<=p.stack&&Number.isInteger(call))
   assert.ok(min>=50)
   const roll=randomInt(100)
   if(roll<4)tick(g,g.deadline)
   else if(roll<14)send(g,'fold')
   else if(roll<31&&canAllIn)send(g,'allin')
   else if(roll<56&&canRaise)send(g,'raise',randomInt(min,max+1))
   else send(g,call?'call':'check')
   if(t===3)g=full(g)
 }
 const shown=g.players.flatMap(p=>g.showdown&&!p.folded?p.cards:[])
 for(const read of [view,practiceView]){
   const seen=read(g,'waiting')
   assert.deepEqual(seen.players.flatMap(p=>p.cards),shown)
   assert.equal(seen.showdown,g.showdown)
 }
 assert.ok(g.players.every(p=>Number.isSafeInteger(p.stack)&&p.stack>=0&&p.win>=0))
 assert.equal(total(g),initial)
 assert.equal(g.players.reduce((s,p)=>s+p.win,0),view(g,'x').pot)
 assert.equal(g.deck.length+2*n+g.board.length+[0,0,0,1,2,3][g.board.length],52)
}
console.log('PASS 6000 randomized legal hands (2–6 players), chip accounting, serialization')
for(let i=0;i<30;i++){
 const g=createGame(players(Array(6).fill(5000),true),0)
 let t=0
 while(g.phase!=='end'){
  const before=full(g)
  tick(g,g.botDue-1);assert.deepEqual(before,g)
  tick(g,g.botDue);assert.notDeepEqual(before,g)
  assert.ok(t++<600)
 }
 assert.equal(total(g),30000)
}
console.log('PASS 30 games of 6 bots with turn scheduling and no leaks.')
// Independently enumerate all 21 5-card sets on 10,000 random boards.
{
 const order='23456789TJQKA'
 function five(cards) {
   const r=cards.map(c=>order.indexOf(c[0])+2).sort((a,b)=>b-a)
   const grouped=[...new Set(r)].map(n=>[r.filter(x=>x===n).length,n]).sort((a,b)=>b[0]-a[0]||b[1]-a[1])
   const f=cards.every(c=>c[1]===cards[0][1])
   const s=grouped.length===5?(r[0]-r[4]===4?r[0]:r.join()==='14,5,4,3,2'?5:0):0
   const a=grouped[0][0],b=grouped[1][0]
   const cat=f&&s?8:a===4?7:a===3&&b===2?6:f?5:s?4:a===3?3:a===2&&b===2?2:a===2?1:0
   const kick=s?[s]:grouped.map(x=>x[1])
   return [cat,...kick].reduce((x,y)=>x*15+y,0)*15**(5-kick.length)
 }
 function best(cards) {
   let top=0
   for(let i=0;i<7;i++)for(let j=i+1;j<7;j++)top=Math.max(top,five(cards.filter((_,k)=>k!==i&&k!==j)))
   return top
 }
 for(let i=0;i<10000;i++){
   const g=table(5000,5000)
   checkThrough(g)
   const a=best([...g.board,...g.players[0].cards]), b=best([...g.board,...g.players[1].cards])
   const actual=g.players.map(p=>p.win)
   assert.deepEqual(actual,a>b?[100,0]:a<b?[0,100]:[50,50])
 }
}
console.log('PASS Independent 5-card reference evaluator agrees on 10,000 random 7-card comparisons.')
