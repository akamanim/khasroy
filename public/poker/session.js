import {createGame,move,nextHand,tick,view} from './training.js'
import {paint,bubble,$} from './art.js'
const url='https://kebzlrmzbygxwfubnykq.supabase.co/functions/v1/skyline-poker'
const get=(k,where=localStorage)=>{try{return JSON.parse(where.getItem('sky.'+k))}catch{return null}}
const save=(k,v,where=localStorage)=>{try{if(v==null)where.removeItem('sky.'+k);else where.setItem('sky.'+k,JSON.stringify(v))}catch{}}
let identifying=null,nearDatabase=true
let token=get('token',sessionStorage)||get('login')||''
const guest=()=>({id:'self',name:'Гость'+(1000+Math.floor(Math.random()*9000)),avatar:0,color:0,registered:false,...get('look')})
export const S={me:guest(),room:null,game:null,chat:[],sound:get('sound')!==false,change:()=>{},update:()=>{},offset:0,history:[]}
let local,off=false,timer,polling=false,lastSeen='',toasting
export function toast(msg){
 $('notice').textContent=msg
 $('notice').hidden=false
 clearTimeout(toasting)
 toasting=setTimeout(()=>$('notice').hidden=true,3400)
}
export function noise(kind){
 if(!S.sound)return
 const sound=new Audio('/poker/'+kind+'.mp3');sound.volume=.43;sound.play()?.catch(()=>{})
}
export function mute(){save('sound',S.sound=!S.sound);if(S.sound)noise('bet')}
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
 paint(S)
 if(transition)notify()
 else S.change()
}
function localView(){
 const old=S.game
 S.game=view(local,S.me.id)
 if(old?.hand!==S.game.hand||old?.board.length!==S.game.board.length)noise('deal')
 else if(old?.pot!==S.game.pot)noise('bet')
 draw()
}
const names=['Арсен','Мэй','Ричард','Джеймс','Эва','Данте','Кай','Омар']
function localProfile(previous){
 if(!local)return
 const p=local.players.find(p=>p.id===previous)
 if(!p)return
 const bot=local.players.find(b=>b.bot&&b.avatar===S.me.avatar)
 if(bot)Object.assign(bot,{avatar:p.avatar,name:names[p.avatar]})
 Object.assign(p,{id:S.me.id,name:S.me.name,avatar:S.me.avatar,color:S.me.color})
 local.order=local.order.map(i=>i===previous?S.me.id:i)
 S.game=view(local,S.me.id);draw(false)
}
function startAI(flop){
 const players=[{...S.me,bot:false,stack:5000}]
 for(const a of [5,4,2,1,3,6,7,0].filter(a=>a!==S.me.avatar).slice(0,5)){
   players.push({id:'bot'+a,bot:true,name:names[a],avatar:a,color:0,stack:5000})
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
 S.history=[];lastSeen='';S.chat=[]
 $('unread').hidden=true;$('clouds').replaceChildren()
}
export function practice(flop=false){
 if(S.room)return
 S.offset=0;reset();startAI(flop)
}
function apply(data){
 $('conn').hidden=true
 if(data.now)S.offset=data.now-Date.now()
 if(data.same)return
 if(S.room&&S.room.code===data.code&&data.rev<S.room.rev)return
 const prev=S.game
 if(!S.room||S.room.code!==data.code){
  reset();local=null;history.replaceState(null,'','/poker?room='+data.code)
 }
 S.room=data;S.game=data.game;S.chat=data.chat
 const g=data.game
 if(g&&(!prev||g.hand!==prev.hand||g.board.length!==prev.board.length))noise('deal')
 else if(g&&prev&&g.pot!==prev.pot)noise('bet')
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
 localProfile(prev.id)
 if(S.room)await poll()
}
export async function profile(data){
 if(identifying)await identifying
 if(token)return sign('profile',data)
 save('look',data);Object.assign(S.me,data)
 localProfile(S.me.id)
}
export async function ensure(){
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
 if(op==='leave'){disconnect();return}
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
 if(S.room)return send(action==='deal'?'deal':'act',{action,amount})
 if(action==='deal'){
   for(const p of local.players)if(p.stack===0)p.stack=5000
   nextHand(local,Date.now())
 }else{
   local.deadline=Date.now()+30000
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
    if(local!==hand||!local)return
    const bot=local.players.filter(p=>p.bot)[Math.floor(Math.random()*5)]
    const m={...msg,id:crypto.randomUUID(),sender:bot.id,name:bot.name,at:Date.now(),reaction:reaction<0?7*(Math.random()>.8):[0,1,2,6][Math.floor(Math.random()*4)],text:''}
    S.chat.push(m);notify()
  },1500)
 }
}
setInterval(()=>{
 if(local&&local.phase!=='end'&&!document.hidden&&!$('sheet').open&&local.players[local.turn]?.bot&&local.botDue<=Date.now()){
   tick(local,Date.now());localView()
 }
 if(S.room&&S.game?.deadline){
  const remaining=Math.max(0,(S.game.deadline-now())/1000)
  $('badges').style.setProperty('--time',Math.min(100,remaining*100/30)+'%')
  if($('seconds'))$('seconds').textContent=Math.ceil(remaining)
 }
},200)
export async function init(){
 startAI(true)
 if(token)try{
  identifying=sign('me').finally(()=>{identifying=null})
  await identifying
 }catch(e){toast(e.message)}
 const room=new URL(location.href).searchParams.get('room')?.toUpperCase()
 if(room){
  if(token)try{await connect('join',{code:room});return}catch(e){toast(e.message)}
  S.update(room)
 }
}
