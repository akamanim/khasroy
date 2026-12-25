import * as T from '../poker/three/three.js'
import {actor, child, sleeves, seated} from './actors.js'
import {preparePigments} from '../poker/three/pigments.js'
import {topchan} from './topchan.js'

const {sin, cos, PI, min, max, abs}=Math
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
const ease=t=>clamp(t)**2*(3-2*clamp(t))
const curve=(t,start,end)=>ease((t-start)/(end-start))
const pulse=(t,a,b,c,d)=>curve(t,a,b)*(1-curve(t,c,d))
const seats=[0,1,2,3]
const cast=[0,2,3,5,6,7,9,11,13]
const R=1.443
const vector=(...args)=>new T.Vector3(...args)
const arr4=fn=>seats.map(fn)
function rendererFor(canvas){
 let context
 try{context=canvas.getContext('webgl2',{alpha:true,antialias:true,powerPreference:'high-performance'})}catch{}
 if(context)return new T.WebGLRenderer({canvas,context,alpha:true,antialias:true})
 return import('../poker/three/soft.js').then(m=>m.software(canvas))
}
function release(group){
 const materials=new Set(),geometries=new Set(),maps=new Set()
 group.traverse(o=>{
  if(o.geometry)geometries.add(o.geometry)
  if(o.material)materials.add(o.material)
  if(o.material?.map)maps.add(o.material.map)
 })
 for(const r of [...materials,...geometries,...maps])r.dispose()
}
function performer(i){
 const rig=actor(i,0)
 const [chair,body,r1,r2,r,l1,l2,l]=rig.root.children
 chair.removeFromParent()
 release(chair)
 seated(rig.root)
 const size=r.scale.x, shoulder=rig.shoulder
 return {...rig,id:i,body,r,l,rightIK:sleeves(r1,r2,r,-1,size,shoulder),leftIK:sleeves(l1,l2,l,1,size,shoulder)}
}
function grip(hand,x,y,z,pitch,yaw,roll,curl){
 hand.position.set(x,y,z)
 hand.rotation.set(pitch,yaw,roll,'YXZ')
 for(const finger of [hand.children[1],hand.children[2]]){
  finger.rotation.x=curl
  finger.children[0].rotation.x=curl*1.25
 }
}
function orbitControls(canvas){
 let yaw=.585,pitch=0,mag=1,framing=0,manual=false
 const pointers=new Map()
 const still=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)').matches
 function dist(){
  const [a,b]=pointers.values()
  return b?Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY):0
 }
 const controls={
  orbit:(a,b=0)=>{manual=true;yaw+=a;pitch=clamp(pitch+b,-.21,.44)},
  zoom:f=>{manual=true;mag=clamp(mag*f,.74,1.85)},
  reset:()=>{yaw=.585;pitch=0;mag=1;manual=false},
  placement(camera,w,h,active,dt){
   // One gentle dolly for the whole hand. Once the player takes control
   // their view stays put until they ask to return to the home framing.
   if(!manual&&!still)framing=clamp(framing+dt*(active?.72:-.78))
   const shift=ease(framing)
   const asp=w/h
   const wide=asp>1.65, tall=asp<.79, d=5.72
   const fov=max(3.99/asp,wide?4.14:4.58)/(mag*(1+shift*.062))
   const tilt=.508+pitch+.088*shift+.248*max(0,cos(yaw*4))**2
   const aim=.10,center=tall?.405:wide?.504:.466
   camera.fov=2*Math.atan(fov/(2*d))*180/PI
   camera.aspect=asp
   camera.position.set(sin(yaw)*d*cos(tilt),aim+d*sin(tilt),cos(yaw)*d*cos(tilt))
   camera.lookAt(0,aim,0)
   camera.setViewOffset(w,h,0,(.5-center)*h,w,h)
   camera.updateProjectionMatrix()
   camera.updateMatrixWorld()
  },
  remove(){for(const k in events)canvas.removeEventListener(k,events[k]);canvas.style.touchAction=oldTouch}
 }
 const done=e=>pointers.delete(e.pointerId)
 const events={
  pointerdown(e){
   if(e.button!==0)return
   pointers.set(e.pointerId,e)
   canvas.setPointerCapture?.(e.pointerId)
  },
  pointermove(e){
   const p=pointers.get(e.pointerId)
   if(!p)return
   const d=dist()
   pointers.set(e.pointerId,e)
   if(d)controls.zoom(dist()/d)
   else controls.orbit((p.clientX-e.clientX)*.007,(e.clientY-p.clientY)*.005)
  },
  pointerup:done,pointercancel:done,lostpointercapture:done,
  wheel(e){e.preventDefault();controls.zoom(Math.exp(-e.deltaY*.0012))},
  dblclick:controls.reset
 }
 const oldTouch=canvas.style.touchAction
 canvas.style.touchAction='none'
 for(const k in events)canvas.addEventListener(k,events[k],{passive:k!=='wheel'})
 return controls
}

