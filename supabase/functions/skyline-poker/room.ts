import {db, Fail} from './store.ts'
import {createGame, depart, move, nextHand, tick, view} from './holdem.ts'
import type {Game, Player, Action} from './holdem.ts'
import type {Account} from './accounts.ts'

type Member=Player & {seen:number}
type Message={id:string, sender:string, name:string, at:number, text:string, reaction:number}
type Transfers=Record<string,number>
type Room={
  members:Member[], game:Game|null, chat:Message[], serial:number,
  bb?:number, seconds?:number, buyin?:number,
  settled?:number, withdrawn?:Transfers, reserve?:Transfers
}
type Doc={code:string, listed:boolean, rev:number, state:Room}
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const roomCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>alphabet[b%32]).join('')
const member=(me:Account,now:number,stack:number):Member=>({
  id:me.id,name:me.name,avatar:me.avatar,color:me.color,item:me.item??0,skin:me.skin??0,peekAt:0,stack,bot:false,seen:now
})
const cutoff=(now:number,hrs=12)=>new Date(now-hrs*3600_000).toISOString()
const handsOff=(g:Game|null)=>!g||g.phase==='end'
const names=['Арсен','Мэй','Ричард','Джеймс','Эва','Данте','Кай','Омар',
  'Лейла','Леон','Зара','Виктор','Софи','Амир','Наоми','Ника']
