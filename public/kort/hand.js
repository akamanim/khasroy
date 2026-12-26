import { rows } from './rules.js?v=kort-26c'

// One deck for the 3D table, miniature previews and the hand. Design units 250 × 350.
const faceCache=new Map()
const ink='#101824', carmine='#bd1933', brass='#c29143', deep='#0c2d36'
const suitPath={
 S:'M50 1C38 19 5 36 5 59C5 81 29 89 46 71Q45 88 28 98H72Q55 88 54 71C71 89 95 81 95 59C95 36 62 19 50 1Z',
 H:'M50 97C40 80 2 56 2 32C2 2 36 -5 50 20C64 -5 98 2 98 32C98 56 60 80 50 97Z',
 C:'M50 2C26 2 18 27 34 42C5 30 -9 63 10 78Q27 92 46 72Q45 90 29 98H71Q55 90 54 72C70 91 95 83 98 65C101 49 83 32 66 42C82 27 74 2 50 2Z',
 D:'M50 0Q69 30 91 50Q69 70 50 100Q31 70 9 50Q31 30 50 0Z'
}
const tint=s=>'HD'.includes(s)?carmine:ink
const glyph=r=>r==='T'?'10':r
function mark(c,s,x,y,w,paint=tint(s),invert=false){
 c.save()
 c.translate(x,y)
 c.scale(w/100,(invert?-1:1)*w/100)
 c.translate(-50,-50)
 c.fillStyle=paint
 c.fill(new Path2D(suitPath[s]))
 c.restore()
}
function box(c,x,y,w,h,r,paint,line=0){
 c.beginPath()
 c.roundRect(x,y,w,h,r)
 if(line){c.strokeStyle=paint;c.lineWidth=line;c.stroke()}
 else{c.fillStyle=paint;c.fill()}
}
function star(c,x,y,r,n,ratio,paint,width=0){
 c.beginPath()
 for(let j=0;j<n*2;j++){
  const a=j*Math.PI/n,f=r*(j%2?ratio:1)
  c.lineTo(x+f*Math.sin(a),y-f*Math.cos(a))
 }
 c.closePath()
 if(width){c.lineWidth=width;c.strokeStyle=paint;c.stroke()}
 else{c.fillStyle=paint;c.fill()}
}
function medallion(c,x,y,m){
 c.save()
 c.translate(x,y)
 c.scale(m,m)
 star(c,0,0,96,8,.71,deep)
 for(let k=0;k<8;k++){
  c.rotate(Math.PI*.25)
  c.fillStyle='#2b716b'
  c.fill(new Path2D('M0 -88 L19 -55 L0 -29 L-19 -55 Z'))
  c.fillStyle='#fbd48f'
  c.fill(new Path2D('M0 -81 L6 -60 L0 -50 L-6 -60 Z'))
 }
 for(const [r,w] of [[96,3],[89,1.5],[58,2],[41,2]])star(c,0,0,r,8,.71,'#eac17d',w)
 star(c,0,0,30,8,.59,'#f7d592')
 star(c,0,0,14,8,.59,'#9f5329')
 c.restore()
}
function back(c){
 box(c,7,7,236,336,9,'#18434c')
 c.save()
 c.beginPath();c.rect(12,12,226,326);c.clip()
 for(let row=-4;row<=4;row++)for(let i=-3;i<=3;i++){
  const x=125+i*50+(row%2)*25,y=175+row*42
  star(c,x,y,25,8,.55,'#568681',1.2)
  star(c,x,y,11,8,.44,'#6da396')
 }
 c.restore()
 box(c,13,13,224,324,7,brass,3)
 box(c,21,21,208,308,6,'#d4ae67',1.4)
 for(const x of [38,212])for(const y of [38,312])medallion(c,x,y,.24)
 medallion(c,125,74,.43);medallion(c,125,276,.43);medallion(c,125,175,1.04)
}

