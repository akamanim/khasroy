import {catalog} from './catalog.js'

const slots={head:'На голове',back:'За спиной',table:'На столе',chest:'На груди'}
const filters={all:'Все',wear:'Образ',table:'На стол',owned:'Мои'}
const names={doppa:'Бархат с золотой вышивкой',rifle:'Графит и чёрная гравировка',pistol:'Золото с чёрной гравировкой',rose:'Бутон в петлице',fedora:'Фетр с бронзовой лентой',beads:'Бирюза с золотой кистью',sword:'Восточная сабля в ножнах',star:'Золотой знак отличия',coins:'Талисман на удачу',pack:'Кожа с золотыми пряжками',ruby:'Красный камень в оправе',crown:'Золото и драгоценные камни'}
const find=id=>catalog.find(p=>p.id===id)
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))
const fmt=n=>Number(n).toLocaleString('ru-RU')
const coin='<i aria-hidden="true" class="kb-coin"></i>'
const price=n=>'<span class="kb-money">'+coin+fmt(n)+'</span>'
const wallet=u=>u.unlimited?'<span class="kb-money" aria-label="Безлимитный баланс">'+coin+'<b>∞</b></span>':price(u.coins)
const glyph=path=>'<svg viewBox="0 0 24 24" aria-hidden="true"><path d="'+path+'"/></svg>'
const eye=reveal=>glyph('M2 12Q12 -3 22 12Q12 27 2 12M15 12A3 3 0 1 1 9 12A3 3 0 1 1 15 12'+(reveal?'':'M3 3 21 21'))
const check=glyph('M4 12 9 17 20 6')

// Small original illustrations shared by the shop, inventory and detail page.
const gold='url(#kb-gold)',metal='url(#kb-metal)',wood='url(#kb-wood)',ink='url(#kb-ink)',gem='url(#kb-gem)'
function gradient(id,list){
 return '<linearGradient id="kb-'+id+'" x2="28%" y2="100%">'+list.map((color,i)=>'<stop offset="'+(i/(list.length-1))+'" stop-color="#'+color+'"/>').join('')+'</linearGradient>'
}
const paints='<svg class="kb-defs" width="0" height="0" aria-hidden="true"><defs>'+
 gradient('gold',['fff3ba','f5b857','fff2a2','c07721','fbd774'])+
 gradient('wood',['f39952','a85330','6e301e','cc783a'])+
 gradient('metal',['b0bdcc','57667c','1d2439','4d556b'])+
 gradient('ink',['565369','2b263b','181726','0e0e1a'])+
 gradient('gem',['a5f8e1','29c0ad','117a76','093e50'])+'</defs></svg>'