const options=(s:Room)=>({bb:s.bb??50,sb:(s.bb??50)/2,seconds:s.seconds??30,buyin:s.buyin??0})
function nameTaken(room:Room,id:string,name:string){
  const taken=(p:Player)=>p.id!==id&&p.name.toLowerCase()===name.toLowerCase()
  return room.members.some(taken)||(!handsOff(room.game)&&room.game?.players.some(taken))
}
function bot(room:Room):Member{
  const available=names.map((_,i)=>i).filter(i=>!room.members.some(p=>p.avatar===i)&&!nameTaken(room,'',names[i]))
  const a=available[crypto.getRandomValues(new Uint8Array(1))[0]%available.length]
  return {id:'b'+crypto.randomUUID(),name:names[a],avatar:a,color:0,item:0,skin:0,peekAt:0,bot:true,stack:room.buyin||5000,seen:0}
}
function summary(row:Doc,me:Account){
  const s=row.state, self=s.members.find(p=>p.id===me.id)
  return {
    code:row.code, host:s.members.find(p=>!p.bot)?.name, seats:s.members.length, listed:row.listed,
    ...options(s), playing:!handsOff(s.game), seated:!!self,
    entry:self?0:(s.withdrawn?.[me.id]??s.buyin??0),
    ...(self?{stack:s.game?.players.find(p=>p.id===me.id)?.stack??self.stack}:{})
  }
}
function visible(row:Doc,me:Account,now:number,balance=me.balance){
  const {members,game,chat,serial}=row.state
  return {code:row.code,listed:row.listed,rev:row.rev,now,serial,host:members.find(p=>!p.bot)?.id,
    ...options(row.state),balance,
    members:members.map(({id,avatar,bot,name,color,stack,seen,item,skin,peekAt})=>({
      id,avatar,bot,name,color,stack:game?.players.find(p=>p.id===id)?.stack??stack,
      item:item??0,skin:skin??0,peekAt:peekAt??0,online:bot||seen>now-36_000
    })),
    chat,game:game?view(game,me.id):null}
}
function attempt(fn:()=>void){
  try{fn()}catch(e){throw new Fail(e instanceof Error?e.message:'Неверный ход.',409)}
}
function credit(delta:Transfers,id:string,value:number){
  if(value)delta[id]=(delta[id]??0)+value
}
// Until the hand is settled, member.stack is the amount BEFORE the deal.
// A leaving player receives the free stack immediately. Any later refund
// of an unmatched bet or all-in prize is paid exactly once at settlement.
function settle(state:Room,delta:Transfers){
  const game=state.game
  if(!game||game.phase!=='end'||state.settled===game.hand)return
  for(const seat of game.players){
    const p=state.members.find(m=>m.id===seat.id)
    if(p)p.stack=seat.stack
    else if(!seat.bot&&state.buyin)credit(delta,seat.id,seat.stack-(state.withdrawn?.[seat.id]??0))
  }
  state.settled=game.hand
  state.withdrawn={}
}
function checkout(state:Room,p:Member,delta:Transfers){
  if(!p.bot&&state.buyin){
    const seat=!handsOff(state.game)&&state.game?.players.find(s=>s.id===p.id)
    if(seat){
      state.withdrawn??={}
      state.withdrawn[p.id]=seat.stack
      credit(delta,p.id,seat.stack)
    }else credit(delta,p.id,p.stack)
  }
  state.members=state.members.filter(m=>m.id!==p.id)
}
function housekeeping(state:Room,now:number,delta:Transfers){
  let changed=false
  const g=state.game
  if(g&&g.phase!=='end'){
    if(g.deadline<=now||(g.botDue>0&&g.botDue<=now)){
      tick(g,now)
      state.serial++
      changed=true
    }
    for(let n=0;n<6&&g.turn>=0;n++){
      const p=g.players[g.turn]
      if(state.members.some(x=>x.id===p.id))break
      move(g,p.id,'fold',0,now)
      state.serial++
      changed=true
    }
  }
  if(handsOff(g)){
    settle(state,delta)
    for(const p of state.members){
      if(!p.bot&&p.seen<=now-90000){
        checkout(state,p,delta)
        changed=true
      }
    }
  }
  return changed
}
async function commit(row:Doc,me:Account,delta:Transfers,now:number){
  const s=row.state, host=s.members.find(p=>!p.bot)
  if(!host&&s.game){
    // Even a final human all-in remains live. Complete a bot-only runout
    // before closing the room, including side pots owed to absent players.
    const g=s.game
    while(g.phase!=='end'){
      const p=g.players[g.turn]
      move(g,p.id,p.bet<g.currentBet?'call':'check',0,now)
    }
    settle(s,delta)
  }
  if(s.buyin){
    const reserve:Transfers={}
    for(const p of s.members)if(!p.bot)reserve[p.id]=p.stack
    if(!handsOff(s.game))for(const p of s.game!.players){
      if(!p.bot&&s.withdrawn?.[p.id]!=null)reserve[p.id]=p.stack+p.total-s.withdrawn[p.id]
    }
    s.reserve=reserve
  }
  const result=await db('rpc/sky_commit_room','POST',{
    p_id:me.id,p_code:row.code,p_rev:row.rev,p_delta:delta,p_close:!host,
    p_doc:{listed:row.listed,owner_id:host?.id,host:host?.name,seats:s.members.length,state:s}
  })
  if(result.status==='retry')return null
  if(result.status==='short')throw new Fail('На личном счёте недостаточно фишек для этого стола.',409)
  if(result.status!=='ok')throw new Fail('Не удалось обновить стол. Повторите действие.',503)
  row.rev++
  return {balance:result.balance}
}
export async function roomOp(op:string,b:Record<string,unknown>,me:Account){
  const start=Date.now()
  if(op==='list'){
    const mine=encodeURIComponent(JSON.stringify({members:[{id:me.id}]}))
    const [rooms,myTables]:Doc[][]=await Promise.all([
      db('sky_rooms?listed=eq.true&updated_at=gt.'+cutoff(start,.025)+'&select=code,listed,state&seats=lt.6&limit=50&order=updated_at.desc'),
      db('sky_rooms?state=cs.'+mine+'&updated_at=gt.'+cutoff(start)+'&select=code,listed,state&limit=50&order=updated_at.desc')
    ])
    return {rooms:rooms.map(r=>summary(r,me)),myTables:myTables.map(r=>summary(r,me)),balance:me.balance}
  }
  if(op==='create'){
    const bb=b.bb??50, seconds=b.seconds??30
    if(typeof bb!=='number'||![10,20,50,100,200,500].includes(bb)||
       typeof seconds!=='number'||![15,30,45,60].includes(seconds))throw new Fail('Выберите блайнды и время хода.')
    const owned=await db('sky_rooms?owner_id=eq.'+me.id+'&updated_at=gt.'+cutoff(start,1)+'&select=code&limit=10')
    if(owned.length>=10)throw new Fail('Слишком много открытых столов. Выйдите из старого стола.',429)
    const buyin=bb*100
    const state:Room={members:[member(me,start,buyin)],game:null,chat:[],serial:0,bb,seconds,buyin}
    for(let n=0;n<3;n++){
      const row={state,listed:b.listed===true,rev:-1,code:roomCode()}
      const saved=await commit(row,me,{[me.id]:-buyin},start)
      if(saved)return visible(row,me,start,saved.balance)
    }
    throw new Fail('Не удалось открыть стол. Повторите действие.',503)
  }
  const code=String(b.code||'').trim().toUpperCase()
  if(!/^[A-Z2-9]{10}$/.test(code))throw new Fail('Проверьте код стола.')
  for(let retry=0;retry<8;retry++){
    const [row]:Doc[]=await db('sky_rooms?code=eq.'+code+'&updated_at=gt.'+cutoff(Date.now())+'&select=state,rev,code,listed')
    if(!row)throw new Fail('Стол уже закрыт или код неверный.',404)
    if(op==='info')return {...summary(row,me),balance:me.balance}
    const state=row.state, now=Date.now(), delta:Transfers={}
    let self=state.members.find(p=>p.id===me.id),change=false
    if(!self&&op!=='join')throw new Fail('Вы вышли из комнаты. Откройте приглашение ещё раз.',403)
    const seat=state.game?.players.find(p=>p.id===me.id)
    const name=self&&nameTaken(state,me.id,me.name)?self.name:me.name
    const profile={name,avatar:me.avatar,color:me.color,item:me.item??0,skin:me.skin??0}
    if(self&&(self.seen<now-16000||self.name!==name||self.avatar!==me.avatar||self.color!==me.color||self.item!==profile.item||self.skin!==profile.skin)){
      Object.assign(self,{seen:now,...profile})
      if(seat)Object.assign(seat,profile)
      change=true
    }
    change=housekeeping(state,now,delta)||change
    const g=state.game
    const isHost=state.members.find(p=>!p.bot)?.id===me.id
    let stale=false
    if(op==='join'&&!self){
      if(state.members.length>=6)throw new Fail('Все шесть мест заняты.',409)
      const nick=seat&&nameTaken(state,me.id,me.name)?seat.name:me.name
      if(nameTaken(state,me.id,nick))throw new Fail('Такой ник уже за столом. Измените его в профиле.')
      const resume=seat&&(!handsOff(g)||!state.buyin)
      const stack=resume?seat!.stack:(state.buyin||5000)
      if(b.entry!==undefined&&b.entry!==(state.buyin?stack:0))throw new Fail('Сумма входа изменилась. Откройте стол из лобби ещё раз.',409)
      self=member(me,now,stack)
      self.name=nick
      if(state.buyin){
        credit(delta,me.id,-stack)
        if(resume){
          // Recover the exact amount paid out on exit, including a zero-stack all-in.
          if(state.withdrawn?.[me.id]!==stack)throw new Fail('Дождитесь конца раздачи.',409)
          self.stack+=seat!.total
          delete state.withdrawn[me.id]
        }
      }
      if(seat)Object.assign(seat,{...profile,name:nick,stack})
      state.members.push(self)
      change=true
    }else if(op==='leave'){
      if(g&&depart(g,me.id,now))state.serial++
      settle(state,delta)
      checkout(state,self!,delta)
      housekeeping(state,now,delta)
      change=true
    }else if(op==='rebuy'){
      if(!handsOff(g)||self!.stack!==0||!state.buyin)throw new Fail('Пополнить стек можно между раздачами, когда фишки закончились.',409)
      credit(delta,me.id,-state.buyin)
      self!.stack=state.buyin
      if(seat)seat.stack=state.buyin
      change=true
    }else if(op==='peek'){
      if(g&&g.phase!=='end'&&b.hand===g.hand&&seat&&!seat.folded&&now-(seat.peekAt??0)>=300){
        seat.peekAt=self!.peekAt=now
        change=true
      }
    }else if(op==='chat'){
      const reaction=typeof b.reaction==='number'&&Number.isInteger(b.reaction)&&b.reaction>=0&&b.reaction<22?b.reaction:-1
      const text=reaction<0?Array.from(String(b.text||'').replace(/[\p{C}]/gu,'').replace(/\s+/g,' ').trim()).slice(0,140).join(''):''
      if(!text&&reaction<0)throw new Fail('Введите сообщение.')
      if(state.chat.some(m=>m.sender===me.id&&now-m.at<900))throw new Fail('Подождите секунду.',429)
      state.chat.push({id:crypto.randomUUID(),sender:me.id,name,text,at:now,reaction})
      state.chat=state.chat.slice(-40)
      change=true
    }else if(op==='bot'||op==='unbot'){
      if(!isHost||!handsOff(g))throw new Fail('Менять места может ведущий между раздачами.',403)
      if(op==='bot'){
        if(state.members.length>=6)throw new Fail('Стол заполнен.')
        state.members.push(bot(state))
      }else{
        const last=state.members.map(p=>p.bot).lastIndexOf(true)
        if(last>=0)state.members.splice(last,1)
      }
      change=true
    }else if(op==='deal'){
      if(!handsOff(g)||b.serial!==state.serial)throw new Fail('Раздача уже идёт.',409)
      if(!g&&!isHost)throw new Fail('Первую раздачу запускает ведущий.',403)
      for(const p of state.members){
        if(!p.stack&&(p.bot||!state.buyin))p.stack=state.buyin||5000
        p.peekAt=0
      }
      const seated=state.members.filter(p=>p.stack>0)
      if(!seated.some(p=>!p.bot))throw new Fail('Сначала пополните стек.')
      if(seated.length<2)throw new Fail('Нужны два игрока с фишками. Пригласите друга или добавьте бота.')
      if(g)nextHand(g,now,seated)
      else state.game=createGame(seated,now,state.bb,state.seconds)
      state.serial++
      change=true
    }else if(op==='act'){
      if(!g||g.phase==='end'||b.serial!==state.serial||b.hand!==g.hand)stale=true
      else{
        attempt(()=>move(g,me.id,b.action as Action,Number(b.amount),now))
        state.serial++
        change=true
        housekeeping(state,now,delta)
      }
    }else if(!['join','poll'].includes(op))throw new Fail('Нет такой команды.')
    if(!change){
      if(retry && op==='join'){
        // Another request may have just paid this player's entry.
        const [a]=await db('sky_accounts?id=eq.'+me.id+'&select=balance')
        if(a)me.balance=a.balance
      }
      if(stale)throw new Fail('Стол уже изменился. Проверьте текущую ставку.',409)
      if(op==='poll'&&row.rev===b.rev)return {same:true,now,balance:me.balance}
      return visible(row,me,now)
    }
    const saved=await commit(row,me,delta,now)
    if(!saved)continue
    if(stale)throw new Fail('Время хода истекло. Обновляем стол.',409)
    return op==='leave'?{left:true,balance:saved.balance}:visible(row,me,now,saved.balance)
  }
  throw new Fail('За столом сразу несколько ходов. Повторите действие.',409)
}
