// Server-only room reducer. The HTTP handler supplies an authenticated token
// digest and the server clock. No seat, clock, game or host is taken from JSON.
import { start, move, bot, view, canPlay } from '../../../public/kort/rules.js'
import { lengths, trickTime, roundTime } from '../../../public/kort/dealing.js'

const profiles = new Map([
  [0,'Арсен'],[2,'Ричард'],[3,'Джеймс'],[5,'Данте'],[6,'Кай'],
  [7,'Омар'],[9,'Леон'],[11,'Виктор'],[13,'Амир']
])
const seats = [0,1,2,3]
const available = [2,1,3,0]
const think = 1250, human = 35000
const auto = {trick:trickTime, round:roundTime}
const fail = message => { throw new Error(message) }
const random = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296
const active = room => room.game!==null && room.game.phase!=='over'

function check(hash, now) {
  if (typeof hash!=='string'||!hash.trim()) fail('Нет ключа игрока')
  if (!Number.isSafeInteger(now)||now<0) fail('Неверное время комнаты')
}

function playerIndex(room, hash) {
  return room.players.findIndex(p=>p && !p.bot && p.hash===hash)
}

function person(players, hash, options={}, account=null) {
  const free = [...profiles.keys()].filter(id=>!players.some(p=>p?.avatar===id))
  const avatar = free.includes(options.avatar) ? options.avatar : free[0]
  const raw = typeof options.name==='string' ? options.name : ''
  const clean = raw.normalize('NFKC').replace(/[^\p{L}\p{M}\p{N}._’ -]+/gu,' ').replace(/ +/g,' ').trim()
  const short = [...clean].slice(0,14).join('').trim()
  const name = !hash ? profiles.get(avatar) : /[\p{L}\p{N}]/u.test(short) ? short : 'Игрок'
  return {name,avatar,bot:!hash,hash,...(hash&&account?{accountId:account.id,gear:account.gear}: {})}
}

function empty() {
  return {players:[null,null,null,null],host:-1,game:null,readyAt:0,deadline:0}
}

export function createRoom(hash, profile, now, account=null) {
  check(hash,now)
  const room = empty()
  room.players[0]=person(room.players,hash,profile||{},account)
  room.host=0
  if(profile?.format==='pair'||profile?.format==='solo'){
    room.format=profile.format
    room.players[1]=person(room.players,null,{avatar:5})
    room.players[3]=person(room.players,null,{avatar:6})
    if(room.format==='solo'){
      room.players[2]=person(room.players,null,{avatar:2})
      return launch(room,now)
    }
  }
  return room
}

// Joining or moving between matches must not disclose the previous occupant's
// unplayed cards or transfer those cards to a different person.
function launch(room,now){
  for(const seat of seats)if(!room.players[seat])room.players[seat]=person(room.players,null)
  const game=start({dealer:Math.floor(random()*4),random})
  return timed(room,game,now,lengths.full)
}
function lobby(room) {
  if (active(room)) fail('Сейчас идёт матч')
  return {...empty(),host:room.host,players:room.players.map(p=>p?.bot&&!room.format?null:p),
    ...(room.format?{format:room.format}:{})}
}

function destination(room, requested) {
  const target=requested===undefined ? available.find(j=>!room.players[j]) : requested
  if (target===undefined) fail('В комнате нет свободных мест')
  if (!seats.includes(target)) fail('Выбери место за столом')
  if (room.players[target]) fail('Это место занято')
  return target
}

function timed(room, game, now, delay) {
  if (game.phase==='over') return {...room,game,readyAt:0,deadline:0}
  const readyAt=now+delay
  const duration=auto[game.phase] ?? (room.players[game.turn].bot ? think : human)
  return {...room,game,readyAt,deadline:readyAt+duration}
}

function advance(room, action, now, seat=room.game.turn) {
  const game=move(room.game,seat,action,random)
  if (game.phase==='play' && seat!==room.game.turn) return {...room,game}
  const delay=game.phase==='choose' ? lengths.first : room.game.phase==='choose' ? lengths.rest : 0
  // Even a long-disconnected room advances by just one step. Everyone sees
  // the same trick before it clears, and the next player gets their full turn.
  return timed(room,game,now,delay)
}

