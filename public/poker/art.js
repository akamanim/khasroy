import {openHands} from './finale.js'
import {hint} from './hints.js'
export const $=id=>document.getElementById(id)
export const num=n=>Number(n).toLocaleString('ru-RU').replace(/\s/g,' ')
export const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const paths={
bag:'M4.5 7h15l1.6 14H2.9zM8 9V6a4 4 0 0 1 8 0v3',
eye:'M2 12S5.4 5 12 5s10 7 10 7-3.4 7-10 7S2 12 2 12ZM15.4 12a3.4 3.4 0 1 1-6.8 0 3.4 3.4 0 0 1 6.8 0Z',
wallet:'M20 8V6H4a2 2 0 0 1 0-4h13v4M2 4v14a2 2 0 0 0 2 2h16V9h-6a3 3 0 0 0 0 6h6M15 12h.3',
cards:'M6 18 2 5l11-3 1 3M9 7l11 1-1 14-11-1 1-14ZM12 14l2-2 2 2-2 2z',
people:'M15 20v-2.5C15 15 12.7 14 10 14H7c-3 0-5 1.3-5 3.5V20M8.5 3a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6M16 3.6a3.7 3.7 0 0 1 0 7.1M18 14.2c2.2.5 4 1.4 4 4V20',
down:'m6 9 6 6 6-6',close:'M5 5l14 14M5 19 19 5',audio:'M3 9h4l5-5v16l-5-5H3zM16 8a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14',mute:'M3 9h4l5-5v16l-5-5H3zM16 9l6 6m0-6-6 6',
full:'M4 9V4h5M15 4h5v5m0 6v5h-5M4 15v5h5',small:'M4 9h5V4M15 4v5h5m0 6h-5v5M4 15h5v5',
chat:'M6 18H5a2.6 2.6 0 0 1-2.6-2.6V6A2.6 2.6 0 0 1 5 3.4h14A2.6 2.6 0 0 1 21.6 6v9.4A2.6 2.6 0 0 1 19 18h-7l-6 3zM7.5 9h9m-9 4h5',
smile:'M21.6 12a9.6 9.6 0 1 1-19.2 0 9.6 9.6 0 1 1 19.2 0M8 14a4.5 4.5 0 0 0 8 0M8.5 9v.8m7-.8v.8',
gear:'M10 3l.5-1h3l.9 2.1 2 .8 2.3-.8 2.2 2.3-.8 2.2.9 2 2 1v2.6l-2.3.9-.8 2.1.7 2.2-2.2 2.2-2.1-.9-2.1.9-.9 2.1h-3l-.9-2-2-.9-2.2.8-2.2-2.2.8-2.3-.8-2.1-2.2-1v-2.9L3 10l.8-2L3 5.8l2.2-2.2 2.2.9 2-.8ZM15.6 12.5a3.7 3.7 0 1 1-7.4 0 3.7 3.7 0 1 1 7.4 0',
send:'M3 3l19 9-19 9 3-9zM6 12h15',up:'M6 18 18 6M7 6h11v11',check:'m4 12 5 5L20 6',plus:'M4 12h16M12 4v16',minus:'M4 12h16',copy:'M8 8h12v13H8zM15 4V2H3v14h2',logout:'M9 3H3v18h6M9 12h13m-5-5 5 5-5 5',arrow:'M4 12h16m-7-7 7 7-7 7',
link:'M8.5 15.5l7-7M10 7l2-2a5 5 0 0 1 7 7l-2 2M14 17l-2 2a5 5 0 0 1-7-7l2-2',redo:'M4 10a8 8 0 1 1 2 8M3 4v6h6',clock:'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 7v5l3 2',profile:'M8 7a4 4 0 1 0 8 0 4 4 0 1 0-8 0M4 21v-2a6 6 0 0 1 6-5h4a6 6 0 0 1 6 5v2'
}
export const icon=k=>'<svg class="icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[k]+'"/></svg>'
for(const i of document.querySelectorAll('[data-i]'))i.outerHTML=icon(i.dataset.i)
export const colors=['#eac583','#41cead','#639cf9','#cb9cff','#f2667c','#eef2ff']
export const emoji=['👏','😂','😎','🤔','😮','🔥','🤝','😤','👋','🤷','🫶','🤫','🤦','🫡','😘','🫵','🤨','🤞','🙇','🕺','🙌','😩']
export const titles=['Аплодисменты','Смех','Спокойствие','Сомнение','Удивление','Огонь','Уважение','Досада','Привет','Не знаю','Сердце','Тише','Вот это да','Честь','Воздушный поцелуй','Твой ход','Не верю','На удачу','Поклон','Танец','Триумф','Вот досада']
export function portrait(n=0,color=0){
 const a=Number(n)&15,c=colors[color]?color:0
 return '<span class="portrait face'+a+'" style="--cast-x:'+(a%4)*100/3+'%;--cast-y:'+Math.floor(a/4)*100/3+'%;--accent:'+colors[c]+'">'+(c?'<i></i>':'')+'</span>'
}
export function chip(c='red',n=1){
 return '<span class="stack '+c+'">'+Array.from({length:n},(_,i)=>'<i style="--n:'+i+'"></i>').join('')+'</span>'
}
const suits={s:'♠',d:'♦',h:'♥',c:'♣'}
export function face(code){
 const rank=code[0]==='T'?'10':code[0],suit=suits[code[1]],tone='hd'.includes(code[1])?'red':'black'
 return '<span class="card '+tone+'" role="img" aria-label="'+rank+suit+'"><b>'+rank+'<small>'+suit+'</small></b><em>'+suit+'</em><b>'+rank+'<small>'+suit+'</small></b></span>'
}
const back='<span class="card back"><b>♠</b></span>'
function pair(cards){return cards?.length?cards.map(face).join(''):back+back}
export const positions={1:[0],2:[0,3],3:[0,2,4],4:[0,1,3,5],5:[0,1,2,4,5],6:[0,1,2,3,4,5]}
export const stages={preflop:'Префлоп',flop:'Флоп',turn:'Тёрн',river:'Ривер',end:'Итоги'}
let director
export function useStage(stage){director=stage}
let shown=new Map(),stamp='',lastBoard='',lastHero=''
export const where=id=>shown.get(id)
function set(id,html){
 if($(id).dataset.cache!==html){$(id).innerHTML=html;$(id).dataset.cache=html}
}
function markCards(id,mask,offset){
 const cards=$(id).querySelectorAll('.card')
 cards.forEach((el,i)=>el.classList.toggle('inCombination',!!(mask&(1<<(i+offset)))))
}
function showResults(scene,rows,key){
 const tray=$('showdown')
 document.body.classList.toggle('showdown',!!rows.length)
 scene.shown=rows
 tray.hidden=!rows.length
 if(!rows.length){if(tray.dataset.cache)set('showdown','');return}
 // Preserve buttons on repeated polls. A new hand always gets a fresh entrance.
 if(tray.dataset.deal!==key){tray.dataset.deal=key;tray.dataset.cache=''}
 const markup=rows.map((p,i)=>{
  const name=esc(p.id===scene.me.id?'Вы':p.name)
  const caption=name+' · '+esc(p.hand.detail)+(p.win?' · +'+num(p.win):'')
  const cards=p.cards.map(c=>{
   const suit=suits[c[1]],rank=c[0]==='T'?'10':c[0]
   const lit=p.win&&p.hand.core.includes(c)
   return '<i class="'+('dh'.includes(c[1])?'ruby':'ink')+(lit?' lit':'')+'">'+rank+'<em>'+suit+'</em></i>'
  }).join('')
  return '<button type="button" class="openSeat'+(p.win?' paid':'')+'" data-hand="'+i+'" title="'+caption+'" aria-haspopup="dialog" aria-label="Разбор руки · '+caption+'">'+
   '<b>'+(p.win?'♛ ':'')+name+'</b><span>'+cards+'</span><small>'+esc(p.hand.label)+'</small></button>'
 }).join('')
 set('showdown',markup)
}
export function pocket(scene,hero,key){
 const hand=$('hand'),label=$('combo')
 if(scene.key!==key){scene.key=key;scene.peek=false;scene.known=false;scene.analysis=null}
 if(scene.shown?.length){
  scene.peek=false
  scene.analysis=null
  hand.hidden=label.hidden=true
  hand.replaceChildren()
  lastHero=''
  markCards('board',scene.shown.reduce((v,p)=>p.win?v|p.hand.marks:v,0),0)
  return
 }
 if(!hero||hero.cards.length!==2){
  hand.hidden=true;hand.replaceChildren();lastHero=''
  scene.analysis=null
  markCards('board',0,0)
  label.classList.remove('made','known')
  label.textContent=scene.game?'Наблюдение':'';label.hidden=!scene.game;label.disabled=true
  return
 }
 const g=scene.game
 const visible=scene.peek,cache=key+(visible?hero.cards.join(''):'back')
 hand.hidden=false
 if(cache!==lastHero){
  hand.innerHTML=visible?pair(hero.cards):pair([])+'<span class="peekLens">'+icon('eye')+'</span>'
  hand.setAttribute('aria-pressed',String(visible))
  hand.setAttribute('aria-label',visible?'Скрыть карты':'Посмотреть карты')
  lastHero=cache
 }
 hand.classList.toggle('folded',!!hero.folded)
 const h=hero.folded?null:hint(hero.cards,g.board)
 scene.analysis=h
 markCards('hand',h?.marks||0,5)
 markCards('board',h?.marks||0,0)
 const detail=hero.folded?'Пас':visible?h.detail:h.label
 label.hidden=false;label.disabled=false
 const txt=esc(detail)+(h&&!hero.folded?icon('arrow'):'')
 if(label.dataset.text!==txt||label.textContent.trim()!==detail){
  label.dataset.text=txt;label.innerHTML=txt
  if(h&&h.category&&!hero.folded&&!matchMedia('(prefers-reduced-motion:reduce)').matches)
   label.animate([{opacity:.5,scale:'.94'},{opacity:1,scale:'1.06'},{scale:'1'}],{duration:460})
 }
 label.classList.toggle('known',!!h&&!hero.folded)
 label.classList.toggle('made',!!h?.category&&!hero.folded)
}
export function paint(scene){
 const {me,room,game:g}=scene
 const playing=g!=null,handDone=g?.phase==='end'
 const people=playing?g.players:room.members
 const start=Math.max(0,people.findIndex(p=>p.id===me.id))
 const folk=[...people.slice(start),...people.slice(0,start)]
 const hero=people.find(p=>p.id===me.id)
 const places=hero||folk.length===6?positions[folk.length]:positions[folk.length+1].slice(1)
 const key=(room?.code||scene.practiceId)+'-'+(g?.hand||0)
 const rows=openHands(g)
 showResults(scene,rows,key)
 let portraits='',badges='',tokens=''
 shown.clear()
 if(!hero&&room&&people.length<6)shown.set(me.id,0)
 for(const [i,p] of folk.entries()){
  const pos=places[i],mine=p.id===me.id,idx=people.indexOf(p)
  const active=g?.turn===idx,won=p.win>0,accent=colors[p.color]||colors[0]
  shown.set(p.id,pos)
  const cl='pos p'+pos+(p.folded?' folded':'')+(active?' active':'')+(won?' won':'')
  if(pos!==0)portraits+='<div class="person '+cl+'"><div class="model">'+portrait(p.avatar,p.color)+'</div></div>'
  const status=won? '+'+num(p.win):p.folded?'Пас':p.allIn?'Олл-ин':p.last
  const plaque='<span class="tagName">'+(mine?'Вы':esc(p.name))+(room&&p.bot?'<small>БОТ</small>':'')+'</span><span class="money"><span class="token"></span>'+num(p.stack)+'</span>'
  badges+='<div class="badge '+cl+'" style="--accent:'+accent+'">'+
    (playing&&pos!==0&&!p.folded?'<div class="pocket'+(rows.length?' reveal':'')+'">'+pair(rows.length?p.cards:[])+'</div>':'')+
    '<div class="nameplate">'+(pos===0?'<span class="heroFace">'+portrait(p.avatar,p.color)+'</span>':'')+
    '<span class="who">'+plaque+'</span>'+(active?'<div class="timebar"></div>':'')+'</div>'+
    (idx===g?.dealer?'<span class="dealer" title="Позиция баттона">D</span>':'')+
    (status?'<div class="last">'+esc(status)+'</div>':'')+
    '</div>'
  if(p.bet&&!handDone)tokens+='<div class="wager w'+pos+'">'+chip(p.bet>=100?'blue':'red',Math.min(5,Math.ceil(p.bet/40)))+'<b>'+num(p.bet)+'</b></div>'
 }
 set('people',portraits)
 set('badges',badges)
 set('betTokens',tokens)
 $('lobby').hidden=playing
 $('center').hidden=!playing
 if(playing){
  const many=g.pot>200
  set('pot','<span class="pile">'+chip('blue',many?4:2)+chip('red',many?6:3)+chip('golden',3)+'</span><span class="bank">Банк <strong>'+num(g.pot)+'</strong></span>')
  const b=g.board.join(',')
  if(stamp!==key||b!==lastBoard){
    const prev=stamp!==key?0:lastBoard?lastBoard.split(',').length:0
    $('board').innerHTML=Array.from({length:5},(_,i)=>'<span class="slot '+(i>=prev&&i<g.board.length?'arrive':'')+'" style="--wait:'+Math.max(0,i-prev)*85+'ms">'+(g.board[i]?face(g.board[i]):'')+'</span>').join('')
    lastBoard=b
  }
  pocket(scene,hero,key)
  $('handInfo').innerHTML='Раздача №'+g.hand+'<b>'+stages[g.phase]+'</b>'
 }else{
  pocket(scene,null,key)
  $('handInfo').textContent='Лобби'
 }
 stamp=key
 set('userPic',portrait(me.avatar,me.color))
 $('userName').textContent=me.name
 $('networkLabel').textContent=room?'Стол · '+room.members.length+'/6':'Лобби'
 $('stakes').textContent=(room?.sb??25)+' / '+(room?.bb??50)
 $('cash').textContent=num(me.balance??50000)
 $('modename').textContent=room?'Онлайн':'Тренировка'
 $('mode').classList.toggle('online',!!room)
 $('skyline').classList.toggle('mine',!!g?.legal)
 director?.sync(scene)
}
export function bubble(message){
 director?.reaction(message)
 const pos=where(message.sender)
 if(pos==null)return
 const box=document.createElement('div')
 const reaction=message.reaction>=0
 box.className='pos p'+pos+' bubble'+(reaction?' react':'')
 const chars=Array.from(message.text||'')
 const limit=matchMedia('(orientation:portrait)').matches?35:54
 box.textContent=reaction?emoji[message.reaction]:chars.length<=limit?message.text:chars.slice(0,limit-1).join('')+'…'
 $('clouds').querySelector('.p'+pos)?.remove()
 $('clouds').append(box)
 const actor=document.querySelector('.person.p'+pos+' .model')||document.querySelector('.heroFace')
 if(reaction&&actor&&!matchMedia('(prefers-reduced-motion:reduce)').matches){
  const shake=[2,3,7].includes(message.reaction)
  actor.animate(shake?[{rotate:'0deg'},{rotate:'-5deg'},{rotate:'5deg'},{rotate:'0deg'}]:[{translate:'0'},{translate:'0 -6%'},{translate:'0'}],{duration:400,iterations:2})
 }
 setTimeout(()=>box.remove(),reaction?3400:6400)
}
