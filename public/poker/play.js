import {$,icon,esc,colors,portrait,emoji,titles,num,stages,useStage,where} from './art.js'
import {S,sign,profile,api,ensure,connect,send,practice,act,talk,toast,noise,mute,init,now,auth} from './session.js'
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
function open(name,title,html){
 page=name;pop.hidden=true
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
function drawButtons(){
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
 const timer=r?'<span class="seconds">'+icon('clock')+'<b id="seconds">'+Math.max(0,Math.ceil((g.deadline-now())/1000))+'</b></span>':''
 const markup=g.phase==='end'?'<div class="result"><b>'+esc(g.result)+'</b>'+btn('deal',(!r||r.members.length>=2)?'Новая раздача':'К столу','gold')+'</div>':
  mine?'<div class="yourTurn"><i></i>Ваш ход'+timer+'</div>'+btn('fold','Пас','fold')+btn('call',mine.call?'Колл '+num(mine.call):'Чек','call')+
      (mine.canRaise?btn('raise',(g.currentBet?'Повысить':'Ставка')+icon('up'),'gold'):mine.canAllIn&&mine.max>g.currentBet?btn('allin','Олл-ин','gold'):''):
  '<div class="status"><i></i>'+(!g.players.some(x=>x.id===me.id)?'Вы в следующей раздаче · ':'')+'Ходит '+esc(p?.name||'…')+timer+'</div>'
 out.innerHTML=markup
 on('deal',()=>r&&r.members.length<2?rooms():control('deal'))
 on('fold',()=>control('fold'))
 on('call',()=>control(mine.call?'call':'check'))
 on('raise',raise)
 on('allin',()=>control('allin'))
}
function raise(){
 const g=S.game,l=g?.legal
 if(!l?.canRaise)return
 const max=l.max,min=l.min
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
 $('range').oninput=e=>change(Math.round(e.target.value/25)*25)
 on('less',()=>change(+$('amount').value-25))
 on('more',()=>change(+$('amount').value+25))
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
}
on('sound',()=>{mute();soundIcon()})
soundIcon()
if(!document.documentElement.requestFullscreen)$('wide').hidden=true
on('wide',async()=>{try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen()}catch{toast('Полноэкранный режим недоступен.')}})
document.onfullscreenchange=()=>{$('wide').innerHTML=icon(document.fullscreenElement?'small':'full')}
function inputName(name=S.me.name){
 return '<label>Имя игрока<input id="name" type="text" minlength="2" maxlength="16" autocomplete="username" required value="'+esc(name)+'" placeholder="Ваш ник"></label>'
}
function looks(){
 return '<div class="closet"><div id="model"></div><div id="faces">'+Array.from({length:8},(_,i)=>'<button type="button" data-face="'+i+'" class="disc" aria-label="Персонаж '+(i+1)+'">'+portrait(i)+'</button>').join('')+'</div></div><div class="palette"><b>Стиль</b>'+colors.map((c,i)=>'<button type="button" data-color="'+i+'" aria-label="Цвет '+(i+1)+'" style="--clr:'+c+'"></button>').join('')+'</div>'
}
function bindLooks(){
 function render(){
  if(!S.stage?.showAvatar(pickA,pickC))$('model').innerHTML=portrait(pickA,pickC)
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
 if(!/^[\p{L}\p{Nd}_-]{2,16}$/u.test(value))throw Error('Ник должен содержать от 2 до 16 букв, цифр, знаков _ или -.')
 return value
}
function editor(){
 pickA=S.me.avatar;pickC=S.me.color
 const reg=S.me.registered
 open('editor','Мой персонаж',looks()+'<form id="edit">'+(reg?'<p class="identity">'+icon('profile')+esc(S.me.name)+'</p>':inputName())+'<button class="gold">Сохранить</button></form>'+
  (reg?(S.room?'<p class="hint">Для выхода из аккаунта сначала покиньте стол.</p>':btn('logout','Выйти из аккаунта','link')):btn('signup','Создать аккаунт','link')+(S.room?'':btn('login','Войти','link'))))
 bindLooks()
 $('edit').onsubmit=e=>{e.preventDefault();run(async()=>{
  await profile({avatar:pickA,color:pickC,...(reg?{}:{name:validName()})});dismiss();toast('Образ сохранён')
 })}
 on('signup',()=>{const name=$('name')?.value.trim();access(true);if(name)$('name').value=name});on('login',()=>access(false))
 on('logout',()=>run(async()=>{await sign('logout');dismiss();toast('Вы вышли из аккаунта')}))
}
function access(create,after){
 const mode=create?'Зарегистрироваться':'Войти'
 open('auth',create?'Игровой аккаунт':'Вход в игру','<form id="access">'+inputName(create?S.me.name:'')+
 '<label>Пароль<input id="password" type="password" autocomplete="'+(create?'new-password':'current-password')+'" placeholder="От 8 символов" minlength="8" maxlength="72" required></label><p class="hint">'+(create?'Имя станет вашим логином. Используйте отдельный пароль и запомните его. Восстановления по почте пока нет.':'Используйте данные профиля Skyline Poker.')+'</p><button class="gold">'+mode+'</button></form>'+
 (S.room?'':btn('switch',create?'Уже есть аккаунт? Войти':'Создать аккаунт','link')))
 on('switch',()=>access(!create,after))
 $('access').onsubmit=e=>{e.preventDefault();run(async()=>{
  const password=$('password').value
  await sign(create?'register':'login',{name:validName(),password,avatar:pickA,color:pickC})
  $('password').value=''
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
 open('room','Мой стол','<p class="hint">'+(r.listed?'Открытый стол':'Стол по приглашению')+' · '+esc(r.code)+'</p><div class="links"><input id="inviteUrl" readonly aria-label="Ссылка на стол" value="'+esc(location.origin+'/poker?room='+r.code)+'">'+btn('copy',icon('copy')+'Скопировать','gold')+'</div><div id="roster"></div><div class="actions" id="admin">'+btn('addBot',icon('plus')+'Добавить бота')+btn('delBot',icon('minus')+'Убрать бота')+'</div>'+btn('back','Вернуться за стол','gold')+btn('leave','Покинуть стол','link danger'))
 members();on('copy',copyInvite);on('back',dismiss)
 $('inviteUrl').onfocus=e=>e.target.select()
 on('addBot',()=>run(()=>send('bot')));on('delBot',()=>run(()=>send('unbot')))
 on('leave',leave)
}
function leave(){
 open('leave','Покинуть стол?','<p class="hint">Вы вернётесь к тренировке. В текущей раздаче ваши карты будут сброшены, кроме случая, когда вы уже пошли олл-ин.</p><div class="actions">'+btn('no','Остаться')+btn('yes','Выйти','gold')+'</div>')
 on('no',dismiss);on('yes',()=>run(async()=>{await send('leave');dismiss()}))
}
function lobby(){
 open('rooms','Играть онлайн','<p class="hint">До шести игроков. За столом у каждого 5 000 игровых фишек. Деньги не нужны.</p>'+btn('create',icon('link')+'Создать стол по ссылке','gold')+btn('public','Создать открытый стол')+
 '<form class="links" id="byCode"><input placeholder="Код или ссылка" aria-label="Код или ссылка" id="code" required maxlength="180" autocomplete="off"><button class="secondary">Войти</button></form><div class="listhead"><b>Открытые столы</b>'+btn('refresh',icon('redo')+'<span class="sr-only">Обновить список</span>','tiny')+'</div><div id="roomList"><p class="hint">Ищем столы…</p></div>'+(!S.me.registered?btn('login','Войти или зарегистрироваться','link'):''))
 const newRoom=listed=>run(async()=>{await connect('create',{listed});rooms()})
 on('create',()=>newRoom(false));on('public',()=>newRoom(true))
 $('byCode').onsubmit=e=>{e.preventDefault();const raw=$('code').value.trim();const code=(raw.match(/[?&]room=([a-z0-9]+)/i)?.[1]||raw).toUpperCase();if(!/^[A-Z2-9]{10}$/.test(code))return showError('Введите код из 10 символов или ссылку на стол.');joinForm(code)}
 on('login',()=>{pickA=S.me.avatar;pickC=S.me.color;access(false,lobby)})
 const list=async()=>{
  const out=$('roomList')
  if(!out)return
  try{
   await ensure()
   const data=await api('list')
   if(!out.isConnected)return
   out.innerHTML=data.rooms.length?data.rooms.map(r=>'<button class="line" data-code="'+esc(r.code)+'">'+esc(r.host)+'<small>'+r.seats+' / 6</small>'+icon('arrow')+'</button>').join(''):'<p class="hint">Пока нет свободных столов. Можно открыть свой.</p>'
   for(const b of out.querySelectorAll('[data-code]'))b.onclick=()=>joinForm(b.dataset.code)
  }catch(e){out.textContent=e.message}
 }
 on('refresh',list);list()
}
function joinForm(code){
 pickA=S.me.avatar;pickC=S.me.color
 open('invite','Приглашение за стол','<p class="hint">Пентхаус · '+esc(code)+' · Блайнды 25 / 50</p>'+looks()+'<form id="join">'+(S.me.registered?'<p class="identity">'+esc(S.me.name)+'</p>':inputName())+'<button class="gold">Сесть за стол</button></form>'+(!S.me.registered?btn('login','Войти в аккаунт','link'):''))
 bindLooks()
 on('login',()=>access(false,()=>joinForm(code)))
 $('join').onsubmit=e=>{e.preventDefault();run(async()=>{
  const info={avatar:pickA,color:pickC,...(S.me.registered?{}:{name:validName()})}
  if(auth())await profile(info)
  else await sign('guest',info)
  await connect('join',{code});dismiss()
 })}
}
function menu(){
 open('menu','Меню игры','<div class="venue"><b>Пентхаус</b><small>Нью-Йорк · 78 этаж</small></div>'+row('person','profile','Мой персонаж')+row('friends','people',S.room?'Мой стол':'Играть онлайн')+row('rules','chat','Как играть')+row('history','clock','Последние раздачи')+(S.room?row('exit','logout','Покинуть стол'):row('reset','redo','Новая тренировка'))+'<p class="hint">Skyline Poker · Только игровые фишки без покупки, обмена и вывода.</p>')
 on('person',editor);on('friends',rooms);on('exit',leave)
 on('rules',rules)
 on('reset',()=>{dismiss();practice(false);noise('deal')})
 on('history',()=>open('history','Последние раздачи',S.history.length?S.history.map(h=>'<p class="log"><b>№ '+h.hand+'</b> '+esc(h.result)+'</p>').join(''):'<p class="hint">Итог появится, когда завершится первая раздача.</p>'))
}
function rules(){
 open('rules','Техасский холдем','<div class="guide"><p>Соберите лучшую комбинацию из пяти карт или заставьте соперников сбросить карты. У вас две личные карты, на столе появятся пять общих.</p><p><b>Пас</b> — сбросить карты. <b>Чек</b> — передать ход без ставки. <b>Колл</b> — уравнять ставку. <b>Повысить</b> — выбрать новую общую сумму за круг.</p><p>Блайнды 25 и 50 вносятся до раздачи. После первого круга открываются три карты флопа, затем по одной на тёрне и ривере. Фишка D отмечает дилера.</p><p><b>От сильной к слабой</b></p><ol><li>Роял-флеш</li><li>Стрит-флеш</li><li>Каре</li><li>Фулл-хаус</li><li>Флеш</li><li>Стрит</li><li>Тройка</li><li>Две пары</li><li>Пара</li><li>Старшая карта</li></ol><p>Первая тренировка начинается с флопа. В меню можно начать с раздачи карт. За онлайн-столом на ход есть 30 секунд. Затем автоматически выполняется чек или пас. Если фишки закончились, в новой раздаче вы получите 5 000 бесплатно.</p></div>')
}
on('options',menu);on('network',rooms);on('mode',()=>S.room?rooms():rules())
S.update=joinForm
S.change=()=>{
 const key=[S.room?.code,S.room?.serial,S.game?.phase,S.game?.turn,S.game?.hand].join('/')
 if(key!==serial&&pop.className==='raisePanel')pop.hidden=true
 serial=key;drawButtons()
 if(page==='room'&&S.room)members()
 if((page==='room'||page==='leave')&&!S.room)dismiss()
 if(chat.open)messages()
}
const reveal=()=>{$('curtain').hidden=true}
const releaseTimer=setTimeout(reveal,7000)
init().catch(e=>toast(e.message))
import('./three/stage.js').then(async({stage})=>{
 const ui=await stage({where,toast})
 const stop=()=>{
  S.stage=null;useStage(null)
  document.body.classList.remove('spatial','detail','orbit','portraitRoom')
  $('world').hidden=$('cinema').hidden=true
  for(const b of document.querySelectorAll('#badges .badge,#clouds .bubble'))b.removeAttribute('style')
  reveal()
 }
 ui.onFail=stop
 S.stage=ui
 useStage(ui)
 ui.sync(S)
 ui.start()
 if($('model'))ui.showAvatar(pickA,pickC)
}).catch(err=>{
 console.warn('3D:',err)
 toast('Открыли облегчённую версию стола. 3D недоступно в этом браузере.')
}).finally(()=>{clearTimeout(releaseTimer);reveal()})