function leave(room, me, now) {
  const next=active(room) ? {...room,players:room.players.slice()} : lobby(room)
  const avatar=next.players[me].avatar
  next.players[me]=null
  if (next.host===me) {
    const successor=[1,2,3].map(n=>(me+n)%4).find(j=>next.players[j]?.bot===false)
    if (successor===undefined) return empty()
    next.host=successor
  }
  if (next.game) {
    next.players[me]=person(next.players,null,{avatar})
    if (me===next.game.turn && !auto[next.game.phase]) {
      next.deadline=Math.min(next.deadline,Math.max(now,next.readyAt)+think)
    }
  }
  return next
}

export function updateRoom(room, hash, body, now, account=null) {
  check(hash,now)
  const me=playerIndex(room,hash)
  const op=body?.op
  if (op==='join') {
    if (me>=0) return room
    if(account&&room.players.some(p=>p?.accountId===account.id))fail('Этот аккаунт уже за столом')
    const next=lobby(room)
    const dest=destination(next,body.seat ?? (next.host===-1?0:undefined))
    next.players[dest]=person(next.players,hash,body,account)
    if (next.host===-1) next.host=dest
    if(next.format==='pair'&&next.players.every(Boolean))return launch(next,now)
    return next
  }
  if (me<0) fail('Сначала войди в комнату')
  if (op==='emotion') {
    if(!active(room)||!['wave','laugh','salute','respect','win','facepalm','clap','shrug'].includes(body.action))fail('Эта эмоция недоступна')
    if(now-(room.emotes?.[me]?.at??-3000)<2400)fail('Подожди пару секунд')
    return {...room,emotes:{...room.emotes,[me]:{at:now,action:body.action}}}
  }
  if (op==='poll') {
    if (!active(room) || now<room.deadline) return room
    const {game}=room
    const action=auto[game.phase] ? {type:'next'} : bot(view(game,game.turn),game.turn)
    return advance(room,action,now)
  }
  if (op==='leave') return leave(room,me,now)
  if (op==='seat') {
    if (active(room)||room.format) fail('Во время матча нельзя сменить место')
    if (body.seat===me) return room
    if (!seats.includes(body.seat)) fail('Выбери место за столом')
    const next=lobby(room)
    const dest=destination(next,body.seat)
    next.players[dest]=next.players[me]
    next.players[me]=null
    if (next.host===me) next.host=dest
    return next
  }
  if (op==='start') {
    if (me!==room.host) fail('Только хозяин может начать матч')
    const next=lobby(room)
    return launch(next,now)
  }
  if (op==='move') {
    if (!active(room)) fail('Сейчас нет активного матча')
    if (body.action?.type==='next'||auto[room.game.phase]) fail('Дождись перехода к следующему ходу')
    const early=me!==room.game.turn
    if (early && !(body.action?.type==='play' && canPlay(room.game,me))) fail('Сейчас ход другого игрока')
    if (now<room.readyAt) fail('Дождись окончания раздачи')
    if (!early && now>=room.deadline) fail('Время хода вышло')
    return advance(room,body.action,now,me)
  }
  fail('Неизвестное действие')
}

// Simultaneous replies can all refer to the revision that opened this trick.
// Never carry that permission across the boundary between tricks or deals.
const openTrick = game => game?.phase==='play' && game.table.length>0
export function validRevision(room,rev,body){
  if (!['move','start','seat'].includes(body.op) || body.rev===rev) return true
  if (!Number.isSafeInteger(body.rev) || body.rev<1 || body.rev>rev) return false
  if (body.rev>=room.playRevision) return true
  return body.op==='move' && body.action?.type==='play' && openTrick(room.game) &&
    body.rev>=room.replyRevision
}

export function stampRevision(room,next,rev,op){
  next.playRevision=op==='emotion'?(room.playRevision??rev):rev+1
  if (!openTrick(next.game)) delete next.replyRevision
  else next.replyRevision=openTrick(room.game)?(room.replyRevision??rev):rev+1
}

export function snapshot(room, hash, now) {
  check(hash,now)
  const me=playerIndex(room,hash)
  return {
    players:room.players.map(p=>p && {name:p.name,avatar:p.avatar,bot:p.bot,...(p.gear?{gear:p.gear}:{})}),
    ...(room.format?{format:room.format}:{}),
    ...(room.emotes?{emotes:Object.entries(room.emotes).filter(([,v])=>now-v.at<3100)
      .map(([seat,v])=>({seat:Number(seat),action:v.action,at:v.at}))}:{}),
    me,host:me>=0 && room.host===me,
    game:me>=0 && room.game ? view(room.game,me) : null,
    remaining:active(room)?Math.max(0,room.deadline-now):0,
    delay:active(room)?Math.max(0,room.readyAt-now):0
  }
}
