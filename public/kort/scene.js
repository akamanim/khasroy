import * as T from '../poker/three/three.js'
import {actor, child, sleeves, seated} from './actors.js'
import {preparePigments} from '../poker/three/pigments.js'
import {topchan} from './topchan.js'
import {dealPlan,trickTime} from './dealing.js?v=kort-26c'
import {seatRadius as R,pileAt,collect,width as packetWidth,landing,playWidth} from './tricks.js?v=kort-26c'
import {outfit} from './gear.js?v=kort-26c'

const {sin, cos, PI, min, max, abs}=Math
const clamp=(v,a=0,b=1)=>Math.min(b,Math.max(a,v))
const ease=t=>clamp(t)**2*(3-2*clamp(t))
const curve=(t,start,end)=>ease((t-start)/(end-start))
const pulse=(t,a,b,c,d)=>curve(t,a,b)*(1-curve(t,c,d))
const seats=[0,1,2,3]
const cast=[0,2,3,5,6,7,9,11,13]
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
// A gesture is blended from the same resting wrist positions as throwing a
// card. The left hand always carries its fan along with it, backs facing out.
function gesture({l,r},fan,action,t){
 const blend=pulse(t,0,.38,1.78,2.42)
 const beat=sin(t*15.7),sway=sin(t*10.1)
 function right(x,y,z,pitch,yaw,roll,curl){
  const mix=(a,b)=>a+(b-a)*blend
  grip(r,mix(-.234,x),mix(.086,y),mix(.401,z),mix(.105,pitch),mix(.41,yaw),mix(-.12,roll),mix(.21,curl))
 }
 function left(x,y,z){
  for(const p of [l,fan]){
   p.position.x+=x*blend
   p.position.y+=y*blend
   p.position.z+=z*blend
  }
 }
 switch(action){
  case 'wave':
   right(-.469+.064*sway,.656+.019*beat,.222,-1.43+.45*sway,1.22,1.62,.037)
   break
  case 'salute':
   right(-.288,.723,.273,-.57,1.87,1.35,.018)
   break
  case 'win':
   right(-.456,.701+.126*sway,.168,-1.38,.07,.72,1.34)
   left(.096,.101-.023*sway,0)
   break
  case 'laugh':
   right(-.145,.349+.029*beat,.254,-.27,1.52,1.36,.44)
   left(.063,.018*beat,0)
   break
  case 'respect':
   right(-.104,.355+.024*sin(PI*t),.262+.027*beat,-.27,1.64,1.53,.094)
   left(.068,-.012,0)
   break
  case 'facepalm':
   right(-.092+.013*sin(t*9),.654,.411,-1.27,.786,-.58,.083)
   left(.061,-.029,0)
   break
  case 'clap':{
   // Tap the supporting hand, keeping the cards in its grip.
   const open=(1+beat)*.5
   right(.049-.227*open,.22+.036*open,.343,-.816,.12,-1.48,.11)
   left(-.081+.03*open,.105,.042)
   break
  }
  case 'shrug':
   right(-.495,.39+.015*sway,.331,-.356,-.159,2.99,.181)
   left(.22,.227+.016*sway,-.07)
   break
  default:right(-.234,.086,.401,.105,.41,-.12,.21)
 }
}
// A single dynamic mesh keeps the 52 flexing backs to one draw call.
// All coordinates are in the dealer's seat space. The same clock drives
// both thumbs, the two cascades and the server's first packet.
function riffleDeck(group,back){
 const segments=10, count=52, vertices=count*(segments+1)*2
 const geom=new T.BufferGeometry()
 const pos=new T.BufferAttribute(new Float32Array(vertices*3),3)
 const normal=new T.BufferAttribute(new Float32Array(vertices*3),3)
 const uv=new T.BufferAttribute(new Float32Array(vertices*2),2),indices=[]
 for(let k=0,v=0;k<count;k++)for(let j=0;j<=segments;j++,v+=2){
  uv.setXY(v,0,j/segments);uv.setXY(v+1,1,j/segments)
  normal.setXYZ(v,0,1,0);normal.setXYZ(v+1,0,1,0)
  if(j)indices.push(v-2,v-1,v,v-1,v+1,v)
 }
 geom.setIndex(indices)
 geom.setAttribute('position',pos.setUsage(T.DynamicDrawUsage))
 geom.setAttribute('normal',normal)
 geom.setAttribute('uv',uv)
 const mesh=new T.Mesh(geom,back)
 mesh.frustumCulled=false
 group.add(mesh)

 function pose(t){
  const split=curve(t,.04,.226),join=curve(t,.548,.745)
  const work=pulse(t,0,.25,.76,1),turn=pulse(t,.063,.227,.877,1)
  const place=curve(t,.178,.344),square=curve(t,.841,.959)
  const load=curve(t,.195,.336),arch=curve(t,.59,.718)
  const release=curve(t,.692,.886)
  const lift=sin(PI*split),settle=sin(PI*square)
  const width=.14+.053*work,length=width*1.4
  const y=.16-.081*work+.057*lift+.041*arch*(1-release)-.018*settle
  const z=.482+.294*work
  mesh.position.set(.04*(1-work),y,z)
  mesh.rotation.y=(1-turn)*PI/2
  const span=(.196*split-.105*place)*(1-join)
  const depth=.00104+.00057*work
  for(let k=0,v=0;k<count;k++){
   // Split top from bottom. Alternate the two thumbs from bottom to top,
   // leaving every released card in its own final layer.
   const sign=k%2?1:-1, half=k>>1
   const h=half+(sign>0?26:0)
   const spring=curve(t,.322+k*.00387,.371+k*.00387)
   const fall=curve(t,.696+k*.00242,.758+k*.00242)
   const angle=1.375*load*(1-spring)
   const bridge=1.24*arch*(1-fall)
   const level=(h+(k-h)*split)*depth+.046*lift*sign
   const scatter=work*(1-square)
   const x=sign*(span+.008*sin(k*4.31)*scatter)
   const dz=.046*sign*sin(PI*split)+(.012*sin(k*3.73)+.023*sign*(1-place))*scatter
   // Integrate the tangent of each strip along an arc. The stock keeps
   // its length while the inner corners bend and snap past one another.
   for(let j=0;j<=segments;j++){
    const u=j/segments,q=u-.5
    const a=angle*u,b=2*bridge*q
    const longitudinal=angle>.0001?length*(.5-sin(a)/angle):
      bridge>.0001?-length*sin(b)/(2*bridge):-q*length
    const bend=angle>.0001?length*(1-cos(a))/angle:
      bridge>.0001?length*(cos(b)-cos(bridge))/(2*bridge):0
    const px=x+sign*longitudinal,py=level+bend
    pos.setXYZ(v++,px,py,dz-width*.5)
    pos.setXYZ(v++,px,py,dz+width*.5)
   }
  }
  pos.needsUpdate=true
  const curl=.47+.43*load*(1-curve(t,.33,.57))+.27*arch*(1-release)
  const press=.017*sin(PI*curve(t,.33,.57))+.012*settle
  const separation=.137+span+.03*turn-.024*join*(1-square)
  return {work,y,z,curl,press,separation,lift,load:load*(1-curve(t,.33,.57)),arch:arch*(1-release)}
 }
 return {mesh,pose}
}

