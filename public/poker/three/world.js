import * as T from './three.js'
import {point,clamp,lighting,loft,seats,contact} from './loft.js'
import {actor} from './actors.js'
import {table} from './table.js'
import {accessory} from './boutique.js'
import {card,stack} from './props.js'
const {sin,cos,PI,atan}=Math
const ease=u=>u*u*(3-2*u)
const zero=point(0,0,0)
export function disposeFigure(root){
 root.traverse(o=>{
  if(o.isMesh){
   o.geometry.dispose()
   o.material.map?.dispose()
   o.material.dispose()
  }
 })
 root.removeFromParent()
}
export function world({gpu=false}={}){
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,1,.025,42)
 const light=lighting(scene)
 const shade=loft(scene),desk=table()
 scene.add(desk)
 const pieces=new T.Group(),seatShadows=new T.Group(),users=new Map()
 scene.add(pieces,seatShadows)
 let mobile=false,chairs=seats(false),viewState,hand='',prev,born=[],animatePieces=[],pot,finishAt=0,spreadAt=0,selected,award
 const target=point(0,0,0)
 function layout(narrow){
  mobile=narrow
  desk.scale.set(narrow?1.32/2.24:1,1,narrow?2.64/1.38:1)
  desk.switchFelt(narrow)
  chairs=seats(narrow)
  if(viewState)sync(viewState,0,true)
 }
 function motion(id,action,t){
  const u=users.get(id)
  if(u){
   if(action==='peek')u.peek=t
   else if(action==='idle')u.peek=undefined
   u.action=action;u.since=t
  }
 }
 function sync(data,time,reframe=false){
  const {game:g,players,me,key,now}=data
  viewState=data
  const first=key!==hand||!prev, end=g?.phase==='end',show=end&&!first&&prev?.phase!=='end'
  const dealt=(g?.board?.length||0)-(first?0:prev?.board?.length||0)
  for(const [id,u] of users)if(!players.some(p=>p.id===id&&p.avatar===u.avatar&&p.color===u.color)){
   disposeFigure(u.root);users.delete(id)
  }
  if(first){spreadAt=time;award=null;finishAt=-10}
  if(show){finishAt=time;award=players.filter(p=>p.win).sort((a,b)=>b.win-a.win)[0]?.id}
  for(const p of players){
   const seat=chairs[p.pos]
   let u=users.get(p.id)
   if(!u){
    u={...actor(p.avatar,p.color),avatar:p.avatar,color:p.color,action:'idle',since:-10}
    users.set(p.id,u)
    u.root.traverse(m=>{if(m.isMesh){m.castShadow=true;m.receiveShadow=true}})
    scene.add(u.root)
   }
   u.root.position.set(seat.x,0,seat.z)
   u.root.rotation.y=seat.yaw
   u.seat=seat;u.p=p;u.active=g?.players[g.turn]?.id===p.id
   const before=prev?.players?.find(m=>m.id===p.id)
   if(first)motion(p.id,'idle',time)
   else if(!reframe&&before){
    if(show)motion(p.id,p.win?'win':p.folded?'idle':'lose',time+(dealt>0?.53:.14))
    else if(g?.event?.id===p.id&&(g.event.at!==prev.event?.at||g.event.id!==prev.event?.id))motion(p.id,g.event.action,time)
    else if(p.folded&&!before.folded)motion(p.id,'fold',time)
    else if(p.total>before.total)motion(p.id,'bet',time)
    else if(!end&&prev.players[prev.turn]?.id===p.id&&prev.turn!==g.turn)motion(p.id,'check',time)
   }
   if(p.id!==me&&p.peekAt&&p.peekAt!==before?.peekAt&&now-p.peekAt<6500&&!reframe)motion(p.id,'peek',time)
   if(first&&g&&!end&&p.bot&&!p.folded&&!reframe&&p.pos%2===1)motion(p.id,'peek',time+.4+p.pos*.23)
  }
  const token=JSON.stringify([key,mobile,g?.board,g?.phase,g?.pot,players.map(p=>[p.id,p.pos,p.folded,p.stack,p.bet,p.win,p.item])])
  if(token!==selected||reframe){
   selected=token
   pieces.clear()
   seatShadows.traverse(m=>{if(m.isMesh)m.material.dispose()});seatShadows.clear()
   animatePieces=[]
   for(const p of players){
    const seat=chairs[p.pos],b=prev?.players?.find(q=>q.id===p.id)
    const rack=new T.Group()
    rack.position.set(seat.x,0,seat.z);rack.rotation.y=seat.yaw
    pieces.add(rack)
    const ground=new T.Group()
    ground.position.copy(rack.position);ground.rotation.copy(rack.rotation);seatShadows.add(ground)
    contact(ground,0,-.894,.08,1.62,1.72,.97)
    contact(ground,0,.001,.648,.93,.48,.46)
    const side=p.pos===1||p.pos===4?-1:1
    const chips=p.stack>0?Math.min(5,Math.ceil(p.stack/1750)):0
    contact(ground,.395*side,.002,.745,.59,.39,.65)
    for(let i=0;i<chips;i++){
     const coin=stack(['blue','red','gold','black','green'][i],Math.min(12,Math.ceil(p.stack/(525+i*160))))
     coin.position.set(side*(.28+(i%3)*.118),.003,.735+Math.floor(i/3)*.114)
     coin.rotation.y=.88*i+1.51*p.pos;rack.add(coin)
    }
    if(p.item){
     const prop=accessory(p.item)
     prop.position.set(-side*.39,.004,.724)
     prop.rotation.y=(p.pos===0?Math.PI:0)-side*.2
     rack.add(prop);contact(ground,-side*.39,.002,.724,.36,.33,.64)
    }
    if(!g)continue
    const folding=p.folded&&!first&&!b?.folded
    if(!p.folded||folding){
     for(let i=0;i<2;i++){
      // Both cards on the 3D table always use the back texture, at every angle.
      const c=card('',mobile?.154:.18)
      c.rotation.y=(i?-.12:.14)+(p.pos===0?PI:0)
      c.position.set((i?1:-1)*.059,.006+i*.004,.842)
      rack.add(c)
      if(folding)animatePieces.push({obj:c,from:c.position.clone(),to:point(0,.015,1.12),t:time+.1+i*.08,dur:.38,kind:'fold'})
      else if(first&&!reframe)animatePieces.push({obj:c,from:point(0,.15,1.18),to:c.position.clone(),t:time+p.pos*.053+.07*i,dur:.34,kind:'slide'})
      if(!folding)animatePieces.push({obj:c,id:p.id,y:c.position.y,kind:'peek',t:time+(first&&!reframe?p.pos*.053+.07*i+.34:0),dur:1})
     }
    }
    if(p.bet&&!end){
     const delta=stack(p.bet>=200?'blue':'red',Math.min(9,Math.ceil(p.bet/35)))
     delta.position.set(-side*.255,.004,1.012)
     rack.add(delta)
     if(!reframe&&p.bet>b?.bet)animatePieces.push({obj:delta,from:point(-side*.24,.14,.65),to:delta.position.clone(),t:time+.1,dur:.41,kind:'slide'})
    }
   }
   if(g){
    for(const [i,code] of g.board.entries()){
     const m=card(code,mobile?.371:.32)
     m.scale.z*=mobile?1.21:1.16
     m.position.set((i-2)*(mobile?.392:.342),.012,.003)
     pieces.add(m)
     if(!reframe&&(first||i>=prev.board.length)){
      const k=first?i:i-prev.board.length
      animatePieces.push({obj:m,t:time+.09*k,dur:.4,kind:'flip'})
     }
    }
    pot=new T.Group();pot.position.set(0,.006,mobile?-.545:-.433);pieces.add(pot)
    const n=Math.min(6,Math.ceil(g.pot/180)+1)
    for(let i=0;i<n;i++){
     const c=stack(['blue','red','gold','green','red','black'][i],Math.min(12,Math.ceil(g.pot/(43+i*18))))
     c.position.set(((i%3)-1)*.12,0,i>=3?-.115:0)
     c.rotation.y=i*2.14;pot.add(c)
    }
    contact(seatShadows,0,.001,pot.position.z,.7,.34,.67)
    if(end&&award&&users.has(award)){
     const payouts=players.filter(p=>p.win)
     payouts.forEach((p,i)=>{
      const obj=i?pot.clone():pot
      if(i)pieces.add(obj)
      const to=users.get(p.id).seat.point(-.35,.004,.93)
      animatePieces.push({obj,from:obj.position.clone(),to,t:finishAt+.62+i*.09,dur:.78,kind:'pay'})
     })
    }
   }
  }
  prev=g;hand=key
  return show?award:null
 }
 function frame({time,dt,width,height,rotation,incline,zoom=1,focus,reduced=false}){
  const seen=users.get(focus),aspect=width/height
  let sceneWidth,centerY
  if(seen){
   const s=seen.seat
   const a=s.yaw+rotation
   const d=2.15/zoom
   centerY=mobile?.41:.53
   target.set(s.x,centerY,s.z)
   cam.position.set(s.x+sin(a)*d,centerY+.35+incline*d,s.z+cos(a)*d)
   sceneWidth=Math.max(1.47,aspect*1.64)
  }else{
   const radius=mobile?10.7:7.05
   const theta=incline*PI/180
   centerY=mobile?.06:.075
   target.set(0,centerY,0)
   cam.position.set(radius*sin(rotation)*cos(theta),centerY+radius*sin(theta),radius*cos(rotation)*cos(theta))
   const extra=Math.max(0,incline-(mobile?46:28))
   sceneWidth=(mobile?Math.max(4.39,aspect*(6.95+.012*extra)):Math.max(6.06,aspect*(3.64+.015*extra)))/zoom
  }
  cam.aspect=aspect
  cam.fov=2*atan(sceneWidth/2/aspect/cam.position.distanceTo(target))*180/PI
  cam.lookAt(target);cam.updateProjectionMatrix();cam.updateMatrixWorld()
  shade(cam)
  const active=viewState?.game?.players[viewState.game.turn],to=users.get(active?.id)?.root.position||zero
  for(const [id,u] of users){
   const s=u.seat
   const dir=atan((to.x-s.x)*cos(s.yaw)-(to.z-s.z)*sin(s.yaw))
   const peeking=u.peek!=null&&time-u.peek<1.68
   const elapsed=time-(peeking?u.peek:u.since)
   const action=elapsed<0||elapsed>4||reduced?'idle':peeking?'peek':u.action
   u.update({time:reduced?1:time,dt,focus:u.active,folded:u.p.folded,look:seen&&id===focus?0:clamp(dir*.74,-1,1),elapsed,action})
   // A close-up uses the camera on the felt: foreground seats cannot block the shot.
   u.root.visible=!seen||seen===u||u.root.position.distanceTo(cam.position)>2.45
  }
  for(const a of animatePieces){
   const u=reduced?1:clamp((time-a.t)/a.dur,0,1),v=ease(u)
   const obj=a.obj
   if(a.kind==='peek'){
    const actor=users.get(a.id),t=time-(actor.peek??-20)
    if(time<a.t)continue
    if(t<2&&!reduced){
     const rise=ease(clamp((t-.29)/.29,0,1))*ease(clamp((1.92-t)/.38,0,1))
     obj.rotation.x=.34*rise;obj.position.y=a.y+rise*.044
    }else {obj.rotation.x=0;obj.position.y=a.y}
   }else if(a.kind==='flip'){
    obj.visible=u>0;obj.rotation.x=(1-v)*1.48;obj.position.y=.012+sin(v*PI)*.13+.22*(1-v)
   }else{
    obj.position.lerpVectors(a.from,a.to,v)
    obj.position.y+=sin(PI*v)*(a.kind==='pay'?.26:.044)
    if(a.kind==='fold')obj.visible=u<1
   }
  }
  return cam
 }
 return {scene,cam,light,users,layout,sync,frame,motion}
}
