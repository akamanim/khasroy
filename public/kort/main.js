import {start,view,move,legal,canPlay,bot,declarations} from './rules.js?v=kort-26c'
import {landing} from './tricks.js?v=kort-26c'
import {cardFace,makeHand} from './hand.js?v=kort-26d'
import {exhibition} from './exhibition.js?v=kort-26c'
import {boutique} from './boutique.js?v=kort-26c'
import {dealPlan,lengths,trickTime,roundTime} from './dealing.js?v=kort-26c'
import {request} from './network.js'
import {unlock,toggle,silent,musicOn,toggleMusic,sound,announce,preloadVoice,reaction,inGame,voiceOn,toggleVoice,previewVoice,voiceLevel} from './audio.js?v=kort-26e'

const $ = s=>document.querySelector(s)
const home=$('#home'),game=$('#game'),modal=$('#dialog'),content=$('#content'),canvas=$('#room')
const hand=makeHand($('#hand'),{select,play:swipe})
const cast={0:'Арсен',2:'Ричард',3:'Джеймс',5:'Данте',6:'Кай',7:'Омар',9:'Леон',11:'Виктор',13:'Амир'}
const ids=Object.keys(cast).map(Number)
const seats=[0,1,2,3], symbols={H:'♥',D:'♦',S:'♠',C:'♣'}, suitName={H:'червы',D:'бубны',S:'пики',C:'трефы'}
const callName={kar:'Кар',tsar:'Царь',trop:'Троп',seven:'Большой троп'}
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const icon=name=>'<svg><use href="#'+name+'"/></svg>'
const avatar=n=>'<i class="avatar" style="background-position:'+((ids.indexOf(n)%3)*50)+'% '+(Math.floor(ids.indexOf(n)/3)*50)+'%"></i>'
const button=(op,label,css='sec')=>'<button data-op="'+op+'" class="'+css+'">'+label+'</button>'
const mini=code=>{
  if(!code)return ''
  const s=code.at(-1)
  return '<span class="mini'+('HD'.includes(s)?' red':'')+'">'+(code.length>1?(code[0]==='T'?'10':code[0]):'')+symbols[s]+'</span>'
}
const teamClass=i=>me%2===i%2?'ours':'theirs'
const nameOf=i=>esc(players[i]?.name||'Игрок')
const you=i=>i===me&&mode!=='watch'?'Ты':nameOf(i)
const teamName=t=>t===me%2?'Ваша команда':'Соперники'
const tags=seats.map(i=>{
  const el=document.createElement('div')
  el.className='tag'
  $('#names').append(el)
  return el
})
let profile={avatar:0,name:'Арсен'}
try{
  const p=JSON.parse(localStorage.kortUser||'null')
  if(p && ids.includes(p.avatar) && typeof p.name==='string')profile=p
}catch{}
let draft,screen='',toastTime,mode='',scene,loading=false,players=[],me=0,selected=null,state=null,raw=null,room=null
let version=0,offline=false,deadline=0,ready=false,epoch=0,turnTimer=0,pollTimer=0,gameTimers=[],sendBusy=false,polling=false
let localPlay=null,chosen=null
let botDue=0,lineTimer=0,lastSpeech=null,replayCode='',showOpen=false,packed=false
const gearShop=boutique({request,changed:wallet,toast})
const reactions={wave:['👋','Привет'],laugh:['😂','Смешно'],salute:['🫡','Салют'],respect:['🤝','Уважение'],win:['✊','Есть!'],facepalm:['🤦','Эх…'],clap:['👏','Браво'],shrug:['🤷','Не знаю']}
let shown=[],bubbles=[],lastEmote=0
const watchPlayers=[7,5,9,2].map((avatar,i)=>({name:cast[avatar],bot:true,avatar,gear:[['doppa','rose'],['star'],['beads'],['fedora']][i]}))
const showExhibition=({game:g,delay,remaining})=>{
  $('#demoScore').textContent=g.tricks.join('–')
  if(mode==='watch'&&!loading){
    deadline=Date.now()+remaining
    display(g,delay)
  }
}
const exhibitionState=exhibition(showExhibition)
function wallet(user){
  $('#account').innerHTML=icon('user')+(user?'<b>'+esc(user.login)+'</b><small>'+(user.unlimited?'∞':user.coins.toLocaleString('ru-RU'))+'</small>':'Войти')
  $('#account').setAttribute('aria-label',user?'Кошелёк '+user.login:'Войти')
}
function emote(seat,action,at){
  if(!state||!reactions[action]||shown[seat]===at)return
  shown[seat]=at
  scene?.event('emotion',{seat,action})
  const event={emoji:reactions[action][0]}
  bubbles[seat]=event;labels()
  setTimeout(()=>{if(bubbles[seat]===event){bubbles[seat]=null;if(state)labels()}},2180)
}
function updateUser(){
  $('#player').innerHTML=avatar(profile.avatar)+'<span>'+esc(profile.name)+'</span>'+icon('edit')
}
function updateAudio(){
  for(const btn of document.querySelectorAll('.audio')){
    btn.innerHTML=icon(silent()?'quiet':'sound')
    btn.setAttribute('aria-label',silent()?'Включить звук':'Выключить звук')
  }
}
function toast(text){
  clearTimeout(toastTime)
  const el=modal.open?$('#notice'):$('#toast')
  if(!el)return
  el.textContent=text;el.hidden=false
  toastTime=setTimeout(()=>{el.hidden=true},3600)
}
function dialog(which,title,html,required=false){
  screen=which
  $('#title').textContent=title
  content.innerHTML=html+'<div id="notice" role="status" hidden></div>'
  $('.dialogHead button').hidden=required
  $('#toast').hidden=true
  if(!modal.open)modal.showModal()
  modal.scrollTop=0
}
function hide(){screen='';modal.close();content.replaceChildren()}
function back(){
  if($('.dialogHead button').hidden) return
  const before=screen
  hide()
  if(before==='profile'&&returnOnline)online(replayCode)
  else if(mode==='online' && !state && room)lobby()
  else if(mode && ready)promptTurn()
}
modal.addEventListener('cancel',e=>{e.preventDefault();back()})
modal.addEventListener('click',e=>{
  if(e.target!==modal)return
  const b=modal.getBoundingClientRect()
  if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom)back()
})
let returnOnline=false
function edit(){
  returnOnline=screen==='online'
  draft=profile.avatar
  const buttons=ids.map(n=>'<button title="'+cast[n]+'" aria-label="'+cast[n]+'" class="'+(draft===n?'on':'')+'" data-op="avatar" data-id="'+n+'">'+avatar(n)+'</button>').join('')
  dialog('profile','Твой персонаж',
    '<div class="studio"><div id="portrait">'+avatar(draft)+'</div><div id="cast">'+buttons+'</div></div>'+
    '<label>Имя за столом<input maxlength="14" autocomplete="nickname" id="nickname" value="'+esc(profile.name)+'"></label>'+
    button('listen',icon('sound')+' Послушать озвучку')+button('save','Сохранить','prime'))
}
function help(){
  dialog('help','Как играть в Корт',
    '<p>Играют двое против двоих. Напарник сидит напротив. Очередь идёт по часовой стрелке. Старшинство карт от двойки до туза.</p>'+
    '<h3>Раздача и козырь</h3><p>Первую сдачу раздают в три круга по 5, 4 и 4 карты с секундной паузой после каждого круга. Последняя карта каждого игрока открывается. Старшая открытая карта определяет козырь и того, кто начинает. При равенстве первенство у карты, выданной раньше.</p>'+
    '<p>Со второй сдачи только держатель получает пять карт. Он выбирает одну из их мастей. Затем остальным раздают по пять, и всем дважды по четыре. Тринадцатые карты остаются закрытыми. Если в руке нет валета, дамы и короля, он может попросить пересдачу до первого хода.</p>'+
    '<h3>Ход</h3><p>Как только на столе появилась первая карта, можно сыграть сразу или подождать своей очереди. На каждую взятку у каждого одна карта.</p><p>Смахни карту вверх, нажми её дважды или подтверди ход кнопкой. Отвечай в масть. Нет такой масти — сбрасывай любую. Самый старший козырь или старшая карта первой масти забирает взятку. Взявший ходит следующим.</p>'+
    '<p>Золотой контур отмечает козыри, глаз на пару секунд отмечает открытую тринадцатую. Затем она уходит в руку. Буква «С» у имени обозначает сдающего, «К» — держателя козыря.</p>'+
    '<h3>Объявления</h3><p>При заходе с козыря выбирай «Царь» на один заход или «Троп» на три, если есть три козыря и меньше пяти взяток. Держатель с семью козырями может объявить большой троп на первом ходу. После серии команда заходит с другой масти, если такая есть.</p>'+
    '<h3>Счёт</h3><p>Каждая закрытая пачка перед игроком — одна взятка. Ваши взятки с напарником складываются. Семь взяток дают одно очко. При 7 – 0 можно забрать корт за 5 очков или ат-корт за 7 против держателя. Можно рискнуть и пойти на бавян. Все 13 взяток дают победу в матче. Если соперники заберут хотя бы одну, они получат 5 очков.</p>'+
    '<p>Победа в матче от 7 очков с перевесом в два. При 7 – 6 игра продолжается. Раздаёт сидящий перед держателем козыря. После корта право козыря переходит напарнику.</p>'+button('close','Понятно','prime'))
}
function online(code='',onlyCode=false){
  replayCode=code
  dialog('online',code?'Тебя пригласили':onlyCode?'Войти по коду':'Своя комната',
    '<button class="place mine" data-op="profile">'+avatar(profile.avatar)+esc(profile.name)+'<small>'+icon('edit')+'</small></button>'+
    (!code&&!onlyCode?button('create','Создать комнату','prime'):'')+
    '<h3>Вход по коду</h3><input id="invite" aria-label="Код комнаты" maxlength="9" autocapitalize="characters" autocomplete="off" placeholder="8 знаков" value="'+esc(code)+'">'+button('join','Занять место',code?'prime':'sec')+
    '<p>Напарники сидят напротив. За свободные места при старте сядут боты.</p>')
}
function lobby(){
  let html='<div class="row"><span id="code">'+room.code+'</span>'+button('copy',icon('copy')+' Ссылка','glass')+'</div>'
  if(room.format==='pair')html+='<p>Отправь ссылку напарнику. Как только он сядет напротив, начнётся игра против двух ботов.</p>'
  for(let side of [me%2,1-me%2]){
    html+='<h3>'+teamName(side)+'</h3>'
    for(let i of [side,side+2]){
      const p=players[i]
      if(p)html+='<div class="place'+(p.bot?' bot':'')+'">'+avatar(p.avatar)+nameOf(i)+'<small>'+(p.bot?'Бот':me===i?'Вы':side===me%2?'Напарник':'Соперник')+'</small></div>'
      else if(room.format==='pair')html+='<div class="place empty">Ждём напарника…</div>'
      else html+='<button class="place empty" data-op="seat" data-id="'+i+'">+ Пересесть сюда</button>'
    }
  }
  if(!room.format)html+='<p>'+(room.host?'Можно начинать. Боты займут свободные места.':'Когда хозяин начнёт, ты окажешься за столом.')+'</p>'
  if(room.host)html+=button('start',room.format==='pair'?'Начать с ботом вместо друга':'Начать матч','prime')
  dialog('lobby',room.format==='pair'?'Два друга':'Комната',html+button('exit','Покинуть комнату'),true)
}
function menu(){
  dialog('menu','Khasroy Kort',
    '<p>'+(room?'Комната '+room.code+' · 35 секунд на ход':mode==='watch'?'Самовар · партия четырёх ботов':'Тренировка с тремя ботами')+'</p>'+
    button('close','Вернуться к столу','prime')+button('help','Правила')+button('log','История взяток')+
    button('voice',voiceOn()?'Выключить озвучку':'Включить озвучку')+
    button('music',musicOn()?'Выключить дутар':'Включить дутар')+
    (room?button('copy','Скопировать ссылку'):'')+button('exit','Выйти в меню'))
}
function log(){
  const tricks=state.history.slice()
  if(state.phase==='trick') tricks.push({winner:state.turn,table:state.table})
  const shown=state.phase==='trick'?[]:state.table
  const cards=table=>table.map(c=>'<div>'+you(c.seat)+' '+mini(c.card)+'</div>').join('')
  const details=(k,t)=>'<div class="item"><b class="'+teamClass(t.winner)+'">№ '+k+' · '+you(t.winner)+'</b><div class="row">'+t.table.map(c=>mini(c.card)).join('')+'</div></div>'
  dialog('log','Сдача '+state.deal,'<p>Сдаёт '+nameOf(state.dealer)+' · Козырь у '+nameOf(state.holder)+' '+mini(state.trump)+'</p>'+
    (shown.length?'<h3>На столе</h3>'+cards(shown):'')+
    '<h3>Взятые карты</h3>'+(tricks.length?tricks.map((t,i)=>details(i+1,t)).reverse().join(''):'<p>Здесь появятся сыгранные взятки.</p>')+
    button('close','За стол','prime'))
}
function callPrompt(calls){
  const hints={tsar:'один заход',trop:'три захода',seven:'семь заходов'}
  dialog('call','Объяви козырь','<p>Заходишь с '+mini(selected)+'. Выбери объявление.</p>'+
    calls.map((c,i)=>button('call-'+c,callName[c]+' · '+hints[c],i?'sec':'prime')).join(''))
}
function promptTurn(){
  if(!ready || !state || modal.open || mode==='watch')return
  const s=state
  if(s.phase==='over'){
    const r=s.result,win=r.team===me%2
    const title={kort:'Корт',atkort:'Ат-корт',bavan:'Бавян',atbavan:'Ат-бавян',miss:'Бавян сорван',broken:'Троп прерван',win:'Партия'}[r.kind]
    const tally=s.scores[me%2]+' – '+s.scores[1-me%2]
    dialog('end',win?'Вы выиграли матч!':'Матч за соперниками',
      '<p>'+title+' · '+teamName(r.team)+' +'+r.points+'</p><h2>'+tally+'</h2><p>'+(s.overtime?'Овертайм. Нужен перевес в два очка.':'Взятки за сдачу  '+s.tricks[me%2]+' – '+s.tricks[1-me%2])+'</p>'+
      (win&&room&&gearShop.get()&&!gearShop.get().unlimited?'<p>Награда за матч · 5 000 монет</p>':'')+
      (!room||room.host?button('restart','Реванш','prime'):'<p>Хозяин может начать новый матч.</p>')+button('exit','Выйти в меню'),true)
    return
  }
  if(s.turn!==me)return
  if(s.phase==='bavan'){
    dialog('risk','Семь всухую!','<p>Для бавяна забери оставшиеся шесть взяток. Победа за все 13 завершит матч. Одна потерянная взятка отдаст пять очков соперникам.</p>'+button('stop','Забрать '+(s.holder%2===me%2?'корт · 5':'ат-корт · 7'),'prime')+button('risk','Идти на бавян'),true)
  }
  if(s.phase==='choose'){
    const suits=[...new Set(s.hand.map(c=>c[1]))]
    dialog('choose','Выбери козырь','<p>Остальные игроки ждут твоего выбора.</p><div class="row">'+s.hand.map(mini).join('')+'</div><div class="suits row">'+suits.map(s=>'<button class="choose-suit" aria-label="'+suitName[s]+'" data-op="suit-'+s+'">'+mini(s)+'</button>').join('')+'</div>',true)
  }
}

