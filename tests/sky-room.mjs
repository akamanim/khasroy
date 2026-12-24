// Run offline with Node 22.13+ using node --experimental-strip-types tests/sky-room.mjs
// Offline room integration. Uses real room, engine and store modules. Supabase
// PostgREST is the only mock. A new document is parsed on every read to keep
// concurrent callers isolated as in production. No remote calls.
import assert from 'node:assert/strict'
import { setImmediate as yieldTurn } from 'node:timers/promises'
let clock = Date.parse('2026-12-24T00:00:00Z'), clashes = 0, writes = 0
Date.now = () => clock
const rows = new Map()
globalThis.Deno = { env:{get:k=>({SUPABASE_URL:'https://mock.local',SUPABASE_SERVICE_ROLE_KEY:'mock'})[k]} }
globalThis.fetch = async (url, init) => {
  const {origin,pathname,searchParams:q} = new URL(url)
  assert.equal(origin,'https://mock.local')
  assert.equal(pathname,'/rest/v1/sky_rooms')
  assert.equal(init.headers.Prefer,'return=representation')
  assert.equal(init.headers.Authorization,'Bearer mock')
  const m = init.method
  const body = init.body ? JSON.parse(init.body) : null
  await yieldTurn()
  let found = Array.from(rows.values())
  for(const [field,expr] of q) {
    if(['limit','select','order'].includes(field)) continue
    const i=expr.indexOf('.'), op=expr.slice(0,i), value=expr.slice(i+1)
    found=found.filter(r=>{
      assert(field in r)
      if(op==='eq')return String(r[field])===value
      if(op==='gt'&&field==='updated_at')return Date.parse(r[field])>Date.parse(value)
      if(op==='lt')return Number(r[field])<Number(value)
      throw Error('Unknown query '+field+' '+expr)
    })
  }
  if(q.has('order'))found.sort((a,b)=>b.updated_at.localeCompare(a.updated_at))
  if(q.has('limit'))found=found.slice(0,Number(q.get('limit')))
  if(m==='DELETE'||m==='PATCH'){
    assert.ok(q.has('rev')&&q.has('code'))
    if(!found.length)clashes++
    for(const r of found) {
      writes++
      if(m==='DELETE')rows.delete(r.code)
      else {
        assert.equal(r.rev+1,body.rev)
        Object.assign(r,body)
      }
    }
  }else if(m==='POST'){
    writes++
    assert.match(body.code,/^[A-Z2-9]{10}$/)
    assert(!rows.has(body.code))
    const row={rev:0,...body}
    rows.set(row.code,row);found=[row]
  }else assert.equal(m,'GET')
  if(m!=='DELETE')for(const row of found){
    assert.match(row.owner_id,/^[a-f0-9-]{36}$/)
    assert.ok(row.seats<=6&&row.seats>0)
    assert.equal(row.seats,row.state.members.length)
    assert.equal(row.owner_id,row.state.members.find(p=>!p.bot).id)
  }
  if(q.has('select'))found=found.map(r=>Object.fromEntries(q.get('select').split(',').map(k=>[k,r[k]])))
  return Response.json(found)
}
const {roomOp}=await import('../supabase/functions/skyline-poker/room.ts')
const {Fail}=await import('../supabase/functions/skyline-poker/store.ts')
const acc=(name,avatar=0)=>({id:crypto.randomUUID(),name,avatar,color:avatar%5,registered:true})
const host=acc('Артур'),other=acc('Майя',1),third=acc('Фёдор',2),unknown=acc('Соня',3)
const op=(me,verb,b={})=>roomOp(verb,b,me)
const within=(code)=>(me,verb='poll',b={})=>op(me,verb,{code,...b})
const denied=(p,status)=>assert.rejects(p,e=>e instanceof Fail&&e.status===status)
const plus=n=>clock+=n
const act=(r,action,amount)=>({serial:r.serial,hand:r.game.hand,action,amount})
const assertView=(r,me)=>{
 assert(!('state'in r))
 assert.equal(r.members.some(p=>'seen'in p||'cards'in p||'token'in p),false)
 const g=r.game
 if(!g)return
 assert(!('deck'in g||'order'in g))
 assert(!g.players.some(p=>'acted'in p))
 for(const p of g.players){
   if(p.id===me.id)assert.equal(p.cards.length,2)
   else if(g.phase!=='end'||p.folded)assert.deepEqual(p.cards,[])
 }
 if(g.turn<0||g.players[g.turn]?.id!==me.id)assert.equal(g.legal,null)
 else assert(g.legal)
}
{
 const lobby=await op(host,'create',{listed:true}), {code}=lobby, f=within(code)
 assert.equal(lobby.host,host.id);assert.equal(lobby.game,null)
 assert.equal(lobby.serial,0);assert.equal(lobby.members.length,1)
 assert.equal(lobby.members[0].stack,5000)
 assert.deepEqual(await op(other,'list'),{rooms:[{host:host.name,code,seats:1}]})
 await denied(f(other,'poll'),403)
 await denied(f(other,'chat',{text:'test'}),403)
 await denied(f(host,'deal',{serial:0}),400)
 await denied(f(acc('АРТУР'),'join'),400)
 let b=await op(other,'join',{code:'  '+code.toLowerCase()+'  '})
 assert.equal(b.members.length,2)
 assert.deepEqual(await f(other,'join'),b)
 assert.deepEqual(await f(host,'poll',{rev:b.rev}),{same:true,now:clock})
 await denied(f(other,'bot'),403)
 await denied(f(other,'deal',{serial:0}),403)
 const starts=await Promise.allSettled([f(host,'deal',{serial:0}),f(host,'deal',{serial:0})])
 assert.equal(starts.filter(x=>x.status==='fulfilled').length,1)
 assert.equal(starts.find(x=>x.status==='rejected').reason.status,409)
 let a=await f(host)
 b=await f(other)
 assertView(a,host);assertView(b,other)
 assert.equal(a.serial,1);assert.equal(a.game.hand,1)
 assert.equal(a.game.turn,0);assert.equal(a.game.pot,75)
 assert.equal(new Set([...a.game.players[0].cards,...b.game.players[1].cards]).size,4)
 assert.equal(a.game.legal.call,25);assert.equal(b.game.legal,null)
 await denied(f(other,'act',act(b,'fold')),409)
 await denied(f(host,'act',act(a,'check')),409)
 await denied(f(host,'act',act(a,'raise',99)),409)
 await denied(f(host,'bot'),403)
 const initialRev=a.rev
 const sends=await Promise.all([f(host,'chat',{text:' Привет,   всем! '}),
   f(other,'chat',{reaction:2,text:'ignored'})])
 for(const [i,msg] of sends.entries())assertView(msg,[host,other][i])
 b=await f(other)
 assert.equal(b.chat.length,2)
 assert.equal(b.chat.find(m=>m.sender===host.id).text,'Привет, всем!')
 assert.equal(b.chat.find(m=>m.sender===other.id).reaction,2)
 assert.equal(b.chat.find(m=>m.sender===other.id).text,'')
 assert.equal(b.serial,a.serial);assert.equal(b.rev,initialRev+2)
 await denied(f(host,'chat',{text:'слишком быстро'}),429)
 // The simultaneous submissions have the same client serial.
 const duplicate=await Promise.allSettled([f(host,'act',act(a,'raise',250)),f(host,'act',act(a,'raise',250))])
 assert.equal(duplicate.filter(x=>x.status==='fulfilled').length,1)
 assert.equal(duplicate.find(x=>x.status==='rejected').reason.status,409)
 b=await f(other)
 assert.equal(b.serial,a.serial+1)
 assert.equal(b.game.pot,300);assert.equal(b.game.legal.call,200)
 assert.equal(b.game.players[0].stack,4750)
 await denied(f(host,'act',act(a,'raise',250)),409)
 await denied(f(other,'act',{...act(b,'call'),hand:0}),409)
 b=await f(other,'act',act(b,'call'))
 assert.equal(b.game.phase,'flop');assert.equal(b.game.turn,1)
 assert.equal(b.game.pot,500)
 assertView(b,other)
 const spectator=await f(third,'join')
 assert.equal(spectator.members.length,3);assert.equal(spectator.game.players.length,2)
 assertView(spectator,third)
 await denied(f(third,'act',act(spectator,'check')),409)
 await denied(f(unknown,'poll'),403)
 const preChat=b.serial
 plus(1200)
 await Promise.all([f(other,'act',act(b,'check')),f(host,'chat',{text:'Ещё сообщение'})])
 a=await f(host)
 assert.equal(a.chat.length,3);assert.equal(a.serial,preChat+1)
 assert.equal(a.game.turn,0)
 for(let i=0;i<5;i++){
   const current=a.game.turn===0?host:other
   const now=await f(current)
   assertView(now,current)
   a=await f(current,'act',act(now,'check'))
 }
 assert.equal(a.game.phase,'end')
 assert.equal(a.game.board.length,5)
 assert.equal(a.game.players.flatMap(p=>p.cards).length,4)
 assert.equal(a.members.reduce((s,p)=>s+p.stack,0),15000)
 for(const p of a.game.players)assert.equal(p.stack,a.members.find(x=>x.id===p.id).stack)
 const second=await f(other,'deal',{serial:a.serial})
 assert.equal(second.game.hand,2);assert.equal(second.game.players.length,3)
 assert.equal(second.game.players[second.game.turn].id,other.id)
 assertView(second,other)
 await denied(f(host,'deal',{serial:a.serial}),409)
 assert.deepEqual(await f(other,'leave'),{left:true})
 const after=await f(third)
 assert.equal(after.game.players[1].folded,true);assert.equal(after.game.turn,2)
 await denied(f(other,'poll'),403)
 await f(host,'leave')
 assert.equal((await f(third)).host,third.id)
 await f(third,'leave')
 assert.equal(rows.has(code),false)
 await denied(f(host,'join'),404)
}
console.log('PASS Two humans, room discovery, permissions, private cards, duplicate deal and moves, concurrent chat, reactions, legal actions through river, waiting player, rotation, host transfer, deletion.')
{
 const r=await op(host,'create'), f=within(r.code)
 assert.deepEqual(await op(other,'list'),{rooms:[]})
 await f(other,'join')
 const current=await f(host,'deal',{serial:0})
 plus(30001)
 await denied(f(host,'act',act(current,'call')),409)
 const ended=await f(other)
 assert.equal(ended.game.phase,'end');assert.equal(ended.game.winners[0],other.id)
 assert.deepEqual(ended.game.players[0].cards,[])
 assert.deepEqual((await f(host)).game.players[1].cards,[])
 assert.equal(ended.game.players[0].stack,4975);assert.equal(ended.game.players[1].stack,5025)
 assert.equal(ended.members[0].stack,4975)
 const next=await f(host,'deal',{serial:ended.serial})
 const called=await f(other,'act',act(next,'call'))
 plus(30001)
 const timeout=await f(other)
 assert.equal(timeout.serial,called.serial+1)
 assert.equal(timeout.game.phase,'flop')
 assert.equal(timeout.game.players[0].folded,false)
 const a=await f(host,'act',act(timeout,'fold'))
 assert.equal(a.game.phase,'end')
 plus(37000)
 const here=await f(other)
 assert.equal(here.members.find(p=>p.id===host.id).online,false)
 plus(55000)
 const expired=await f(other)
 assert.equal(expired.host,other.id);assert.equal(expired.members.length,1)
 plus(12*3600000+1)
 await denied(f(host,'join'),404)
}
console.log('PASS Private lobby, rejected late move with committed timeout, check when free, offline presence, pruning, room expiry.')
{
 const r=await op(host,'create',{listed:true}), f=within(r.code)
 const joined=await Promise.all(Array.from({length:5},(_,i)=>f(acc('Игрок'+i,i+1),'join')))
 assert.equal(joined.length,5)
 const members=await f(host)
 assert.equal(new Set(members.members.map(p=>p.id)).size,6)
 assert.deepEqual(await op(other,'list'),{rooms:[]})
 await denied(f(other,'join'),409)
 await denied(f(host,'bot'),400)
 const a=await f({...host,avatar:5,color:3,name:'Артём'})
 assert.equal(a.members[0].avatar,5);assert.equal(a.members[0].color,3)
 assert.equal(a.members[0].name,'Артём')
 for(let i=0;i<44;i++){
   plus(1000)
   await f(host,'chat',{text:'Сообщение '+i+'!'.repeat(180)})
 }
 const latest=await f(host)
 assert.equal(latest.chat.length,40)
 assert.equal(latest.chat[0].text.startsWith('Сообщение 4!'),true)
 assert(latest.chat.every(m=>m.text.length===140))
 await denied(f(host,'chat',{text:'   '}),400)
}
console.log('PASS Five concurrent joins, six-seat limit, lobby filtering, profile updates, last 40 chat messages, length and empty-message guards.')
{
 const r=await op(host,'create'),f=within(r.code)
 await f(host,'bot');await f(host,'bot')
 const a=await f(host,'unbot');assert.equal(a.members.length,2);assert(a.members[1].bot)
 const b=await f(host,'deal',{serial:a.serial})
 const c=await f(host,'act',act(b,'call'))
 plus(1400);assert.deepEqual(await f(host,'poll',{rev:c.rev}),{same:true,now:clock})
 plus(1500)
 const bots=await Promise.all([f(host),f(host),f(host)])
 assert(bots.every(d=>d.serial===c.serial+1))
 for(const d of bots)assertView(d,host)
 await f(host,'leave')
 assert(!rows.has(r.code))
}
console.log('PASS Bot seats, delayed single bot action on concurrent polls, final human departure.')
assert(clashes>0)
{
 const game=await op(host,'create'),f=within(game.code)
 await f(other,'join')
 const first=await f(host,'deal',{serial:0})
 await f(other,'leave')
 const after=await f(host)
 assert.equal(after.game.phase,'end')
 assert.deepEqual(after.game.winners,[host.id])
 assert.equal(after.game.players[1].folded,true)
 assert.equal(after.game.players[1].stack,4975)
 await denied(f(host,'act',act(first,'fold')),409)
 const back=await f(other,'join')
 assert.equal(back.members.find(x=>x.id===other.id).stack,4975)
 await f(host,'leave')
 await f(other,'leave')
}
{
 const room=await op(host,'create'),f=within(room.code)
 await f(other,'join')
 const alias={...host,name:other.name.toUpperCase()}
 const named=await f(alias)
 assert.equal(named.members[0].name,host.name)
 const prior=writes
 assert.deepEqual(await f(alias,'poll',{rev:named.rev}),{same:true,now:clock})
 assert.equal(writes,prior)
 plus(1000)
 const chat=await f(alias,'chat',{text:'A'.repeat(139)+'👍👋'})
 assert.equal(chat.chat.at(-1).name,host.name)
 assert.equal(chat.chat.at(-1).text,'A'.repeat(139)+'👍')
 assert(chat.chat.at(-1).text.isWellFormed())
 await f(other,'leave')
 const updated=await f(alias)
 assert.equal(updated.members[0].name,alias.name)
}
{
 const game=await op(host,'create'),f=within(game.code)
 await f(other,'join')
 await f(third,'join')
 const first=await f(host,'deal',{serial:0})
 const initial=await f(other)
 plus(10000)
 await f(other,'leave')
 const after=await f(host)
 assert.equal(after.game.phase,'preflop')
 assert.equal(after.game.turn,0)
 assert.equal(after.game.players[1].folded,true)
 assert.equal(after.game.deadline,first.game.deadline)
 await denied(f(host,'act',act(first,'call')),409)
 const back=await f(other,'join')
 assert.equal(back.game.players[1].folded,true)
 assert.deepEqual(back.game.players[1].cards,initial.game.players[1].cards)
 assert.equal(back.game.players[1].stack,4975)
 assert.equal(back.members.find(x=>x.id===other.id).stack,4975)
 assert.equal(back.game.legal,null)
 assert.equal(back.game.players.length,3)
 await denied(f(other,'act',act(back,'call')),409)
 const rest=await f(host,'act',act(after,'call'))
 assert.equal(rest.game.turn,2)
}
{
 const game=await op(host,'create'),f=within(game.code)
 await f(other,'join')
 const first=await f(host,'deal',{serial:0})
 const raised=await f(host,'act',act(first,'allin'))
 await f(host,'leave')
 const back=await f(host,'join')
 assert.equal(back.game.players[0].allIn,true)
 assert.equal(back.game.players[0].folded,false)
 assert.deepEqual(back.game.players[0].cards,raised.game.players[0].cards)
 assert.equal(back.game.players[0].stack,0)
 assert.equal(back.members.find(x=>x.id===host.id).stack,0)
 const rest=await f(other,'act',act(back,'call'))
 assert.equal(rest.game.phase,'end')
 assert.equal(rest.game.players.reduce((a,p)=>a+p.stack,0),10000)
}
{
 const h=acc('Мэй',0),game=await op(h,'create'),f=within(game.code)
 const after=await f(h,'bot')
 assert.notEqual(after.members[1].name,h.name)
}
console.log('PASS Immediate off-turn departure, rejoin while folded/all-in, unchanged timers, duplicate nick suppression with no writes, bot names, Unicode-safe chat.')
{
 const {createGame,move,depart,view}=await import('../supabase/functions/skyline-poker/holdem.ts')
 const g=createGame([host,other,third,unknown].map(p=>({...p,bot:false,stack:5000})),clock)
 move(g,unknown.id,'raise',300,clock)
 move(g,host.id,'call',0,clock)
 depart(g,unknown.id,clock)
 depart(g,host.id,clock)
 depart(g,third.id,clock)
 assert.equal(g.phase,'end')
 assert.equal(g.players.find(p=>p.id===other.id).win,675)
 assert.equal(g.players.reduce((a,p)=>a+p.stack,0),20000)
 const h=createGame([host,other,third].map(p=>({...p,bot:false,stack:5000})),clock)
 depart(h,other.id,clock);depart(h,third.id,clock)
 assert.equal(h.phase,'end')
 assert.deepEqual(view(h,host.id).winners,[host.id])
 assert.equal(h.players.reduce((a,p)=>a+p.stack,0),15000)
}
console.log('PASS Multiple out-of-turn exits with orphaned contributions and zero committed by winner.')