// The three court portraits are paired and rotated so each player sees a crown.
function court(c,r,s){
 const king=r==='K',queen=r==='Q',dark=tint(s)===ink
 const coat=dark?'#173746':'#9f2536',trim='#ffe7a1',hair=king?'#594039':'#231e23'
 const path=(d,color)=>{c.fillStyle=color;c.fill(new Path2D(d))}
 c.save()
 c.translate(125,175)
 box(c,-60,-118,120,236,6,coat)
 for(let n=0;n<2;n++){
  c.save()
  c.beginPath();c.rect(-59,-117,118,117);c.clip()
  path('M-62 -118H62V0H-62Z','#f3d795')
  star(c,0,-60,69,16,.67,brass)
  path('M-54 -1Q-52 -36 -19 -37L-28 -68Q-21 -108 14 -90Q38 -85 34 -42L38 -6Z',hair)
  path('M-23 -70L14 -90L26 -65L23 -41L9 -28L13 -9L-22 -16L-17 -43L-30 -48L-22 -58Z','#eeb281')
  path('M-14 -64L9 -65L-4 -60Z M-20 -63L-14 -65L-24 -67Z M-15 -55L-17 -49L-23 -49Z',ink)
  path('M-15 -43L-8 -47L0 -45L-7 -41Z',carmine)
  if(king)path('M23 -58Q15 -35 -11 -41L-24 -49Q-26 -14 -4 -8Q22 -25 23 -58Z',hair)
  if(queen)path('M-43 -22L-32 -88L14 -92Q46 -75 38 -14L20 -14Q30 -52 12 -77L-25 -70L-31 -22Z',coat)
  else path('M-31 -69L-28 -91L26 -90L34 -37L20 -45L14 -79Z',hair)
  path('M-60 -9L-33 -31L-9 -14L25 -38L60 -13V4H-60Z',coat)
  path('M-43 -26L-34 -34L7 -6L37 -34L48 -25L21 0H-3Z',trim)
  path('M-41 -22L-35 -26L9 2L1 3Z M42 -25L35 -29L5 2L13 1Z',brass)
  if(r==='J'){
   path('M-35 -76Q-25 -113 24 -95L35 -77Z',coat)
   path('M10 -97Q14 -116 39 -114Q32 -100 10 -97Z',deep)
  }else{
   path('M-30 -80L-40 -110L-18 -94L-2 -115L16 -94L36 -110L27 -80Z',coat)
   path('M-25 -86L-32 -99L-17 -91L-2 -108L11 -92L29 -100L22 -86Z',trim)
  }
  box(c,-33,-86,66,8,2,brass)
  star(c,-5,-84,11,4,.61,coat);star(c,-5,-84,6,4,.61,trim)
  star(c,24,-52,7,6,.62,trim)
  mark(c,s,44,-49,21,tint(s))
  c.restore();c.rotate(Math.PI)
 }
 box(c,-60,-118,120,236,6,brass,2.5)
 c.restore()
}
function pips(c,r,s){
 const n=Number(glyph(r))
 if(r==='A'){
  star(c,125,175,81,8,.72,brass,2)
  star(c,125,175,69,8,.8,'#e1c897',2)
  mark(c,s,125,175,108)
  star(c,125,s==='C'?171:183,13,8,.59,'#ffeab4')
 }else if(!n) court(c,r,s)
 else{
  const put=(x,y)=>mark(c,s,x,y,n<=3?51:n<=5?40:36,tint(s),y>175)
  if(n<4){put(125,77);put(125,273)}
  else for(const x of [91,159]){
   put(x,64);put(x,286)
   if(n>=9){put(x,138);put(x,212)}
   else if(n>=6)put(x,175)
  }
  if(n===3||n===5||n===9)put(125,175)
  if(n===7||n===8)put(125,117)
  if(n===8)put(125,233)
  if(n===10){put(125,101);put(125,249)}
 }
}
export function cardFace(code,table=false){
 const key=table&&code!=='back'?'table-'+code:code
 if(faceCache.has(key))return faceCache.get(key)
 if(code!=='back'&&!/^[2-9TJQKA][SHCD]$/.test(code))throw Error('Invalid card')
 const canvas=document.createElement('canvas')
 canvas.width=250;canvas.height=350
 const c=canvas.getContext('2d')
 const tone=c.createLinearGradient(0,0,160,330)
 tone.addColorStop(0,'#fffef8');tone.addColorStop(.54,'#fffaef');tone.addColorStop(1,'#efe2c8')
 box(c,0,0,250,350,15,tone)
 box(c,1.6,1.6,246.8,346.8,14,'#d4c3a4',3)
 if(code==='back')back(c)
 else{
  const [rank,suit]=code
  if(table){
   box(c,8,8,234,334,10,'#cbab71',2.6)
   for(const [x,y] of [[225,25],[25,325]])star(c,x,y,10,4,.43,brass)
  }
  c.fillStyle=tint(suit)
  c.font='bold '+(table?89:72)+'px Georgia, "Times New Roman", serif'
  c.textAlign='center'
  c.save()
  for(let i=0;i<2;i++){
   c.fillStyle=tint(suit)
   if(table){
    c.fillText(glyph(rank),42,78,60)
    mark(c,suit,39,112,52)
   }else{
    c.fillText(glyph(rank),37,66,57)
    mark(c,suit,37,96,49)
   }
   c.translate(250,350);c.rotate(Math.PI)
  }
  c.restore()
  pips(c,rank,suit)
 }
 faceCache.set(key,canvas)
 return canvas
}

