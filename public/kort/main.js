import {start,view,move,legal,bot,declarations} from './rules.js'
import {cardFace,makeHand} from './hand.js'
import {request} from './network.js'
import {unlock,toggle,silent,sound,announce,preloadCast,reaction,inGame} from './audio.js'

const $ = s=>document.querySelector(s)
const home=$('#home'),game=$('#game'),modal=$('#dialog'),content=$('#content'),canvas=$('#room')
const hand=makeHand($('#hand'),{select,play:swipe})
const cast={0:'Арсен',2:'Ричард',3:'Джеймс',5:'Данте',6:'Кай',7:'Омар',9:'Леон',11:'Виктор',13:'Амир'}
const ids=Object.keys(cast).map(Number)
const seats=[0,1,2,3], symbols={H:'♥',D:'♦',S:'♠',C:'♣'}, suitName={H:'червы',D:'бубны',S:'пики',C:'трефы'}
const callName={tsar:'Царь',trop:'Троп',seven:'Большой троп'}
const lines=['$!','Лови, $!','Объявляю — $!','Держите, $!','А вот и $!','Пошёл $!','Смотрите, $!']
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
const you=i=>i===me?'Ты':nameOf(i)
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
let lineTimer=0,lastSpeech=null,replayCode='',showOpen=false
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
    button('listen',icon('sound')+' Послушать голос')+button('save','Сохранить','prime'))
}
function help(){
  dialog('help','Как играть в Корт',
    '<p>Играют двое против двоих. Напарник сидит напротив. Ход идёт по часовой стрелке. Старшинство карт от двойки до туза.</p>'+
    '<h3>Раздача и козырь</h3><p>В первой сдаче каждый получает 5, 4 и 3 карты рубашкой вверх, затем одну открытую. Старшая открытая карта определяет козырь и того, кто начинает. При равенстве первенство у карты, выданной раньше.</p>'+
    '<p>Дальше держатель козыря по первым пяти картам выбирает масть или свою тринадцатую. Если в руке нет валета, дамы и короля, он может попросить пересдачу до первого хода.</p>'+
    '<h3>Ход</h3><p>Смахни карту вверх, нажми её дважды или подтверди ход кнопкой. Отвечай в масть. Нет такой масти — сбрасывай любую. Самый старший козырь или старшая карта первой масти забирает взятку. Взявший ходит следующим.</p>'+
    '<p>Золотой контур отмечает козыри, глаз на пару секунд отмечает открытую тринадцатую. Затем она уходит в руку. Буква «С» у имени обозначает сдающего, «К» — держателя козыря.</p>'+
    '<h3>Объявления</h3><p>При заходе с козыря выбирай «Царь» на один заход или «Троп» на три, если есть три козыря и меньше пяти взяток. Держатель с семью козырями может объявить большой троп на первом ходу. После серии команда заходит с другой масти, если такая есть.</p>'+
    '<h3>Счёт</h3><p>Семь взяток дают одно очко. При 7 – 0 можно забрать корт за 5 очков или ат-корт за 7 против держателя. Можно рискнуть и пойти на бавян. Все 13 взяток дают победу в матче. Если соперники заберут хотя бы одну, они получат 5 очков.</p>'+
    '<p>Победа в матче от 7 очков с перевесом в два. При 7 – 6 игра продолжается. Раздаёт сидящий перед держателем козыря. После корта право козыря переходит напарнику.</p>'+button('close','Понятно','prime'))
}
function online(code=''){
  replayCode=code
  dialog('online',code?'Тебя пригласили':'Играть с друзьями',
    '<button class="place mine" data-op="profile">'+avatar(profile.avatar)+esc(profile.name)+'<small>'+icon('edit')+'</small></button>'+
    (!code?button('create','Создать комнату','prime'):'')+
    '<h3>Вход по коду</h3><input id="invite" aria-label="Код комнаты" maxlength="9" autocapitalize="characters" autocomplete="off" placeholder="8 знаков" value="'+esc(code)+'">'+button('join','Занять место',code?'prime':'sec')+
    '<p>Напарники сидят напротив. За свободные места при старте сядут боты.</p>')
}
function lobby(){
  let html='<div class="row"><span id="code">'+room.code+'</span>'+button('copy',icon('copy')+' Ссылка','glass')+'</div>'
  for(let side of [me%2,1-me%2]){
    html+='<h3>'+teamName(side)+'</h3>'
    for(let i of [side,side+2]){
      const p=players[i]
      if(p)html+='<div class="place '+(me===i?'mine':'')+'">'+avatar(p.avatar)+nameOf(i)+'<small>'+(me===i?'Вы':side===me%2?'Напарник':'Соперник')+'</small></div>'
      else html+='<button class="place empty" data-op="seat" data-id="'+i+'">+ Пересесть сюда</button>'
    }
  }
  html+='<p>'+(room.host?'Можно начинать. Боты займут свободные места.':'Когда хозяин начнёт, ты окажешься за столом.')+'</p>'
  if(room.host)html+=button('start','Начать матч','prime')
  dialog('lobby','Комната',html+button('exit','Покинуть комнату'),true)
}
function menu(){
  dialog('menu','Khasroy Kort',
    '<p>'+(room?'Комната '+room.code+' · 35 секунд на ход':'Тренировка с тремя ботами')+'</p>'+
    button('close','Вернуться к столу','prime')+button('help','Правила')+button('log','История взяток')+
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
  if(!ready || !state || modal.open)return
  const s=state
  if(s.phase==='over'||s.phase==='round'){
    const r=s.result,end=s.phase==='over',win=r.team===me%2
    const title={kort:'Корт',atkort:'Ат-корт',bavan:'Бавян',atbavan:'Ат-бавян',miss:'Бавян сорван',broken:'Троп прерван',win:'Партия'}[r.kind]
    const tally=s.scores[me%2]+' – '+s.scores[1-me%2]
    dialog('end',end?(win?'Вы выиграли матч!':'Матч за соперниками'):title+' · '+(win?'Вы победили':'Они победили'),
      '<p>'+title+' · '+teamName(r.team)+' +'+r.points+'</p><h2>'+tally+'</h2><p>'+(s.overtime?'Овертайм. Нужен перевес в два очка.':'Взятки за сдачу  '+s.tricks[me%2]+' – '+s.tricks[1-me%2])+'</p>'+
      (end?(!room||room.host?button('restart','Реванш','prime'):'<p>Хозяин может начать новый матч.</p>'):(room?'<p>Следующая сдача начнётся автоматически.</p>':button('next','Следующая сдача','prime')))+button('exit','Выйти в меню'),true)
    return
  }
  if(s.turn!==me)return
  if(s.phase==='bavan'){
    dialog('risk','Семь всухую!','<p>Для бавяна забери оставшиеся шесть взяток. Победа за все 13 завершит матч. Одна потерянная взятка отдаст пять очков соперникам.</p>'+button('stop','Забрать '+(s.holder%2===me%2?'корт · 5':'ат-корт · 7'),'prime')+button('risk','Идти на бавян'),true)
  }
  if(s.phase==='choose'){
    dialog('choose','Выбери козырь','<div class="row">'+s.hand.map(mini).join('')+'</div><p>Назови масть или доверься своей последней карте.</p><div class="suits row">'+Object.keys(symbols).map(s=>button('suit-'+s,mini(s),'')).join('')+'</div>'+button('suit-13','На тринадцатую','prime'),true)
  }
}

function anchor(i,x,y,visible){
  const el=tags[i]
  if(!visible||!state){el.hidden=true;return}
  el.hidden=false
  const left=el.offsetWidth/2+4
  el.style.left=Math.round(Math.min(canvas.clientWidth-left,Math.max(left,x)))+'px'
  el.style.top=Math.round(Math.max(el.offsetHeight+4,Math.min(canvas.clientHeight-5,y-3)))+'px'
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
    const [x,y]=point(i,39)
    anchor(i,x*flat.clientWidth/100,y*flat.clientHeight/100+18,true)
  }
  for(const [i,t] of state.table.entries()){
    const c=document.createElement('canvas'),x=50+(i-1.5)*3.8,y=43+i*.9
    c.style.rotate=(i*6-8)+'deg'
    c.width=250;c.height=350
    c.getContext('2d').drawImage(cardFace(t.card),0,0,250,350)
    c.style.left=x+'%';c.style.top=y+'%';flat.append(c)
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
      const {makeScene}=await import('./scene.js')
      scene=await makeScene(canvas,{cardFace,anchor})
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
      (flags?'<em>'+flags+'</em>':'')+'<span>'+you(i)+'</span>'+(ready&&showOpen?mini(s.up[i]):'')+
      (lastSpeech?.seat===i?'<strong>'+lastSpeech.text+'</strong>':'')
  }
}
function speak(play){
  const ix=(state.deal*3+state.history.length+play.seat+state.scores[0])%lines.length
  const text=lines[ix].replace('$',callName[play.call])
  lastSpeech={seat:play.seat,text}
  announce(text,players[play.seat].avatar)
  clearTimeout(lineTimer)
  lineTimer=setTimeout(()=>{lastSpeech=null;if(state)labels()},2000)
}
function scoreboard(){
  const s=state
  $('#score').innerHTML=[me%2,1-me%2].map((t,j)=>
    '<div class="'+teamClass(t)+'">'+(j?'Они':'Мы')+' <b>'+s.scores[t]+'</b><small>Взятки '+s.tricks[t]+'</small></div>').join('<div>·<small>'+(s.overtime?'Доп.':'до 7')+'</small></div>')
  $('#trump').innerHTML='<small>Козырь</small>'+(s.trump&&(ready||s.deal>1&&!s.by13)?mini(s.trump):'—')
}
function tableStrip(s){
  if(!s.table.length)return ''
  return '<span class="strip">'+s.table.map(play=>{
    const winner=s.phase==='trick'&&s.turn===play.seat
    return '<span class="shown '+teamClass(play.seat)+(winner?' best':'')+'">'+
      mini(play.card)+'<small>'+you(play.seat)+'</small></span>'
  }).join('')+'</span>'
}
function status(){
  const s=state
  let top='',bottom='',opts='',message=''
  const turn=s.turn===me
  if(!ready){
    top=s.dealer===me?'Ты раздаёшь':nameOf(s.dealer)+' раздаёт'
    bottom=s.phase==='choose'?'Первые пять карт':'5 + 4 + 3 + 1 открытая'
  }else if(s.phase==='play'){
    top=turn?'Твой ход':'Ходит '+nameOf(s.turn)
    const led=s.table[0]?.card[1]
    bottom=led ? (turn&&!s.hand.some(c=>c[1]===led)?'Нет масти · сбрось любую':'В масть · '+suitName[led]) :
      s.run?'Серия · ход с козыря':turn&&s.blocked===me%2?'Начни с другой масти':turn?'Смахни карту вверх':'Сдача '+s.deal
    if(turn&&selected)opts=button('play','Сыграть '+mini(selected),'prime')
    else if(turn&&s.canRedeal)opts=button('redeal','Пересдать')
    if(s.run)bottom+=' · '+callName[s.run.call]
    if(s.bavan!==null)message='Бавян · '+s.tricks[s.bavan]+' из 13'
    else if(s.run)message=callName[s.run.call]+(s.run.call==='tsar'?'':' · осталось '+s.run.left)
    else if(showOpen&&!s.history.length&&!s.table.length)message=(s.deal===1?'Старшая '+mini(s.up[s.holder]):s.by13?'На тринадцатую':'Козырь')+' · '+you(s.holder)
  }else if(s.phase==='trick'){
    top=turn?'Ты забрал взятку':'Взятку забрал '+nameOf(s.turn)
    bottom='Сдача '+s.deal
    message=(s.turn%2===me%2?'Ваша взятка':'Взятка соперников')
  }else if(s.phase==='choose'){
    top=turn?'Выбери козырь':nameOf(s.turn)+' выбирает козырь'
    bottom='По первым пяти картам'
  }else if(s.phase==='bavan'){
    top='Корт или бавян?';bottom='Решает '+nameOf(s.turn)
  }else top=s.phase==='round'?'Сдача окончена':'Матч окончен'
  if(offline)message='Восстанавливаю связь…'
  $('#status').innerHTML=top+'<small>'+bottom+'</small>'
  $('#options').innerHTML=opts+(!opts&&ready?'<small id="count"></small>':'')
  $('#message').innerHTML=ready&&s.table.length&&!offline?'':message
  $('#streak').innerHTML=ready&&s.table.length?tableStrip(s):''
  timer()
}
function timer(){
  const el=$('#timer div')
  if(!state||!ready||!room||!deadline||!['choose','play','bavan'].includes(state.phase)||players[state.turn]?.bot){
    el.style.transform='scaleX(0)';return
  }
  const t=Math.max(0,deadline-Date.now())
  el.style.transform='scaleX('+Math.min(1,t/35000)+')'
  el.style.background=t>7000?'':'#ff785d'
  if($('#count'))$('#count').textContent=Math.ceil(t/1000)+' с'
}
setInterval(timer,300)
function cards(){
  hand.show(state.hand,{legal:ready&&state.turn===me&&state.phase==='play'?legal(state,me):null,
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
  if(!selected||!state||!legal(state,me).includes(selected))return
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
  scene?.event('deal',{dealer:s.dealer,step,duration,up:s.up})
  if(step!=='rest'){hand.clear();sound('shuffle')}
  const factor=Math.min(1,duration/lengths[step])
  const shuffle=(step==='rest'?125:step==='first'?1070:895)*factor
  const flight=470*factor
  const seq=[]
  for(let n of step==='first'?[5]:[5,4,3,1]){
    for(let i=0;i<4;i++){
      if((step==='first'&&i)||(step==='rest'&&n===5&&i===0))continue
      seq.push({seat:(s.dealer+1+i)%4,n})
    }
  }
  let size=step==='rest'&&s.holder===me?5:0
  if(size)hand.show(s.hand.slice(0,size),{deal:s.deal})
  const dt=(duration-shuffle-flight-80*factor)/Math.max(1,seq.length-1)
  seq.forEach(({seat,n},i)=>{
    const at=shuffle+dt*i
    later(()=>sound('deal',.19),at)
    if(seat===me){
      size+=n
      const part=s.hand.slice(0,size)
      later(()=>{
        if(ready||state!==s)return
        const b=tags[s.dealer].getBoundingClientRect()
        hand.show(part,{deal:s.deal,open:n===1?s.up[me]:null,origin:b.width?{x:b.left+b.width/2,y:b.bottom+44}:undefined})
      },at+flight*.38)
    }
  })
}
const lengths={first:1900,rest:3600,full:5200}
function display(s,remaining=null){
  const old=state
  const step=(!old||s.deal!==old.deal||old.phase==='over'&&s.phase!=='over')?(s.phase==='choose'?'first':'full'):
    old.phase==='choose'&&s.phase==='play'?'rest':''
  const duration=step?lengths[step]:0
  const animate=step&&(remaining===null||remaining>duration*(step==='first'?.85:.58))&&!s.history.length&&!s.table.length
  const delay=remaining===null?duration:Math.max(0,remaining)
  clearTimers()
  if(['end','call','choose','risk'].includes(screen)||s.phase==='over'||s.phase==='round')hide()
  if(step){
    lastSpeech=null;clearTimeout(lineTimer)
    preloadCast(players)
    if(animate&&step==='full')later(()=>reaction(players[s.dealer].avatar,'wave'),550)
  }
  state=s;selected=null;ready=!delay
  showOpen=!!(animate&&step!=='first')
  scene?.show(s,players,me)
  if(old && !step && s.history.length>old.history.length){
    scene?.event('take',{seat:s.history.at(-1).winner})
    sound('gather')
  }
  if(s.table.length&&(!old||step||old.table.at(-1)?.card!==s.table.at(-1).card)){
    const play=s.table.at(-1)
    scene?.event('play',play);sound('flick')
    if(play.call)speak(play)
  }
  if(s.result){
    const winner=s.history.at(-1)?.winner??s.turn
    const hero=winner%2===s.result.team?winner:s.turn
    later(()=>reaction(players[hero].avatar,'win'),545)
    for(let i of seats)scene?.event('emotion',{seat:i,action:i%2===s.result.team?'win':'respect'})
  }
  scoreboard();labels();flat();status()
  if(animate)deal(step,delay)
  else if(ready)cards()
  else hand.clear()
  function finish(){
    ready=true;scoreboard();labels();cards();status();promptTurn()
    if(animate&&s.trump&&s.phase==='play'){
      announce('Козырь — '+suitName[s.trump]+'!',players[s.holder].avatar)
    }else if(old?.phase==='bavan'&&s.bavan!==null){
      announce('Бавян!',players[s.turn].avatar)
    }
    if(showOpen)later(()=>{
      showOpen=false;labels();cards();status()
    },2000)
    if(mode!=='practice'||s.phase==='over'||s.phase==='round')return
    if(s.phase==='trick'||s.turn!==me){
      turnTimer=setTimeout(()=>act(bot(view(raw,s.turn),s.turn),s.turn),s.phase==='trick'?1950:s.phase==='choose'?1550:1220)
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
  players=[{...profile}]
  for(let i=0;i<3;i++){
    const avatar=others.splice(Math.floor(Math.random()*others.length),1)[0]
    players.push({avatar,name:cast[avatar],bot:true})
  }
  raw=start({dealer:Math.floor(Math.random()*4)})
  display(view(raw,me))
}
function act(action,seat=me){
  if(!ready||!state||sendBusy)return
  if(room)return remote({op:'move',action})
  try{raw=move(raw,seat,action);display(view(raw,me))}
  catch(e){toast(e.message)}
}

function homeScreen(){
  ++epoch
  clearTimers();clearTimeout(pollTimer);clearTimeout(lineTimer)
  mode='';state=null;raw=null;room=null;version=0;deadline=0
  ready=false;sendBusy=false;offline=false;polling=false;me=0;replayCode=''
  lastSpeech=null
  inGame(false)
  hand.clear();hide();scene?.pause(true);scene?.reset()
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
    if(state) {clearTimers();state=null;scene?.pause(true);inGame(false);game.hidden=true;home.hidden=false}
    lobby();return
  }
  if(screen==='lobby'||screen==='online')hide()
  showGame()
  const g=data.game
  const same=state && state.deal===g.deal && state.phase===g.phase && state.history.length===g.history.length &&
    state.table.length===g.table.length && state.turn===g.turn
  if(same){scene?.show(state,players,me);labels();status();return}
  display(g,data.delay)
}
function schedule(){
  clearTimeout(pollTimer)
  if(!room)return
  const interval=offline?2700:document.hidden?7500:state?Math.max(220,Math.min(1250,deadline?deadline-Date.now()+35:2300)):1800
  pollTimer=setTimeout(()=>remote({op:'poll'}),interval)
}
async function remote(data){
  const poll=data.op==='poll'
  if(sendBusy||poll&&polling)return
  if(poll)polling=true
  else sendBusy=true
  const id=epoch
  try{
    const result=await request({code:room?.code,rev:version,...data})
    if(id!==epoch)return
    if(data.op==='leave'){homeScreen();return}
    if(!room){
      mode='online'
      history.replaceState(null,'','#'+result.code)
      if(result.game){showGame();hide();await setup()}
      if(id!==epoch)return
    }
    sync(result)
    if(!result.game)setup().then(()=>{if(room&&!state)scene?.pause(true)})
  }catch(e){
    if(id!==epoch)return
    if(data.op==='leave'||e.status===404&&room){homeScreen();toast(e.message);return}
    if(!poll||!offline)toast(e.message)
    if(poll){offline=true;if(state)status()}
  }finally{
    if(id===epoch){
      if(poll)polling=false
      else sendBusy=false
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
  const el=e.target.closest('button[data-op]')
  if(!el)return
  const op=el.dataset.op
  unlock()
  if(op==='audio'){toggle();if(mode)preloadCast(players);updateAudio();return}
  if(sendBusy)return
  if(op==='full')fullscreen()
  if(op==='practice'||op==='start'||op==='join')fullscreen(true)
  if(op==='profile')edit()
  if(op==='listen'){if(silent()){toggle();updateAudio()}reaction(draft,'wave',true)}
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
  if(op==='online')online(replayCode)
  if(op==='create')remote({op:'create',...profile})
  if(op==='join')remote({op:'join',...profile,code:$('#invite').value.replace(/[\s-]/g,'').toUpperCase()})
  if(op==='seat')remote({op,seat:Number(el.dataset.id)})
  if(op==='start')remote({op})
  if(op==='copy')copyLink()
  if(op==='practice')practice()
  if(op==='exit')room?remote({op:'leave'}):homeScreen()
  if(op==='restart')room?remote({op:'start'}):practice()
  if(op==='next'||op==='redeal')act({type:op})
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
updateUser();updateAudio()
function checkInvite(){
  const code=location.hash.slice(1).toUpperCase()
  if(!mode&&/^[A-HJ-NP-Z2-9]{8}$/.test(code))online(code)
}
window.addEventListener('hashchange',checkInvite)
checkInvite()
