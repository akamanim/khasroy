// Khasroy Kort. Clockwise, absolute seats 0–3. Partners always share parity.
// Only the owner of the game (the room server or the local practice controller)
// holds the full state. UI clients and bot policies get a seat-specific view.
const SUITS = ['S','H','C','D']
const RANKS = '23456789TJQKA'
const CARDS = SUITS.flatMap(s => Array.from(RANKS, r => r+s))
const rank = c => RANKS.indexOf(c[0])
const suit = c => c[1]
const seats = [0,1,2,3]
const step = (seat, n=1) => (seat+n)%4
const team = seat => seat%2
const copy = v => structuredClone(v)
const fail = message => { throw new Error(message) }

export function rows(cards) {
  return SUITS.map(s=>cards.filter(c=>suit(c)===s).sort((a,b)=>rank(b)-rank(a)))
    .filter(row=>row.length).sort((a,b)=>b.length-a.length)
}

function shuffle(random) {
  const deck = [...CARDS]
  for (let n=deck.length; n>1; n--) {
    const i = Math.floor(random()*n)
    if (!Number.isInteger(i) || i<0 || i>=n) fail('Ошибка при перемешивании колоды')
    const card = deck[n-1]
    deck[n-1] = deck[i]
    deck[i] = card
  }
  return deck
}

// From the second deal the holder sees only the first five, before any
// cards become available to the partner. The remaining packets stay private.
function newDeal(dealer, deal, scores, random, opening=false) {
  const holder = step(dealer)
  const state = {
    phase:'choose', deal, dealer, holder, turn:holder, scores,
    overtime:Math.min(...scores)>=6 && Math.abs(scores[0]-scores[1])<2,
    hands:[[],[],[],[]], deck:shuffle(random), up:[null,null,null,null],
    tricks:[0,0], table:[], history:[], trump:null, by13:false,
    run:null, blocked:null, bavan:null, result:null
  }
  state.hands[holder] = state.deck.splice(0,5)
  if (opening) completeDeal(state, null)
  return state
}

function completeDeal(state, choice) {
  const order = seats.map(j=>step(state.dealer,j+1))
  for (const count of choice===null?[5,4,3,1]:[5,4,4]) {
    for (const seat of order) {
      if (count===5 && state.hands[seat].length) continue
      const packet = state.deck.splice(0,count)
      state.hands[seat].push(...packet)
      if (count===1) state.up[seat]=packet[0]
    }
  }
  if (choice===null) {
    // At equal rank the first high card in the dealing order wins the draw.
    state.holder = order.reduce((a,b)=>rank(state.up[b])>rank(state.up[a])?b:a)
  }
  state.trump = choice===null ? suit(state.up[state.holder]) : choice
  state.turn = state.holder
  state.phase = 'play'
}

export function start({dealer=3,random=Math.random}={}) {
  if (!seats.includes(dealer)) fail('Неверное место сдающего')
  return newDeal(dealer,1,[0,0],random,true)
}

function canRedeal(state, seat) {
  return seat===state.holder && state.phase==='play' && !state.history.length &&
    !state.table.length && !state.hands[seat].some(c=>'JQK'.includes(c[0]))
}

// Explicit allowlist: adding private fields on the server must never change
// the wire format. A spectator (negative or unknown seat) sees no hand.
export function view(state, seat) {
  if (!seats.includes(seat)) seat=-1
  const {phase,deal,dealer,holder,turn,scores,overtime,up,tricks,table,history,
    trump,by13,run,blocked,bavan,result} = state
  return copy({
    phase,deal,dealer,holder,turn,scores,overtime,up:deal===1?up:[null,null,null,null],tricks,table,history,
    trump,by13,run,blocked,bavan,result,seat,
    counts:state.hands.map(h=>h.length),hand:state.hands[seat]||[],
    canRedeal:canRedeal(state,seat)
  })
}

function cardsAt(state,seat) {
  if (!seats.includes(seat)) return []
  return state.hands ? state.hands[seat] : state.seat===seat ? state.hand : []
}

// Only the leader may open. Once a suit is led each remaining seat can
// answer immediately. The clockwise turn still tells us whose clock runs.
export function canPlay(state,seat) {
  if (state.phase!=='play' || !seats.includes(seat)) return false
  if (!state.table.length) return state.turn===seat
  return !state.table.some(p=>p.seat===seat)
}

export function legal(state,seat) {
  if (!canPlay(state,seat)) return []
  const hand = cardsAt(state,seat)
  const led = state.table[0]?.card
  let forced
  if (led) forced = hand.filter(c=>suit(c)===suit(led))
  else if (state.run) forced = hand.filter(c=>suit(c)===state.trump)
  else if (state.blocked===team(seat)) forced = hand.filter(c=>suit(c)!==state.trump)
  return forced?.length ? forced : [...hand]
}

