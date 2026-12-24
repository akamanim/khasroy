import * as T from './three.js'
import {world,disposeFigure} from './world.js'
import {point,clamp} from './loft.js'
import {actor} from './actors.js'
import {preparePigments} from './pigments.js'
import {fx,speech,stopShuffle} from '../audio.js'

const $=id=>document.getElementById(id)
const seconds=()=>performance.now()*.001
const actions=['clap','laugh','cool','think','wow','fire','respect','angry','wave','shrug','heart','shush','facepalm','salute','kiss','point','doubt','pray','bow','disco','victory','despair']
const traits=['Ровный темп · меняет тактику','Наблюдает и ждёт сильную руку','Терпеливый стратег','Быстро поднимает ставку','Играет сдержанно, любит ловушки','Уверенный блеф','Рискует и играет быстро','Спокойно оценивает шансы','Часто уравнивает ставки','Дожидается своего момента','Может неожиданно блефовать','Осторожно выбирает руки','Играет смело и быстро','Меняет ритм игры','Бережёт фишки','Любит крупные ставки']
const motion=matchMedia('(prefers-reduced-motion: reduce)')
const prefer=()=>{try{return localStorage.getItem('sky.director')!=='off'}catch{return true}}
async function renderer(canvas,small=false){
 const context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:small?'low-power':'high-performance',premultipliedAlpha:true})
 if(context){
  const gpu=new T.WebGLRenderer({canvas,alpha:true,antialias:true,context})
  gpu.setClearColor(0x080c18,0)
  gpu.outputColorSpace=T.SRGBColorSpace
  gpu.kind='gpu'
  return gpu
 }
 return (await import('./soft.js')).software(canvas)
}
const write=(el,k,v)=>{if(el&&el.style[k]!==v)el.style[k]=v}
const px=n=>Math.round(n)+'px'
const clock=(el,visible)=>{if(el.hidden===visible)el.hidden=!visible}
// The wardrobe has its own portrait camera and lights. The table, including
// automatic close-ups, keeps the loft's lighting and camera throughout.
export function fittingPortrait(index,color,skin=0,previous){
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(26,4/3,.02,8)
 const figure=actor(index,color,skin),{head,root}=figure
 const side=[1,4,8,10,12,14,15].includes(index)?-1:1
 const gazeStrength=side<0?1.55:1.32
 scene.add(root,new T.HemisphereLight(0xffeee2,0x84609a,.49))
 function lamp(hue,power,x,y,z){
  const light=new T.DirectionalLight(hue,power)
  light.position.set(side*x,y,z);scene.add(light)
 }
 lamp(0xffdbb5,4.34,5.18,2.76,2.88)
 lamp(0xaccbff,.79,-3,.56,2.46)
 lamp(0x7dbaff,6.8,-2.3,1.28,-3.68)
 lamp(0xffae56,7.6,2.3,1.12,-5.6)
 // Keep the chosen angle when trying a different colour or outfit.
 const same=previous?.index===index
 const center=point(),home=same?previous.yaw:side*.605
 const highHair=[0,8,10].includes(index)
 let running=0,wide=0,angle=home,tilt=same?previous.tilt:0
 function frame(t,dt,still=false,voice=0){
  const age=Math.max(0,t-this.since)
  if(!still)running+=dt
  if(age>3.5)this.action='idle'
  const playing=this.action!=='idle'&&!still
  const open=playing&&age<2.53
  wide+=(Number(open)-wide)*(still?1:1-Math.exp(-dt*(open?10.2:3.8)))
  angle+=(this.yaw-angle)*(still?1:1-Math.exp(-dt*29))
  tilt+=(this.tilt-tilt)*(still?1:1-Math.exp(-dt*24))
  const yaw=angle+(still?0:.042*Math.sin(running*.63))
  root.rotation.y=yaw
  figure.update({time:still?1:running+1,dt,voice:still?0:voice,look:-gazeStrength*Math.sin(yaw),focus:!playing,
   portrait:1-wide,action:playing?this.action:'idle',elapsed:age})
  // The solver sets a new absolute neck pose each frame. Relax the extra
  // portrait tilt as the actor starts a gesture and widen to show both hands.
  head.rotation.x+=.058*(1-wide)
  head.rotation.z-=side*.096*(1-wide)
  head.localToWorld(center.set(0,highHair?.265:.235,.073))
  center.x*=.78*(1-wide)
  center.y+=((skin?.028:0)+.065*tilt)*(1-wide)+(.505-center.y)*wide
  center.z+=(.195-center.z)*wide
  const distance=1.85+.31*wide,pitch=.023+tilt+.067*wide
  // Leave room for the back of an updo when inspecting from below.
  const back=.092*Math.max(0,-Math.cos(yaw))
  const crop=((skin?.967:highHair?.85:.787)+back)*(1-wide)+Math.max(1.61,1.63/cam.aspect)*wide
  cam.position.copy(center)
  cam.position.y+=distance*Math.sin(pitch)
  cam.position.z+=distance*Math.cos(pitch)
  cam.fov=360/Math.PI*Math.atan(crop/(2*distance))
  cam.lookAt(center);cam.updateProjectionMatrix()
 }
 return {scene,cam,figure,frame,index,since:0,yaw:home,tilt,action:'idle'}
}
export async function stage({where,toast}){
 const canvas=$('world'),panel=$('cameraPanel'),room=$('arena')
 const [paint]=await Promise.all([renderer(canvas),preparePigments()])
 const gpu=paint.kind==='gpu',w=world({gpu,sound:fx})
 if(gpu){
  paint.shadowMap.enabled=true;paint.shadowMap.type=T.PCFSoftShadowMap
  const sun=w.light,shadow=sun.shadow
  sun.castShadow=true;shadow.mapSize.set(1024,1024)
  Object.assign(shadow.camera,{left:-3.45,right:3.45,bottom:-3.45,top:3.45,near:.5,far:13})
  shadow.camera.updateProjectionMatrix();shadow.bias=-.0008;shadow.normalBias=.014
 }
 let size='',width,height,mobile=false,rot=0,pitch=28,zoom=1,manual=false,focus='',until=0,timer,shotAt=0
 let orbit=0,orbitZoom=1,orbitPitch=28,spin=0
 let state,prev=0,raf=0,actors=[],thumbnail,preview,picking,slow=0,ratio=1
 let lastHand='',locked=false,spotlight='',skipEnding=false
 const automatic=()=>!motion.matches&&$('cinematic').checked
 const lastLabels=new Map()
 const projection=point(0,0,0)
 function measure(){
  const ww=room.clientWidth,hh=room.clientHeight
  if(!ww||!hh||size===ww+'x'+hh)return
  size=ww+'x'+hh;width=ww;height=hh
  mobile=ww/hh<.95
  document.body.classList.toggle('portraitRoom',mobile)
  ratio=gpu?Math.min(devicePixelRatio||1,2,Math.sqrt(2260000/(ww*hh))):Math.min(1.6,devicePixelRatio||1.25,Math.sqrt(1090000/(ww*hh)))
  paint.setSize(Math.round(ww*ratio),Math.round(hh*ratio),false)
  w.layout(mobile)
  if(!focus)reset(false)
 }
 function flash(){
  if(!motion.matches)$('world').animate?.([{opacity:.73},{opacity:1}],{duration:230})
 }
 function reset(fade=true){
  if(spotlight){skipEnding=true;spotlight=''}
  clearTimeout(timer)
  if(fade&&(focus||manual))flash()
  focus='';until=0;manual=false
  orbit=rot=spin=0;orbitPitch=pitch=mobile?46:28;orbitZoom=zoom=1
  panel.hidden=true
 }
 function single(id,automatic=false){
  if(!automatic&&w.ending){skipEnding=true;spotlight=''}
  if(id!=='@lia'&&!w.users.has(id))return
  panel.hidden=true
  flash()
  focus=id;shotAt=seconds()
  until=automatic?shotAt+2.32:0
  zoom=1;rot=.11;pitch=0;manual=!automatic;spin=0
 }
 function pan(dir){
  const ids=[...w.users.keys(),'@lia']
  single(ids[(ids.indexOf(focus)+dir+ids.length)%ids.length])
 }
 function cinematic(id,delay=0){
  if(manual||w.ending||w.dealer.opening||motion.matches||!$('cinematic').checked||$('sheet').open||!panel.hidden)return
  clearTimeout(timer)
  timer=setTimeout(()=>{if(!manual&&!$('sheet').open&&$('cinematic').checked)single(id,true)},delay)
 }
 function sync(scene){
  state=scene
  const g=scene.game,people=g?g.players:scene.room?.members
  if(!people?.length)return
  const players=people.map(p=>({...p,pos:where(p.id)})).filter(p=>p.pos!=null)
  const key=(scene.room?.code||scene.practiceId)+'-'+(g?.hand||0)
  if(key!==lastHand){
   if(automatic()||until||focus&&focus!=='@lia')reset()
   skipEnding=false;spotlight=''
   lastHand=key;clearTimeout(timer)
  }
  const now=seconds()
  const award=w.sync({game:g,players,key,me:scene.me.id,marks:scene.analysis?.marks||0,room:scene.room?.code,online:!!scene.room,now:Date.now()+scene.offset},now)
  if(motion.matches)w.dealer.skip()
  actors=players
  if(focus&&focus!=='@lia'&&!w.users.has(focus))reset()
  lastLabels.clear()
  for(const p of players){
   const tag=document.querySelector('#badges .p'+p.pos)
   if(!tag)continue
   tag.tabIndex=0
   tag.setAttribute('role','button')
   tag.setAttribute('aria-label',p.id===scene.me.id?'Мой персонаж':'Крупный план · '+p.name)
   tag.onkeydown=e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();tag.click()}}
   lastLabels.set(p.id,tag)
  }
  if(award){
   if(automatic())reset()
   clearTimeout(timer)
   skipEnding=false;spotlight=''
  }
  if(g?.showdown){
   const remaining=motion.matches?0:Math.max(0,(w.ending?.ready||0)-now)
   $('showdown').style.setProperty('--unveil',remaining+'s')
  }
 }
 function reaction(msg){
  const now=seconds(),id=msg.sender
  w.motion(id,actions[msg.reaction]||'talk',now)
  if(msg.reaction>=0&&(id===state.me.id||state.room)&&state.game?.phase!=='end')cinematic(id,80)
 }
 function project(v){
  projection.copy(v).project(w.cam)
  return {x:width*(.5+.5*projection.x),y:height*(.5-.5*projection.y)}
 }
 function updateLabels(t){
  const detail=w.users.get(focus)
  const cut=!!detail||focus==='@lia'
  const dealing=w.dealer.opening
  document.body.classList.toggle('dealing',dealing)
  document.body.classList.toggle('liaShot',w.directing)
  document.body.classList.toggle('liaDetail',focus==='@lia')
  document.body.classList.toggle('winnerShot',!!spotlight)
  clock($('sweep'),dealing)
  if(dealing){
   const label=$('sweep').firstElementChild
   const text=w.phase==='gather'?'Лия собирает карты':w.phase==='shuffle'?'Лия тасует колоду':'Лия раздаёт карты'
   if(label.textContent!==text)label.textContent=text
  }
  const moving=!!(manual||cut)
  document.body.classList.toggle('detail',cut)
  document.body.classList.toggle('orbit',moving)
  clock($('lens'),cut)
  clock($('centerCam'),manual&&!cut)
  clock($('closeTag'),cut)
  if(cut){
   const caption=focus==='@lia'?'Лия · Дилер':(spotlight?'♛  ':'')+detail.p.name+(detail.p.win?'   +'+detail.p.win.toLocaleString('ru-RU'):'')
   if($('closeTag').textContent!==caption)$('closeTag').textContent=caption
  }
  const markers=[],r=mobile?42:Math.min(86,Math.max(58,width*.067))
  for(const [id,u] of w.users){
   const name=lastLabels.get(id)
   if(!name)continue
   const p=u.p
   const own=p.pos===0
   const pt=project(u.seat.point(0,1.245,.05))
   const box=document.querySelector('#clouds .p'+p.pos)
   if(box){
    clock(box,!cut||id===focus)
    const pad=mobile?width*.20:width*.105
    write(box,'left',px(cut?(mobile?width*.28:width*.72):clamp(pt.x,pad,width-pad)))
    write(box,'top',px(cut?height*(mobile?.29:.36):Math.max(box.offsetHeight+(mobile?29:4),pt.y-6)))
   }
   if(own)continue
   clock(name,!cut)
   if(cut)continue
   let x=clamp(pt.x,r+3,width-r-3)
   const high=mobile?41:25
   let y=clamp(pt.y-(mobile?23:28),high,height-80)
   if(!mobile&&height<415&&!manual){
    y=([0,.19,.076,.076,.19,.744][p.pos])*height+1
    if(p.pos===5)x=width*.773
    if(p.pos===2||p.pos===3)x+=p.pos===2?-18:18
   }
   if(mobile){
    if(!manual&&(p.pos===2||p.pos===3))y=Math.max(59,y)
   }
   for(const mark of markers){
    if((manual||mobile)&&Math.abs(x-mark.x)<2*r-5&&Math.abs(y-mark.y)<(mobile?40:35))y=mark.y+(mobile?43:36)
   }
   markers.push({x,y})
   write(name,'left',px(x));write(name,'top',px(y))
   write(name,'visibility',box?'hidden':'')
  }
  if(!moving){
   const pot=project(point(.225,.027,mobile?-.55:-.44))
   write($('center'),'left',px(pot.x+4));write($('center'),'top',px(pot.y-3))
  }else{
   write($('center'),'left','');write($('center'),'top','')
  }
 }
 function start(){
  document.body.classList.add('spatial')
  canvas.hidden=$('cinema').hidden=false
  measure()
  step(performance.now())
 }
 function step(ms){
  if(locked)return
  const t=ms*.001
  try{
   if(state?.home&&(!picking?.target.isConnected||!$('sheet').open)){
    if(picking){disposeFigure(picking.figure.root);picking=null}
    raf=requestAnimationFrame(step);return
   }
   if(document.hidden||!state||t-prev<(gpu?.016:.033)){raf=requestAnimationFrame(step);return}
   if(until&&t>=until)reset()
   if($('sheet').open&&!picking&&prev&&t-prev<.2){raf=requestAnimationFrame(step);return}
   measure()
   const dt=Math.min(Math.max(.001,t-prev),.11)
   prev=t
   if(picking&&picking.target.isConnected&&$('sheet').open){
    pickFrame(t,dt)
   }else{
    if(picking){disposeFigure(picking.figure.root);picking=null}
    const direct=!manual&&automatic()
    const shot=direct&&!skipEnding?w.ending?.frame(t):null
    const star=shot?.id||''
    if(star!==spotlight){
     flash()
     focus=spotlight=star
     until=0;zoom=1
     pitch=mobile?46:28;rot=0
    }
    const id=focus
    if(manual&&!id&&!fingers.size&&!motion.matches){
     rot+=spin*dt;spin*=Math.exp(-6.2*dt)
     if(Math.abs(spin)<.003)spin=0
    }
    const ease=manual&&!id&&!motion.matches?1-Math.exp(-(fingers.size?32:10)*dt):1
    orbit+=(rot-orbit)*ease;orbitZoom+=(zoom-orbitZoom)*ease
    const rear=manual&&!id?(1-Math.cos(orbit))*.5:0
    orbitPitch+=((id?pitch:Math.max(mobile?20:14,pitch-rear*(mobile?22:11)))-orbitPitch)*ease
    const activeZoom=until?1+.046*clamp((t-shotAt)/2.4,0,1):orbitZoom
    const began=!state.room&&w.dealer.opening
    const board=direct&&!id&&state.game?.showdown?(shot?.board??1):0
    const lift=board*board*(3-2*board)
    const tilt=star?.03:orbitPitch+(mobile?11:21)*lift
    const yaw=star?-.25+.38*shot.pct:orbit
    if(star){rot=yaw;pitch=tilt}
    w.frame({time:t,dt,width,height,talk:speech(),speech,rotation:yaw,incline:tilt,zoom:activeZoom,focus:id,reduced:motion.matches,direct,portrait:star?shot.pct:null})
    if(began&&!w.dealer.opening&&state.game?.legal&&!$('sheet').open)fx('your',.12,.53)
    paint.render(w.scene,w.cam)
    updateLabels(t)
    if(t>2&&dt>(gpu?.062:.113)&&!id&&ratio>(gpu?.98:.72)&&++slow>45){
     ratio*=.83;slow=0
     paint.setSize(Math.round(width*ratio),Math.round(height*ratio),false)
    }
   }
   raf=requestAnimationFrame(step)
  }catch(e){
   locked=true;console.warn('Khasroy Poker 3D:',e)
   ui.onFail?.()
   toast('Перешли на облегчённый стол. Партия продолжается.')
  }
 }
 let gesture=null,fingers=new Map(),apart=0
 function span(){
  const [a,b]=[...fingers.values()]
  return Math.hypot(a.x-b.x,a.y-b.y)
 }
 function clearFocusTimer(){
  if(w.ending){skipEnding=true;spotlight=''}
  manual=true;until=0;clearTimeout(timer)
 }
 canvas.onpointerdown=e=>{
  if(!panel.hidden){panel.hidden=true;return}
  spin=0
  canvas.setPointerCapture(e.pointerId)
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
  if(fingers.size===2){apart=span();gesture=null;return}
  gesture={x:e.clientX,y:e.clientY,rot,pitch,at:e.timeStamp}
 }
 canvas.onpointermove=e=>{
  if(!fingers.has(e.pointerId))return
  fingers.set(e.pointerId,{x:e.clientX,y:e.clientY})
  if(fingers.size===2){
   const curr=span()
   clearFocusTimer();zoom=clamp(zoom*curr/Math.max(1,apart),.82,1.48);apart=curr;return
  }
  if(!gesture)return
  const dx=(e.clientX-gesture.x),dy=(e.clientY-gesture.y)
  if(!gesture.drag&&Math.hypot(dx,dy)<5)return
  gesture.drag=true;clearFocusTimer()
  if(focus){
   rot=clamp(gesture.rot-dx/width*3,-1.12,1.12)
   pitch=clamp(gesture.pitch+dy/height*.75,-.14,.41)
  }else{
   const target=gesture.rot-dx/Math.min(width,height)*3.7
   const elapsed=Math.max(8,e.timeStamp-gesture.at)
   spin=.35*spin+.65*clamp((target-rot)*1000/elapsed,-3.4,3.4)
   gesture.at=e.timeStamp
   rot=target
   pitch=clamp(gesture.pitch+dy/height*63,18,72)
  }
 }
 canvas.onpointercancel=e=>{fingers.delete(e.pointerId);gesture=null;spin=0}
 canvas.onpointerup=e=>{
  fingers.delete(e.pointerId)
  if(!gesture||e.timeStamp-gesture.at>65)spin=0
  if(gesture&&!gesture.drag){
   if(focus)reset()
   else {
    const bounds=canvas.getBoundingClientRect()
    const x=e.clientX-bounds.left,y=e.clientY-bounds.top
    let closest=null,best=Infinity
    for(const [id,u] of w.users){
     const a=project(u.seat.point(0,.84,.08)),b=project(u.seat.point(.49,.25,.15))
     const dist=Math.hypot(a.x-x,a.y-y)
     if(dist<best&&dist<Math.max(41,Math.hypot(b.x-a.x,b.y-a.y))){closest=id;best=dist}
    }
    const lia=project(point(0,.75,w.dealer.root.position.z+.15))
    const dist=Math.hypot(lia.x-x,lia.y-y)
    if(dist<best&&dist<Math.max(39,height*.116))closest='@lia'
    if(closest)single(closest)
    else if(!manual){clearFocusTimer();zoom=1.22;pitch=mobile?59:53}
    else reset()
   }
  }
  gesture=null
 }
 canvas.onwheel=e=>{e.preventDefault();clearFocusTimer();zoom=clamp(zoom*Math.exp(-e.deltaY*.001),.84,1.47)}
 $('cameraBtn').onclick=()=>{panel.hidden=!panel.hidden}
 $('fromSeat').onclick=()=>reset()
 $('fromTop').onclick=()=>{reset();clearFocusTimer();pitch=mobile?65:60;zoom=1.05}
 $('loungeView').onclick=()=>{
  const start=focus?0:orbit
  reset(false);clearFocusTimer()
  orbit=start;rot=start+Math.atan2(Math.sin(Math.PI-start),Math.cos(Math.PI-start));zoom=.84
 }
 $('dealerShot').onclick=()=>single('@lia')
 $('sweep').onclick=()=>ui.finishDeal()
 $('myShot').onclick=()=>single(w.users.has(state.me.id)?state.me.id:actors[0].id)
 $('cinematic').checked=prefer()&&!motion.matches
 $('cinematic').onchange=e=>{try{localStorage.setItem('sky.director',e.target.checked?'on':'off')}catch{}if(!e.target.checked&&(until||spotlight))reset()}
 $('overview').onclick=$('centerCam').onclick=()=>reset()
 $('nextSeat').onclick=()=>pan(1);$('prevSeat').onclick=()=>pan(-1)
 document.addEventListener('pointerdown',e=>{if(!e.target.closest('#cinema,#world'))panel.hidden=true})
 document.addEventListener('keydown',e=>{
  if(state?.home||$('sheet').open||$('chat').open)return
  if(e.key==='Escape')reset()
  if(focus&&(e.key==='ArrowLeft'||e.key==='ArrowRight'))pan(e.key==='ArrowLeft'?-1:1)
 })
 canvas.addEventListener('webglcontextlost',e=>{
  e.preventDefault()
  cancelAnimationFrame(raf);locked=true;ui.onFail?.();toast('Графика приостановлена. Партия продолжается в 2D.')
 })
 function select(el){
  for(const [id,tag] of lastLabels)if(tag===el)single(id)
 }
 function pickFrame(t,dt){
  if(!preview||!picking)return
  // Fill the entire preview, even when the phone rotates mid-gesture.
  const {clientWidth:width,clientHeight:height}=picking.target
  if(!width||!height)return
  if(picking.cam.aspect!==width/height||!picking.sized){
   const pixels=preview.kind==='gpu'?480000:202800
   const scale=Math.min(3,Math.sqrt(pixels/(width*height)))
   preview.setSize(Math.round(width*scale),Math.round(height*scale),false)
   picking.cam.aspect=width/height
   picking.sized=true
  }
  picking.frame(t,dt,motion.matches,speech('@preview'))
  preview.render(picking.scene,picking.cam)
 }
 function showAvatar(index,color,skin=0){
  const target=$('model')
  if(!target||locked)return false
  if(!thumbnail){
   thumbnail=document.createElement('canvas')
   thumbnail.style.width='100%';thumbnail.style.objectFit='fill'
   renderer(thumbnail,true).then(p=>{preview=p}).catch(()=>{thumbnail.remove();thumbnail=null})
  }
  if(picking)disposeFigure(picking.figure.root)
  const backdrop=document.createElement('div')
  backdrop.style.cssText='position:absolute;inset:-6%;pointer-events:none;background:linear-gradient(0deg,#081322ef,#0c14234a 49%,#10132765),url(/poker/city.webp) center 28%/cover;filter:blur(3.5px)'
  const anim=document.createElement('button')
  anim.type='button';anim.textContent='Показать эмоцию'
  const desc=document.createElement('span');desc.textContent=traits[index]
  target.replaceChildren(backdrop,thumbnail,desc,anim)
  picking=fittingPortrait(index,color,skin,picking)
  picking.target=target
  picking.since=seconds()
  let start=null,which=0
  anim.onclick=()=>{picking.since=seconds();picking.action=['win','peek',...actions,'lose'][which++%(actions.length+3)]}
  thumbnail.onpointerdown=e=>{
   if(!e.isPrimary)return
   start={x:e.clientX,y:e.clientY,yaw:picking.yaw,tilt:picking.tilt}
   thumbnail.setPointerCapture(e.pointerId)
  }
  thumbnail.onpointermove=e=>{
   if(!start||!e.isPrimary)return
   picking.yaw=start.yaw+(e.clientX-start.x)*.017
   picking.tilt=clamp(start.tilt+(e.clientY-start.y)*.003,-.19,.29)
  }
  thumbnail.onpointerup=thumbnail.onpointercancel=thumbnail.onlostpointercapture=e=>{if(e.isPrimary)start=null}
  return true
 }
 const ui={sync,showAvatar,select,start,reaction,peek:id=>w.motion(id,'peek',seconds()),
  previewAction(action){
   if(!picking)return
   picking.since=seconds()
   picking.action=action
  },
  get dealing(){return w.dealer.opening},
  finishDeal:()=>{if(w.dealer.opening){w.dealer.skip();stopShuffle()}}}
 return ui
}