// Render the suit medallion without borrowing either corner index of the ace.
function handAce(c,s,x,y,width){
 c.save()
 c.translate(x+width/2,y+width/2)
 c.scale(width/166,width/166)
 c.translate(-125,-175)
 pips(c,'A',s)
 c.restore()
}

// A larger index across the top edge stays legible even with four rows stacked.
// Switch to a vertical corner index for very long, tightly fanned suits.
function drawHandCard(canvas,code,narrow,wide){
 canvas.height=wide ? 140 : 300
 const [r,s]=code,c=canvas.getContext('2d')
 const face=cardFace(code)
 const paper=c.createLinearGradient(10,8,110,canvas.height)
 paper.addColorStop(0,'#fffef8')
 paper.addColorStop(.48,'#fffaf0')
 paper.addColorStop(1,'#eaddc4')
 box(c,0,0,250,canvas.height,wide?16:21,paper)
 box(c,2,2,246,canvas.height-4,wide?15:20,'#dfceb2',4)
 c.fillStyle=tint(s)
 c.textAlign='center'
 // A landscape phone has space beside the index for the artwork.
 if(wide){
  c.font='bold 89px Georgia, "Times New Roman", serif'
  c.fillText(glyph(r),52,72,76)
  mark(c,s,123,48,63)
  if(r==='A')handAce(c,s,163,33,73)
  else if('KQJ'.includes(r))c.drawImage(face,62,53,126,244,167,12,60,116)
  else c.drawImage(face,67,42,116,266,171,13,50,114)
  return
 }
 c.font='bold 118px Georgia, "Times New Roman", serif'
 if(narrow){
  c.fillText(glyph(r),59,96,94)
  mark(c,s,59,143,79)
  if(r==='A')handAce(c,s,116,105,122)
  else if('JQK'.includes(r))c.drawImage(face,62,53,126,244,120,55,113,220)
  else c.drawImage(face,67,42,116,266,128,49,100,230)
 }else{
  c.fillText(glyph(r),64,95,98)
  mark(c,s,158,59,85)
  if('JQK'.includes(r)){
   c.drawImage(face,62,53,126,122,46,124,158,152)
   box(c,48,274,154,3,1,brass)
  }else if(r==='A'){
   handAce(c,s,47,119,156)
  }else{
   c.drawImage(face,67,42,116,266,84,119,82,160)
  }
 }
}