function anchor(i,x,y,visible,index=false){
  const el=tags[i]
  if(!visible||!state){el.hidden=true;return}
  el.hidden=false
  el.classList.toggle('show-index',index)
  const left=el.offsetWidth/2+4
  el.style.left=Math.round(Math.min(canvas.clientWidth-left,Math.max(left,x)))+'px'
  el.style.top=Math.round(Math.max(el.offsetHeight+4,Math.min(canvas.clientHeight-5,y-3)))+'px'
}
function flatTarget(){
  const box=$('#flat').getBoundingClientRect(),scale=Math.min(box.width,box.height)
  return {x:box.left+box.width*.5,y:box.top+box.height*.43+scale*.112,
    width:scale*.085,height:scale*.119,perspective:900,roll:0,pitch:0}
}
function flat(){
  if(!state||scene||loading)return
  const flat=$('#flat')
  flat.hidden=false
  flat.innerHTML=''
  const point=(i,r)=>{
    const theta=(i-me)*Math.PI/2
    return [50-r*Math.sin(theta),50+r*Math.cos(theta)]
  }
  for(let i of seats){
    const [x,y]=point(i,34)
    anchor(i,x*flat.clientWidth/100,flat.clientHeight*.43+(y-50)*Math.min(flat.clientWidth,flat.clientHeight)/100+18,true)
  }
  const winners=state.history.map(t=>t.winner)
  if(packed)winners.push(state.turn)
  const counts=[0,0,0,0]
  const scale=Math.min(flat.clientWidth,flat.clientHeight),spacing=scale*.042
  for(const seat of winners){
    const n=counts[seat]++,angle=(seat-me)*Math.PI/2
    const r=scale*(n<7?.207:.263)
    const d=(n%7-3+(n<7?0:.5))*spacing
    const c=document.createElement('canvas')
    c.width=250;c.height=350
    c.getContext('2d').drawImage(cardFace('back'),0,0)
    c.style.cssText='width:'+spacing*.86+'px;border-radius:2px;left:'+(.5*flat.clientWidth-r*Math.sin(angle)+d*Math.cos(angle))+
      'px;top:'+(.43*flat.clientHeight+r*Math.cos(angle)+d*Math.sin(angle))+'px;transform:translate(-50%,-50%) rotate('+angle+'rad)'
    flat.append(c)
  }
  if(packed)return
  const displayed=localPlay?.pending?[...state.table,localPlay]:state.table
  for(const t of displayed){
    if(localPlay&&!localPlay.ready&&t.card===localPlay.card)continue
    const c=document.createElement('canvas'),angle=(t.seat-me)*Math.PI/2
    const x=.5*flat.clientWidth-scale*.112*Math.sin(angle)
    const y=.43*flat.clientHeight+scale*.112*Math.cos(angle)
    c.style.width=scale*.085+'px'
    c.width=250;c.height=350
    c.getContext('2d').drawImage(cardFace(t.card,true),0,0,250,350)
    c.style.left=x+'px';c.style.top=y+'px';flat.append(c)
    const caption=document.createElement('span')
    caption.textContent=t.seat===me&&mode!=='watch'?'Ты':players[t.seat].name
    caption.className='playedBy '+teamClass(t.seat)
    caption.style.left=.5*flat.clientWidth-scale*.203*Math.sin(angle)+'px'
    caption.style.top=.43*flat.clientHeight+scale*.202*Math.cos(angle)+'px'
    flat.append(caption)
  }
}
window.addEventListener('resize',flat)
let scenePromise
async function setup(){
  if(scene){scene.pause(false);return}
  if(scenePromise)return scenePromise
  loading=true
  $('#loading').hidden=false
  scenePromise=(async()=>{
    try{
      const {makeScene}=await import('./scene.js?v=kort-26e')
      scene=await makeScene(canvas,{cardFace,anchor,voiceLevel})
      scene.pause(!mode)
      if(state)scene.show(state,players,me)
    }catch(e){
      console.warn('Режим 2D',e)
      toast('Включён облегчённый стол')
    }finally{
      loading=false;$('#loading').hidden=true
      if(state){labels();flat()}
    }
  })()
  return scenePromise
}
function labels(){
  const s=state
  for(let i of seats){
    const el=tags[i]
    const flags=(i===s.dealer?'С':'')+(ready&&s.holder===i?'К':'')
    el.className='tag '+teamClass(i)+(ready&&s.turn===i?' active':'')
    el.innerHTML=(!scene&&!loading?avatar(players[i].avatar):'')+
      (flags?'<em>'+flags+'</em>':'')+'<span>'+you(i)+'</span>'+
      (scene?mini(s.table.find(item=>item.seat===i)?.card):ready&&showOpen?mini(s.up[i]):'')+
      (lastSpeech?.seat===i?'<strong>'+lastSpeech.text+'</strong>':bubbles[i]?'<strong class="gesture">'+bubbles[i].emoji+'</strong>':'')
  }
}
function speak(play,before){
  // A first cut is a spoken reaction only, never a rules declaration.
  const cut=play.card[1]===state.trump&&before.length>0&&!before.some(t=>t.card[1]===state.trump)
  const cue=play.call||(cut?'kar':null)
  if(!cue)return
  const text=callName[cue]+'!'
  lastSpeech={seat:play.seat,text}
  announce(text,play.seat,cue)
  clearTimeout(lineTimer)
  lineTimer=setTimeout(()=>{lastSpeech=null;if(state)labels()},2000)
}
function scoreboard(){
  const s=state
  const teams=[me%2,1-me%2]
  const target=s.bavan==null?7:13
  const rows=teams.map((t,j)=>{
    const name=mode==='watch'?(j?'Б':'А'):j?'Они':'Мы'
    const label=name+' — '+s.tricks[t]+' из '+target
    return '<div class="'+teamClass(t)+'" role="img" aria-label="'+label+'">'+name+
      ' <b>'+s.tricks[t]+'</b><span>/'+target+'</span></div>'
  }).join('')
  $('#score').innerHTML='<small>Взятки</small>'+rows+
    (s.overtime?'<small title="Овертайм">Доп.</small>':'<small>Матч</small>')+
    teams.map(t=>'<strong class="'+teamClass(t)+'">'+s.scores[t]+'</strong>').join('')
  $('#trump').innerHTML='<small>Козырь</small>'+(s.trump&&(ready||s.deal>1&&!s.by13)?mini(s.trump):'—')
}
function status(){
  const s=state
  let top='',bottom='',opts='',message=''
  const turn=s.turn===me&&mode!=='watch'
  if(!ready){
    top=s.dealer===me&&mode!=='watch'?'Ты раздаёшь':nameOf(s.dealer)+' раздаёт'
    bottom=s.phase==='choose'?'Первые пять карт · '+you(s.holder):s.deal===1?'5 + 4 + 4 · последняя открытая':'Козырь выбран · 5 + 4 + 4'
  }else if(s.phase==='play'&&localPlay?.pending){
    top='Твоя карта '+mini(localPlay.card)
    bottom=turn?'Ждём ответ': 'Ходит '+nameOf(s.turn)
  }else if(s.phase==='play'){
    const can=mode!=='watch'&&canPlay(s,me)
    top=turn?'Твой ход':can?'Можно сыграть':'Ходит '+nameOf(s.turn)
    const led=s.table[0]?.card[1]
    bottom=led ? (can&&!s.hand.some(c=>c[1]===led)?'Нет масти · сбрось любую':'В масть · '+suitName[led]) :
      s.run?'Серия · ход с козыря':turn&&s.blocked===me%2?'Начни с другой масти':turn?'Смахни карту вверх':'Сдача '+s.deal
    if(can&&selected)opts=button('play','Сыграть '+mini(selected),'prime')
    else if(turn&&s.canRedeal)opts=button('redeal','Пересдать')
    if(s.run)bottom+=' · '+callName[s.run.call]
    if(s.bavan!==null)message='Бавян · '+s.tricks[s.bavan]+' из 13'
    else if(s.run)message=callName[s.run.call]+(s.run.call==='tsar'?'':' · осталось '+s.run.left)
    else if(showOpen&&!s.history.length&&!s.table.length)message='Первый ход · '+you(s.holder)
  }else if(s.phase==='trick'){
    top=turn?'Ты забрал взятку':'Взятку забрал '+nameOf(s.turn)
    bottom='Сдача '+s.deal
    message=(s.turn%2===me%2?'Ваша взятка':'Взятка соперников')
  }else if(s.phase==='choose'){
    top=turn?'Выбери козырь':nameOf(s.turn)+' выбирает козырь'
    bottom='По первым пяти картам'
  }else if(s.phase==='bavan'){
    top='Корт или бавян?';bottom='Решает '+nameOf(s.turn)
  }else if(s.phase==='round'){
    top=mode==='watch'?'Победа пары '+(s.result.team?'Б':'А'):s.result.team===me%2?'Вы взяли партию':'Партия за соперниками'
    bottom='Взятки '+s.tricks[me%2]+' – '+s.tricks[1-me%2]+' · новая сдача'
  }else top='Матч окончен'
  if(offline)message='Восстанавливаю связь…'
  $('#status').innerHTML=top+'<small>'+bottom+'</small>'
  $('#options').innerHTML=opts+(!opts&&ready?'<small id="count"></small>':'')
  $('#message').innerHTML=ready&&s.table.length&&!offline?'':message
  if(mode==='watch')$('#message').textContent='Самовар · играют боты'
  timer()
}
function timer(){
  const el=$('#timer div')
  if(!state||!ready||!room||!deadline||(localPlay?.pending&&state.turn===me)||!['choose','play','bavan'].includes(state.phase)||players[state.turn]?.bot){
    el.style.transform='scaleX(0)';return
  }
  const t=Math.max(0,deadline-Date.now())
  el.style.transform='scaleX('+Math.min(1,t/35000)+')'
  el.style.background=t>7000?'':'#ff785d'
  if($('#count'))$('#count').textContent=Math.ceil(t/1000)+' с'
}
setInterval(timer,300)
function cards(){
  if(mode==='watch'){hand.clear();return}
  const pending=localPlay?.pending
  const visible=pending?state.hand.filter(c=>c!==localPlay.card):state.hand
  hand.show(visible,{legal:!pending&&ready&&canPlay(state,me)?legal(state,me):null,
    selected,trump:state.trump,deal:state.deal,open:showOpen?state.up[me]:null})
}
function select(code){
  if(!ready||sendBusy||!state||!legal(state,me).includes(code))return
  if(selected===code){confirmCard();return}
  selected=code
  sound('flick',.35)
  cards();status()
}
function swipe(code){
  if(!ready||sendBusy||modal.open||!state||!legal(state,me).includes(code))return false
  selected=code
  if(declarations(state,me,code).length){
    cards();status();confirmCard()
    return false
  }
  confirmCard()
  return true
}
function confirmCard(){
  if(sendBusy||!selected||!state||!legal(state,me).includes(selected))return
  const calls=declarations(state,me,selected)
  if(calls.length)callPrompt(calls)
  else act({type:'play',card:selected})
}
function later(fn,delay){gameTimers.push(setTimeout(fn,delay))}
function clearTimers(){
  clearTimeout(turnTimer)
  gameTimers.forEach(clearTimeout)
  gameTimers=[]
}
function deal(step,duration){
  const s=state
  const {seq,offset,holder}=dealPlan(step,s.dealer,duration)
  scene?.event('deal',{dealer:s.dealer,step,duration,up:s.up})
  // Only the first deal needs all four thirteenth cards to be face up.
  if(step==='full'&&s.trump)later(()=>trumpVoice(s.trump,s.holder),Math.max(0,seq.at(-1).land-offset))
  if(step!=='rest'){
    hand.clear()
    for(const [at,clip,level] of [[140,'flick',.22],[620,'shuffle',.62],[2310,'deal',.3]]){
      if(at>=offset)later(()=>sound(clip,level),at-offset)
    }
  }
  let size=step==='rest'&&holder===me?5:0
  let received=size
  for(const p of seq){
    const toss=p.start+110-offset
    if(toss>=0)later(()=>sound('deal',.22),toss)
    if(p.seat!==me||mode==='watch')continue
    size+=p.n
    if(p.handAt<=offset){received=size;continue}
    const part=s.hand.slice(0,size)
    later(()=>{
      if(ready||state!==s)return
      const b=tags[s.dealer].getBoundingClientRect()
      hand.show(part,{deal:s.deal,open:p.reveal?s.up[me]:null,origin:b.width?{x:b.left+b.width/2,y:b.bottom+44}:undefined})
    },p.handAt-offset)
  }
  if(received&&mode!=='watch')hand.show(s.hand.slice(0,received),{deal:s.deal,open:received===13?s.up[me]:null})
}
function display(s,remaining=null){
  const old=state
  const step=(!old||s.deal!==old.deal||old.phase==='over'&&s.phase!=='over')?(s.phase==='choose'?'first':s.deal>1?'rest':'full'):
    old.phase==='choose'&&s.phase==='play'?'rest':''
  const duration=step?lengths[step]:0
  const animate=step&&(remaining===null||remaining>0)&&!s.history.length&&!s.table.length
  const delay=remaining===null?duration:Math.max(0,remaining)
  clearTimers()
  if(['end','call','choose','risk'].includes(screen)||s.phase==='over'||s.phase==='round')hide()
  if(step){
    lastSpeech=null;clearTimeout(lineTimer)
    preloadVoice()
    if(animate&&step==='full'&&delay>duration-550)later(()=>reaction(s.dealer,'wave'),delay-duration+550)
  }
  const continuing=!step&&old?.phase==='play'&&old.deal===s.deal&&old.history.length===s.history.length&&
    old.table.length>0&&old.table[0].card===s.table[0]?.card
  if(!continuing||!selected||!legal(s,me).includes(selected))selected=null
  state=s;ready=!delay;packed=false
  canvas.style.visibility=''
  showOpen=!!(animate&&step==='full')
  const echoed=localPlay?.pending&&!step&&localPlay.trick===s.history.length&&s.table.some(t=>t.seat===me&&t.card===localPlay.card)
  if(echoed)localPlay.pending=false
  else if(localPlay&&(step||s.history.length!==localPlay.trick||s.phase==='over'))withdraw()
  scene?.show(s,players,me)
  if(step==='rest'&&s.trump&&(old?.phase==='choose'||animate)){
    if(chosen?.deal!==s.deal||chosen.suit!==s.trump)trumpVoice(s.trump,s.holder)
    chosen=null
  }else if(step)chosen=null
  // Several players can answer between polls. Each new card flies from
  // its owner's seat, with a single sound for the batch.
  const incoming=s.table.slice(continuing?old.table.length:0)
  const elapsed=s.phase==='trick'&&(room||mode==='watch')?Math.max(0,Math.min(trickTime,trickTime-(deadline-Date.now()))):0
  // A poll can take longer than a card flight. Keep the call audible while
  // cards are on view and fit the remaining flight before the sweep starts.
  const flight=Math.min(460,trickTime*.39-elapsed)
  if(incoming.length&&elapsed<trickTime*.46){
    if(flight>=160&&incoming.length>(echoed?1:0))sound('flick')
    for(const play of incoming){
      if(echoed&&play.seat===me)continue
      if(flight>=160)scene?.event('play',{...play,flight})
      speak(play,s.table.slice(0,s.table.indexOf(play)))
    }
  }
  if(s.phase==='trick'){
    // Collect before the server advances, so the seventh packet is visible
    // before the result dialog. Late viewers join at the current point.
    scene?.event('take',{seat:s.turn,elapsed})
    const gatherAt=trickTime*.46-elapsed
    later(()=>{packed=true;if(gatherAt>=0)sound('gather',.58);flat()},Math.max(0,gatherAt))
    if(elapsed<trickTime*landing)later(()=>sound('flick',.24),trickTime*landing-elapsed)
  }
  if(s.result){
    const winner=s.history.at(-1)?.winner??s.turn
    const hero=winner%2===s.result.team?winner:s.turn
    const kind=s.result.kind
    later(()=>reaction(hero,kind==='kort'||kind==='atkort'?kind:'win'),545)
    for(let i of seats)scene?.event('emotion',{seat:i,action:i%2===s.result.team?'win':'respect'})
  }
  scoreboard();labels();flat();status()
  if(animate)deal(step,delay)
  else if(ready)cards()
  else hand.clear()
  function finish(){
    ready=true;scoreboard();labels();flat();cards();status();promptTurn()
    if(old?.phase==='bavan'&&s.bavan!==null){
      announce('Бавян!',s.turn,'bavan')
    }
    if(showOpen)later(()=>{
      showOpen=false;labels();flat();cards();status()
    },2000)
    if(mode!=='practice'||s.phase==='over')return
    if(s.phase==='round'){turnTimer=setTimeout(()=>act({type:'next'}),roundTime);return}
    if(s.phase==='trick'||s.turn!==me){
      if(!continuing||s.phase!=='play'||s.turn!==old.turn){
        botDue=Date.now()+(s.phase==='trick'?trickTime:s.phase==='choose'?1550:1220)
      }
      turnTimer=setTimeout(()=>act(bot(view(raw,s.turn),s.turn),s.turn),Math.max(0,botDue-Date.now()))
    }
  }
  if(delay)later(finish,delay)
  else finish()
}
const doc=document.documentElement
const native=()=>document.fullscreenElement||document.webkitFullscreenElement
const installed=()=>navigator.standalone||matchMedia('(display-mode: standalone)').matches
const fsEnabled=()=>!!(document.fullscreenEnabled||document.webkitFullscreenEnabled)
function updateFull(){
  const enabled=native()||game.classList.contains('minimal')
  const el=$('.full')
  el.setAttribute('aria-label',enabled?'Обычный режим':'На весь экран')
  el.innerHTML=icon(enabled?'shrink':'expand')
}
async function fullscreen(automatic=false){
  try{
    if(automatic){
      if(native()||installed()||!fsEnabled()||sessionStorage.kortNoFull==='yes')return
    }
    if(native()){
      if(document.exitFullscreen)await document.exitFullscreen()
      else await document.webkitExitFullscreen()
      sessionStorage.kortNoFull='yes'
    }else if(fsEnabled()){
      if(doc.requestFullscreen)await doc.requestFullscreen({navigationUI:'hide'})
      else await doc.webkitRequestFullscreen()
      sessionStorage.removeItem('kortNoFull')
    }else if(!automatic){
      game.classList.toggle('minimal')
      if(!installed()&&game.classList.contains('minimal'))toast('Чтобы убрать панели Safari, добавь игру на экран «Домой»')
    }
  }catch{
    if(!automatic)game.classList.toggle('minimal')
  }
  updateFull()
}
document.addEventListener('fullscreenchange',updateFull)
document.addEventListener('webkitfullscreenchange',updateFull)
function showGame(){
  if(!state)canvas.style.visibility='hidden'
  game.hidden=false;home.hidden=true;updateFull();inGame(true)
  scene?.pause(false)
}
async function practice(){
  const id=++epoch
  hide();mode='practice';me=0;state=null
  showGame()
  await setup()
  if(id!==epoch)return
  const others=ids.filter(i=>i!==profile.avatar)
  players=[{...profile,gear:gearShop.get()?.gear||[]}]
  for(let i=0;i<3;i++){
    const avatar=others.splice(Math.floor(Math.random()*others.length),1)[0]
    players.push({avatar,name:cast[avatar],bot:true})
  }
  raw=start({dealer:Math.floor(Math.random()*4)})
  display(view(raw,me))
}
async function watch(){
  const id=++epoch
  mode='watch';state=null;me=0;players=watchPlayers
  game.classList.add('watching')
  showGame()
  await setup()
  if(id===epoch)showExhibition(exhibitionState())
}
function trumpVoice(suit,seat){
  announce('Козырь — '+suitName[suit]+'!',seat,suit)
}
// Only predict presentation. The server remains authoritative for the
// legal hand, trick winner, next player and clock.
function release(action){
  const dest=scene?scene.destination(me):flatTarget()
  const shot=hand.release(action.card,dest,()=>{
    if(localPlay!==shot)return
    sound('deal',.33)
    if(!scene){flat();shot.land()}
  })
  Object.assign(shot,{card:action.card,seat:me,trick:state.history.length,pending:true})
  localPlay=shot
  if(screen==='call')hide()
  scene?.event('play',{...action,seat:me,local:shot})
  sound('flick',.42)
  selected=null
  speak({...action,seat:me},state.table)
  if(room){cards();status();labels();flat()}
}
function withdraw(){
  if(!localPlay)return
  localPlay.land()
  scene?.event('withdraw',{seat:localPlay.seat,local:localPlay})
  if(localPlay.pending&&lastSpeech?.seat===localPlay.seat){
    clearTimeout(lineTimer)
    lastSpeech=null
    labels()
  }
  localPlay=null
}
function act(action,seat=me){
  if(!ready||!state||sendBusy)return
  if(seat===me&&action.type==='play'){
    if(localPlay?.pending||!legal(state,me).includes(action.card))return
    release(action)
  }
  if(room){
    if(action.type==='choose'&&state.phase==='choose'&&state.turn===me&&state.hand.some(c=>c[1]===action.suit)){
      if(chosen?.deal!==state.deal||chosen.suit!==action.suit)trumpVoice(action.suit,me)
      // Keep this until the server snapshot arrives, even if the first reply is lost.
      chosen={deal:state.deal,suit:action.suit}
    }
    return remote({op:'move',action})
  }
  try{raw=move(raw,seat,action);display(view(raw,me))}
  catch(e){
    if(localPlay?.pending){withdraw();cards();status();flat()}
    toast(e.message)
  }
}