function artwork(id){
 const repeat=(n,f)=>Array.from({length:n},(_,i)=>f(i)).join('')
 const dot=(x,y,r,c=gold)=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+c+'"/>'
 const star=(x,y,r,c=gold,points=5)=>'<polygon points="'+repeat(points*2,i=>{
   const a=i*Math.PI/points,m=i%2?r*.48:r
   return (x+m*Math.sin(a)).toFixed(2)+','+(y-m*Math.cos(a)).toFixed(2)+' '
 })+'" fill="'+c+'"/>'
 const seal=(x,y,r)=>star(x,y,r,'#090b13',8)+star(x,y,r*.51,gold,4)+dot(x,y,r*.29,gem)
 const frieze=(x,y,n,d)=>repeat(n,i=>`<g transform="translate(${x+i*d} ${y}) scale(${d/10})">
  <path d="M-5 0L0-4.3L5 0L0 4.3Z" fill="#090b13"/>
  <path d="M-3 0L0-2.4L3 0L0 2.4Z" fill="#f5b857"/>${dot(0,0,1.2,'#090b13')}</g>`)
 let art=''
 switch(id){
 case 'doppa':
   art=`<path fill="${ink}" stroke="#a78250" d="M26 42Q64 8 102 42L109 73Q64 90 19 73Z"/>
   <path fill="#151722" stroke="#f0c376" d="M24 44Q64 56 104 44L109 70Q64 87 19 70Z"/>
   <path d="M26 48Q64 60 103 48M22 66Q64 81 106 66M63 28 45 43M64 28 82 43" stroke="#c58d4c" fill="none"/>
   ${repeat(7,i=>star(29+11.6*i,63-(i-3)**2*.57,6.4,gold,6))}
   ${star(64,37,9,gold,8)}${dot(64,37,2.9,gem)}`
   break
 case 'rifle':
   art=`<g transform="rotate(-26 64 48) translate(5 42)">
   <path d="M0-5H20L31-3V4H25L6 13H0Z" fill="${metal}" stroke="#75849b"/>
   <path d="M3-4H19L31-2V2L22 3L5 11Z" fill="${gold}"/>
   <path d="M5-3H17L25 0L13 3L6 8ZM0-5H2V13H0Z" fill="#11101d"/>
   <path d="M6 0L14-2.6L22 0L14 2.6Z" fill="${wood}"/>
   <path d="M9 0H16M3-5V12" stroke="#ffe597"/>
   <path d="M39 4L49 5L42 21L34 20Z" fill="${ink}" stroke="#fbc865"/>
   <path d="M41 8H45L40 17H37Z" fill="${wood}"/>
   <path d="M46 13H55L57 5" stroke="#ce944a" fill="none" stroke-width="2"/>
   <path d="M57 4H69Q70 19 81 26L72 33Q59 25 57 4Z" fill="${metal}" stroke="#8493a6"/>
   <path d="M60 7Q61 20 71 29M64 7Q65 19 75 26" fill="none" stroke="#11131f" stroke-width="2"/>
   <path d="M70 31L80 24L82 27L72 34Z" fill="${gold}"/>
   <path d="M86-6H101V-3H112V-4H120V2H86ZM100-3L106-10H109V-2Z" fill="${metal}" stroke="#738398"/>
   <path d="M30-5L36-9H69L74-6H92V4H70L66 6H31Z" fill="${ink}" stroke="#899ab0"/>
   <path d="M31-5H70V5H31Z" fill="${gold}"/>
   ${seal(41,0,4.6)}${frieze(48,0,4,5.5)}
   <path d="M72-5H90V4H72Z" fill="${wood}"/>
   <path d="M74-4V2M78-4V2M82-4V2M86-4V2" stroke="#10121a" stroke-width="2"/>
   <path d="M31-6V5M70-6V5M91-6V5M99-4V2M103-4V2M113-4V2M119-4V2M106-10H109" stroke="#e3ac50" stroke-width="2"/>
   <path d="M36-8H67" stroke="#ced5e4" stroke-dasharray="2 2.5"/></g>`
   break
 case 'pistol':
   art=`<g transform="rotate(-16 64 48) translate(22 39)">
   <path d="M26 16H64L56 2M54 3Q55 9 50 11" stroke="#d09d4b" stroke-width="3" fill="none"/>
   <path d="M1-8H39L28 17L24 40H-2L6 11V3L1 2Z" fill="${metal}" stroke="#687893"/>
   <path d="M9 4H31L21 37H1Z" fill="${ink}" stroke="#eab653" stroke-width="2"/>
   <path d="M6 33L12 8M11 33L17 8M16 33L22 8" stroke="#394054" stroke-width="2"/>
   <path d="M15 9L24 21L15 33L7 21Z" fill="${gold}"/>${seal(15,21,7.4)}
   <path d="M-3 38H25V43H-3ZM3-13H85V-1L75 3H33L27 7L5 4ZM5-24H13V-19H5ZM78-24H84V-20H78Z" fill="${metal}" stroke="#8b95aa"/>
   <path d="M-3 39H25M37 1H80" stroke="#eebb62" stroke-width="2"/>
   <path d="M0-20H89V-2H0Z" fill="${ink}" stroke="#8894a2"/>
   <path d="M1-19H88V-5H1Z" fill="${gold}"/>
   <path d="M3-18H86" stroke="#fff1c6"/>
   <path d="M5-7L8-17M9-7L12-17M13-7L16-17M17-7L20-17M21-7L24-17M86-18V-6M2-6H86" stroke="#0e0e18" stroke-width="2"/>
   ${seal(32,-12,6)}${frieze(43,-12,5,9)}</g>`
   break
 case 'rose':
   art=`<path d="M54 86Q68 65 66 39M55 85 65 89" fill="none" stroke="#e2a657" stroke-width="4"/>
   <path d="M62 74Q34 76 27 53Q55 56 62 74M63 70Q99 70 99 49Q74 46 63 70" fill="${gem}"/>
   <path d="M50 24Q62 8 79 21Q104 23 89 47Q71 70 48 53Q23 35 50 24" fill="#b1173c" stroke="#ff7461" stroke-width="1.6"/>
   <path d="M39 32Q40 21 62 26Q80 16 89 25Q58 40 61 52Q46 36 39 32" fill="#ff6658"/>
   <path d="M69 50Q73 29 92 29Q72 40 86 44M47 27Q75 48 61 56Q73 37 47 27" fill="#7e113a"/>
   <path d="M48 30Q65 41 74 25Q55 21 58 29Q59 32 67 28" fill="#d71f3b" stroke="#ff9779" stroke-width="2"/>${dot(55,85,4)}`
   break
 case 'fedora':
   art=`<g transform="rotate(-10 64 48)">
   <ellipse cx="64" cy="64" rx="52" ry="14" fill="${wood}" stroke="#de9755"/>
   <path d="M30 60 39 24Q45 15 63 23Q83 17 90 25L99 61Q62 75 30 60" fill="#512a28" stroke="#c9834b"/>
   <path d="M40 25Q62 36 89 25 67 43 40 25" fill="#27141a"/>
   <path d="M33 46Q66 59 96 46L99 58Q68 71 31 58Z" fill="${gold}"/>
   <path d="M82 53Q74 24 104 14Q103 38 82 53" fill="${gem}"/>
   <path d="M82 56 99 23" stroke="#b3ead9"/>${dot(82,55,4)}</g>`
   break
 case 'beads':
   art=`<g transform="rotate(-24 64 48)">${repeat(24,i=>{
    const a=i*Math.PI/12,x=63+38*Math.sin(a),y=41+24*Math.cos(a)
    return dot(x,y,4.4,i%6===0?gold:gem)+dot(x-1.4,y-1,.82,'#eaffeb')
   })}
   <path d="M63 65 55 88H71Z" fill="${gold}"/>${dot(63,71,5)}${dot(63,65,3.2)}</g>`
   break
 case 'sword':
   art=`<g transform="rotate(-31 64 47)"><path d="M11 32Q47 55 94 42L96 54Q41 68 11 32" fill="${metal}" stroke="#cbd6e0" stroke-width="1.6"/>
   <path d="M94 29 99 61M92 47 115 42 118 34M73 45 75 57M67 47 69 58M24 40 20 42" fill="none" stroke="${gold}" stroke-width="5" stroke-linecap="round"/>
   ${dot(94,47,7)}${dot(94,47,4,gem)}${dot(118,34,4)}${dot(118,34,2,gem)}</g>`
   break
 case 'star':
   art=repeat(16,i=>`<path transform="rotate(${i*22.5} 64 48)" d="M60 43 64 14 68 43Z" fill="${gold}"/>`)+dot(64,48,25,ink)+star(64,48,40)+star(64,48,28,'#d3822c')+star(64,48,22)+dot(64,48,8,gem)+dot(62,45,2,'#caefdf')
   break
 case 'coins':
   for(const [x,height] of [[79,9],[43,5]]){
    art+=repeat(height,i=>`<ellipse cx="${x}" cy="${72-i*6}" rx="24" ry="9" fill="${gold}" stroke="#a66729"/>`)+
     `<ellipse cx="${x}" cy="${78-height*6}" rx="19" ry="7" fill="#af6327" stroke="#fdf0bc"/><g transform="translate(${x} ${78-height*6}) scale(1 .48)">${star(0,0,13,gold,8)}</g>`
   }
   break
 case 'pack':
   art=`<path d="M54 26V19A10 10 0 0 1 74 19V26" stroke="#b0683d" stroke-width="6" fill="none"/>
   <rect x="23" y="41" width="82" height="33" rx="9" fill="#783b2a" stroke="#cd895e"/>
   <rect x="33" y="20" width="62" height="61" rx="11" fill="${wood}" stroke="#e79759"/>
   <rect x="40" y="53" width="48" height="21" rx="5" fill="#6c2e23" stroke="#c27345"/>
   <path d="M33 43V31Q33 21 43 20H85Q95 21 95 31V43Q63 54 33 43" fill="${wood}" stroke="#e69851"/>
   ${[45,77].map(x=>`<rect x="${x}" y="20" width="6" height="43" rx="3" fill="#582b21"/><rect x="${x-2}" y="43" width="10" height="10" rx="2" fill="none" stroke="#ffd47e" stroke-width="3"/>`).join('')}
   ${star(64,36,8,gold,8)}`
   break
 case 'ruby':
   art=star(64,48,40,gold,12)+dot(64,48,28,ink)+repeat(10,i=>dot(64+30*Math.sin(i*Math.PI/5),48+30*Math.cos(i*Math.PI/5),3.2,'#ffe3be'))+
    `<path d="M64 20 87 37 82 62 64 75 46 62 41 37Z" fill="#8c123a" stroke="#ffda85" stroke-width="3"/>
    <path d="M64 20 68 35 49 44 41 37Z" fill="#ff9a8b"/><path d="M41 37 49 44 66 73 46 62M66 73 72 59 87 37 82 62" fill="#ef3c48"/>
    <path d="M49 44 68 35 80 41 72 59 56 59Z" fill="#c51e46"/>${star(51,36,9,'#fffbeb',4)}`
   break
 case 'crown':
   art=`<path d="M22 30 48 47 64 20 80 47 106 30 94 71Q64 79 34 71Z" fill="${gold}" stroke="#ffd589" stroke-width="2"/>
   <path d="M34 61Q64 68 94 61L93 70Q64 76 35 70Z" fill="#993449"/>
   ${dot(22,28,5)}${dot(64,18,5)}${dot(106,28,5)}
   ${star(64,48,13,gem,4)}${dot(40,50,4,gem)}${dot(88,50,4,gem)}
   ${repeat(7,i=>dot(40+8*i,68-(i-3)**2*.29,2.1))}`
 }
 return '<svg class="kb-art" viewBox="0 0 128 96" aria-hidden="true">'+art+'</svg>'
}

