import {createGame,move,nextHand,tick,view} from './training.js'
import {announce,fx,configure,reactVoice,seatVoices,resetAudio} from './audio.js'
import {paint,bubble,pocket,num,$} from './art.js'
const url='https://kebzlrmzbygxwfubnykq.supabase.co/functions/v1/skyline-poker'
const get=(k,where=localStorage)=>{try{return JSON.parse(where.getItem('sky.'+k))}catch{return null}}
const save=(k,v,where=localStorage)=>{try{if(v==null)where.removeItem('sky.'+k);else where.setItem('sky.'+k,JSON.stringify(v))}catch{}}
let identifying=null,nearDatabase=true
let token=get('token',sessionStorage)||get('login')||''
const guest=()=>({id:'self',balance:50000,item:0,owned:[],skin:0,ownedSkins:[],name:'Гость'+(1000+Math.floor(Math.random()*9000)),avatar:0,color:0,registered:false,...get('look')})
export const S={home:true,practiceId:0,playerVoice:(get('playerVoice')??get('voice'))!==false,voice:get('voice')!==false,me:guest(),room:null,game:null,chat:[],sound:get('sound')!==false,change:()=>{},update:()=>{},offset:0,history:[]}
let local,off=false,timer,polling=false,lastSeen='',toasting
export function toast(msg){
 $('notice').textContent=msg
 $('notice').hidden=false
 clearTimeout(toasting)
 toasting=setTimeout(()=>$('notice').hidden=true,3400)
}
configure(S.sound,S.voice,S.playerVoice)
export const noise=kind=>fx(kind==='bet'?'chips':kind)
export function mute(){save('sound',S.sound=!S.sound);configure(S.sound,S.voice,S.playerVoice);if(S.sound)noise('bet')}
export function toggleVoice(){save('voice',S.voice=!S.voice);configure(S.sound,S.voice,S.playerVoice);if(S.voice)fx('check')}
export function togglePlayers(){
 save('playerVoice',S.playerVoice=!S.playerVoice)
 configure(S.sound,S.voice,S.playerVoice)
 if(S.playerVoice)reactVoice(S.me,8)
}
export const now=()=>Date.now()+S.offset
export const auth=()=>Boolean(token||identifying)
export async function api(op,data={}){
 const controller=new AbortController()
 const abort=setTimeout(()=>controller.abort(),12500)
 try{
  const r=await fetch(nearDatabase?url+'?forceFunctionRegion=ap-northeast-1':url,{method:'POST',headers:{'Content-Type':'application/json',...(token?{'x-sky-session':token}:{})},cache:'no-store',signal:controller.signal,body:JSON.stringify({...data,op})})
  const out=await r.json().catch(()=>({}))
  if(r.status>=500)nearDatabase=false
  if(!r.ok)throw Object.assign(Error(out.error||'Сервер стола временно недоступен.'),{status:r.status})
  return out
 }catch(e){if(e.status)throw e;nearDatabase=false;throw Error('Не удалось связаться со столом. Проверьте интернет.')}
 finally{clearTimeout(abort)}
}
function notify(){
 const last=S.chat.at(-1)
 if(last&&lastSeen!==last.id){
  const i=S.chat.findIndex(m=>m.id===lastSeen)
  for(const msg of S.chat.slice(i<0?-6:i+1)){
   if(now()-msg.at<7200)bubble(msg)
  }
  if(now()-last.at<2400)reactVoice((S.game?.players||S.room?.members||[]).find(p=>p.id===last.sender),last.reaction)
  if(last.sender!==S.me.id&&!$('chat').open)$('unread').hidden=false
  lastSeen=last.id
 }
 S.change()
}
function draw(transition=true){
 const g=S.game
 if(g?.phase==='end'&&S.history[0]?.hand!==g.hand){
  S.history.unshift({hand:g.hand,result:g.result});S.history=S.history.slice(0,10)
 }
 seatVoices(g?.players||S.room?.members)
 paint(S)
 if(transition)notify()
 else S.change()
}
function localView(){
 const old=S.game
 S.game=view(local,S.me.id)
 announce(old,S.game,S.me.id,!!S.stage)
 draw()
}
export const names=['Арсен','Мэй','Ричард','Джеймс','Эва','Данте','Кай','Омар','Лейла','Леон','Зара','Виктор','Софи','Амир','Наоми','Ника']
function localProfile(previous){
 if(!local)return
 const p=local.players.find(p=>p.id===previous)
 if(!p)return
 const bot=local.players.find(b=>b.bot&&b.avatar===S.me.avatar)
 if(bot)Object.assign(bot,{avatar:p.avatar,name:names[p.avatar]})
 Object.assign(p,{id:S.me.id,name:S.me.name,avatar:S.me.avatar,color:S.me.color,item:S.me.item||0,skin:S.me.skin||0})
 local.order=local.order.map(i=>i===previous?S.me.id:i)
 S.game=view(local,S.me.id);draw(false)
}
let pausedAt=0,peekTimeout
function startAI(flop){
 S.practiceId++
 pausedAt=flop?Date.now():0;S.firstPeek=flop
 const players=[{...S.me,bot:false,stack:5000}]
 const pool=Array.from({length:16},(_,i)=>i).filter(a=>a!==S.me.avatar)
 const cast=flop?[5,8,2,1,11,9].filter(a=>a!==S.me.avatar).slice(0,5):Array.from({length:5},()=>pool.splice(Math.floor(Math.random()*pool.length),1)[0])
 for(const a of cast){
   players.push({id:'bot'+a,bot:true,name:names[a],avatar:a,color:0,stack:5000,item:({5:6,8:9,11:14,9:1,15:24,4:3,6:17,3:7})[a]||0})
 }
 if(flop)players.unshift(players.pop())
 else players.push(...players.splice(0,3))
 local=createGame(players,Date.now())
 // A practice opener at the flop: everyone has matched the blind.
 while(flop&&local.phase==='preflop'){
   const p=local.players[local.turn]
   move(local,p.id,p.bet<local.currentBet?'call':'check',0,Date.now())
 }
 S.history=[];S.game=view(local,S.me.id)
 draw(false)
}
function reset(){
 resetAudio()
 S.history=[];lastSeen='';S.chat=[]
 $('unread').hidden=true;$('clouds').replaceChildren()
}
export function practice(flop=false){
 if(S.room)return
 S.offset=0;reset();startAI(flop)
}
export function syncBalance(data){
 if(!Number.isSafeInteger(data.balance))return
 S.me.balance=data.balance
 for(const id of ['cash','lobbyCash','shopCash','doorCash'])if($(id))$(id).textContent=num(data.balance)
}
function apply(data){
 $('conn').hidden=true
 if(data.now)S.offset=data.now-Date.now()
 if(S.room&&S.room.code===data.code&&data.rev<S.room.rev)return
 syncBalance(data)
 if(data.same)return
 const prev=S.game
 if(!S.room||S.room.code!==data.code){
  reset();local=null;pausedAt=0;history.replaceState(null,'','/poker?room='+data.code)
 }
 S.room=data;S.game=data.game;S.chat=data.chat
 const g=data.game
 if(S.key?.startsWith(data.code+'-'))announce(prev,g,S.me.id,!!S.stage,true)
 else if(g&&!S.stage)fx('deal')
 draw()
}
function disconnect(){
 S.room=null;S.offset=0;clearTimeout(timer)
 $('conn').hidden=true
 history.replaceState(null,'','/poker')
 practice(true)
}
export async function sign(op,data={}){
 if(identifying&&op!=='guest')await identifying
 const out=await api(op,data)
 const prev=S.me
 if(out.me){
  S.me=out.me
  if(out.token){
   token=out.token
   save('token',out.me.registered?null:token,sessionStorage)
   if(out.me.registered)save('login',token)
  }
 }else{
  save('login',null);save('token',null,sessionStorage)
  token='';S.me=guest()
 }
 if(!S.room){localProfile(prev.id)}
 else{syncBalance(S.me);await poll()}
}
export async function profile(data){
 if(identifying)await identifying
 if(token)return sign('profile',data)
 save('look',data);Object.assign(S.me,data)
 localProfile(S.me.id)
}
export async function ensure(){
 if(identifying)await identifying
 if(!token){
  identifying??=sign('guest',{name:S.me.name,avatar:S.me.avatar,color:S.me.color}).finally(()=>{identifying=null})
  await identifying
 }
}
export async function connect(op,data){
 await ensure()
 const result=await api(op,data)
 apply(result)
 schedule()
}
export async function send(op,values={}){
 const r=S.room
 if(!r)return
 const data=await api(op,{code:r.code,serial:r.serial,hand:r.game?.hand,...values})
 if(S.room?.code!==r.code)return
 if(op==='leave'){syncBalance(data);disconnect();return}
 apply(data);schedule()
}
function schedule(){
 clearTimeout(timer)
 if(S.room)timer=setTimeout(poll,document.hidden?11000:(S.game?.phase==='end'||!S.game)?1900:1250)
}
async function poll(){
 if(!S.room||polling)return schedule()
 polling=true
 const r=S.room
 try{
   const data=await api('poll',{code:r.code,rev:r.rev})
   if(S.room?.code===r.code)apply(data)
 }catch(e){
   if(S.room?.code!==r.code)return
   if([401,403,404].includes(e.status)){
     if(e.status===401){save('token',null,sessionStorage);save('login',null);token='';S.me=guest()}
     disconnect();toast(e.message)
   }else $('conn').hidden=false
 }finally{polling=false;schedule()}
}
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&S.room)poll()})
export async function act(action,amount){
 if(action!=='deal')S.stage?.finishDeal()
 if(S.room)return send(action==='deal'?'deal':'act',{action,amount})
 if(action==='deal'){
   pausedAt=0
   for(const p of local.players)if(p.stack===0)p.stack=5000
   nextHand(local,Date.now())
 }else{
   startClock()
   move(local,S.me.id,action,amount||0,Date.now())
 }
 localView()
}
export async function talk(text='',reaction=-1){
 if(S.room)return send('chat',{text,reaction})
 const msg={id:crypto.randomUUID(),sender:S.me.id,name:S.me.name,at:Date.now(),text,reaction}
 S.chat.push(msg);S.chat=S.chat.slice(-40);notify()
 const hand=local
 if(!off){
  off=true
  setTimeout(()=>{
    off=false
    if(local!==hand||!local||S.home)return
    const bot=local.players.filter(p=>p.bot)[Math.floor(Math.random()*5)]
    const m={...msg,id:crypto.randomUUID(),sender:bot.id,name:bot.name,at:Date.now(),reaction:reaction<0?7*(Math.random()>.8):[0,1,2,6,9,12,13,15,16,18,19,20][Math.floor(Math.random()*12)],text:''}
    S.chat.push(m);notify()
  },1500)
 }
}
function startClock(){
 if(!local||!pausedAt)return
 S.firstPeek=false
 const delay=Date.now()-pausedAt 
 local.deadline+=delay;local.botDue+=delay;pausedAt=0
 S.game.deadline=local.deadline
}
function cover(){
 if(!S.peek)return
 S.peek=false
 pocket(S,S.game?.players.find(p=>p.id===S.me.id),S.key)
}
export function peek(){
 if(S.home)return
 if(S.peek)return cover()
 const p=S.game?.players?.find(p=>p.id===S.me.id)
 if(!p?.cards?.length||S.game.showdown&&!p.folded)return
 S.stage?.finishDeal()
 if(S.game.phase!=='end')startClock()
 S.peek=true;S.known=true
 pocket(S,p,S.key)
 clearTimeout(peekTimeout);peekTimeout=setTimeout(cover,4800)
 if(S.game.phase==='end'||p.folded)return
 S.stage?.peek(S.me.id)
 if(S.room)send('peek').catch(()=>toast('Не удалось передать жест за стол.'))
}
document.addEventListener('visibilitychange',()=>{if(document.hidden)cover()})
window.addEventListener('blur',cover)
function updateClock(){
 const g=S.game,bar=$('barTime')
 const mine=g?.legal
 bar.hidden=!mine
 if(!g?.deadline)return
 const limit=g.seconds||30,remain=Math.min(limit,Math.max(0,(g.deadline-(local&&pausedAt||now()))/1000))
 const progress=remain*100/limit+'%'
 $('badges').style.setProperty('--time',progress)
 bar.style.width=progress
 bar.classList.toggle('urgent',remain<=5)
 const el=$('seconds')
 if(el){el.textContent=Math.ceil(remain)+' с';el.classList.toggle('urgent',remain<=5)}
}
setInterval(()=>{
 if(local&&local.phase!=='end'){
  const hold=S.home||S.stage?.dealing||document.hidden||$('sheet').open||$('chat').open
  if(hold){if(!pausedAt)pausedAt=Date.now()}
  else{
   if(pausedAt&&(!S.firstPeek||S.known||local.players[local.turn]?.bot))startClock()
   if(!pausedAt&&((local.players[local.turn]?.bot&&local.botDue<=Date.now())||local.deadline<=Date.now())){
    tick(local,Date.now());localView()
   }
  }
 }
 updateClock()
},140)
export async function init(){
 startAI(true)
 if(token)try{
  identifying=sign('me').finally(()=>{identifying=null})
  await identifying
 }catch(e){toast(e.message)}
 const room=new URL(location.href).searchParams.get('room')?.toUpperCase()
 if(room){
  S.update(room,true)
 }
}