export function declarations(state, seat, card) {
  if (state.table.length || state.run || !legal(state,seat).includes(card) ||
      suit(card)!==state.trump) return []
  const count = cardsAt(state,seat).filter(c=>suit(c)===state.trump).length
  const calls = ['tsar']
  if (count>=3 && (state.tricks[team(seat)]<5 || state.bavan===team(seat))) calls.push('trop')
  if (count>=7 && !state.history.length && state.holder===seat) calls.push('seven')
  return calls
}

function value(card, led, trump) {
  const s = suit(card)
  return s===trump ? 20+rank(card) : s===led ? rank(card) : -1
}

function best(table, trump) {
  const led = suit(table[0].card)
  return table.reduce((a,b)=>value(b.card,led,trump)>value(a.card,led,trump)?b:a)
}

function play(state,seat,action) {
  const card = action.card
  if (!legal(state,seat).includes(card)) fail('Этой картой сейчас ходить нельзя')
  const options = declarations(state,seat,card)
  const call = action.call ?? null
  if (options.length ? !options.includes(call) : call!==null) fail('Проверь объявление козыря')
  if (!state.table.length) {
    // A non-trump lead clears the cooldown for both partners. If the player
    // has only trumps, the forced lead replaces the old cooldown.
    state.blocked = null
    if (call) state.run = {team:team(seat),call,left:call==='seven'?7:call==='trop'?3:1}
  }
  const hand = state.hands[seat]
  hand.splice(hand.indexOf(card),1)
  if (state.up[seat]===card) state.up[seat]=null
  state.table.push({seat,card,call})
  if (state.table.length<4) {
    const leader=state.table[0].seat
    state.turn=seats.map(i=>step(leader,i+1)).find(i=>canPlay(state,i))
  } else {
    state.turn=best(state.table,state.trump).seat
    state.tricks[team(state.turn)]++
    state.phase='trick'
  }
}

function award(state, winner, kind, points) {
  state.result={team:winner,kind,points}
  state.scores[winner]+=points
  const lead=state.scores[winner]-state.scores[1-winner]
  const won=kind==='bavan'||kind==='atbavan'||(state.scores[winner]>=7 && lead>=2)
  state.phase=won?'over':'round'
  state.overtime=!won && Math.min(...state.scores)>=6
  state.run=null
  state.blocked=null
  if (team(state.turn)!==winner) state.turn=step(state.turn)
}

function gather(state) {
  const winner=state.turn, side=team(winner)
  state.history.push({winner,table:state.table})
  state.table=[]
  if (state.run) {
    const run=state.run
    run.left--
    if (side!==run.team || (run.left>0 && !state.hands[winner].some(c=>suit(c)===state.trump))) {
      state.run=null
      if (run.call==='seven') return award(state,1-run.team,'broken',1)
    } else if (!run.left) {
      state.run=null
      state.blocked=side
    }
  }
  state.phase='play'
  if (state.bavan!==null) {
    if (side!==state.bavan) return award(state,side,'miss',5)
    if (state.tricks[side]===13) {
      const home=side===team(state.holder)
      return award(state,side,home?'bavan':'atbavan',home?10:13)
    }
  } else if (state.tricks[side]===7) {
    if (state.tricks[1-side]) return award(state,side,'win',1)
    state.phase='bavan'
  }
}

function advance(state, random) {
  const home = state.result.team===team(state.holder)
  const nextHolder = home ? step(state.holder,state.result.kind==='kort'?2:0) : step(state.holder)
  return newDeal(step(nextHolder,3),state.deal+1,state.scores,random)
}

export function move(state,seat,action,random=Math.random) {
  if (!seats.includes(seat) || !action || typeof action!=='object') fail('Неверный ход')
  if (!state.hands) fail('Нужна полная партия')
  const next = copy(state)
  if (action.type==='next' && state.phase==='round') return advance(next,random)
  if (action.type==='next' && state.phase==='trick') {
    gather(next)
    return next
  }
  if (state.phase==='over') fail('Матч завершён')
  if (state.turn!==seat && !(action.type==='play' && canPlay(state,seat))) fail('Сейчас ход другого игрока')
  if (state.phase==='choose' && action.type==='choose') {
    if (!SUITS.includes(action.suit)||!state.hands[seat].some(c=>suit(c)===action.suit)) fail('Выбери масть из первых пяти карт')
    completeDeal(next,action.suit)
  } else if (state.phase==='play' && action.type==='redeal' && canRedeal(state,seat)) {
    return newDeal(step(state.holder,3),state.deal+1,next.scores,random)
  } else if (state.phase==='play' && action.type==='play') {
    play(next,seat,action)
  } else if (state.phase==='bavan' && action.type==='bavan' && typeof action.yes==='boolean') {
    if (action.yes) {
      next.bavan=team(seat)
      next.phase='play'
    } else {
      const home=team(seat)===team(state.holder)
      award(next,team(seat),home?'kort':'atkort',home?5:7)
    }
  } else fail('Сейчас это действие недоступно')
  return next
}

