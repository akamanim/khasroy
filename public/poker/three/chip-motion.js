import * as T from './three.js'
import {point,contact,clamp} from './loft.js'
import {stack} from './props.js'

const {sin,cos,PI,min,max,ceil}=Math
const unit=t=>clamp(t,0,1)
const ease=t=>t*t*(3-2*t)
const mix=(a,b,t)=>a+(b-a)*t
const smooth=(a,b,t)=>ease(unit((t-a)/(b-a)))
const colours=['blue','red','gold','black','green']
const thickness=.016,felt=.003
const temp=point(),angles=new T.Euler(0,0,0,'YXZ'),rotation=new T.Quaternion()
const identity=new T.Quaternion()
const marker=point()
export function chipLane(mobile,pos){
 const side=mobile?[1,-1,-1,1,1,-1][pos]:pos===1||pos===4?-1:1
 return {side,depth:mobile?.865:(pos===1||pos===4?.84:.767)}
}

// Seat-local inverse kinematics. During the lock interval the chip centre and
// the hand's grip socket share the same transform, independent of frame rate.
// Finger joints close only after the open hand has cleared the top of a stack.
export function grasp(g,{hand,prox,tips,index,tip,thumb},s,size){
 const {push,weight,close,x,y,z,inward,lift,roll,air,height}=g
 angles.set(-lift,-s*inward,-s*roll)
 rotation.setFromEuler(angles)
 if(push){
  // The rear of the bank meets the bent pads of four outstretched fingers.
  temp.set(0,-.026*size,.188*size+.051)
 }else{
  // The thumb opposes the two distal fingers around the rim. A larger
  // bundle raises the wrist so the top chip stays below the palm.
  temp.set(-s*.005*size,-.075*size-max(0,height*.5-.016),.098*size)
 }
 temp.applyQuaternion(rotation)
 marker.set(x-temp.x,y-temp.y+air,z-temp.z)
 hand.position.lerp(marker,weight)
 hand.quaternion.slerp(rotation,weight)
 const grip=push?.145:clamp(.306+.185*(size-1),.25,.36)
 const curl=mix(.04,grip,close)
 prox.rotation.x=mix(prox.rotation.x,curl*1.32,weight)
 tips.rotation.x=mix(tips.rotation.x,curl*1.85,weight)
 index.rotation.x=mix(index.rotation.x,curl*(push?1.48:1.57),weight)
 tip.rotation.x=mix(tip.rotation.x,curl*(push?1.93:2.1),weight)
 thumb.rotation.y=mix(thumb.rotation.y,s*mix(-.37,.41,close),weight)
 thumb.rotation.x=mix(thumb.rotation.x,push?.15:mix(.13,.822,close),weight)
 thumb.rotation.z=mix(thumb.rotation.z,0,weight)
}

const supply=money=>Array.from({length:min(5,ceil(money/1750))},(_,i)=>clamp(ceil(money/(525+i*160)),4,12))
const originX=slot=>.28+(slot%3)*.118
const originZ=(slot,depth)=>depth+Math.floor(slot/3)*.114
const rotationY=(i,pos)=>.88*i+1.51*pos
const amount=(p,b)=>(p.total??p.bet??0)-(b.total??b.bet??0)

export function placing(p,b){
 return !!b&&amount(p,b)>0
}

function bind(rack,ground,color,n){
 const obj=stack(color,n)
 obj.castShadow=true
 rack.add(obj)
 const shadow=contact(ground,0,.0016,0,.171,.171,.65)
 return {obj,shadow}
}
function put({obj,shadow},x,y,z,pitch,yaw,roll){
 obj.position.set(x,y,z)
 obj.rotation.set(pitch,yaw,roll,'YXZ')
 shadow.position.set(x+y*.09,.0016,z-y*.11)
 shadow.material.opacity=.64/(1+y*11)
 shadow.scale.set(.172+y*.35,.172+y*.35,1)
}

function launch(wallet,p,b,g,time){
 const all=p.allIn||p.stack===0||(g.event?.id===p.id&&g.event.action==='allin')
 const action=all?'allin':g.event?.id===p.id?g.event.action:'bet'
 // Cosmetic colours and denominations remain local. Only total contribution
 // drives the motion, so a new street (where bet resets to zero) still works.
 if(!wallet.supply.some(Boolean))wallet.supply=supply(b.stack||amount(p,b))
 const slot=wallet.supply.findIndex(n=>n>0)
 const n=wallet.supply[slot]
 // Leave a visible reserve on a short stack. Break the last high-value
 // token into smaller denominations on the next wager if necessary.
 const last=!wallet.supply.slice(slot+1).some(Boolean)
 const count=all?n:min(max(1,n-(last?1:0)),action==='call'?2:action==='raise'?4:3)
 const style=all?'push':action==='raise'||(p.avatar+g.hand)%3!==0?'throw':'carry'
 // Two lanes per seat leave room for pocket cards and the adjacent player.
 // Pull earlier bets into the middle before a re-raise or a full-width shove.
 const pending=wallet.placed.filter(a=>a.clearAt==null)
 const collect=all||pending.length>=2
 if(collect)for(const a of pending)a.clearAt=max(time+.03,a.start+1.13)
 const packet={
  style,slot,count,start:time,action,group:all?wallet.supply.slice():null,
  yaw:rotationY(slot,p.pos),turn:(p.avatar%2===0?1:-1),
  amount:amount(p,b),order:collect?0:pending.length,called:false
 }
 if(all)wallet.supply=[]
 else wallet.supply[slot]=max(last?1:0,n-count)
 packet.base=wallet.supply[slot]||0
 wallet.placed.push(packet)
 wallet.latest=packet
}