const btn=(op,text,css='')=>'<button type="button" class="'+css+'" data-kb="'+op+'">'+text+'</button>'
const owned=(u,id)=>!!u?.owned?.includes(id)
const equipped=(u,id)=>!!u?.gear?.includes(id)
const itemArt=p=>'<span class="kb-shot kb-slot-'+p.slot+'">'+artwork(p.id)+'</span>'
const reward='За победу в онлайн-матче — 5 000 монет.'
function loginPage(register){
 return `<div class="kb-tabs">${['Вход','Регистрация'].map((v,i)=>'<button type="button" data-kb="'+(i?'signup':'signin')+'" aria-pressed="'+(i===Number(register))+'">'+v+'</button>').join('')}</div>
 <form class="kb-form" method="post">
  <label>Логин<input name="login" required autocomplete="username" autocapitalize="none" autocorrect="off" spellcheck="false" placeholder="Имя в игре" pattern="[a-zA-Z0-9_]{3,24}" minlength="3" maxlength="24"></label>
  ${register?'<small>От 3 до 24 символов. Латинские буквы, цифры и&nbsp;_</small>':''}
  <label for="kb-password">Пароль</label>
  <div class="kb-password"><input id="kb-password" name="password" type="password" required minlength="8" maxlength="96" placeholder="${register?'От 8 символов':'Введи пароль'}" autocomplete="${register?'new-password':'current-password'}">
  <button type="button" data-kb="eye" aria-label="Показать пароль" aria-pressed="false">
   ${eye(false)}
  </button></div>
  <button type="submit" class="prime">${register?'Создать аккаунт':'Войти'}</button>
 </form>
 <div class="kb-gift">${price(50000)} <span>на старте при регистрации</span></div>`
}
function accountPage(u){
 const worn=u.gear.map(find).filter(Boolean)
 return `<div class="kb-wallet">
  <div class="kb-login"><img src="/kort/mark.svg" alt="">${escape(u.login)}</div>
  <small>Игровой баланс</small>
  ${wallet(u)}
  <small>${u.unlimited?'Безлимитные монеты':reward}</small>
 </div>
 <h3 class="kb-label">На персонаже и столе</h3>
 ${worn.length?'<div class="kb-worn">'+worn.map(p=>'<button type="button" aria-label="'+p.name+'" data-item="'+p.id+'">'+itemArt(p)+'</button>').join('')+'</div>':'<p>Выбери, что взять за стол.</p>'}
 ${btn('shop','Магазин аксессуаров','prime')}${btn('logout','Выйти из аккаунта','kb-signout')}`
}
function shopPage(u,filter){
 const products=catalog.filter(p=>filter==='all'||(filter==='owned'?owned(u,p.id):filter==='wear'?p.slot!=='table':p.slot==='table'))
 const tabs=Object.entries(filters).map(([id,title])=>'<button type="button" data-filter="'+id+'" aria-pressed="'+(filter===id)+'">'+title+'</button>').join('')
 const items=products.map(p=>{
   const status=equipped(u,p.id)?'<span class="kb-equipped">'+check+'Выбрано</span>':owned(u,p.id)?'<span class="kb-owned">Куплено</span>':price(p.price)
   return '<button type="button" data-item="'+p.id+'" class="kb-item'+(equipped(u,p.id)?' is-active':'')+'">'+
    itemArt(p)+'<strong>'+p.name+'</strong>'+status+'</button>'
 }).join('')
 let empty='<p>Здесь будут твои покупки.</p>'+btn('all','К аксессуарам','prime')
 if(!u)empty='<p>Войди в аккаунт, чтобы видеть свои покупки.</p>'+btn('account','Войти','prime')
 return '<div class="kb-tabs">'+tabs+'</div>'+(items?'<div class="kb-grid">'+items+'</div>':'<div class="kb-empty">'+empty+'</div>')
}
function detailsPage(p,u){
 const active=equipped(u,p.id),mine=owned(u,p.id)
 const short=u&&!mine&&!u.unlimited&&p.price>u.coins
 const wear=p.slot==='table'?'Поставить на стол':'Надеть'
 const task=mine?(active?(p.slot==='table'?'Убрать со стола':'Снять'):wear):'Купить за '+price(p.price)
 const other=catalog.find(x=>x.slot===p.slot&&x.id!==p.id&&equipped(u,x.id))
 let hint=other?'Заменит «'+other.name+'». '+(mine?'':'Предыдущий аксессуар останется у тебя.'):''
 let action=btn(mine?'equip':'buy',task,'prime')
 if(!u){
  hint='При регистрации получишь 50 000 игровых монет.'
  action=btn('account','Войти для покупки','prime')
 }else if(short){
  action='<p class="kb-low">Не хватает '+price(p.price-u.coins)+'</p>'+btn('shop','В магазин','sec')
  hint=reward
 }else if(!mine&&!other)hint='После покупки аксессуар появится в игре.'
 return '<div class="kb-detail">'+itemArt(p)+
  '<h2>'+p.name+'</h2><p>'+names[p.id]+' · '+slots[p.slot].toLowerCase()+'</p>'+
  (!u||short?price(p.price):'')+(hint?'<p class="kb-hint">'+hint+'</p>':'')+action+'</div>'
}

