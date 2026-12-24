import {db, Fail} from './store.ts'
import {createGame, depart, move, nextHand, tick, view} from './holdem.ts'
import type {Game, Player, Action} from './holdem.ts'
import type {Account} from './accounts.ts'

type Member=Player & {seen:number}
type Message={id:string, sender:string, name:string, at:number, text:string, reaction:number}
type Room={members:Member[], game:Game|null, chat:Message[], serial:number}
type Doc={code:string, listed:boolean, rev:number, state:Room}
const alphabet='ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const roomCode=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>alphabet[b%32]).join('')
const member=(me:Account,now:number):Member=>({id:me.id,name:me.name,avatar:me.avatar,color:me.color,stack:5000,bot:false,seen:now})
const cutoff=(now:number,hrs=12)=>new Date(now-hrs*3600_000).toISOString()
const handsOff=(g:Game|null)=>!g||g.phase==='end'
const names=['Арсен','Мэй','Ричард','Джеймс','Эва','Данте','Кай','Омар']
function nameTaken(room:Room,id:string,name:string){
  const taken=(p:Player)=>p.id!==id&&p.name.toLowerCase()===name.toLowerCase()
  return room.members.some(taken)||(!handsOff(room.game)&&room.game?.players.some(taken))
}
function bot(room:Room):Member{
  const a=names.findIndex((_,i)=>!room.members.some(p=>p.avatar===i))
  const name=nameTaken(room,'',names[a])?names.find(n=>!nameTaken(room,'',n))!:names[a]
  return {id:'b'+crypto.randomUUID(),name,avatar:a,color:0,bot:true,stack:5000,seen:0}
}
function visible(row:Doc,me:Account,now:number){
  const {members,game,chat,serial}=row.state
  return {code:row.code,listed:row.listed,rev:row.rev,now,serial,host:members.find(p=>!p.bot)?.id,
    members:members.map(({id,avatar,bot,name,color,stack,seen})=>({id,avatar,bot,name,color,stack,online:bot||seen>now-36_000})),
    chat,game:game?view(game,me.id):null}
}
function pack(state:Room,now:number){
  const host=state.members.find(p=>!p.bot)
  return {host:host?.name??'',owner_id:host?.id,seats:state.members.length,updated_at:new Date(now).toISOString(),state}
}
function attempt(fn:()=>void){
  try{fn()}catch(e){throw new Fail(e instanceof Error?e.message:'Неверный ход.',409)}
}
function syncStacks(state:Room){
  if(state.game?.phase!=='end')return
  for(const p of state.members){
    const seat=state.game.players.find(s=>s.id===p.id)
    if(seat)p.stack=seat.stack
  }
}
function housekeeping(state:Room,now:number){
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
    syncStacks(state)
    const previous=state.members.length
    state.members=state.members.filter(p=>p.bot||p.seen>now-90000)
    if(previous!==state.members.length)changed=true
  }
  return changed
}
export async function roomOp(op:string,b:Record<string,unknown>,me:Account){
  const start=Date.now()
  if(op==='list'){
    const rooms=await db('sky_rooms?listed=eq.true&updated_at=gt.'+cutoff(start,.025)+'&select=code,host,seats&seats=lt.6&limit=18&order=updated_at.desc')
    return {rooms}
  }
  if(op==='create'){
    const owned=await db('sky_rooms?owner_id=eq.'+me.id+'&updated_at=gt.'+cutoff(start,1)+'&select=code&limit=10')
    if(owned.length>=10)throw new Fail('Слишком много открытых столов. Выйдите из старого стола.',429)
    const state:Room={members:[member(me,start)],game:null,chat:[],serial:0}
    const [row]=await db('sky_rooms','POST',{code:roomCode(),listed:b.listed===true,...pack(state,start)})
    return visible(row,me,start)
  }
  const code=String(b.code||'').trim().toUpperCase()
  if(!/^[A-Z2-9]{10}$/.test(code))throw new Fail('Проверьте код стола.')
  for(let retry=0;retry<6;retry++){
    const [row]:Doc[]=await db('sky_rooms?code=eq.'+code+'&updated_at=gt.'+cutoff(Date.now())+'&select=state,rev,code,listed')
    if(!row)throw new Fail('Стол уже закрыт или код неверный.',404)
    const state=row.state, now=Date.now()
    let self=state.members.find(p=>p.id===me.id),change=false
    if(!self&&op!=='join')throw new Fail('Вы вышли из комнаты. Откройте приглашение ещё раз.',403)
    const seat=state.game?.players.find(p=>p.id===me.id)
    // Keep the room nickname on a conflicting profile rename. Compare the
    // effective name so an unchanged poll never writes this conflict back.
    const name=self&&nameTaken(state,me.id,me.name)?self.name:me.name
    if(self&&(self.seen<now-16000||self.name!==name||self.avatar!==me.avatar||self.color!==me.color)){
      Object.assign(self,{seen:now,name,avatar:me.avatar,color:me.color})
      if(seat)Object.assign(seat,{name,avatar:me.avatar,color:me.color})
      change=true
    }
    change=housekeeping(state,now)||change
    const g=state.game
    const isHost=state.members.find(p=>!p.bot)?.id===me.id
    let stale=false
    if(op==='join'&&!self){
      if(state.members.length>=6)throw new Fail('Все шесть мест заняты.',409)
      const nick=seat&&nameTaken(state,me.id,me.name)?seat.name:me.name
      if(nameTaken(state,me.id,nick))throw new Fail('Такой ник уже за столом. Измените его в профиле.')
      self=member(me,now)
      self.name=nick
      if(seat){
        // Resume the same hand, including its folded/all-in status and stack.
        self.stack=seat.stack
        Object.assign(seat,{name:nick,avatar:me.avatar,color:me.color})
      }
      state.members.push(self)
      change=true
    }else if(op==='leave'){
      if(g&&depart(g,me.id,now))state.serial++
      state.members=state.members.filter(p=>p.id!==me.id)
      housekeeping(state,now)
      change=true
    }else if(op==='chat'){
      const reaction=typeof b.reaction==='number'&&Number.isInteger(b.reaction)&&b.reaction>=0&&b.reaction<8?b.reaction:-1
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
      if(state.members.length<2)throw new Fail('Пригласите второго игрока или добавьте бота.')
      for(const p of state.members)if(p.stack===0)p.stack=5000
      if(g)nextHand(g,now,state.members)
      else state.game=createGame(state.members,now)
      state.serial++
      change=true
    }else if(op==='act'){
      if(!g||g.phase==='end'||b.serial!==state.serial||b.hand!==g.hand)stale=true
      else{
        attempt(()=>move(g,me.id,b.action as Action,Number(b.amount),now))
        state.serial++
        change=true
        housekeeping(state,now)
      }
    }else if(!['join','poll'].includes(op))throw new Fail('Нет такой команды.')
    if(!change){
      if(stale)throw new Fail('Стол уже изменился. Проверьте текущую ставку.',409)
      if(op==='poll'&&row.rev===b.rev)return {same:true,now}
      return visible(row,me,now)
    }
    const where='sky_rooms?code=eq.'+code+'&rev=eq.'+row.rev
    const empty=!state.members.some(p=>!p.bot)
    const saved=empty?await db(where,'DELETE'):await db(where,'PATCH',{...pack(state,now),rev:row.rev+1})
    if(!saved.length)continue
    if(stale)throw new Fail('Время хода истекло. Обновляем стол.',409)
    return op==='leave'?{left:true}:visible(saved[0],me,now)
  }
  throw new Fail('За столом сразу несколько ходов. Повторите действие.',409)
}