// Rebuild mesh references on resize or on another player's action, preserving
// each flight's clock. The refs are detached by the owner's rack.clear().
export function rackChips({u,p,b,g,time,first,reframe,rack,ground,mobile}){
 const {side,depth}=chipLane(mobile,p.pos)
 if(first||!u.wallet){
  u.wallet={supply:supply(p.stack),placed:[],latest:null}
  if(g&&p.bet&&g.phase!=='end')u.wallet.placed.push({
   style:'blind',slot:1,count:min(6,ceil(p.bet/35)),order:0,start:-Infinity,called:true
  })
 }else if(g&&b&&!reframe){
  const w=u.wallet
  w.placed=w.placed.filter(a=>a.clearAt==null||time<=a.clearAt+.38)
  if(!w.placed.includes(w.latest))w.latest=null
  if(placing(p,b))launch(w,p,b,g,time)
  if(!p.bet||g.phase==='end'){
   for(const a of w.placed){
    a.clearAt??=max(time+.03,a.start+1.13)
   }
  }
 }
 const wallet=u.wallet
 if(wallet.supply.some(Boolean))contact(ground,.395*side,.002,depth,.59,.39,.65)
 for(const [i,n] of wallet.supply.entries()){
  if(!n)continue
  const coin=stack(colours[i],n)
  coin.position.set(side*originX(i),felt,originZ(i,depth))
  coin.rotation.y=rotationY(i,p.pos)
  rack.add(coin)
 }
 for(const entry of wallet.placed){
  entry.meshes=[]
  if(entry.group){
   for(const [i,n] of entry.group.entries())if(n){
    entry.meshes.push({...bind(rack,ground,colours[i],n),slot:i})
   }
  }else{
   const parts=entry.style==='throw'?entry.count:1
   for(let j=0;j<parts;j++){
    entry.meshes.push(bind(rack,ground,colours[entry.slot],entry.count/parts))
   }
  }
  entry.side=side
  entry.depth=depth
  entry.mobile=mobile
  entry.toX=side*(.196+.222*entry.order)
  entry.toZ=mobile?1.158:1.072
  entry.fromX=side*originX(entry.slot)
  entry.fromZ=originZ(entry.slot,depth)
  entry.fromY=felt+(entry.base||0)*thickness
  entry.height=entry.count*thickness
  entry.soundAt=entry.style==='push'?.53:entry.style==='carry'?.77:.922
  const seat=u.seat
  const dx=-seat.x,dz=(mobile?-.545:-.433)-seat.z
  entry.endX=dx*cos(seat.yaw)-dz*sin(seat.yaw)
  entry.endZ=dx*sin(seat.yaw)+dz*cos(seat.yaw)
  entry.finished=false
 }
}

function manipulate(a,t){
 const {side,style,height,fromX,fromY,fromZ}=a
 const push=style==='push',toss=style==='throw'
 const weight=smooth(0,.25,t)*(1-smooth(.85,1.23,t))
 const close=smooth(.20,.324,t)*(1-smooth(toss?.635:.757,toss?.731:.842,t))
 const follow=smooth(.44,.74,t)
 const approach=1-smooth(.175,.32,t)
 const withdraw=smooth(.739,.93,t)
 const air=(push?.111:.128)*approach+.127*withdraw+(toss?.045*smooth(.635,.73,t):0)
 if(push){
  // Palm accelerates the bank through the first third of the slide. Once
  // the hand stops, felt friction brings each column to rest.
  const z=pushDepth(a,t)
  const x=side*originX(a.group[1]?1:a.slot)
  return {push,weight,close,follow,side,x,y:min(.057,height*.5+.02),z:min(z,fromZ+.144),air,
    inward:.018,lift:.01+.19*withdraw,roll:.06,height}
 }
 const k=toss?unit((t-.32)/.315):unit((t-.324)/.433)
 const path=ease(k)
 const heave=sin(PI*path)
 let x,y,z,lift,roll,inward
 if(toss){
  const exit=smooth(.515,.701,t)
  x=mix(fromX,side*.241,exit)
  z=mix(fromZ,.918,exit)-.069*heave
  y=mix(fromY+height*.5,.29,smooth(.32,.49,t))-.112*smooth(.49,.58,t)+.06*smooth(.58,.69,t)
  lift=.175*heave-.037*exit
  roll=.444*heave+.077*exit
  inward=.198+.137*heave
 }else{
  x=mix(fromX,a.toX,path)
  z=mix(fromZ,a.toZ-.103,path)
  y=mix(fromY,felt,path)+height*.5+.128*heave
  lift=.084*heave;roll=.081*heave;inward=.16
 }
 return {push,weight,close,follow,side,x,y,z,air,inward,lift,roll,height}
}