function homeScreen(){
  withdraw();chosen=null
  ++epoch
  clearTimers();clearTimeout(pollTimer);clearTimeout(lineTimer)
  mode='';state=null;raw=null;room=null;version=0;deadline=0
  ready=false;sendBusy=false;offline=false;polling=false;me=0;replayCode=''
  lastSpeech=null
  inGame(false)
  hand.clear();hide();scene?.pause(true);scene?.reset();$('#flat').hidden=true
  shown=[];bubbles=[];lastEmote=0;$('#emoteBar').hidden=true
  game.classList.remove('watching')
  if(gearShop.get())gearShop.restore()
  for(const t of tags)t.innerHTML=''
  $('#score').innerHTML=$('#trump').innerHTML=$('#options').innerHTML=$('#status').innerHTML=$('#message').innerHTML=''
  game.hidden=true;home.hidden=false
  game.classList.remove('minimal')
  if(native()){if(document.exitFullscreen)document.exitFullscreen().catch(()=>{});else document.webkitExitFullscreen()}
  history.replaceState(null,'',location.pathname)
}
function sync(data){
  if(data.rev<version)return
  const changed=data.rev!==version
  const wasOffline=offline
  room=data;me=data.me;players=data.players;version=data.rev
  deadline=data.remaining?Date.now()+data.remaining:0
  offline=false
  if(!changed){if(wasOffline && state)status();return}
  if(!data.game){
    if(state) {withdraw();clearTimers();state=null;scene?.pause(true);inGame(false);game.hidden=true;home.hidden=false}
    lobby();return
  }
  if(screen==='lobby'||screen==='online')hide()
  showGame()
  const g=data.game
  const same=state && state.deal===g.deal && state.phase===g.phase && state.history.length===g.history.length &&
    state.table.length===g.table.length && state.turn===g.turn
  if(same){scene?.show(state,players,me);labels();status()}
  else display(g,data.delay)
  for(const move of data.emotes||[])emote(move.seat,move.action,move.at)
}
function schedule(){
  clearTimeout(pollTimer)
  if(!room)return
  const waiting=ready&&state&&state.turn!==me
  const pace=waiting&&state.phase==='choose'?420:waiting&&state.phase==='play'?600:1250
  const interval=offline?2700:document.hidden?7500:state?Math.max(220,Math.min(pace,deadline?deadline-Date.now()+35:2300)):1800
  pollTimer=setTimeout(()=>remote({op:'poll'}),interval)
}
async function remote(data){
  const poll=data.op==='poll'
  if(sendBusy||poll&&polling)return
  if(poll)polling=true
  else sendBusy=true
  const id=epoch
  try{
    const fast=data.op==='create'&&data.format==='solo'
    if(fast){
      hide();mode='online';state=null;showGame()
      await setup()
      if(id!==epoch)return
    }
    const result=await request({code:room?.code,rev:version,...data})
    const received=Date.now()
    if(id!==epoch)return
    if(data.op==='leave'){homeScreen();return}
    if(!room){
      mode='online'
      history.replaceState(null,'','#'+result.code)
      if(result.game){
        showGame();hide();await setup()
        const elapsed=Date.now()-received
        result.delay=Math.max(0,result.delay-elapsed)
        result.remaining=Math.max(0,result.remaining-elapsed)
      }
      if(id!==epoch)return
    }
    sync(result)
    if(!result.game)setup().then(()=>{if(room&&!state)scene?.pause(true)})
  }catch(e){
    if(id!==epoch)return
    if(data.op==='leave'||e.status===404&&room){homeScreen();toast(e.message);return}
    if(!room&&mode==='online')homeScreen()
    if(!poll||!offline)toast(e.message)
    if(poll){offline=true;if(state)status()}
  }finally{
    if(id===epoch){
      if(poll)polling=false
      else{
        sendBusy=false
        if(data.op==='move'&&state){
          if(data.action?.type==='play'&&localPlay?.pending){
            withdraw();cards();status();flat()
          }
        }
      }
      schedule()
    }
  }
}
document.addEventListener('visibilitychange',()=>{
  if(!document.hidden&&room)remote({op:'poll'})
})
async function copyLink(){
  const link=location.origin+location.pathname+'#'+room.code
  try{await navigator.clipboard.writeText(link);toast('Ссылка скопирована')}
  catch{window.prompt('Скопируй ссылку на комнату',link)}
}
document.addEventListener('click',e=>{
  if(!e.target.closest('#emoteBar,#emoteKey'))$('#emoteBar').hidden=true
  const el=e.target.closest('button[data-op]')
  if(!el)return
  const op=el.dataset.op
  unlock()
  if(op==='audio'){toggle();if(mode)preloadVoice();updateAudio();return}
  if(sendBusy)return
  if(op==='full')fullscreen()
  if(['practice','start','join','watch','solo'].includes(op))fullscreen(true)
  if(op==='watch')watch()
  if(op==='account'||op==='shop')gearShop.open(op)
  if(op==='solo'||op==='pair')remote({op:'create',name:profile.name,avatar:profile.avatar,format:op})
  if(op==='code')online('',true)
  if(op==='emotions'&&mode!=='watch'&&state)$('#emoteBar').hidden=!$('#emoteBar').hidden
  if(op==='feeling'&&state&&mode!=='watch'){
    $('#emoteBar').hidden=true
    const action=el.dataset.gesture
    if(Date.now()-lastEmote<2400){toast('Подожди пару секунд');return}
    lastEmote=Date.now()
    if(room)remote({op:'emotion',action})
    else emote(me,action,lastEmote)
  }
  if(op==='profile')edit()
  if(op==='listen'){if(silent()){toggle();updateAudio()}previewVoice()}
  if(op==='avatar'){
    const n=Number(el.dataset.id)
    if($('#nickname').value===cast[draft])$('#nickname').value=cast[n]
    draft=n
    $('#portrait').innerHTML=avatar(n)
    for(const b of document.querySelectorAll('#cast button'))b.classList.toggle('on',el===b)
  }
  if(op==='save'){
    profile={avatar:draft,name:$('#nickname').value.trim().slice(0,14)||cast[draft]}
    try{localStorage.kortUser=JSON.stringify(profile)}catch{}
    updateUser();back()
  }
  if(op==='close')back()
  if(op==='help')help()
  if(op==='log'&&state)log()
  if(op==='camera')scene?.reset()
  if(op==='menu')menu()
  if(op==='voice'){
    toggleVoice()
    el.textContent=voiceOn()?'Выключить озвучку':'Включить озвучку'
    if(voiceOn()&&silent())toast('Звук игры выключен')
  }
  if(op==='music'){
    toggleMusic()
    el.textContent=musicOn()?'Выключить дутар':'Включить дутар'
    if(musicOn()&&silent())toast('Звук игры выключен')
  }
  if(op==='online')online(replayCode)
  if(op==='create')remote({op:'create',...profile})
  if(op==='join')remote({op:'join',...profile,code:$('#invite').value.replace(/[\s-]/g,'').toUpperCase()})
  if(op==='seat')remote({op,seat:Number(el.dataset.id)})
  if(op==='start')remote({op})
  if(op==='copy')copyLink()
  if(op==='practice')practice()
  if(op==='exit')room?remote({op:'leave'}):homeScreen()
  if(op==='restart')room?remote({op:'start'}):practice()
  if(op==='redeal')act({type:op})
  if(op==='play')confirmCard()
  if(op==='stop'||op==='risk')act({type:'bavan',yes:op==='risk'})
  if(op.startsWith('call-'))act({type:'play',card:selected,call:op.slice(5)})
  if(op.startsWith('suit-'))act({type:'choose',suit:op.slice(5)})
})
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&state&&!modal.open){e.preventDefault();menu()}
  if(e.key==='Enter'&&e.target.id==='nickname')$('[data-op="save"]').click()
  if(e.key==='Enter'&&e.target.id==='invite')$('[data-op="join"]').click()
})
$('#emoteBar').innerHTML=Object.entries(reactions).map(([key,[emoji,label]])=>'<button data-op="feeling" data-gesture="'+key+'">'+emoji+'<span>'+label+'</span></button>').join('')
for(const [i,b] of [...document.querySelectorAll('#tables .portraits')].entries()){
  b.innerHTML=([watchPlayers.map(p=>p.avatar),[5,6],[5,2,6]][i]).map(avatar).join('')
}
showExhibition(exhibitionState())
updateUser();updateAudio()
try{if(localStorage.kortTicket)gearShop.restore()}catch{}
function checkInvite(){
  const code=location.hash.slice(1).toUpperCase()
  if(!mode&&/^[A-HJ-NP-Z2-9]{8}$/.test(code))online(code)
}
window.addEventListener('hashchange',checkInvite)
checkInvite()
