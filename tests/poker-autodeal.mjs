import assert from 'node:assert/strict'
import {nextDeal} from '../public/poker/auto-deal.js'
import {createGame,move,nextHand,view} from '../public/poker/training.js'

const a={id:'a',stack:5000,bot:false,online:true}
const b={id:'b',stack:5000,bot:false,online:true}
const bot={id:'bot',stack:0,bot:true,online:true}
const start=5000
const game=createGame([a,b],start)
assert.equal(nextDeal({game,me:a}),null)
move(game,game.players[game.turn].id,'fold',0,start+500)
const result=view(game,a.id)
assert.equal(result.phase,'end')
const practice=nextDeal({game:result,me:a})
assert.equal(practice.at,result.endedAt+3600)
assert.equal(nextDeal({home:true,game:result,me:a}),null)
const chips=game.players.reduce((sum,p)=>sum+p.stack,0)
nextHand(game,practice.at)
assert.equal(game.hand,2)
assert.equal(chips,game.players.reduce((sum,p)=>sum+p.stack+p.total,0))
assert.equal(nextDeal({game,me:a}),null)
assert.throws(()=>nextHand(game,practice.at+1))

const plan=(members,me=a,buyin=5000)=>nextDeal({
 me,room:{buyin,members},game:{...result,showdown:true}
})
assert.deepEqual(plan([a,b]),{at:result.endedAt+5500,fallback:0})
assert.deepEqual(plan([a,b],b),{at:result.endedAt+5500,fallback:900})
assert.deepEqual(plan([{...a,online:false},b],b),plan([a,b]))
assert.equal(plan([a,b],bot),null)
assert.deepEqual(plan([a]),{waiting:true})
assert.deepEqual(plan([a,{...b,stack:0}]),{waiting:true})
assert.deepEqual(plan([{...a,stack:0},b,bot]),{rebuy:true})
assert.deepEqual(plan([a,bot]),plan([a,b]))
assert.deepEqual(plan([{...a,stack:0},bot],a,0),plan([a,b]))
console.log('PASS poker automatic deals: clocks, duplicate prevention, seats, rebuys and stacks')