function shufflePose(rig,m){
 const {work,y,z,curl,press,separation,lift,load,arch}=m
 const {body,head,l,r}=rig
 body.rotation.x+=work*.235
 body.position.z+=work*.074
 body.updateMatrix()
 head.rotation.x+=work*.076
 for(const hand of [l,r]){
  const s=hand===l?1:-1
  grip(hand,s*separation+.0185*(1-work),y+.028-(1-work)*s*.04+.045*lift*s+.04*load+.019*arch-press,
   z-.081-.022*work+.046*s*lift,
   -.026+.058*work-.13*load+.17*arch,
   -s*(.52+.105*work)-.085*(1-work),
   s*(.645+.16*work+.245*load-.28*arch)+.265*(1-work),
   curl+(1-work)*(s*.19+.10))
 }
}

export function orbitControls(canvas){
 const home=.765,elevation=.57
 let yaw=home,tilt=elevation,mag=1,dragging=false,pinching=false
 const pointers=new Map()
 function dist(){
  const [a,b]=pointers.values()
  return b?Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY):0
 }
 const controls={
  orbit(a,b=0){yaw+=a;tilt=clamp(tilt+b,.11,1.515)},
  zoom(f){mag=clamp(mag*f,.81,1.5)},
  reset(){pointers.clear();dragging=pinching=false;yaw=home;tilt=elevation;mag=1},
  placement(camera,w,h){
   // Yaw and elevation are independent. Keep the chosen orbit across
   // tricks, even when the player looks over a shoulder at table level.
   const asp=w/h,wide=asp>1.65,tall=asp<.79,d=5.85
   const fov=max(3.92/asp,wide?4.36:4.68)/mag
   const aim=.10,center=tall?.405:wide?.45:.424
   camera.fov=2*Math.atan(fov/(2*d))*180/PI
   camera.aspect=asp
   camera.position.set(sin(yaw)*d*cos(tilt),aim+d*sin(tilt),cos(yaw)*d*cos(tilt))
   camera.lookAt(0,aim,0)
   camera.setViewOffset(w,h,0,(.5-center)*h,w,h)
   camera.updateProjectionMatrix()
   camera.updateMatrixWorld()
   // Keep the chosen view, even if a hat hides the trick. The seat tags
   // can show the public indices until the table is in clear view again.
   return tilt<.36 || tilt<.89 && abs(sin(yaw*2))<.74
  },
  remove(){for(const k in events)canvas.removeEventListener(k,events[k]);canvas.style.touchAction=oldTouch}
 }
 function done(e){
  pointers.delete(e.pointerId)
  // Lifting one finger after a pinch must not turn the table.
  if(!pointers.size)dragging=pinching=false
 }
 const events={
  pointerdown(e){
   if(e.button!==0||pointers.size>=2||(!pointers.size&&!e.isPrimary))return
   pointers.set(e.pointerId,e)
   if(pointers.size===2)pinching=true
   canvas.setPointerCapture?.(e.pointerId)
  },
  pointermove(e){
   const p=pointers.get(e.pointerId)
   if(!p)return
   const dx=p.clientX-e.clientX,dy=e.clientY-p.clientY
   if(pinching){
    const d=dist()
    pointers.set(e.pointerId,e)
    const next=dist()
    if(d>12&&next>12)controls.zoom(next/d)
    return
   }
   const distance=Math.hypot(dx,dy)
   const dead=e.pointerType==='mouse'?3:8
   if(!dragging&&distance<=dead)return
   const scale=clamp(2.15/canvas.clientWidth,.0035,.006)*(dragging?1:1-dead/distance)
   dragging=true
   pointers.set(e.pointerId,e)
   controls.orbit(dx*scale,dy*scale)
  },
  pointerup:done,pointercancel:done,lostpointercapture:done,
  wheel(e){e.preventDefault();controls.zoom(Math.exp(-e.deltaY*.001))},
  dblclick:controls.reset
 }
 const oldTouch=canvas.style.touchAction
 canvas.style.touchAction='none'
 for(const k in events)canvas.addEventListener(k,events[k],{passive:k!=='wheel'})
 return controls
}

