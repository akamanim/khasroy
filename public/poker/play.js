import {previewVoice,stopPreview,resetAudio} from './audio.js'
import {nextDeal} from './auto-deal.js'
import {items,styles,packages,bonusState} from './catalog.js'
import {$,icon,esc,face,colors,portrait,emoji,titles,num,stages,useStage,where} from './art.js'
import {S,peek,syncBalance,names,toggleVoice,togglePlayers,sign,profile,api,ensure,connect,send,practice,act,talk,toast,noise,mute,init,now,auth} from './session.js'
const sheet=$('sheet'),contents=$('contents'),pop=$('pop'),chat=$('chat')
let busy=false,page='',serial='',pickA=0,pickC=0,logKey='',dialogCode=''
const btn=(id,text,style='secondary')=>'<button type="button" id="'+id+'" class="'+style+'">'+text+'</button>'
const row=(id,k,t)=>btn(id,icon(k)+t+icon('arrow'),'line')
const on=(id,fn)=>{if($(id))$(id).onclick=fn}
function showError(s){
 if(!sheet.open){toast(s);return}
 $('error').textContent=s;$('error').hidden=false;$('error').scrollIntoView({block:'nearest'})
}
function dismiss(){if(sheet.open)sheet.close();page='';pop.hidden=true}
sheet.addEventListener('close',stopPreview)
function open(name,title,html){
 if(page==='editor')stopPreview()
 page=name;sheet.dataset.page=name;pop.hidden=true
 $('error').hidden=true
 $('title').textContent=title
 contents.innerHTML=html
 if(!sheet.open)sheet.showModal()
 sheet.scrollTop=0
}
function pending(v){
 busy=v
 document.body.classList.toggle('busy',v)
 for(const b of document.querySelectorAll('#moves button,dialog button:not(#close):not(#closeChat)'))b.setAttribute('aria-busy',String(v))
}
async function run(fn){
 if(busy)return
 $('error').hidden=true;pending(true)
 try{await fn()}catch(e){showError(e.message||'Не удалось выполнить действие. Попробуйте ещё раз.')}
 finally{pending(false)}
}
on('close',dismiss)
on('closeChat',()=>chat.close())
for(const d of [sheet,chat])d.onclick=e=>{
 if(e.target!==d)return
 const r=d.getBoundingClientRect()
 if(e.clientX<r.x||e.clientX>r.right||e.clientY<r.y||e.clientY>r.bottom)d.close()
}
sheet.onclose=()=>{if(!sheet.open)page=''}
function control(action,amount=0){
 pop.hidden=true
 return run(()=>act(action,amount))
}
let restartTimer
function scheduleDeal(node,plan){
 const {game,room}=S
 // Every redraw replaces this node. A superseded timeout or late response
 // must not affect a new hand, a different table or the home screen.
 const current=()=>node.isConnected&&!S.home&&S.game===game&&S.room===room
 let retryAt=0
 const count=async()=>{
  if(!current())return
  const t=now(),remain=Math.ceil((plan.at-t)/1000)
  const pause=document.hidden||page==='leave'||(!room&&(sheet.open||chat.open))
  node.textContent=pause?'Пауза':remain>0?'Раздача через '+remain+' с':retryAt>t?'Соединяемся…':'Раздаём…'
  if(!busy&&!pause&&t>=Math.max(plan.at+plan.fallback,retryAt)){
   await run(async()=>{
    try{await act('deal')}
    catch(e){
     if(!current())return
     retryAt=now()+2300
     // A second browser may have won the race with the same serial.
     // Reconcile before retrying instead of reporting a rejected bet.
     if(room&&e.status===409){await send('poll');return}
     throw e
    }
   })
  }
  if(current())restartTimer=setTimeout(count,250)
 }
 count()
}
function drawButtons(){
 clearTimeout(restartTimer)
 const {game:g,room:r,me}=S
 const out=$('moves')
 const host=r?.host===me.id
 if(!g){
  const ready=r.members.length>=2
  $('lobby').innerHTML='<div class="pre">СТОЛ НА '+r.members.length+' ИЗ 6 МЕСТ</div><h2>'+(ready?'Все на месте?':'Ждём игроков')+'</h2>'+(ready?btn('copyLobby',icon('link')+' Пригласить','outline'):'<div class="pre">КОМНАТА · '+esc(r.code)+'</div>')
  on('copyLobby',copyInvite)
  out.innerHTML=host?(r.members.length<6?btn('bot',icon('plus')+'Бот'):'')+(ready?btn('deal','Начать игру','gold'):btn('ask',icon('link')+'Пригласить друга','gold')):'<span class="status">Ведущий запустит раздачу</span>'
  on('ask',copyInvite);on('bot',()=>run(()=>send('bot')));on('deal',()=>control('deal'))
  return
 }
 const p=g.players[g.turn],mine=g.legal
 const timer='<span class="seconds">'+icon('clock')+'<b id="seconds">'+Math.max(0,Math.ceil((g.deadline-now())/1000 ))+' с</b></span>'
 const plan=nextDeal(S)
 const markup=g.phase==='end'?'<div class="result"><b>'+esc(g.result)+'</b>'+(plan?.rebuy?btn('rebuy','Ещё '+num(r.buyin),'gold'):plan?.waiting?btn('toRoom','К столу','gold'):'<span class="status" id="nextDeal"></span>')+'</div>':
  mine?'<div class="yourTurn"><i></i>Ваш ход'+timer+'</div>'+btn('fold','Пас','fold')+btn('call',mine.call?'Колл '+num(mine.call):'Чек','call')+
      (mine.canRaise?btn('raise',(g.currentBet?'Повысить':'Ставка')+icon('up'),'gold'):mine.canAllIn&&mine.max>g.currentBet?btn('allin','Олл-ин','gold'):''):
  '<div class="status"><i></i>'+(!g.players.some(x=>x.id===me.id)?'Вы в следующей раздаче · ':'')+'Ходит '+esc(p?.name||'…')+timer+'</div>'
 out.innerHTML=markup
 if(plan?.at!=null)scheduleDeal($('nextDeal'),plan)
 on('toRoom',rooms)
 on('rebuy',rebuy)
 on('fold',()=>control('fold'))
 on('call',()=>control(mine.call?'call':'check'))
 on('raise',raise)
 on('allin',()=>control('allin'))
}
function raise(){
 const g=S.game,l=g?.legal
 if(!l?.canRaise)return
 const max=l.max,min=l.min,step=g.sb||25
 const preset=[['Мин.',min],['½ банка',g.currentBet+Math.round((g.pot+l.call)/2)],['Банк',g.currentBet+g.pot+l.call],['Олл-ин',max]]
 pop.className='raisePanel'
 pop.innerHTML='<div class="adjust"><b>Ставка до</b><input id="amount" inputmode="numeric" type="number" min="'+min+'" max="'+max+'" value="'+min+'" aria-label="Размер ставки"></div><div class="adjust">'+btn('less',icon('minus')+'<span class="sr-only">Уменьшить ставку</span>','tiny')+'<input aria-label="Ставка" id="range" type="range" min="'+min+'" max="'+max+'" value="'+min+'">'+btn('more',icon('plus')+'<span class="sr-only">Увеличить ставку</span>','tiny')+'</div><div class="choices">'+preset.map(([name,n])=>'<button data-n="'+n+'">'+name+'</button>').join('')+'</div>'+btn('bet','Поставить '+num(min),'gold')
 pop.hidden=false
 const change=v=>{
  const n=Math.max(min,Math.min(max,Math.round(Number(v)||0)))
  $('range').value=n;$('amount').value=n
  $('bet').textContent=n===max?'Олл-ин · '+num(n):'Поставить '+num(n)
 }
 $('amount').onchange=e=>change(e.target.value)
 $('range').oninput=e=>change(Math.round(e.target.value/step)*step)
 on('less',()=>change(+$('amount').value-step))
 on('more',()=>change(+$('amount').value+step))
 for(const b of pop.querySelectorAll('[data-n]'))b.onclick=()=>change(b.dataset.n)
 on('bet',()=>{change($('amount').value);control('raise',Number($('amount').value))})
 $('amount').onkeydown=e=>{if(e.key==='Enter')$('bet').click()}
}
function reactions(){
 if(!pop.hidden&&pop.className==='emotions'){pop.hidden=true;return}
 pop.hidden=false;pop.className='emotions'
 pop.innerHTML=emoji.map((e,i)=>'<button aria-label="'+titles[i]+'" title="'+titles[i]+'">'+e+'</button>').join('')
 ;[...pop.children].forEach((b,i)=>b.onclick=()=>{pop.hidden=true;run(()=>talk('',i))})
}
on('mood',reactions)
document.addEventListener('pointerdown',e=>{if(!pop.contains(e.target)&&!e.target.closest('#mood'))pop.hidden=true})
document.addEventListener('keydown',e=>{if(e.key==='Escape')pop.hidden=true})
function messages(){
 const root=$('messages')
 const tag=(S.room?.code||'local')+S.chat.at(-1)?.id
 if(tag===logKey)return
 logKey=tag
 root.innerHTML=(!S.room?'<p class="hint">Вы на тренировке с ботами. Для общения с людьми откройте онлайн-стол.</p>':'')+
   (S.chat.length?S.chat.map(m=>'<div class="msg '+(m.sender===S.me.id?'your':'')+'"><small>'+esc(m.name)+'</small><p>'+esc(m.reaction<0?m.text:emoji[m.reaction])+'</p></div>').join(''):'<p class="hint">Напишите первое сообщение. Его увидят над вашим персонажем.</p>')
 root.scrollTop=root.scrollHeight
}
on('chatBtn',()=>{pop.hidden=true;$('unread').hidden=true;chat.showModal();messages();$('messages').scrollTop=99999;$('message').focus()})
$('chatform').onsubmit=e=>{
 e.preventDefault()
 const msg=$('message').value.trim()
 if(!msg)return
 run(async()=>{await talk(msg);$('message').value='';chat.close()})
}
function soundIcon(){
 const b=$('sound');b.innerHTML=icon(S.sound?'audio':'mute');b.title=S.sound?'Выключить звук':'Включить звук'
 b.setAttribute('aria-label',b.title)
 $('doorSound').innerHTML=b.innerHTML;$('doorSound').setAttribute('aria-label',b.title)
}
on('sound',()=>{mute();soundIcon()})
soundIcon()
if(!document.documentElement.requestFullscreen)$('wide').hidden=true
on('wide',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('Полноэкранный режим недоступен.')}})
document.onfullscreenchange=()=>{$('wide').innerHTML=icon(document.fullscreenElement?'small':'full')}
function inputName(name=S.me.name,label='Имя игрока'){
 return '<label>'+label+'<input id="name" type="text" minlength="2" maxlength="16" autocomplete="username" required value="'+esc(name)+'" placeholder="'+label+'"></label>'
}
function looks(){
 return '<div class="closet"><div id="lookPreview"><div id="model"></div><b id="castName"></b><button id="listen" type="button" aria-label="Послушать голос">'+icon('audio')+'Голос</button></div><div id="faces">'+Array.from({length:16},(_,i)=>'<button type="button" data-face="'+i+'" class="disc" aria-label="Персонаж '+names[i]+'" title="'+names[i]+'">'+portrait(i)+'</button>').join('')+'</div></div><div class="palette"><b>Стиль</b>'+colors.map((c,i)=>'<button type="button" data-color="'+i+'" aria-label="Цвет '+(i+1)+'" style="--clr:'+c+'"></button>').join('')+'</div>'
}
function bindLooks(){
 previewSkin=S.me.skin||0
 prepare()
 const phrases=['wave','call','raise','win','check','respect','fold','bet','allin']
 function render(){
  stopPreview()
  $('castName').textContent=names[pickA]
  const listen=$('listen')
  let index=0,request=0
  listen.classList.remove('playing')
  listen.title='Послушать голос · '+names[pickA]
  listen.onclick=async()=>{
   if(!S.sound){showError('Включи звук, чтобы послушать голос.');return}
   const seq=++request,phrase=phrases[index++%phrases.length]
   const started=await previewVoice(pickA,phrase)
   if(seq!==request||!listen.isConnected||!sheet.open)return
   if(!started)return
   S.stage?.previewAction(phrase)
   listen.classList.add('playing')
   setTimeout(()=>{if(seq===request)listen.classList.remove('playing')},1100)
  }
  if(!S.stage?.showAvatar(pickA,pickC,previewSkin))$('model').innerHTML=portrait(pickA,pickC)
  for(const b of $('faces').children){
    b.setAttribute('aria-pressed',String(+b.dataset.face===pickA))
    b.onclick=()=>{pickA=+b.dataset.face;render()}
  }
  for(const b of contents.querySelectorAll('[data-color]')){
    b.setAttribute('aria-pressed',String(+b.dataset.color===pickC))
    b.onclick=()=>{pickC=+b.dataset.color;render()}
  }
 }
 render()
}
function validName(){
 const value=$('name').value.trim().normalize('NFKC')
 if(!/^[\p{L}\p{Nd}_-]{2,16}$/u.test(value))throw Error('Логин должен содержать от 2 до 16 букв, цифр, знаков _ или -.')
 return value
}
function editor(){
 pickA=S.me.avatar;pickC=S.me.color
 const reg=S.me.registered
 open('editor','Мой персонаж',(!reg?'<div class="actions loginBar">'+btn('signTop','Регистрация','outline')+(S.room?'':btn('enterTop','Войти'))+'</div>':'')+looks()+'<form id="edit">'+(reg?'<p class="identity">'+icon('profile')+esc(S.me.name)+'</p>':inputName())+'<button class="gold">Сохранить</button></form>'+
  (reg?(S.room?'<p class="hint">Для выхода из аккаунта сначала покиньте стол.</p>':btn('logout','Выйти из аккаунта','link')):'<p class="hint">Гостевой профиль действует в этой вкладке. Зарегистрируйтесь, чтобы сохранить фишки и покупки.</p>'))
 bindLooks()
 $('edit').onsubmit=e=>{e.preventDefault();run(async()=>{
  await profile({avatar:pickA,color:pickC,...(reg?{}:{name:validName()})});dismiss();toast('Образ сохранён')
 })}
 on('signTop',()=>access(true));on('enterTop',()=>access(false))
 on('logout',()=>run(async()=>{await sign('logout');dismiss();toast('Вы вышли из аккаунта')}))
}
function access(create,after){
 const mode=create?'Зарегистрироваться':'Войти'
 open('auth',create?'Регистрация':'Вход в игру','<div class="authBrand"><img src="/poker/mark.svg" alt="">Khasroy Poker</div><form id="access">'+inputName(create&&!S.me.name.startsWith('Гость')?S.me.name:'','Логин')+
 '<label>Пароль<input id="password" type="password" autocomplete="'+(create?'new-password':'current-password')+'" placeholder="От 8 символов" minlength="8" maxlength="72" required></label><p class="hint">'+(create?'Используй отдельный пароль и запомни его. Почта и телефон не нужны. Текущий баланс и покупки сохранятся.':'Введи логин и пароль от Khasroy Poker.')+'</p><button class="gold">'+mode+'</button></form>'+
 (S.room?'':btn('switch',create?'Уже есть аккаунт? Войти':'Создать аккаунт','link')))
 on('switch',()=>access(!create,after))
 $('access').onsubmit=e=>{e.preventDefault();run(async()=>{
  const password=$('password').value
  await sign(create?'register':'login',{name:validName(),password,avatar:pickA,color:pickC})
  if($('password'))$('password').value=''
  dismiss();toast(create?'Аккаунт создан':'С возвращением!')
  if(after)after() 
 })}
}
on('account',editor)
$('badges').onclick=e=>{if(e.target.closest('.p0'))editor();else if(S.stage)S.stage.select(e.target.closest('.badge'))}
function copyInvite(){
 if(!S.room)return
 const url=location.origin+'/poker?room='+S.room.code
 const copied=()=>{if(sheet.open&&$('copy')){$('copy').textContent='Ссылка скопирована'}else toast('Ссылка скопирована')}
 const manual=()=>{
   if(!$('inviteUrl'))rooms()
   $('inviteUrl')?.select()
   if(document.execCommand?.('copy'))copied()
   else showError('Скопируйте ссылку из поля выше.')
 }
 if(navigator.clipboard)navigator.clipboard.writeText(url).then(copied,manual)
 else manual()
}
function members(){
 const r=S.room
 if(!r||!$('roster'))return
 $('roster').innerHTML=r.members.map(p=>'<div><span class="disc">'+portrait(p.avatar,p.color)+'</span><b>'+esc(p.name)+'</b><small>'+(p.bot?'Бот':!p.online?'Не в сети':r.host===p.id?'Ведущий':p.id===S.me.id?'Вы':'В игре')+'</small></div>').join('')
 const allowed=r.host===S.me.id&&(!r.game||r.game.phase==='end')
 $('addBot').disabled=!allowed||r.members.length>=6
 $('delBot').disabled=!allowed||!r.members.some(p=>p.bot)
 $('admin').hidden=!allowed
}
function rooms(){
 if(!S.room)return lobby()
 const r=S.room
 open('room','Мой стол','<p class="hint">'+(r.listed?'Открытый стол':'Стол по приглашению')+' · '+esc(r.code)+'</p>'+terms(r)+'<div class="links"><input id="inviteUrl" readonly aria-label="Ссылка на стол" value="'+esc(location.origin+'/poker?room='+r.code)+'">'+btn('copy',icon('copy')+'Скопировать','gold')+'</div><div id="roster"></div><div class="actions" id="admin">'+btn('addBot',icon('plus')+'Добавить бота')+btn('delBot',icon('minus')+'Убрать бота')+'</div>'+btn('back','Вернуться за стол','gold')+btn('leave','Покинуть стол','link danger'))
 members();on('copy',copyInvite);on('back',dismiss)
 $('inviteUrl').onfocus=e=>e.target.select()
 on('addBot',()=>run(()=>send('bot')));on('delBot',()=>run(()=>send('unbot')))
 on('leave',leave)
}
function leave(){
 open('leave','Покинуть стол?','<p class="hint">Вы вернётесь в главное меню. Свободные фишки вернутся на счёт. Текущая рука уйдёт в пас, а при олл-ине дождётся результата.</p><div class="actions">'+btn('no','Остаться')+btn('yes','Выйти','gold')+'</div>')
 on('no',dismiss);on('yes',()=>run(async()=>{await send('leave');goHome()}))
}
const chips=value=>'<span class="value"><span class="token"></span>'+num(value)+'</span>'
const mini=i=>'<span class="displayItem" style="background-position:'+i.position+'"></span>'
const terms=r=>'<div class="terms">'+[['Блайнды',r.sb+' / '+r.bb],['Время хода',r.seconds+' с'],['За столом',chips(r.buyin||5000)]].map(([name,value])=>'<div><small>'+name+'</small><b>'+value+'</b></div>').join('')+'</div>'
function accountAccess(create,after){
 pickA=S.me.avatar;pickC=S.me.color;access(create,after)
}
let gKey
function explain(){
 if(page!=='combo'&&!S.peek&&!S.shown?.length)peek()
 const h=S.analysis
 if(!h)return
 renderHand(h)
}
$('showdown').onclick=e=>{
 const target=e.target.closest('[data-hand]')
 const row=target&&S.shown?.[Number(target.dataset.hand)]
 if(row)renderHand(row.hand,row)
}
function renderHand(h,row){
 gKey=S.key
 const showBest=h.best.map(c=>'<span class="'+(h.core.includes(c)?'keyCard':'extraCard')+'">'+face(c)+'</span>').join('')
 const description=h.boardOnly?'Лучшая пятёрка целиком на столе.':h.best.length<5?'После флопа будут известны пять карт.':h.core.length<5?'Золотая рамка отмечает комбинацию. Остальные карты решают спор при равенстве.':'Все пять карт входят в комбинацию.'
 const who=row&&row.id!==S.me.id?row.name:'Моя комбинация'
 const recap=row?'<div class="personalHand"><b>На руках</b>'+row.cards.map(face).join('')+(row.win?'<strong>+'+num(row.win)+'</strong>':'')+'</div>':''
 open(row?'shown':'combo',who,recap+'<div class="madeHand"><h3>'+esc(h.detail)+'</h3><div class="bestFive">'+showBest+'</div></div><p class="hint">'+description+'</p>'+h.draws.map(d=>'<p class="draw">'+icon('cards')+esc(d)+'</p>').join('')+btn('rankings','Все комбинации')+btn('done','К столу','gold'))
 on('done',dismiss);on('rankings',rules)
}
function rebuy(){
 const buyin=S.room.buyin
 open('rebuy','Вернуться в игру','<p class="hint">На столе закончились фишки. Можно снова взять со своего счёта '+num(buyin)+' или выйти в главное меню.</p><div class="actions">'+btn('exit','Покинуть стол')+btn('moreChips','Взять '+num(buyin),'gold')+'</div>')
 on('exit',leave);on('moreChips',()=>run(async()=>{await send('rebuy');dismiss()}))
}
function wallet(){
 const own=S.room?.members.find(p=>p.id===S.me.id)
 const stack=S.game?.players.find(p=>p.id===S.me.id)?.stack??own?.stack
 const reg=S.me.registered
 open('wallet','Личный счёт','<div class="pass"><small>'+esc(S.me.name)+' · '+(reg?'Khasroy Poker':'Гостевой профиль')+'</small><strong id="freeChips">'+chips(S.me.balance)+'</strong><small>Свободные фишки</small></div>'+
 (own?'<div class="listhead"><b>За этим столом</b>'+chips(stack)+'</div>':'')+
 '<div class="refill"><div class="bankLine"><b>Ежечасный бонус</b><strong>'+chips(5000)+'</strong></div><p class="hint">Если у тебя меньше 1 000 фишек, можно бесплатно получить 5 000 раз в час. Учитываем и фишки за онлайн-столами.</p><button class="gold" id="claim" disabled>Проверяем баланс…</button><small id="bonusDetails" role="status"></small></div>'+
 '<div class="bankLine"><b>Пакеты фишек</b><small>Скоро</small></div><div class="bundles">'+packages.map((n,i)=>'<div style="--chip:'+['#2a9e85','#3d78ca','#9c59c1','#dc9648'][i]+'"><i></i>'+chips(n)+'</div>').join('')+'</div><p class="hint">Оплата пока недоступна. Обмена фишек на деньги и вывода нет.</p>'+
 '<p class="hint">Стартовый счёт — 50 000 игровых фишек. В тренировке баланс не меняется. При выходе из онлайн-стола остаток возвращается на счёт.</p>'+
 (!reg?'<p class="hint">Сохрани свои фишки и покупки. Нужны только логин и пароль.</p>'+btn('register','Регистрация','gold')+(S.room?'':btn('login','Войти')):'')+
 row('owned','bag','Мои аксессуары · '+S.me.owned.length)+row('tables','people',own?'Мой стол':'Лобби'))
 on('register',()=>accountAccess(true,wallet));on('login',()=>accountAccess(false,wallet))
 on('owned',()=>shop('Мои'));on('tables',rooms)
 const claim=$('claim'),note=$('bonusDetails')
 let timer
 async function refresh(take=false){
  clearInterval(timer)
  claim.disabled=true
  try{
   await ensure()
   if(!claim.isConnected||!sheet.open)return
   const data=await api(take?'claim':'bonus')
   if(!data.me||data.me.id!==S.me.id)return
   S.me.bonusAt=data.me.bonusAt
   syncBalance(data.me)
   if(!claim.isConnected||!sheet.open)return
   const start=performance.now()
   $('freeChips').innerHTML=chips(S.me.balance)
   const count=()=>{
    if(!claim.isConnected||!sheet.open){clearInterval(timer);return}
    const b=bonusState(data,data.now+performance.now()-start)
    claim.disabled=!b.ready
    claim.textContent=b.timer?'Следующий бонус через '+b.timer:b.ready?'Получить 5 000 бесплатно':'Нужен баланс ниже 1 000'
    note.textContent=(data.granted?'Зачислено 5 000. ':'')+(data.reserved?'За онлайн-столами '+num(data.reserved)+' фишек.':'')
    if(!b.timer)clearInterval(timer)
   }
   claim.onclick=()=>refresh(true)
   timer=setInterval(count,500)
   count()
  }catch(e){
   if(!claim.isConnected||!sheet.open)return
   note.textContent=e.message
   claim.textContent='Проверить ещё раз';claim.disabled=false;claim.onclick=()=>refresh()
  }
 }
 refresh()
}
function styleMenu(skin=S.me.skin||1){
 const active=S.me.skin||0
 const mine=skin===0||S.me.ownedSkins?.includes(skin)
 const chosen=active===skin
 const thumbs=styles.slice(1).map((name,i)=>'<button type="button" data-style="'+(i+1)+'" aria-pressed="'+(skin===i+1)+'"><i style="background-position:'+i*100/3+'% 0"></i>'+name+'</button>').join('')
 open('styles','Скины',shopNav(true)+'<div class="rack">'+thumbs+'</div><div id="model">'+portrait(S.me.avatar,S.me.color)+'</div>'+
 '<div class="bankLine"><b>'+styles[skin]+'</b><button id="classic" class="link">Классика</button></div>'+
 (mine?btn('wearStyle',chosen?'Уже надето':'Надеть','gold'):'<p class="hint">Премиальный образ можно примерить. Покупка за деньги пока недоступна.</p>')+
 btn('changeHero','Выбрать персонажа','link'))
 pickA=S.me.avatar;pickC=S.me.color;previewSkin=skin
 prepare()
 S.stage?.showAvatar(pickA,pickC,skin)
 bindShopNav()
 for(const b of contents.querySelectorAll('[data-style]'))b.onclick=()=>styleMenu(Number(b.dataset.style))
 on('classic',()=>styleMenu(0));on('changeHero',editor)
 if(mine){
  $('wearStyle').disabled=chosen
  on('wearStyle',()=>run(async()=>{await sign('style',{skin});dismiss();toast('Образ сохранён')}))
 }
}
function shopNav(looks=false){
 return '<div class="shopNav"><button id="goodsTab" aria-pressed="'+!looks+'">Аксессуары</button><button id="looksTab" aria-pressed="'+looks+'">Скины</button><button id="packsTab">Фишки</button></div>'
}
function bindShopNav(){
 on('goodsTab',()=>shop());on('looksTab',()=>styleMenu());on('packsTab',wallet)
}
const groups=['Все',...new Set(items.map(i=>i.group)),'Мои']
function shop(group='Все',scroll=0){
 if(!groups.includes(group))group='Все'
 const me=S.me,own=me.owned||[],equipped=items.find(i=>i.id===me.item)
 const selection=items.filter(i=>group==='Все'||group===i.group||group==='Мои'&&own.includes(i.id)).sort((a,b)=>a.price-b.price)
 const grid=selection.map(i=>{
  const has=own.includes(i.id),worn=me.item===i.id
  return '<button type="button" data-item="'+i.id+'" class="goods'+(worn?' worn':'')+'">'+mini(i)+'<b>'+i.name+'</b><span>'+(worn?icon('check')+'На столе':has?'Поставить':chips(i.price))+'</span></button>'
 }).join('')
 open('shop','Магазин',shopNav()+'<div class="shopTop"><div><b>Аксессуары для стола</b><small>'+(equipped?'На столе · '+equipped.name:'Выбери предмет для своего места')+'</small></div><button id="shopWallet" title="Личный счёт"><span class="token"></span><span id="shopCash">'+num(me.balance)+'</span></button></div><div class="shelf">'+groups.map(g=>'<button data-group="'+g+'" aria-pressed="'+(g===group)+'">'+g+'</button>').join('')+'</div>'+
 (selection.length?'<div class="collection">'+grid+'</div>':'<div class="empty">'+icon('bag')+'<b>Здесь будут твои аксессуары</b>'+btn('allItems','К витрине','gold')+'</div>')+
 '<p class="hint">Покупки за игровые фишки. Одновременно можно поставить один предмет.'+(!me.registered?' Чтобы сохранить коллекцию после закрытия вкладки, зарегистрируйся.':'')+'</p>')
 bindShopNav()
 for(const b of contents.querySelectorAll('[data-item]'))b.onclick=()=>inspect(items[+b.dataset.item-1],group,sheet.scrollTop)
 for(const b of contents.querySelectorAll('[data-group]'))b.onclick=()=>shop(b.dataset.group)
 on('shopWallet',wallet);on('allItems',()=>shop())
 sheet.scrollTop=scroll
 const tabs=contents.querySelector('.shelf'),sel=tabs.querySelector('[aria-pressed=true]')
 tabs.scrollLeft=sel.offsetLeft-tabs.offsetLeft-tabs.clientWidth*.45+sel.clientWidth*.5
}
function inspect(i,group,scroll){
 const me=S.me,has=me.owned?.includes(i.id),worn=me.item===i.id
 open('item',i.name,'<div class="itemArt">'+mini(i)+'<small>'+i.group+'</small></div>'+
 '<div class="listhead"><b>На счёте</b>'+chips(me.balance)+'</div>'+
 (has?'':'<div class="listhead"><span>'+(me.balance<i.price?'Не хватает':'После покупки')+'</span>'+chips(Math.abs(me.balance-i.price))+'</div>')+
 '<p class="hint">'+(worn?'Этот предмет уже стоит рядом с твоими фишками.':has?'Предмет из твоей коллекции появится рядом с фишками.':'После покупки предмет появится на столе. Его увидят все игроки.')+'</p>'+
 btn('getItem',worn?'Убрать со стола':has?'Поставить на стол':me.balance<i.price?'Пополнить счёт':'Купить за '+num(i.price),'gold')+btn('backShop','Назад в магазин','link'))
 on('backShop',()=>shop(group,scroll))
 if(!has&&me.balance<i.price)return on('getItem',wallet)
 on('getItem',()=>run(async()=>{
  await ensure()
  await sign(has?'equip':'buy',{item:worn?0:i.id,price:i.price})
  if(page==='item'){dismiss();toast(worn?'Предмет убран в коллекцию':i.name+' · на столе')}
 }))
}
function tableRow(r,mine=false){
 const name=esc(r.host||'Стол')
 return '<button class="tableRow" data-code="'+esc(r.code)+'"><span class="roomSign">'+icon('people')+'<small>'+r.seats+'/6</small></span><span class="roomName"><b>'+name+'</b><small>'+(mine?'Вернуться за стол':r.playing?'Идёт игра':'Ждут игроков')+'</small></span><span class="roomStake"><b>'+r.sb+' / '+r.bb+'</b><small>'+r.seconds+' с на ход</small></span><span class="roomEntry">'+chips(mine?r.stack:r.entry??r.buyin)+'</span>'+icon('arrow')+'</button>'
}
function lobby(){
 open('rooms','Лобби','<div class="clubHero"><span class="subline">KHASROY POKER</span><h3>Пентхаус</h3><small>Нью-Йорк · 78 этаж · Холдем 2–6</small><button class="balance" id="lobbyAccount"><span class="token"></span><span id="lobbyCash">'+num(S.me.balance)+'</span></button></div>'+
 '<div class="actions lobbyActions">'+btn('create',icon('plus')+'Создать стол','gold')+btn('byLink',icon('link')+'По коду')+'</div>'+
 '<form class="links" id="byCode" hidden><input placeholder="Код или ссылка" aria-label="Код или ссылка" id="code" required maxlength="180" autocomplete="off"><button class="secondary">Войти</button></form>'+
 '<div id="mine"></div><div class="listhead"><b>Открытые столы</b>'+btn('refresh',icon('redo')+'<span class="sr-only">Обновить список</span>','tiny')+'</div><div id="roomList"><p class="hint">Ищем свободные места…</p></div>'+
 (!S.me.registered?'<div class="guestNav" >'+btn('login','Войти','link')+btn('reg','Регистрация','link')+'</div>':'')+btn('return','К тренировке','link'))
 on('lobbyAccount',wallet);on('return',S.home?training:dismiss);on('create',newTable)
 on('byLink',()=>{$('byCode').hidden=!$('byCode').hidden;if(!$('byCode').hidden)$('code').focus()})
 $('byCode').onsubmit=e=>{e.preventDefault();const raw=$('code').value.trim();const code=(raw.match(/[?&]room=([a-z0-9]+)/i)?.[1]||raw).toUpperCase();if(!/^[A-Z2-9]{10}$/.test(code))return showError('Введите код из 10 символов или ссылку на стол.');joinForm(code)}
 on('login',()=>accountAccess(false,lobby));on('reg',()=>accountAccess(true,lobby))
 const out=$('roomList')
 let loading=false
 const list=async()=>{
  if(loading||!out.isConnected||!sheet.open)return
  loading=true
  $('refresh').classList.add('spin')
  try{
   await ensure()
   const data=await api('list')
   if(!out.isConnected||!sheet.open)return
   syncBalance(data)
   const active=data.myTables||[],others=data.rooms.filter(r=>!r.seated)
   $('mine').innerHTML=active.length?'<b>Мои столы</b>'+active.map(r=>tableRow(r,true)).join(''):''
   out.innerHTML=others.length?others.map(r=>tableRow(r)).join(''):'<div class="empty">'+icon('people')+'<b>Пока свободных столов нет</b><small>Создай открытый стол, и другие игроки увидят его здесь.</small></div>'
   for(const b of contents.querySelectorAll('[data-code]'))b.onclick=()=>joinForm(b.dataset.code)
  }catch(e){out.textContent=e.message}
  finally{loading=false;if(out.isConnected)$('refresh')?.classList.remove('spin')}
 }
 on('refresh',list);list()
 const loop=setInterval(()=>{if(!out.isConnected||!sheet.open)return clearInterval(loop);if(!document.hidden)list()},11000)
}
function newTable(){
 let listed=true,bb=50,seconds=30
 const options=(key,values,chosen,label)=>'<div class="variants '+key+'">'+values.map(v=>'<button data-opt="'+key+'" data-val="'+v+'" aria-pressed="'+(v===chosen)+'">'+label(v)+'</button>').join('')+'</div>'
 open('new','Создать стол','<b>Кто может войти</b>'+options('privacy',[1,0],1,t=>t?'Все игроки':'По ссылке')+'<p id="privacy" class="hint"></p><b>Блайнды</b>'+options('blinds',[10,20,50,100,200,500],bb,n=>n/2+' / '+n)+'<b>На ход</b>'+options('clock',[15,30,45,60],seconds,t=>t+' с')+'<div class="amounts"><span>На счёте <b id="from"></b></span><span>За столом <b id="buyin"></b></span></div>'+btn('confirmTable','Создать стол','gold')+btn('backLobby','Назад в лобби','link'))
 function update(){
  $('privacy').textContent=listed?'Стол появится в лобби.':'Войти можно по ссылке или коду.'
  $('from').innerHTML=chips(S.me.balance)
  $('buyin').innerHTML=chips(bb*100)
  $('confirmTable').textContent=S.me.balance<bb*100?'Пополнить счёт':'Создать и сесть за '+num(bb*100)
 }
 for(const b of contents.querySelectorAll('[data-opt]'))b.onclick=()=>{
  const val=Number(b.dataset.val),key=b.dataset.opt
  if(key==='privacy')listed=!!val
  if(key==='blinds')bb=val
  if(key==='clock')seconds=val
  for(const opt of b.parentElement.children)opt.setAttribute('aria-pressed',String(b===opt))
  update()
 }
 update()
 on('backLobby',lobby)
 on('confirmTable',()=>S.me.balance<bb*100?wallet():run(async()=>{await connect('create',{listed,bb,seconds});rooms()}))
}
async function joinForm(code,auto=false){
 if(!/^[A-Z2-9]{10}$/.test(code)){toast('Проверь код стола.');return}
 open('invite','Приглашение за стол','<p id="details" class="hint">Получаем параметры стола…</p>')
 const node=$('details')
 try{
  await ensure()
  const data=await api('info',{code})
  if(!node.isConnected||!sheet.open)return
  syncBalance(data)
  if(data.seated&&auto){await connect('join',{code,entry:0});dismiss();return}
  const cost=data.seated?0:(data.entry??data.buyin)
  const action=data.seated?'Вернуться за стол':cost?'Сесть за '+num(cost):'Сесть за стол'
  open('invite',data.seated?'Мой стол':'Приглашение за стол','<div class="clubHero"><span class="subline">KHASROY POKER</span><h3>'+esc(data.host)+'</h3><small>'+data.seats+' / 6 мест · '+(data.listed?'Открытый стол':'По приглашению')+'</small></div>'+terms(data)+
   '<div class="listhead"><span>На счёте</span>'+chips(S.me.balance)+'</div>'+
   '<form id="join">'+(S.me.registered||data.seated?'<p class="identity">'+icon('profile')+esc(S.me.name)+'</p>':inputName())+
   '<button class="gold">'+action+'</button></form>'+(!S.me.registered&&!data.seated?btn('login','Войти в аккаунт','link'):'')+btn('backLobby','Лобби','link'))
  on('login',()=>accountAccess(false,()=>joinForm(code)));on('backLobby',lobby)
  $('join').onsubmit=e=>{e.preventDefault();run(async()=>{
   if(!S.me.registered&&!data.seated&&validName()!==S.me.name)await profile({avatar:S.me.avatar,color:S.me.color,name:validName()})
   await connect('join',{code,entry:cost});dismiss()
  })}
 }catch(e){
  if(!sheet.open||page!=='invite')return
  open('error','Приглашение за стол','<p class="hint">'+esc(e.message)+'</p>'+btn('backLobby','Лобби','gold'))
  on('backLobby',lobby)
 }
}
function menu(){
 open('menu','Меню игры','<div class="venue"><b>Пентхаус</b><small>Нью-Йорк · 78 этаж</small></div>'+row('homeMenu','logout','Главный экран')+row('person','profile','Мой персонаж')+row('friends','people',S.room?'Мой стол':'Лобби')+row('market','bag','Магазин')+row('bank','wallet','Личный счёт')+row('performers',S.playerVoice?'audio':'mute','Голоса игроков · '+(S.playerVoice?'вкл':'выкл'))+row('speech',S.voice?'audio':'mute','Голос дилера · '+(S.voice?'вкл':'выкл'))+row('rules','chat','Как играть')+row('history','clock','Последние раздачи')+(S.room?row('exit','logout','Покинуть стол'):row('reset','redo','Новая тренировка'))+'<p class="hint">Khasroy Poker · Только игровые фишки. Вывода и обмена на деньги нет.</p>')
 on('performers',()=>{togglePlayers();menu()})
 on('homeMenu',goHome);on('person',editor);on('friends',rooms);on('exit',leave)
 on('rules',rules);on('market',shop);on('bank',wallet);on('speech',()=>{toggleVoice();menu()})
 on('reset',()=>{dismiss();practice(false);if(!S.stage)noise('deal')})
 on('history',()=>open('history','Последние раздачи',S.history.length?S.history.map(h=>'<p class="log"><b>№ '+h.hand+'</b> '+esc(h.result)+'</p>').join(''):'<p class="hint">Итог появится, когда завершится первая раздача.</p>'))
}
function rules(){
 open('rules','Техасский холдем','<div class="guide"><p>Соберите лучшую комбинацию из пяти карт или заставьте соперников сбросить карты. У вас две личные карты, на столе появятся пять общих.</p><p><b>Пас</b> — сбросить карты. <b>Чек</b> — передать ход без ставки. <b>Колл</b> — уравнять ставку. <b>Повысить</b> — выбрать новую общую сумму за круг.</p><p>Нажми на глаз, чтобы увидеть свои карты на несколько секунд. До вскрытия соперники видят только жест. Золотая рамка показывает твою комбинацию. При старшей карте выделяется одна карта.</p><p><b>Вскрытие.</b> Если в конце осталось хотя бы двое, их руки открываются всем за столом. Золотом выделяется комбинация победителя. Нажми на карты любого участника внизу, чтобы увидеть его лучшую пятёрку. Карты ушедших в пас и руки победителей без вскрытия остаются закрытыми.</p><p>Малый и большой блайнды вносятся до раздачи. После первого круга открываются три карты флопа, затем по одной на тёрне и ривере. Карты раздаёт Лия. Фишка D отмечает позицию игрока, от которой отсчитываются блайнды. Камера автоматически показывает Лию и победителей. Крупные планы можно отключить в меню камеры.</p><p><b>От сильной к слабой</b></p><ol><li>Роял-флеш</li><li>Стрит-флеш</li><li>Каре</li><li>Фулл-хаус</li><li>Флеш</li><li>Стрит</li><li>Тройка</li><li>Две пары</li><li>Пара</li><li>Старшая карта</li></ol><p>Первая тренировка начинается с флопа. В меню можно начать с раздачи карт. В тренировке отсчёт первого хода начинается, когда ты посмотришь карты. Онлайн время выбирает ведущий. По истечении времени автоматически выполняется чек или пас. Для входа за новый стол нужно 100 больших блайндов. Остаток вернётся на личный счёт при выходе.</p></div>')
}
on('options',menu);on('network',rooms);on('mode',()=>S.room?rooms():rules())
S.update=joinForm
on('hand',peek)
on('combo',()=>!S.analysis||S.game?.players.find(p=>p.id===S.me.id)?.folded?peek():explain())
on('shop',shop);on('wallet',wallet)
S.change=()=>{
 if(S.home&&S.room)enterClub()
 if(S.home)syncDoor()
 const key=[S.room?.code,S.room?.serial,S.game?.phase,S.game?.turn,S.game?.hand].join('/')
 if(key!==serial&&pop.className==='raisePanel')pop.hidden=true
 serial=key;drawButtons()
 if(page==='room'&&S.room)members()
 if(page==='new'&&$('from'))$('from').innerHTML=chips(S.me.balance)
 if(page==='combo'&&sheet.open){if(S.analysis&&gKey===S.key&&!S.shown?.length)explain();else dismiss()}
 if(page==='shown'&&sheet.open&&(gKey!==S.key||!S.shown?.length))dismiss()
 if((page==='room'||page==='leave')&&!S.room)dismiss()
 if(chat.open)messages()
}
const reveal=()=>{$('curtain').hidden=true}
let rendering,previewSkin=0
function prepare(){
 if(rendering)return rendering
 const releaseTimer=setTimeout(reveal,8000)
 return rendering=import('./three/stage.js').then(async({stage})=>{
 const ui=await stage({where,toast})
 const stop=()=>{
  S.stage=null;useStage(null)
  document.body.classList.remove('spatial','detail','orbit','portraitRoom','dealing','liaShot','liaDetail','winnerShot')
  $('world').hidden=$('cinema').hidden=true
  for(const b of document.querySelectorAll('#badges .badge,#clouds .bubble'))b.removeAttribute('style')
  reveal()
 }
 ui.onFail=stop
 S.stage=ui
 useStage(ui)
 ui.sync(S)
 ui.start()
 if($('model')&&sheet.open)ui.showAvatar(pickA,pickC,previewSkin)
}).catch(err=>{
 console.warn('3D:',err)
 toast('Открыли облегчённую версию стола. 3D недоступно в этом браузере.')
}).finally(()=>{clearTimeout(releaseTimer);reveal()})
}
function syncDoor(){
 const me=S.me
 $('doorProfile').hidden=!me.registered
 $('doorProfile').querySelector('span').textContent=me.name
 $('doorLogin').hidden=$('doorJoin').hidden=!!me.registered
 $('doorCash').textContent=num(me.balance)
}
function enterClub(){
 S.home=false
 $('skyline').inert=false;$('welcome').hidden=true
 document.body.classList.remove('atDoor')
 window.scrollTo(0,0)
 prepare()
}
function training(){
 dismiss();enterClub()
 practice(true)
}
function goHome(){
 if(S.room)return leave()
 clearTimeout(restartTimer)
 dismiss();resetAudio()
 S.home=true
 if(chat.open)chat.close()
 $('skyline').inert=true;$('welcome').hidden=false
 document.body.classList.add('atDoor')
 $('cameraPanel').hidden=true
 syncDoor()
}
on('door',goHome)
on('doorSound',()=>{mute();soundIcon()})
on('doorProfile',editor);on('wardrobe',editor)
on('doorLogin',()=>accountAccess(false));on('doorJoin',()=>accountAccess(true))
on('doorWallet',wallet);on('doorShop',()=>shop())
on('findGame',lobby);on('hostGame',newTable)
on('train',training)
init().catch(e=>toast(e.message))
