// node tests/kort-rules.mjs
import assert from 'node:assert/strict'
import {start, move, view, legal, bot, declarations, rows} from '../public/kort/rules.js'

const seats=[0,1,2,3]
const ranks='23456789TJQKA'
const cards=[...'SHCD'].flatMap(s=>Array.from(ranks,r=>r+s))
const sequence=seed=>()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296)
const random=sequence(20261226)
const eq=assert.deepEqual
const step=(state,action)=>move(state,state.turn,action,random)
const next=state=>step(state,{type:'next'})
const play=(state,card,call)=>step(state,{type:'play',card,call})
const decide=(state,yes)=>step(state,{type:'bavan',yes})
const fixed=(hands,attrs={})=>({
  ...start({random}),hands,holder:0,dealer:3,turn:0,trump:'S',up:[null,null,null,null],...attrs
})
function trick(s,cards,call) {
  for(const [j,card] of cards.entries()) s=play(s,card,j===0?call:null)
  eq(s.phase,'trick')
  const n=next(s)
  eq(n.history.at(-1),{winner:s.turn,table:s.table})
  return n
}

// Prepare a deterministic permutation for packet-order tests via inverse
// Fisher-Yates draws. No custom test deck API in the production engine.
function permutation(order) {
  const source=[...cards],picks=[]
  for(let i=source.length-1;i>0;i--){
    const j=source.indexOf(order[i])
    assert(j<=i)
    picks.push((j+.5)/(i+1))
    ;[source[i],source[j]]=[source[j],source[i]]
  }
  return ()=>picks.shift()
}
const up=['QS','AS','AH','4D']
const pack=[...cards.filter(c=>!up.includes(c)),...up]
for(const dealer of seats) {
  const s=start({dealer,random:permutation(pack)})
  eq(s.dealer,dealer)
  eq(s.phase,'play')
  eq(s.holder,(dealer+2)%4) // first of two aces, clockwise
  eq(s.turn,s.holder)
  eq(s.trump,'S')
  for(const [idx] of seats.entries()){
    const seat=(dealer+1+idx)%4
    const expected=[...pack.slice(idx*5,idx*5+5),...pack.slice(20+idx*4,24+idx*4),
      ...pack.slice(36+idx*3,39+idx*3),pack[48+idx]]
    eq(s.hands[seat],expected)
    eq(s.up[seat],expected[12])
    const own=view(s,seat)
    eq(own.hand,expected)
    eq(own.counts,[13,13,13,13])
    eq(own.up,s.up)
    assert(!('deck' in own) && !('hands' in own))
    own.hand.pop()
    own.up.fill('XX')
    eq(s.hands[seat],expected)
    eq(s.up[seat],expected[12])
    if(seat!==s.turn) assert.throws(()=>move(s,seat,{type:'play', card:s.hands[seat][0]}))
  }
  for(const invalid of [-1,4,1.5,undefined,null,'0','__proto__']) {
    eq(view(s,invalid).hand,[])
    assert.throws(()=>move(s,invalid,{type:'next'}))
  }
}
assert.throws(()=>start({dealer:10}))
assert.throws(()=>start({random:()=>NaN}))
eq(rows(['KS','2H','AD','8D','2D','JS','AH','JC']),[['AD','8D','2D'],['KS','JS'],['AH','2H'],['JC']])
{
  // Must follow suit when possible, never forced to overtake or cut.
  const s=fixed([['KH','AS'],['2H','KC','3S','AH'],['9D','2S'],['AC','8S']])
  const prior=structuredClone(s)
  const t=play(s,'KH')
  eq(s,prior)
  eq(legal(t,1),['2H','AH'])
  assert.throws(()=>play(t,'3S'))
  assert.throws(()=>play(t,'KD'))
  assert.throws(()=>play(t,'2H','tsar'))
  const u=play(t,'2H')
  eq(legal(u,2),['9D','2S'])
  const a=play(play(u,'9D'),'AC')
  eq(a.turn,0)
  eq(a.tricks,[1,0])
  const b=play(play(u,'2S'),'8S')
  eq(b.turn,3)
  eq(b.tricks,[0,1])
  eq(next(b).turn,3)
  eq(next(b).table,[])
}
{
  // 13th card no longer shows in hand once played. The current trick and
  // the settled history give everyone the same public information.
  const t=start({random})
  const c=t.up[t.holder], a=play(t,c,'tsar')
  eq(a.up[t.holder],null)
  for (const seat of seats) eq(view(a,seat).table,[{card:c,call:'tsar',seat:t.holder}])
}
{
  const s=fixed([['AS','KS','QS','2H'],['4S','6H'],['3S','8H'],['2S','3H']])
  eq(declarations(s,0,'AS'),['tsar','trop'])
  eq(declarations(s,0,'2H'),[])
  eq(declarations({...s,tricks:[5,1]},0,'AS'),['tsar'])
  assert.throws(()=>play(s,'AS'))
  assert.throws(()=>play(s,'AS','seven'))
  assert.throws(()=>play(s,'2H','tsar'))
  const a=trick(s,['AS','4S','3S','2S'],'tsar')
  eq(a.blocked,0)
  eq(legal(a,0),['2H'])
  assert.throws(()=>play(a,'KS','tsar'))
  eq(play(a,'2H').blocked,null)
  const b=trick({...s,hands:[['AS','KS'],...s.hands.slice(1)]},['AS','4S','3S','2S'],'tsar')
  eq(legal(b,0),['KS']) // no nontrumps left
}
{
  const s=fixed([['2S','QS','AS','6H'],['3S','4S','5S','AD'],['KS','6S','7S','4H'],['8S','9S','TS','3D']])
  const a=trick(s,['2S','3S','KS','8S'],'trop')
  eq(a.turn,2)
  eq(a.run,{team:0,call:'trop',left:2})
  eq(legal(a,2),['6S','7S'])
  assert.throws(()=>play(a,'6S','trop'))
  const b=trick(a,['6S','9S','QS','4S'])
  eq(b.turn,0)
  eq(b.run.left,1)
  const c=trick(b,['AS','5S','7S','TS'])
  eq(c.run,null)
  eq(c.blocked,0)
  eq(legal(c,0),['6H'])
  const d=trick(s,['2S','5S','6S','TS'],'trop')
  eq(d.run,null)
  eq(d.blocked,null)
  eq(d.turn,3)
  const e=trick({...s,hands:[s.hands[0],s.hands[1],['KS','4H','3C','8C'],s.hands[3]]},
    ['2S','3S','KS','8S'],'trop')
  eq(e.run,null)
  eq(e.blocked,null)
}
{
  const s=fixed([['2S','3S','4S','5S','6S','7S','8S'],['AS'],['KS'],['QS']])
  eq(declarations(s,0,'2S'),['tsar','trop','seven'])
  const lost=trick(s,['2S','AS','KS','QS'],'seven')
  eq(lost.result,{team:1,kind:'broken',points:1})
  eq(lost.scores,[0,1])
  const partner=trick({...s,hands:[s.hands[0],['9S'],['AS'],['TS']]},['2S','9S','AS','TS'],'seven')
  eq(partner.result,{team:1,kind:'broken',points:1})
}
{
  const s=fixed([['AS','2S','AC','TC','9C','8C','7C','6C','5C','4C','3C','2C','2H'],[],[],[]])
  assert(view(s,0).canRedeal)
  assert(!view(s,2).canRedeal)
  assert.throws(()=>move(s,2,{type:'redeal'}))
  for (const picture of ['JH','QH','KH']) {
    const test=fixed([[picture,...s.hands[0].slice(1)],[],[],[]])
    assert(!view(test,0).canRedeal)
    assert.throws(()=>step(test,{type:'redeal'}))
  }
  const after=play(s,'AC')
  assert(!view(after,0).canRedeal)
  const r=step(s,{type:'redeal'})
  eq(r.phase,'choose')
  eq(r.turn,0)
  eq(r.deal,2)
  eq(r.holder,s.holder)
  eq(r.scores,s.scores)
  eq(view(r,0).counts,[5,0,0,0])
  eq(view(r,1).hand,[])
  eq(r.up,[null,null,null,null])
  eq(r.deck.length,47)
  assert.throws(()=>step(r,{type:'choose',suit:'X'}))
  for (const selected of ['13','H','C','D','S']){
    if(!r.hands[0].some(c=>c[1]===selected)){assert.throws(()=>step(r,{type:'choose',suit:selected}));continue}
    const u=step(r,{type:'choose',suit:selected})
    eq(u.hands[0].slice(0,5),r.hands[0])
    eq(u.trump,selected)
    eq(u.by13,false)
    eq(u.up,[null,null,null,null])
    eq(u.hands.flat().sort(),[...cards].sort())
  }
}
{
  // Seven leads to an offer, not immediate points. Accepting keeps playing.
  const all=[...'SHCD'].map(s=>Array.from(ranks,r=>r+s))
  let s=fixed(all)
  for(let i=0;i<7;i++) s=trick(s,all.map(h=>h[i]),i===0?'seven':null)
  eq(s.phase,'bavan')
  eq(s.scores,[0,0])
  assert.throws(()=>decide(s,1))
  assert.throws(()=>move(s,1,{type:'bavan',yes:true}))
  const banked=decide(s,false)
  eq(banked.result,{team:0,kind:'kort',points:5})
  eq(next(banked).holder,2)
  eq(next(banked).dealer,1)
  const at=decide({...s,holder:1},false)
  eq(at.result,{team:0,kind:'atkort',points:7})
  eq(at.phase,'over')
  let b=decide(s,true)
  eq(b.phase,'play')
  eq(b.bavan,0)
  eq(b.scores,[0,0])
  for(let i=7;i<13;i++) b=trick(b,all.map(h=>h[i]),'tsar')
  eq(b.phase,'over')
  eq(b.result,{team:0,kind:'bavan',points:10})
  const last=fixed([['AS'],['2C'],['4D'],['5H']],{bavan:0,tricks:[12,0],holder:1})
  eq(trick(last,['AS','2C','4D','5H'],'tsar').result,{team:0,kind:'atbavan',points:13})
  const miss=fixed([['2S'],['AS'],['3S'],['4S']],{bavan:0,tricks:[7,0]})
  const bad=trick(miss,['2S','AS','3S','4S'],'tsar')
  eq(bad.result,{team:1,kind:'miss',points:5})
  eq(bad.scores,[0,5])
}
{
  function outcome(scores,holder=0) {
    const s=fixed([['AD'],['3D'],['AH'],['2D']],{scores,holder,tricks:[6,4]})
    return trick(s,['AD','3D','AH','2D'])
  }
  eq(outcome([6,5]).phase,'over')
  eq(outcome([6,6]).phase,'round')
  eq(outcome([6,6]).overtime,true)
  eq(outcome([7,7]).phase,'round')
  eq(outcome([7,6]).phase,'over')
  eq(outcome([8,7]).phase,'over')
  eq(next(outcome([1,1])).dealer,3)
  eq(next(outcome([1,1],1)).holder,2)
  eq(next(outcome([1,1],1)).dealer,1)
}
let moves=0
for(let i=0;i<24;i++){
  let s=start({dealer:i%4,random})
  while(s.phase!=='over'){
    const seat=s.turn
    const visible=view(s,seat)
    const action=bot(visible,seat)
    eq(action,bot(s,seat))
    eq(legal(visible,seat),legal(s,seat))
    if (s.phase==='play') {
      eq(declarations(visible,seat,action.card),declarations(s,seat,action.card))
      const hidden=structuredClone(s)
      hidden.hands.forEach((h,j)=>{ if(j!==seat) h.fill('XX') })
      hidden.deck.fill('XX')
      eq(bot(hidden,seat),action)
      eq(view(hidden,seat),visible)
    }
    const used=[...s.history.flatMap(t=>t.table),...s.table].map(c=>c.card)
    eq([...used,...s.hands.flat(),...s.deck].sort(),[...cards].sort())
    eq(s.tricks[0]+s.tricks[1],s.history.length+Number(s.phase==='trick'))
    for(const j of seats) if(s.up[j]) assert(s.hands[j].includes(s.up[j]))
    s=step(s,action)
    assert(++moves<100000)
  }
  assert.throws(()=>step(s,{type:'next'}))
}
console.log('PASS KORT: dealing, legal moves, declarations, overtime, bavan, secrecy, 24 bot matches ('+moves+' actions)')