// The caller supplies the authenticated transport. Only authoritative responses
// change the balance, purchases and equipment, including for unlimited users.
export function boutique({request,changed,toast}){
 const modal=document.createElement('dialog')
 modal.className='kb-dialog'
 modal.setAttribute('aria-labelledby','kb-title')
 document.body.append(modal)
 let user=null,screen='account',filter='all',item=null,source='shop',backTo='',scroll=0,busy=false,serial=0
 const get=()=>user
 const save=next=>{user=next??null;changed(user)}
 function close(){
   modal.close()
   modal.replaceChildren()
 }
 function open(which){
   filter='all';item=null;backTo='';source='shop';scroll=0
   render(which==='shop'?'shop':'account')
   if(!modal.open)modal.showModal()
 }
 function render(next=screen,keep=false){
   const preserve=modal.querySelector('.kb-body')?.scrollTop||0
   screen=next
   const shop=screen==='shop',detail=screen==='detail',register=screen==='signup'
   const title=shop?'Аксессуары':detail?'Аксессуар':user?'Мой аккаунт':'Аккаунт'
   const body=shop?shopPage(user,filter):detail?detailsPage(item,user):user?accountPage(user):loginPage(register)
   const prev=detail||backTo?'<button type="button" data-kb="back" aria-label="Назад">'+glyph('M15 5 8 12 15 19')+'</button>':''
   const money=shop||(detail&&user)?btn('account',user?wallet(user):'Войти','kb-balance'):''
   modal.classList.toggle('kb-wide',shop)
   modal.innerHTML=paints+'<div class="kb-head">'+prev+'<h2 id="kb-title">'+title+'</h2>'+money+
    '<button type="button" data-kb="close" aria-label="Закрыть">'+glyph('M5 5 19 19M5 19 19 5')+'</button></div>'+
    '<div class="kb-body">'+body+'</div><div class="kb-notice" role="status" hidden></div>'
   modal.querySelector('.kb-body').scrollTop=keep?preserve:0
   pending(busy)
 }
 function pending(value){
   busy=value
   modal.setAttribute('aria-busy',String(value))
   for(const el of modal.querySelectorAll('button:not([data-kb="close"]),input'))el.disabled=value
 }
 function notice(message,temporary=false){
   if(!modal.open)return
   const field=modal.querySelector('.kb-notice')
   field.textContent=message
   field.hidden=false
   if(temporary)setTimeout(()=>field.hidden=true,2400)
 }
 function back(){
   const prev=backTo||(screen==='detail'?source:'')
   backTo=''
   if(!prev){close();return}
   render(prev)
   if(prev==='shop')modal.querySelector('.kb-body').scrollTop=scroll
 }
 async function restore(){
   if(busy)return user
   const id=++serial
   try{
     const result=await request({op:'me'})
     if(id===serial){
       const hadUser=!!user
       save(result.account)
       if(modal.open&&(hadUser||user||screen==='shop'||screen==='detail'))render(screen,true)
     }
   }catch(e){
     if(id===serial&&e.status===401){save(null);if(modal.open)render()}
   }
   return user
 }
 async function send(data){
   if(busy)return
   const oldScreen=screen,oldItem=item
   ++serial
   pending(true)
   const field=modal.querySelector('.kb-notice')
   if(field)field.hidden=true
   try{
     const {account}=await request(data)
     save(account)
     if(!modal.open)return
     if(screen!==oldScreen||item!==oldItem){render(screen,true);return}
     if(data.op==='logout'){close();toast('Ты вышел из аккаунта');return}
     if(data.op==='buy'||data.op==='equip'){
       const enabled=equipped(user,item.id)
       back()
       notice(data.op==='buy'?'«'+oldItem.name+'» теперь в игре':enabled?'Аксессуар выбран':'Аксессуар снят',true)
       return
     }
     if(backTo)back()
     else render('account')
   }catch(e){
     if(e.status===401&&user){save(null);if(modal.open)render()}
     if(modal.open)notice(e.message||'Не удалось обновить аккаунт')
   }finally{pending(false)}
 }
 modal.addEventListener('click',e=>{
   if(e.target===modal){
     const r=modal.getBoundingClientRect()
     if(e.clientX<r.left||e.clientY<r.top||e.clientX>r.right||e.clientY>r.bottom)close()
     return
   }
   const b=e.target.closest('button')
   if(!b)return
   const op=b.dataset.kb
   if(op==='close'){close();return}
   if(busy)return
   if(b.dataset.filter){filter=b.dataset.filter;render('shop');return}
   if(b.dataset.item){
     source=screen;backTo=''
     if(screen==='shop')scroll=modal.querySelector('.kb-body').scrollTop
     item=find(b.dataset.item);render('detail');return
   }
   if(op==='back')back()
   if(op==='signup'||op==='signin')render(op==='signup'?'signup':'account')
   if(op==='account'){
     if(screen==='shop')scroll=modal.querySelector('.kb-body').scrollTop
     backTo=screen;render('account')
   }
   if(op==='shop'||op==='all'){
     if(op==='all'||screen!=='detail')filter='all'
     backTo='';render('shop')
     if(op!=='all')modal.querySelector('.kb-body').scrollTop=scroll
   }
   if(op==='eye'){
     const f=modal.querySelector('#kb-password')
     const reveal=f.type==='password'
     f.type=reveal?'text':'password'
     b.innerHTML=eye(reveal)
     b.setAttribute('aria-label',reveal?'Скрыть пароль':'Показать пароль')
     b.setAttribute('aria-pressed',String(reveal))
   }
   if(op==='logout')send({op})
   if(op==='buy'||op==='equip')send({op,item:item.id})
 })
 modal.addEventListener('cancel',e=>{e.preventDefault();if(busy)close();else back()})
 modal.addEventListener('invalid',e=>{
   const f=e.target
   f.setCustomValidity(f.name==='login'?'Логин от 3 до 24 символов. Только латинские буквы, цифры и _':'Пароль от 8 до 96 символов')
 },true)
 modal.addEventListener('input',e=>e.target.setCustomValidity(''))
 modal.addEventListener('submit',e=>{
   e.preventDefault()
   const {login,password}=e.target.elements
   send({op:screen==='signup'?'register':'login',login:login.value.trim(),password:password.value})
 })
 return {open,get,restore}
}