// No private faces are kept by the 3D renderer. Even from behind the other
// players, the only faces in this scene are public cards from the game state.
export async function makeScene(canvas,{cardFace,anchor=()=>{}}){
 const [renderer]=await Promise.all([rendererFor(canvas),preparePigments()])
 const soft=renderer.kind==='cpu'
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(45,1,.08,36)
 scene.background=new T.Color(0x0c193e)
 renderer.setClearColor?.(0x0c193e,1)
 const room=topchan(scene), controls=orbitControls(canvas)
 let state=null,me=0,deal=null,take=null,lastTable=[],time=0,previous=0,hideAt=0
 let paused=false,disposed=false,frame,w=0,h=0
 const seats3=arr4(()=>child(scene))
 const people=arr4(()=>null),emotions=arr4(()=>null),plays=arr4(()=>null)
 const surface=new T.PlaneGeometry(1,1)
 const materials=new Map()
 function material(code){
  if(!materials.has(code)){
   const tex=new T.CanvasTexture(cardFace(code))
   tex.colorSpace=T.SRGBColorSpace
   tex.anisotropy=4
   materials.set(code,new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,alphaTest:.49}))
  }
  return materials.get(code)
 }
 const back=material('back')
 function plane(g,mat=back){
  const card=new T.Mesh(surface,mat)
  g.add(card)
  return card
 }
 function publicCard(g){
  const card=plane(g),shadow=plane(g,room.shadow)
  function pose(code,x,y,z,width,pitch=-PI/2,angle=0,roll=0){
   card.material=material(code)
   card.scale.set(width,width*1.4,1)
   card.position.set(x,y,z)
   card.rotation.set(pitch,angle,roll,'YXZ')
   shadow.position.set(x,.003,z+.006)
   shadow.scale.set(width*1.49,width*1.91,1)
   shadow.rotation.set(-PI/2,angle,0,'YXZ')
   shadow.visible=y<.26&&width>.015
   card.visible=true
  }
  function hide(){card.visible=false;shadow.visible=false}
  hide()
  return {card,pose,hide}
 }
 const handsShadow=seats3.map(g=>{
  const o=plane(g,room.shadow)
  o.scale.set(.82,.58,1)
  o.rotation.x=-PI/2
  o.position.set(.061,.004,.548)
  return o
 })
 const played=seats3.map(publicCard)
 const exposed=seats3.map(publicCard)
 const fan=seats3.map(g=>{
  const pivot=child(g)
  const cards=Array.from({length:13},()=>plane(pivot))
  return {pivot,cards}
 })
 // Individual backs stay attached to the gripping hand during all idle poses.
 function holding(i,n,x,y,z){
  const {pivot,cards}=fan[i]
  pivot.position.set(x,y,z)
  pivot.rotation.set(.24,.27,.07,'YXZ')
  const step=min(.181,1.63/max(1,n-1))
  for(const [j,c] of cards.entries()){
   c.visible=j<n
   if(!c.visible)continue
   const angle=(j-(n-1)/2)*step
   c.rotation.z=-angle
   c.scale.set(.129,.181,1)
   c.position.set(.133*sin(angle),.133*cos(angle),.0022*j)
  }
 }
 // Two half-decks are riffled at the dealer. Packets then follow the
 // throwing hand before travelling in clockwise order across the felt.
 function layer(g,n){
  return Array.from({length:n},(_,j)=>{
   const p=plane(g)
   p.position.set(j*.0018,j*.004,0)
   p.rotation.x=-PI/2
   p.scale.set(.14,.196,1)
   return p
  })
 }
 const halves=[child(scene),child(scene)]
 const pack=halves.map(g=>layer(g,7))
 const packets=Array.from({length:16},()=>{
  const root=child(scene)
  return {root,cards:layer(root,5)}
 })
 function dealTrack(data){
  const {dealer,step='full',up=state?.up||[]}=data
  const seq=[]
  const holder=(dealer+1)%4
  const rounds=step==='first'?[5]:[5,4,3,1]
  for(const n of rounds)for(let j=0;j<4;j++){
   const seat=(holder+j)%4
   if(step==='first'&&j>0 || step==='rest'&&n===5&&j===0)continue
   seq.push({seat,n,open:n===1&&up?.[seat]})
  }
  const standard={first:1900,rest:3600,full:5200}[step]
  const duration=data.duration||standard
  const speed=min(1,duration/standard)
  const shuffle=(step==='rest'?125:step==='first'?1070:895)*speed
  const flight=470*speed
  const gap=(duration-shuffle-flight-80*speed)/max(1,seq.length-1)
  seq.forEach((p,j)=>p.start=shuffle+gap*j)
  return {dealer,holder,step,seq,duration,shuffle,flight,gap,started:performance.now()}
 }
 const upX=i=>i===me?-.346:.341
 const origin=vector(),target=vector(),local=vector(),axisY=vector(0,1,0)
 function distribute(now){
  for(const p of packets)p.root.visible=false
  for(const half of halves)half.visible=false
  if(deal&&now-deal.started>=deal.duration)deal=null
  const holdingDeck=!deal&&state.phase==='choose'
  if(!deal&&!holdingDeck)return
  const {dealer,holder,step,seq,shuffle,flight,gap,started,duration}=deal??{
   dealer:state.dealer,holder:state.holder,step:'rest',seq:[],shuffle:200,flight:0,gap:200,started:now,duration:1000
  }
  const elapsed=max(0,now-started)
  const parent=seats3[dealer]
  const n=arr4(i=>step==='rest'&&holder===i?5:0)
  const open=arr4(()=>null)
  const t=elapsed/shuffle,cut=pulse(t,0,.21,.49,.88)
  const toss=max(0,elapsed-shuffle)/gap
  const thrown=min(seq.length,Math.floor(toss)+Number(elapsed>=shuffle))
  const wave=sin(toss*2*PI)*.5+.5
  const stretch=pulse(elapsed,shuffle-168,shuffle,duration-flight,duration-44)
  const offset=step==='rest'?0:cut
  const reach=holdingDeck?0:stretch*wave
  const a=.039+offset*.104
  const b=.16+.025*sin(t*15)*offset
  for(const [j,half] of halves.entries()){
   const s=j*2-1
   half.visible=true
   half.position.set((j?.057:-.014)+s*offset*.10,b+.025*j,.482+s*.038*offset)
   half.rotation.set(.12*offset,-s*offset*.2,-s*offset*.35)
   const remain=holdingDeck?13:step==='first'?14-thrown:14*(1-thrown/seq.length)
   for(const [k,item] of pack[j].entries())item.visible=(k*2+j)<remain
   if(half.parent!==parent)parent.add(half)
  }
  for(const [j,p] of seq.entries()){
   if(elapsed<p.start)continue
   const u=clamp((elapsed-p.start)/flight)
   if(u>=1){
    n[p.seat]+=p.n
    if(p.open)open[p.seat]=p.open
    continue
   }
   const {root,cards}=packets[j]
   root.visible=true
   origin.set(-.098,.23,.59).applyMatrix4(parent.matrixWorld)
   target.set(p.open?upX(p.seat):.162,p.open?.014:.21,p.open?.742:.392).applyMatrix4(seats3[p.seat].matrixWorld)
   root.position.lerpVectors(origin,target,ease(u))
   root.position.y+=.204*sin(PI*u)
   const diff=((p.seat-dealer+4)%4)
   // The far side has its own front-facing UVs once the card flips over.
   const pitch=p.open?PI*((u<.5?0:1)-ease(u)):1.28*ease(u)
   root.rotation.set(pitch,parent.rotation.y-PI/2*(diff>2?diff-4:diff)*ease(u),.21*sin(PI*u),'YXZ')
   for(const [k,c] of cards.entries()){
    c.visible=k<p.n
    if(!c.visible)continue
    c.material=p.open&&u>=.5?material(p.open):back
    const scale=.14+(p.open?.105:0)*u
    c.scale.set(scale,scale*1.4,1)
    c.position.x=k*(.003+.014*sin(PI*u))
    c.rotation.y=k*.047*sin(PI*u)
   }
  }
  return {n,open,dealer,a,b,reach}
 }
 function show(stateNext,players=[],mySeat=0){
  if(!stateNext)return
  if(state?.table?.length)lastTable=state.table.slice()
  if(me!==mySeat || stateNext.deal!==state?.deal){
   plays.fill(null);emotions.fill(null);hideAt=0;take=null
   if(stateNext.dealer!==deal?.dealer)deal=null
  }
  me=mySeat>=0?mySeat:0
  state=stateNext
  for(const i of seats){
   const g=seats3[i]
   const a=(2-((i-me+4)%4))*PI/2
   g.position.set(-R*sin(a),0,-R*cos(a))
   g.rotation.y=a
   g.updateMatrixWorld()
   const id=cast.includes(players[i]?.avatar)?players[i].avatar:cast[i]
   if(people[i]?.id!==id){
    if(people[i]){
     people[i].root.removeFromParent()
     release(people[i].root)
    }
    people[i]=performer(id)
    g.add(people[i].root)
   }
  }
 }
 function event(kind,data={}){
  const started=performance.now(),i=data.seat
  if(kind==='deal'){
   deal=dealTrack(data)
   hideAt=deal.step==='first'?0:started+deal.duration+2000
   take=null;plays.fill(null);emotions.fill(null)
  }else if(kind==='play'){
   plays[i]={...data,started}
   if(hideAt>started)hideAt=started
   if(data.call)emotions[i]={action:'salute',started}
  }else if(kind==='take'){
   take={seat:i,started,table:[...(state?.table?.length===4?state.table:lastTable.length===4?lastTable:state?.history?.at(-1)?.table||[])]}
   emotions[i]={action:'respect',started}
  }else if(kind==='emotion')emotions[i]={action:data.action,started}
 }
 function pose(i,now,dt,distribution){
  const rig=people[i]
  const mood=emotions[i],p=plays[i]
  const g=seats3[i]
  const elapsed=mood?(now-mood.started)/1000:10
  const focus=i===state.turn
  const u=p?clamp((now-p.started)/560):1
  const action=elapsed<2.8?mood?.action:'idle'
  const looking=(state.turn-i+4)%4
  rig.update({time,dt,focus,action,elapsed,look:looking===3?.8:looking===1?-.8:0,voice:p?.call&&u<1?abs(sin(u*15))*.82:0})
  const distributing=distribution?.dealer===i
  const retract=distribution?0:curve(now,hideAt,hideAt+395)
  const up=distribution?distribution.open[i]:hideAt>0&&retract<1?state.up?.[i]:null
  const n=max(0,(distribution?distribution.n[i]:(state.counts?.[i]??0))-(up?1:0))
  const wave=sin(time*1.64+i*2)
  const lift=.013*wave+(focus?.033:0)
  const lean=pulse(u,0,.18,.31,.63)
  const push=pulse(u,.2,.51,.59,1)
  const lp=.178+.021*wave-.06*lean
  const ly=.176+lift-.036*lean
  const lz=.392+.015*wave+.041*lean
  const{l,r,body}=rig
  if(distributing){
   const {a,b,reach}=distribution
   grip(l,.116+a,b-.012,.401,0,-.61,.91,.76)
   grip(r,-.08-a-.043*reach,b+.068+reach*.033,.402+.17*reach,-.05,.44,-.38,.38)
  }else{
   if(n)grip(l,lp+.043,ly-.039,lz-.074,-.46,-.49,.94,.78)
   else grip(l,.246,.091,.396,.153,-.38,.11,.215)
   if(take?.seat===i){
    const pull=pulse(now-take.started,0,128,212,517)
    grip(r,-.239+.156*pull,.091+.041*pull,.401+.255*pull,.147,.42,-.164,.2+.343*pull)
   }else if(u<1 || action==='idle'){
    grip(r,-.234+.216*lean+.078*push,.086+.147*lean+.059*push,.401-.033*lean+.247*push,.105-.23*lean,.41+.28*lean,-.12-.61*lean,.21+.38*lean)
   }
  }
  handsShadow[i].position.z=.53+.082*push
  holding(i,distributing?0:n,lp,ly,lz)
  rig.leftIK(body);rig.rightIK(body)
  if(up&&up!==p?.card){
   const v=ease(retract)
   exposed[i].pose(v<.48?up:'back',upX(i)*(1-v)+lp*v,.011+.24*v+.08*sin(v*PI),.742+v*(lz-.742),.245-v*.12,-PI/2-v*1.42,.26*v)
  }
  else exposed[i].hide()
  const item=state.table?.find(c=>c.seat===i)
  const collecting=take?.table.find(c=>c.seat===i)
  const value=collecting?.card||(u<1?p?.card:item?.card)
  if(!value || deal){played[i].hide();return}
  // Stack in trick order, with the corner indices of earlier plays exposed.
  const stack=collecting?take.table:state.table
  const order=max(0,stack.findIndex(c=>c.seat===i))
  const base=seats3[me].rotation.y
  const offset=order-1.5
  const leanYaw=base+.59+PI
  const turn=Math.atan2(sin(leanYaw-g.rotation.y),cos(leanYaw-g.rotation.y))
  const scale=.519
  target.set(offset*.176,0,offset*.066).applyAxisAngle(axisY,leanYaw)
  g.worldToLocal(target)
  const endX=target.x,endZ=target.z
  let x=endX,y=.012+order*.007,z=endZ,width=scale
  const endAngle=turn-.104*offset+(order%2?.042:-.018)
  let pitch=-PI/2,angle=endAngle
  if(collecting){
    const slide=clamp((now-take.started)/550)
    const v=curve(slide,.09,.98)
    const align=curve(slide,0,.52)
    target.set(.045,.17,.45).applyMatrix4(seats3[take.seat].matrixWorld)
    g.worldToLocal(target)
    x=endX*(1-align)+target.x*v
    z=(R+(endZ-R)*(1-align))*(1-v)+target.z*v
    y+=.19*v+.08*sin(slide*PI)+.007*order*v
    width*=1-curve(slide,.4,1)
    angle=turn+(endAngle-turn)*(1-align)+.71*v
  }else if(u<1){
    const from=curve(u,0,.18),gone=curve(u,.19,.91)
    x=(.171-.244*from)*(1-gone)+endX*gone+.047*sin(PI*gone)
    z=.424+(endZ-.424)*gone
    y+=(.20+lift)*(1-gone)+.133*sin(gone*PI)+.012*sin(PI*curve(u,.9,1))
    width=.14+gone*(width-.14)
    pitch=.24-(PI/2+.24)*curve(u,.17,.76)
    angle=.26*(1-gone)+endAngle*gone-.128*sin(PI*gone)
  }
  played[i].pose(u<.34?'back':value,x,y,z,width,pitch,angle,0)
 }
 function resize(){
  const width=canvas.clientWidth,height=canvas.clientHeight
  if(!width||!height)return false
  if(w!==width||h!==height){
   w=width;h=height
   const dpr=min(soft?1:2,globalThis.devicePixelRatio||1,Math.sqrt((soft?530000:2100000)/(w*h)))
   renderer.setSize(Math.round(w*dpr),Math.round(h*dpr),false)
  }
  return true
 }
 function draw(now){
  if(disposed||paused)return
  frame=requestAnimationFrame(draw)
  if(!state||document.hidden||now-previous<(soft?60:25)||!resize())return
  const dt=clamp((now-previous)/1000,.001,.09)
  previous=now
  time+=dt
  controls.placement(camera,w,h,!deal&&(state.phase==='play'||state.phase==='trick')&&(state.table?.length||state.history?.length),dt)
  room.update(camera,time)
  if(take&&now-take.started>550)take=null
  const distribution=distribute(now)
  for(const i of seats){
   pose(i,now,dt,distribution)
   // Screen labels sit below near shoulders and above far heads.
   const g=seats3[i],near=(g.position.x*camera.position.x+g.position.z*camera.position.z)/(R*Math.hypot(camera.position.x,camera.position.z))
   const front=near>.73
   local.set(0,front?.022:1.078,front?-.13:.02).applyMatrix4(g.matrixWorld).project(camera)
   anchor(i,(local.x*.5+.5)*w,(.5-local.y*.5)*h,abs(local.x)<1.11&&abs(local.y)<1.16&&local.z<1)
  }
  renderer.render(scene,camera)
 }
 function pause(v=true){
  paused=!!v
  cancelAnimationFrame(frame)
  if(!paused&&!disposed)frame=requestAnimationFrame(draw)
 }
 function dispose(){
  disposed=true
  pause()
  controls.remove()
  release(scene)
  room.dispose()
  for(const m of materials.values()){m.map.dispose();m.dispose()}
  renderer.dispose?.()
 }
 frame=requestAnimationFrame(draw)
 return {show,event,pause,dispose,reset:controls.reset,orbit:controls.orbit,zoom:controls.zoom,software:soft}
}