// The bot can run entirely from view(). Its memory uses only the cards on
// the table, prior tricks and its own hand.
function memory(s) {
  const played = new Set(), voids=seats.map(()=>new Set())
  for (const table of [...s.history.map(t=>t.table),s.table]) {
    for (const item of table) {
      played.add(item.card)
      if (suit(item.card)!==suit(table[0].card)) voids[item.seat].add(suit(table[0].card))
    }
  }
  const outside = CARDS.filter(c=>!played.has(c) && !s.hand.includes(c))
  const higher = card=>outside.filter(c=>suit(c)===suit(card)&&rank(c)>rank(card)).length
  const partner = step(s.seat,2)
  const opponents = [step(s.seat),step(s.seat,3)]
  const risk = card=>suit(card)!==s.trump && opponents.some(j=>
    voids[j].has(suit(card)) && !voids[j].has(s.trump))
  return {voids,higher,partner,risk,outside}
}

function highestBy(cards, score) {
  return cards.reduce((best,c)=>score(c)>score(best)?c:best)
}

function selectCard(s, memory) {
  const {trump,table,hand}=s
  const possible = legal(s,s.seat)
  if (possible.length===1) return possible[0]
  const {higher,partner,risk,voids,outside}=memory
  const count = c=>hand.filter(h=>suit(h)===suit(c)).length
  if (!table.length) {
    // Cash established winners, draw opposing trumps while holding strength,
    // or invite a partner who has discarded that suit to trump.
    return highestBy(possible, c=>{
      const high=higher(c)===0
      const active=suit(c)===trump
      let priority=high ? 80+rank(c) : -rank(c)-higher(c)*2
      if (active) {
        const more=outside.some(x=>suit(x)===trump)
        priority += more && count(c)>=4 ? 17 : -10
        if (s.run?.left>1) priority+=rank(c)*3
      } else {
        if (risk(c)) priority-=high?75:8
        if (voids[partner].has(suit(c)) && !voids[partner].has(trump)) priority+=14
        if (!high && count(c)===1) priority+=9
      }
      return priority
    })
  }
  const leading=best(table,trump), led=suit(table[0].card)
  const winners=possible.filter(c=>value(c,led,trump)>value(leading.card,led,trump))
  const partnerAhead=leading.seat===partner
  const discard=()=>highestBy(possible,c=>
    -rank(c)-(suit(c)===trump?23:0)-(higher(c)?0:10)+(count(c)===1?2:0))
  if (!winners.length) return discard()
  if (partnerAhead) {
    // Do not steal the partner's trick, except to lock in a vulnerable
    // non-trump on third hand while the last opponent can still overtake.
    if (table.length===2 && higher(leading.card)>1 && suit(leading.card)===led) {
      const secure=winners.find(c=>suit(c)===led && !higher(c))
      if (secure) return secure
    }
    return discard()
  }
  if (table.length===3 || suit(winners[0])!==led) return highestBy(winners,c=>-rank(c))
  return highestBy(winners,c=>rank(c))
}

export function bot(state,seat) {
  if (!seats.includes(seat) || seat!==state.turn) fail('Сейчас ход другого игрока')
  const s=state.hands ? view(state,seat) : state
  if (s.seat!==seat) fail('Неверная рука игрока')
  if (s.phase==='round'||s.phase==='trick') return {type:'next'}
  if (s.phase==='choose') {
    const strength = key=>s.hand.filter(c=>suit(c)===key)
      .reduce((t,c)=>t+13+rank(c)*.65,0)
    return {type:'choose',suit:highestBy(SUITS,strength)}
  }
  if (s.phase==='over') fail('Матч завершён')
  const analysis=memory(s)
  const trumps=s.hand.filter(c=>suit(c)===s.trump)
  const masters=trumps.filter(c=>!analysis.higher(c)).length
  if (s.phase==='bavan') {
    const safe=s.hand.filter(c=>!analysis.higher(c)&&!analysis.risk(c)).length
    return {type:'bavan',yes:masters>=3 || safe>=s.hand.length-1}
  }
  if (s.canRedeal && !s.hand.some(c=>c[0]==='A') && trumps.length<5) return {type:'redeal'}
  const card=selectCard(s,analysis)
  const calls=declarations(s,seat,card)
  if (!calls.length) return {type:'play',card}
  const call=calls.includes('seven') && masters>=4 ? 'seven'
    : calls.includes('trop') && (masters>=2 || (trumps.length>=5 && masters)) ? 'trop' : 'tsar'
  return {type:'play',card,call}
}