function pushDepth(a,t){
 const x=unit((t-.328)/.569)
 // Constant acceleration into release and a longer deceleration afterwards.
 const u=x<.4?x*x/.4:1-(1-x)**2/.6
 return a.fromZ+u*(a.mobile?.281:.265)
}
function advance(a,time,reduced,sound){
 const t=reduced?10:time-a.start
 if(!a.called&&t>=a.soundAt){
  a.called=true
  if(reduced||t-a.soundAt<.24)sound?.('chips',0,a.style==='push'?.44:.35)
 }
 const sweep=a.clearAt==null?0:reduced?1:smooth(a.clearAt,a.clearAt+.38,time)
 if(sweep===1){
  for(const part of a.meshes)part.obj.visible=part.shadow.visible=false
  a.finished=true
  return null
 }
 const push=a.style==='push',toss=a.style==='throw'
 const grip=a.style==='blind'?null:manipulate(a,t)
 const release=toss?.635:.757
 const launch=t>release&&toss?manipulate(a,release):null
 for(const [j,part] of a.meshes.entries()){
  const {obj,shadow}=part
  let x=a.toX,y=felt,z=a.toZ,yaw=a.yaw||0,rx=0,rz=0
  if(push){
   const offset=unit((t-.592)/.306)
   x=a.side*(originX(part.slot)-.014*offset*(1+j%3))
   z=pushDepth(a,t)+originZ(part.slot,0)-originZ(a.slot,0)+.022*offset*(j%3)
   yaw=a.yaw+rotationY(part.slot-a.slot,0)+.19*offset
  }else if(grip&&t<=release){
   const airborne=grip.y-grip.height*.5>felt+.001
   const tilt=airborne?1:0
   // Transform independent ceramic discs through the same wrist frame.
   angles.set(-grip.lift*tilt,-a.side*grip.inward,-a.side*grip.roll*tilt)
   rotation.setFromEuler(angles)
   temp.set(0,(toss?j*thickness:0)-grip.height*.5,0).applyQuaternion(rotation)
   obj.position.set(grip.x,grip.y,grip.z).add(temp)
   obj.quaternion.copy(rotation).multiply(identity.setFromAxisAngle(T.Object3D.DEFAULT_UP,yaw+a.side*(a.style==='carry'?.16:.198)))
   shadow.position.set(obj.position.x,.0016,obj.position.z)
   shadow.material.opacity=.62/(1+obj.position.y*11)
   continue
  }else if(toss){
   const secs=t-release,fall=.287+j*.009
   const progress=unit(secs/fall)
   const bounce=max(0,secs-fall)
   const u=progress*.86+.14*(1-(1-unit(bounce/.13))**2)
   // Each disc has its own travel and spin. The quadratic vertical path has
   // constant acceleration in flight, followed by a short, damped bounce.
   const h=launch.y-a.height*.5+j*thickness
   const spring=.026*sin(PI*unit(bounce/.109))+.005*sin(PI*unit((bounce-.109)/.076))
   x=mix(launch.x,x+a.side*((j%2)*.109-.054),u)
   z=mix(launch.z,z+(j>=2?.109:0)+.013*(j%2),u)
   y=mix(h,felt,progress)+.36*progress*(1-progress)+spring
   const spin=(1.76+j*.64)*u
   yaw+=a.turn*spin
   rx=(.085+.02*j)*sin(PI*progress)+spring*1.7
   rz=-a.side*(.21+j*.015)*sin(PI*progress)-spring*2
  }else if(grip){
   const after=unit((t-release)/.178)
   z-=.103*(1-after)**2
  }
  if(sweep){
   x=mix(x,a.endX,sweep)
   z=mix(z,a.endZ,sweep)
   y+=.056*sin(PI*sweep)
   obj.scale.setScalar(1-.79*smooth(.55,1,sweep))
  }
  put(part,x,y,z,rx,yaw,rz)
 }
 if(t>=1.24&&!a.clearAt)a.finished=true
 return t<1.23?grip:null
}
export function updateChips(u,time,reduced,sound){
 const wallet=u.wallet
 let current=null
 if(wallet)for(const a of wallet.placed){
  if(a.finished)continue
  const grip=advance(a,time,reduced,sound)
  if(a===wallet.latest)current=grip
 }
 return current
}