const rankName={A:'Туз',K:'Король',Q:'Дама',J:'Валет',T:'Десятка',9:'Девятка',8:'Восьмёрка',7:'Семёрка',6:'Шестёрка',5:'Пятёрка',4:'Четвёрка',3:'Тройка',2:'Двойка'}
const suitName={S:'пик',H:'червей',D:'бубен',C:'треф'}
const crownIcon='<svg class="kh-crown" viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M2 6l5 4 5-7 5 7 5-4-3 11H5zM5 18h14v2H5z"/></svg>'
const eyeIcon='<svg class="kh-eye" viewBox="0 0 24 24" aria-hidden="true"><path d="M2 12Q12 -3 22 12Q12 27 2 12Z" stroke="currentColor" stroke-width="2" fill="none"/><circle cx="12" cy="12" r="3.5" fill="currentColor"/></svg>'

// The rules already sort each suit, longest row first. Never split a suit.
export {rows as handRows}

export function handLayout(W,H,groups){
 const n=groups.length,m=groups[0].length
 const room=W-30,h=H-10
 const wide=H<172 && W>2*H && n>=3
 const narrow=!wide && m>5 && room/m<45
 const ratio=wide ? .56 : 1.2
 // Keep the whole corner index exposed under the next card and the next
 // suit, including the tail of a queen and the selected card's small lift.
 const spread=narrow ? .49 : wide ? .70 : .86
 const rise=narrow ? .84 : wide ? .44 : .57
 const width=Math.max(1,Math.floor(Math.min(113,h/(ratio+rise*(n-1)),room/(1+spread*(m-1)))))
 const height=Math.round(width*ratio)
 const dy=n>1?Math.min(height+3,Math.floor((h-height)/(n-1))):0
 const dx=m>1?Math.min(width*1.14,(room-width)/(m-1)):0
 const top=Math.round((H-height-(n-1)*dy)/2)+1
 const lift=Math.min(4,Math.floor(width*.04))
 return {width,height,dx,dy,top,narrow,wide,lift}
}