// No private faces are kept by the 3D renderer. Even from behind the other
// players, the only faces in this scene are public cards from the game state.
export async function makeScene(canvas,{cardFace,anchor=()=>{},voiceLevel=()=>0}){
 const [renderer]=await Promise.all([rendererFor(canvas),preparePigments()])
 const soft=renderer.kind==='cpu'
 const scene=new T.Scene(), camera=new T.PerspectiveCamera(45,1,.08,36)
 scene.background=new T.Color(0x251421)
 renderer.setClearColor?.(0x251421,1)
 const room=topchan(scene), controls=orbitControls(canvas)
 let state=null,me=0,deal=null,take=null,motion=null,time=0,previous=0,hideAt=0
 let paused=false,disposed=false,frame,w=0,h=0
 const seats3=arr4(()=>child(scene))
 const people=arr4(()=>null),emotions=arr4(()=>null),plays=arr4(()=>null)
 const surface=new T.PlaneGeometry(1,1)
 const materials=new Map()
 function material(code){
  if(!materials.has(code)){
   const tex=new T.CanvasTexture(cardFace(code,true))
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
  return {card,pose,hide,shadow}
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
 // Offset each card to the same side of its radial line so the four
 // footprints interlock with a gap. Keep space for the piles at radius .706.
 const cardRadius=.34,offset=.154
 // The deck artwork stays attached to the mesh through flight, landing and
 // collection. Only the player's name faces the camera.
 const labels=seats3.map(g=>{
  const ink=document.createElement('canvas')
  ink.width=384;ink.height=100
  const tex=new T.CanvasTexture(ink)
  tex.colorSpace=T.SRGBColorSpace
  const text=plane(g,new T.MeshBasicMaterial({map:tex,side:T.DoubleSide,alphaTest:.14,transparent:true,depthWrite:false}))
  // An arm or hat may pass in front of the table when orbiting.
  text.material.depthTest=false
  text.renderOrder=30
  text.visible=false
  let name='',inkWidth=0
  function write(player,own,ally){
   const value=own?'Ты':player?.name||'Игрок'
   const next=value+ally
   if(name===next)return
   name=next
   const c=ink.getContext('2d')
   c.clearRect(0,0,384,100)
   c.font='bold 67px K,Arial,sans-serif'
   c.textAlign='center';c.textBaseline='middle'
   c.lineJoin='round';c.lineWidth=16
   c.strokeStyle='#0c1320'
   c.fillStyle=ally?'#b1ffe9':'#ffddad'
   const chars=Array.from(value)
   const nick=chars.length>7?chars.slice(0,6).join('')+'…':value
   inkWidth=min(354,c.measureText(nick).width)/100
   c.strokeText(nick,192,53,354)
   c.fillText(nick,192,53,354)
   text.material.map.needsUpdate=true
  }
  function label(){
   text.visible=true
   const toCam=Math.atan2(camera.position.x,camera.position.z)-g.rotation.y
   text.quaternion.copy(g.quaternion).invert().multiply(camera.quaternion)
   const units=2*camera.position.length()*Math.tan(camera.fov*PI/360)/h
   const height=clamp(units*18,.118,.177)
   const outer=.652+height*(.42+.35*inkWidth*abs(sin(toCam))**3)
   text.position.set(offset,.035,R-outer)
   text.scale.set(height*3.84,height,1)
  }
  return {write,label,text}
 })
 // Only public trick winners determine the resting piles. The same thirteen
 // groups are reused after a reconnect, seat change, new game or redeal.
 const won=Array.from({length:13},()=>{
  const root=child(scene)
  const shade=plane(root,room.shadow)
  shade.position.set(.002,.002,.007)
  shade.rotation.x=-PI/2
  shade.scale.set(.22,.286,1)
  for(let j=0;j<4;j++){
   const card=plane(root)
   card.rotation.set(-PI/2,(3-j)*.019,0,'YXZ')
   card.position.set((j-3)*.0019,.007+.006*j,(j-3)*.0024)
   card.scale.set(packetWidth,packetWidth*1.4,1)
  }
  root.visible=false
  return root
 })
 const totals=[0,0,0,0]
 function restoreTricks(){
  totals.fill(0)
  for(const g of won)g.visible=false
  for(const [n,trick] of state.history.entries()){
   const i=trick.winner
   const slot=pileAt(totals[i]++)
   const g=won[n]
   if(g.parent!==seats3[i])seats3[i].add(g)
   g.position.set(slot.x,0,slot.z)
   g.rotation.y=slot.turn
   g.visible=true
  }
  if(state.phase==='trick'){
   const i=state.turn,slot=pileAt(totals[i])
   const g=won[state.history.length]
   if(g.parent!==seats3[i])seats3[i].add(g)
   g.position.set(slot.x,0,slot.z)
   g.rotation.y=slot.turn
   g.visible=!take||!!motion&&motion.t>=landing
  }
 }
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
 const riffle=riffleDeck(scene,back)
 const stack=child(scene,.04,.16,.482)
 const pack=layer(stack,14)
 for(const [k,item] of pack.entries())item.position.set(0,k*.004,0)
 const packets=Array.from({length:16},()=>{
  const root=child(scene)
  return {root,cards:layer(root,5)}
 })
 function dealTrack(data){
  const {dealer,step='full',up=state?.up||[]}=data
  const plan=dealPlan(step,dealer,data.duration)
  for(const p of plan.seq)if(p.reveal)p.open=up[p.seat]
  return {...plan,duration:plan.duration-plan.offset,started:performance.now()}
 }
 const upX=i=>i===me?-.346:.341
 const origin=vector(),target=vector(),local=vector()
 function distribute(now){
  for(const p of packets)p.root.visible=false
  stack.visible=riffle.mesh.visible=false
  if(deal&&now-deal.started>=deal.duration)deal=null
  const holdingDeck=!deal&&state.phase==='choose'
  if(!deal&&!holdingDeck)return
  const {dealer,holder,step,seq,shuffle,flight,started,offset:elapsedBefore}=deal??{
   dealer:state.dealer,holder:state.holder,step:'rest',seq:[],shuffle:200,flight:0,started:now,offset:0
  }
  const elapsed=max(0,now-started)+elapsedBefore
  const parent=seats3[dealer]
  const n=arr4(i=>step==='rest'&&holder===i?5:0)
  const open=arr4(()=>null)
  if(step!=='rest'&&elapsed<shuffle){
   if(riffle.mesh.parent!==parent)parent.add(riffle.mesh)
   riffle.mesh.visible=true
   return {n,open,dealer,riffle:riffle.pose(elapsed/shuffle)}
  }
  // One hand motion per actual packet. No phantom throws in the breaks.
  let reach=0,left=step==='rest'?47:52
  for(const p of seq){
   if(elapsed<p.start)break
   left-=p.n
   reach=pulse(elapsed-p.start,0,126,176,465)
  }
  if(stack.parent!==parent)parent.add(stack)
  stack.visible=left>0
  for(const [k,item] of pack.entries())item.visible=k<Math.ceil(14*left/52)
  for(const [j,p] of seq.entries()){
   if(elapsed<p.start)continue
   const u=clamp((elapsed-p.start)/flight)
   const own=p.seat===dealer
   if(u>=1){
    n[p.seat]+=p.n
    if(p.open)open[p.seat]=p.open
    // The dealer's hands are busy. Leave his packets on the felt until
    // the entire deal is done, with the thirteenth shown by pose() as usual.
    if(!own)continue
   }
   const {root,cards}=packets[j]
   root.visible=true
   const release=curve(u,0,.17),travel=curve(u,.10,1)
   origin.set(-.101-.034*release,.211+.032*release,.466+.157*release).applyMatrix4(parent.matrixWorld)
   const x=own?.007:.162,y=own?.007+p.wave*.02:.21,z=own?.704:.392
   target.set(x,y,z).applyMatrix4(seats3[p.seat].matrixWorld)
   root.position.lerpVectors(origin,target,travel)
   root.position.y+=.204*sin(PI*travel)
   const diff=((p.seat-dealer+4)%4)
   root.rotation.set(0,parent.rotation.y-PI/2*(diff>2?diff-4:diff)*travel,.15*sin(PI*travel),'YXZ')
   for(const [k,c] of cards.entries()){
    c.visible=k<p.n&&!(u>=1&&p.open&&k===p.n-1)
    if(!c.visible)continue
    // Only the last card of the final four peels away and lands face up.
    // The other three join the private fan without ever revealing their faces.
    const last=p.open&&k===p.n-1
    const flip=last?curve(u,.29,.95):0
    const spread=last?curve(u,.18,1):0
    c.material=last&&flip>=.5?material(p.open):back
    const width=.14+(last?.105*spread:0)
    c.scale.set(width,width*1.4,1)
    c.position.set(k*(.003+.014*sin(PI*u))*(1-spread)+(upX(p.seat)-x)*spread,
      k*.004*(1-spread)+(.014-y)*spread+.10*sin(PI*spread),(.742-z)*spread)
    const pitch=last?PI*((flip<.5?0:1)-flip):own?0:1.28*travel
    c.rotation.set(-PI/2+pitch,k*.047*sin(PI*u),0)
   }
  }
  return {n,open,dealer,reach}
 }
 function show(stateNext,players=[],mySeat=0){
  if(!stateNext)return
  if(stateNext.phase!=='trick'||stateNext.history.length!==state?.history.length){
   take=null;motion=null
  }
  if(me!==mySeat || stateNext.deal!==state?.deal){
   plays.fill(null);emotions.fill(null);hideAt=0;take=null
   deal=null
  }
  me=mySeat>=0?mySeat:0
  state=stateNext
  restoreTricks()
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
   const avatar=people[i],gear=players[i]?.gear||[]
   labels[i].write(players[i],i===me&&!players[i]?.bot,i%2===me%2)
   const key=gear.join(':')
   if(avatar.outfit!==key){
    for(const obj of avatar.attachments||[]){obj.removeFromParent();release(obj)}
    avatar.attachments=outfit(avatar,gear)
    avatar.outfit=key
   }
  }
 }
 const endTurn=i=>.024*sin(i*4+state.history.length*.76)
 // Project the actual slot into CSS pixels. A single foreground card
 // travels from the finger to this pose, then the room takes it over.
 function destination(i){
  if(!state||!resize())return null
  controls.placement(camera,w,h)
  const g=seats3[i],eye=camera.position
  const origin=vector(offset,.012+.007*state.table.length,R-cardRadius).applyMatrix4(g.matrixWorld)
  const distance=-origin.clone().applyMatrix4(camera.matrixWorldInverse).z
  const perspective=.5*h/Math.tan(camera.fov*PI/360)
  const width=playWidth*perspective/distance
  const screen=origin.project(camera),box=canvas.getBoundingClientRect()
  const delta=Math.atan2(eye.x,eye.z)-g.rotation.y-endTurn(i)
  return {x:box.left+w*(.5+.5*screen.x),y:box.top+h*(.5-.5*screen.y),
   roll:.5*Math.atan2(sin(2*delta),cos(2*delta)),pitch:Math.atan2(Math.hypot(eye.x,eye.z),eye.y-.10),
   width,height:width*1.4*.94,perspective}
 }
 function event(kind,data={}){
  const started=performance.now(),i=data.seat
  if(kind==='deal'){
   deal=dealTrack(data)
   hideAt=deal.step==='full'?started+deal.duration+2000:0
   take=null;plays.fill(null);emotions.fill(null)
  }else if(kind==='play'){
   plays[i]={...data,started}
   if(hideAt>started)hideAt=started
   if(data.call)emotions[i]={action:'salute',started}
  }else if(kind==='withdraw'){
   if(plays[i]?.local===data.local){
    plays[i]=null
    emotions[i]=null
    played[i].hide()
   }
  }else if(kind==='take'){
   if(state.phase!=='trick'||state.table.length!==4)return
   take={seat:i,started:started-(data.elapsed||0),slot:pileAt(totals[i])}
   emotions[i]={action:'respect',started:take.started}
  }else if(kind==='emotion')emotions[i]={action:data.action,started}
 }
 function pose(i,now,dt,distribution){
  const rig=people[i]
  const mood=emotions[i],p=plays[i]
  const g=seats3[i]
  const elapsed=mood?(now-mood.started)/1000:10
  const focus=i===state.turn
  const u=p?clamp((now-p.started)/(p.local?360:p.flight||460)):1
  const action=take?.seat===i&&motion?.t<.255?'idle':elapsed<2.8?mood?.action:'idle'
  const looking=(state.turn-i+4)%4
  rig.update({time,dt,focus,action,elapsed,look:looking===3?.8:looking===1?-.8:0,voice:voiceLevel(i)})
  const distributing=distribution?.dealer===i
  const retract=distribution?0:curve(now,hideAt,hideAt+395)
  const up=state.deal!==1?null:distribution?distribution.open[i]:hideAt>0&&retract<1?state.up?.[i]:null
  const item=state.table?.find(c=>c.seat===i)
  const preview=p?.local?.pending&&!item
  const n=max(0,(distribution?distribution.n[i]:(state.counts?.[i]??0))-(up?1:0)-(preview?1:0))
  const wave=sin(time*1.64+i*2)
  const lift=.013*wave+(focus?.033:0)
  const lean=pulse(u,0,.18,.31,.63)
  const push=pulse(u,.2,.51,.59,1)
  const scoop=take?.seat===i?motion:null
  const leanIn=scoop?.bend||0
  const tuck=scoop?scoop.reach*(1-scoop.withdraw):0
  const lp=.178+.021*wave-.06*lean+.173*tuck
  const ly=.176+lift-.036*lean+.074*tuck
  const lz=.392+.015*wave+.041*lean+.172*leanIn-.116*tuck
  const{l,r,body}=rig
  if(distributing&&distribution.riffle)shufflePose(rig,distribution.riffle)
  else if(distributing){
   const {reach}=distribution,a=.039,b=.16
   grip(l,.116+a,b-.012,.401,0,-.61,.91,.76)
   grip(r,-.08-a-.043*reach,b+.068+reach*.033,.402+.17*reach,-.05,.44,-.38,.38)
  }else{
   if(n)grip(l,lp+.043,ly-.039,lz-.074,-.46,-.49,.94,.78)
   else grip(l,.246,.091,.396,.153,-.38,.11,.215)
   if(scoop&&scoop.t>=.255){
    // Pivot at the hips and carry the shoulder over the near table edge.
    // The arm solver then bends the elbow towards the packet's wrist target.
    const {bend,wrist,pinch,flip,place,withdraw,slot}=scoop
    const cross=max(0,slot.x)*place*(1-withdraw)
    body.rotation.x+=(.91-body.rotation.x)*bend+.38*cross
    body.rotation.y+=(.36-body.rotation.y)*bend+.68*cross
    body.rotation.z-=.109*bend
    body.position.z+=.192*bend+.047*tuck
    body.position.y-=.079*bend
    body.position.x+=.086*cross
    body.updateMatrix()
    rig.head.rotation.x-=.489*bend
    rig.head.rotation.y-=.25*bend
    const pivot=sin(flip*PI)
    grip(r,...wrist,.147-.118*tuck,.42-.21*tuck+.42*cross,-.164+1.49*pivot,.2+.245*pinch-.124*bend)
   }else if(u<1 || action==='idle'){
    grip(r,-.234+.216*lean+.078*push,.086+.147*lean+.059*push,.401-.033*lean+.247*push,.105-.23*lean,.41+.28*lean,-.12-.61*lean,.21+.38*lean)
   }
  }
  handsShadow[i].position.z=distributing&&distribution.riffle?distribution.riffle.z:.53+.082*push+.42*leanIn
  holding(i,distributing?0:n,lp,ly,lz)
  if(!distributing&&!scoop&&u===1&&action!=='idle')gesture(rig,fan[i].pivot,action,elapsed)
  rig.leftIK(body);rig.rightIK(body)
  if(up&&up!==p?.card){
   const v=ease(retract)
   exposed[i].pose(v<.48?up:'back',upX(i)*(1-v)+lp*v,.011+.24*v+.08*sin(v*PI),.742+v*(lz-.742),.245-v*.12,-PI/2-v*1.42,.26*v)
  }
  else exposed[i].hide()
  const value=preview?p.card:item?.card
  const handoff=p?.local&&p.card===value?p.local:null
  labels[i].text.visible=false
  if(!value||deal||handoff&&!handoff.ready||state.phase==='trick'&&(!motion||motion.t>=landing)){played[i].hide();return}
  // Every card keeps its own space until the winner collects the trick.
  const order=preview?state.table.length:max(0,state.table.findIndex(c=>c.seat===i))
  const endX=offset,endZ=R-cardRadius
  let x=endX,y=.012+order*.007,z=endZ,width=playWidth
  const endAngle=endTurn(i)
  let pitch=-PI/2,angle=endAngle
  if(motion?.sweep>0){
    const m=motion,winner=seats3[take.seat]
    const level=(order-1.5)*.006
    const turnOver=PI*m.flip
    const align=m.sweep
    target.set(m.x-level*sin(turnOver),m.y+level*cos(turnOver),m.z).applyMatrix4(winner.matrixWorld)
    g.worldToLocal(target)
    x+=(target.x-x)*align
    z+=(target.z-z)*align
    y+=(target.y-y)*align
    width=m.size
    const direction=winner.rotation.y-g.rotation.y+m.slot.turn
    // Choose the shorter flat rotation (the backs are symmetric).
    const delta=direction-endAngle
    angle+=.5*Math.atan2(sin(2*delta),cos(2*delta))*align
    played[i].pose(m.flip<.5?value:'back',x,y,z,width,-PI/2,angle)
    played[i].card.scale.y*=.94+.06*align
    if(align>.55&&order>0)played[i].shadow.visible=false
    if(m.flip>0){
     played[i].card.rotation.set(-PI/2,angle,cos(delta)<0?-turnOver:turnOver,'YZX')
    }
    return
  }else if(!handoff&&u<1){
    const from=curve(u,0,.18),gone=curve(u,.13,.91)
    x=(.171-.244*from)*(1-gone)+endX*gone+.047*sin(PI*gone)
    z=.424+(endZ-.424)*gone
    y+=(.20+lift)*(1-gone)+.133*sin(gone*PI)+.012*sin(PI*curve(u,.9,1))
    width=.14+gone*(width-.14)
    pitch=.24-(PI/2+.24)*curve(u,.17,.76)
    angle=.26*(1-gone)+endAngle*gone-.128*sin(PI*gone)
  }
  const flight=handoff?1:u
  played[i].pose(flight<.34?'back':value,x,y,z,width,pitch,angle,0)
  played[i].card.scale.y*=1-.06*curve(flight,.13,.91)
  if(flight>.83)labels[i].label()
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
  if(!state||document.hidden)return
  const release=plays[me]?.local
  const playing=plays.some(p=>p&&now-p.started<500)
  if((!playing&&now-previous<(soft?60:25))||!resize())return
  const dt=clamp((now-previous)/1000,.001,.09)
  previous=now
  time+=dt
  if(take){
   motion=collect(clamp((now-take.started)/trickTime),take.slot)
   won[state.history.length].visible=motion.t>=landing
  }
  const obscured=controls.placement(camera,w,h)
  room.update(camera,time)
  const distribution=distribute(now)
  for(const i of seats){
   pose(i,now,dt,distribution)
   const index=obscured&&labels[i].text.visible
   if(index)labels[i].text.visible=false
   // Screen labels sit below near shoulders and above far heads.
   const g=seats3[i],near=(g.position.x*camera.position.x+g.position.z*camera.position.z)/(R*Math.hypot(camera.position.x,camera.position.z))
   const front=curve(near,.23,.62)
   local.set(0,1.078-1.056*front,.02-.15*front).applyMatrix4(g.matrixWorld).project(camera)
   anchor(i,(local.x*.5+.5)*w,(.5-local.y*.5)*h,abs(local.x)<1.11&&abs(local.y)<1.16&&local.z<1,index)
  }
  renderer.render(scene,camera)
  if(release?.ready&&!release.landed){
   release.land()
   release.landed=true
  }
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
 return {show,event,destination,pause,dispose,reset:controls.reset,orbit:controls.orbit,zoom:controls.zoom,software:soft}
}