export function makeHand(container,{select,play}){
 const deck=new Map()
 let groups=[],number,origin,drag
 const reduce=window.matchMedia('(prefers-reduced-motion: reduce)')
 container.classList.add('kh-hand')
 container.setAttribute('role','group')
 container.setAttribute('aria-label','Карты на руке')

 function clear(){
  cancelDrag()
  groups=[]
  deck.clear()
  container.replaceChildren()
 }

 function position(){
  const W=container.clientWidth,H=container.clientHeight
  if(!groups.length||!W||!H)return
  const {width,height,dx,dy,top,narrow,wide,lift}=handLayout(W,H,groups)
  const rect=origin&&container.getBoundingClientRect()
  const startX=origin ? origin.x-rect.left-width/2 : (W-width)/2
  const startY=origin ? origin.y-rect.top-height/2 : -Math.max(90,H*.78)
  container.style.setProperty('--kh-w',width+'px')
  container.style.setProperty('--kh-h',height+'px')
  container.classList.toggle('kh-wide',wide)
  container.style.setProperty('--kh-lift',lift+'px')
  container.style.setProperty('--kh-badge',Math.max(12,Math.min(19,Math.round(width*.31)))+'px')
  groups.forEach((row,i)=>row.forEach((code,j)=>{
   const slot=deck.get(code),el=slot.el
   const x=Math.round((W-width-(row.length-1)*dx)/2+j*dx)
   const y=top+dy*i
   el.style.setProperty('--kh-x',x+'px')
   el.style.setProperty('--kh-y',y+'px')
   el.style.setProperty('--kh-deal-x',Math.round(startX-x)+'px')
   el.style.setProperty('--kh-deal-y',Math.round(startY-y)+'px')
   el.style.zIndex=String(16*i+j+1)
   el.classList.toggle('kh-lead',j===0)
   if(slot.narrow!==narrow||slot.wide!==wide){
    slot.narrow=narrow
    slot.wide=wide
    drawHandCard(slot.canvas,code,narrow,wide)
    el.classList.toggle('kh-compact',narrow)
   }
  }))
 }

 function keyboard(e){
  const directions={ArrowLeft:-1,ArrowRight:1,ArrowUp:-1,ArrowDown:1}
  const step=directions[e.key]
  if(!step)return
  const vertical=e.key==='ArrowUp'||e.key==='ArrowDown'
  const code=e.currentTarget.dataset.code
  const i=groups.findIndex(row=>row.includes(code))
  if(i<0)return
  e.preventDefault()
  const enabled=c=>!deck.get(c).el.disabled
  if(vertical){
   const col=groups[i].indexOf(code)-(groups[i].length-1)/2
   for(let k=i+step;k>=0&&k<groups.length;k+=step){
    const row=groups[k],distance=c=>Math.abs(row.indexOf(c)-(row.length-1)/2-col)
    const nearest=row.filter(enabled).sort((a,b)=>distance(a)-distance(b))[0]
    if(nearest){deck.get(nearest).el.focus();return}
   }
  }else{
   const all=groups.flat().filter(enabled)
   if(all.length)deck.get(all[(all.indexOf(code)+step+all.length)%all.length]).el.focus()
  }
 }

 // Preserve native click and keyboard activation. Once a pointer crosses the
 // dead zone its synthetic click must never also select or play the same card.
 function grab(e){
  const slot=deck.get(e.currentTarget.dataset.code)
  if(!slot||slot.el.disabled||e.button!==0||!e.isPrimary||drag||slot.flight)return
  slot.noClick=false
  if(!play)return
  const {el}=slot
  el.setPointerCapture(e.pointerId)
  drag={slot,id:e.pointerId,x:e.clientX,y:e.clientY,threshold:Math.max(36,Math.min(62,el.offsetHeight*.46))}
 }

 function track(e){
  if(!drag||e.pointerId!==drag.id)return
  const {slot,x,y,threshold}=drag,{el}=slot
  const dx=e.clientX-x,dy=e.clientY-y
  if(!slot.noClick&&Math.hypot(dx,dy)<8)return
  slot.noClick=true
  drag.ready=-dy>=threshold && -dy>Math.abs(dx)*.48
  el.classList.add('kh-drag')
  el.classList.toggle('kh-ready',drag.ready)
  const angle=Math.max(-11,Math.min(11,dx*.095))
  el.style.transform='translate3d(calc(var(--kh-x) + '+dx+'px),calc(var(--kh-y) + '+dy+'px),0) rotate('+angle+'deg) scale(1.07)'
 }

 function cancelDrag(e){
  if(!drag||(e&&e.pointerId!==drag.id))return
  const {slot:{el},id}=drag
  drag=null
  if(el.hasPointerCapture(id))el.releasePointerCapture(id)
  el.style.removeProperty('transform')
  el.classList.remove('kh-drag','kh-ready')
 }

 function drop(e){
  if(!drag||e.pointerId!==drag.id)return
  track(e)
  const {slot,ready}=drag,{el}=slot
  const from=ready&&getComputedStyle(el).transform
  cancelDrag()
  if(!ready||el.disabled)return
  // Begin the throw immediately, even if the server's turn update is delayed.
  fly(slot,from)
  if(play(el.dataset.code)===false)slot.flight?.cancel()
 }

 function fly(slot,from){
  const {el}=slot
  if(reduce.matches||!el.animate)return
  const box=container.getBoundingClientRect()
  const x=(window.innerWidth-el.offsetWidth)/2-box.left
  const y=window.innerHeight*.43-box.top-el.offsetHeight/2
  el.classList.add('kh-flying')
  const turn='translate('+x+'px,'+y+'px) rotate(7deg)'
  const flight=slot.flight=el.animate([
   {transform:from,opacity:1},
   {transform:turn+' scale(.74)',opacity:.94,offset:.78},
   {transform:turn+' scale(.61)',opacity:0}
  ],{duration:325,easing:'cubic-bezier(.18,.64,.34,1)',fill:'forwards'})
  flight.oncancel=()=>{
   el.classList.remove('kh-flying')
   slot.flight=null
  }
  flight.onfinish=()=>{
   if(!slot.inHand)el.remove()
   else setTimeout(()=>flight.cancel(),550)
  }
 }

 function insert(code,delay,open){
  const el=document.createElement('button')
  el.type='button'
  el.dataset.code=code
  el.className='kh-card'
  el.innerHTML='<span class="kh-arrival"><span class="kh-raise"><canvas aria-hidden="true" width="250" height="330"></canvas>'+crownIcon+eyeIcon+'</span></span>'
  const canvas=el.querySelector('canvas')
  const slot={el,canvas,inHand:true}
  el.addEventListener('pointerdown',grab)
  el.addEventListener('pointermove',track)
  el.addEventListener('pointerup',drop)
  el.addEventListener('pointercancel',cancelDrag)
  el.addEventListener('lostpointercapture',cancelDrag)
  el.addEventListener('click',e=>{
   if(!el.disabled&&!slot.flight&&(!slot.noClick||!e.detail))select(code)
  })
  el.addEventListener('keydown',keyboard)
  if(!reduce.matches){
   el.classList.add('kh-arriving')
   el.style.setProperty('--kh-delay',delay+'ms')
   if(open){
    el.classList.add('kh-flip')
    const back=document.createElement('canvas')
    back.className='kh-back'
    back.width=250;back.height=350
    back.getContext('2d').drawImage(cardFace('back'),0,0)
    el.firstChild.append(back)
   }
   el.addEventListener('animationend',()=>{
    el.classList.remove('kh-arriving','kh-flip')
    el.querySelector('.kh-back')?.remove()
   },{once:true})
  }
  deck.set(code,slot)
  container.append(el)
 }

 function depart(code,animate){
  const slot=deck.get(code),{el}=slot
  if(drag?.slot===slot)cancelDrag()
  slot.inHand=false
  deck.delete(code)
  if(!animate||reduce.matches||!el.animate){el.remove();return}
  el.disabled=true
  el.setAttribute('aria-hidden','true')
  if(!slot.flight)fly(slot,getComputedStyle(el).transform)
  else if(slot.flight.playState==='finished')el.remove()
 }

 function show(cards,{legal=null,selected=null,trump=null,deal,open=null,origin:source=null}={}){
  if(number!==deal){clear();number=deal}
  origin=Number.isFinite(source?.x)&&Number.isFinite(source?.y) ? source : null
  const single=deck.size===cards.length+1
  for(const code of deck.keys())if(!cards.includes(code))depart(code,single)
  let delay=0
  for(const code of cards){
   if(!deck.has(code)){
    insert(code,delay,open===code)
    delay+=54
   }
   const {el}=deck.get(code),isTrump=code[1]===trump,isOpen=open===code
   el.disabled=!legal?.includes(code)
   if(el.disabled&&drag?.slot.el===el)cancelDrag()
   el.classList.toggle('kh-dim',legal!==null&&el.disabled)
   el.classList.toggle('kh-trump',isTrump)
   el.classList.toggle('kh-open',isOpen)
   el.setAttribute('aria-pressed',String(selected===code))
   el.setAttribute('aria-label',rankName[code[0]]+' '+suitName[code[1]]+(isTrump?', козырь':'')+(isOpen?', видна всем':''))
  }
  groups=rows(cards)
  position()
 }

 const resize=new ResizeObserver(position)
 resize.observe(container)
 return {show,clear,destroy(){resize.disconnect();clear()}}
}
