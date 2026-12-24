import * as T from './three.js'
import {point,clamp,lighting,loft,seats,contact} from './loft.js'
import {finale} from '../finale.js'
import {actor} from './actors.js'
import {table} from './table.js'
import {accessory} from './boutique.js'
import {stack} from './props.js'
import {dealerTable} from './dealer.js'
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
export function world({gpu=false,sound}={}){
 const scene=new T.Scene(),cam=new T.PerspectiveCamera(30,1,.025,42)
 const light=lighting(scene)
 const shade=loft(scene),desk=table()
 scene.add(desk)
 const pieces=new T.Group(),seatShadows=new T.Group(),users=new Map()
 scene.add(pieces,seatShadows)
 let mobile=false,chairs=seats(false),viewState,hand='',prev,animatePieces=[],pot,finishAt=0,selected,award
 const dealer=dealerTable(scene,sound)
 dealer.layout(chairs,false)
 let directing=false,phase='idle',ending=null
 const target=point(0,0,0)
 function layout(narrow){
  mobile=narrow
  desk.scale.set(narrow?1.32/2.24:1,1,narrow?2.64/1.38:1)
  desk.switchFelt(narrow)
  chairs=seats(narrow)
  dealer.layout(chairs,mobile)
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
  for(const [id,u] of users)if(!players.some(p=>p.id===id&&p.avatar===u.avatar&&p.color===u.color)){
   disposeFigure(u.root);users.delete(id)
  }
  if(!reframe)dealer.sync(data,time)
  if(first){award=end?players.find(p=>p.win)?.id:null;finishAt=-10;ending=null}
  if(show){
   ending=finale(g,time,dealer.until)
   finishAt=ending.ready-.39
   award=ending.shots[0]?.id
  }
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
    if(show){
     u.peek=undefined
     // Players who have already mucked can still acknowledge the winner.
     const spectator=['idle','clap','idle','respect','idle','bow'][(p.pos+g.hand)%6]
     const act=p.win?'win':p.folded?(before.folded?spectator:'fold'):'lose'
     motion(p.id,act,p.folded&&!before.folded?time:ending.poseAt(p))
    }
    else if(g?.event?.id===p.id&&(g.event.at!==prev.event?.at||g.event.id!==prev.event?.id))motion(p.id,g.event.action,time)
    else if(p.folded&&!before.folded)motion(p.id,'fold',time)
    else if(p.total>before.total)motion(p.id,'bet',time)
    else if(!end&&prev.players[prev.turn]?.id===p.id&&prev.turn!==g.turn)motion(p.id,'check',time)
   }
   if(!end&&!p.folded&&p.id!==me&&p.peekAt&&p.peekAt!==before?.peekAt&&now-p.peekAt<6500&&!reframe)motion(p.id,'peek',dealer.opening?Math.max(time,dealer.pockets):time)
   if(first&&g&&!end&&p.bot&&!p.folded&&!reframe&&p.pos%2===1)motion(p.id,'peek',Math.max(time,dealer.pockets)+.1+p.pos*.135)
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
    const side=mobile?([1,-1,-1,1,1,-1][p.pos]):(p.pos===1||p.pos===4?-1:1)
    const depth=mobile?.865:(p.pos===1||p.pos===4?.84:.767)
    const chips=p.stack>0?Math.min(5,Math.ceil(p.stack/1750)):0
    contact(ground,.395*side,.002,depth,.59,.39,.65)
    for(let i=0;i<chips;i++){
     const coin=stack(['blue','red','gold','black','green'][i],Math.min(12,Math.ceil(p.stack/(525+i*160))))
     coin.position.set(side*(.28+(i%3)*.118),.003,depth+Math.floor(i/3)*.114)
     coin.rotation.y=.88*i+1.51*p.pos;rack.add(coin)
    }
    if(p.item){
     const prop=accessory(p.item)
     if(mobile)prop.scale.setScalar(.82)
     prop.position.set(-side*(mobile?.33:.39),.004,depth+.023)
     prop.rotation.y=(p.pos===0?Math.PI:0)-side*.2
     rack.add(prop);contact(ground,-side*(mobile?.33:.39),.002,depth+.023,.36,.33,.64)
    }
    if(!g)continue
    if(p.bet&&!end){
     const delta=stack(p.bet>=200?'blue':'red',Math.min(9,Math.ceil(p.bet/35)))
     delta.position.set(-side*.255,.004,mobile?1.153:1.012)
     rack.add(delta)
     if(!reframe&&p.bet>b?.bet)animatePieces.push({obj:delta,from:point(-side*.24,.14,.65),to:delta.position.clone(),t:time+.1,dur:.41,kind:'slide'})
    }
   }
   if(g){
    pot=new T.Group();pot.position.set(0,.006,mobile?-.545:-.433);pieces.add(pot)
    const n=Math.min(6,Math.ceil(g.pot/180)+1)
    for(let i=0;i<n;i++){
     const c=stack(['blue','red','gold','green','red','black'][i],Math.min(12,Math.ceil(g.pot/(43+i*18))))
     c.position.set(((i%3)-1)*.12,0,i>=3?-.115:0)
     c.rotation.y=i*2.14;pot.add(c)
    }
    if(!end||!award)contact(seatShadows,0,.001,pot.position.z,.7,.34,.67)
    if(end&&award&&users.has(award)){
     const payouts=players.filter(p=>p.win)
     payouts.forEach((p,i)=>{
      const obj=i?pot.clone():pot
      if(i)pieces.add(obj)
      // The winner's chips settle beside their open cards, clear of the core
      // hand, personal accessories and the stacks already in the rack.
      const spots=mobile?[[.26,1.9],[.785,.91],[.516,-1.544]]:[[1.263,.49],[1.786,.117],[1.315,-.426]]
      const [x,z]=spots[Math.min(p.pos,5-p.pos)]
      const to=point(p.pos<3?-x:x,.004,z)
      contact(seatShadows,to.x,.001,to.z-.03,.36,.21,.33)
      animatePieces.push({obj,from:obj.position.clone(),to,t:finishAt+.62+i*.09,dur:.78,kind:'pay'})
     })
    }
   }
  }
  if(!reframe){prev=g;hand=key}
  return show?award:null
 }
 function frame({time,dt,width,height,rotation,incline,zoom=1,focus,reduced=false,direct=false,talk=0,speech,portrait=null}){
  const seen=users.get(focus),aspect=width/height
  const active=viewState?.game?.players[viewState.game.turn],to=users.get(active?.id)?.root.position||zero
  const action=dealer.frame({time,dt,users,reduced,talk,look:clamp(to.x*.38,-1,1)})
  phase=action.mode
  const solo=focus==='@lia',cut=direct&&!focus?action.close:0
  directing=cut>.025
  let sceneWidth,centerY
  if(seen){
   const s=seen.seat
   const a=s.yaw+rotation
   const d=2.21/zoom
   const at=time-(seen.peek??-10)
   const glance=reduced?0:ease(clamp(at/.45,0,1))*ease(clamp((2.01-at)/.46,0,1))
   centerY=(mobile?.47:.55)-.175*glance+(portrait!=null?(mobile?.115:.059):0)
   target.copy(s.point(0,centerY,.2+.18*glance))
   cam.position.set(target.x+sin(a)*d,centerY+.43+incline*d+.37*glance,target.z+cos(a)*d)
   sceneWidth=portrait!=null?Math.max(1.29,aspect*1.72)*(1-.09*ease(portrait)):Math.max(1.48,aspect*(1.82+.09*glance))
  }else{
   const radius=mobile?10.7:7.05
   const theta=incline*PI/180
   centerY=mobile?.06:.075
   target.set(0,centerY,0)
   cam.position.set(radius*sin(rotation)*cos(theta),centerY+radius*sin(theta),radius*cos(rotation)*cos(theta))
   const extra=Math.max(0,incline-(mobile?46:28))
   sceneWidth=(mobile?Math.max(4.39,aspect*(6.95+.012*extra)):Math.max(6.06,aspect*(3.64+.015*extra)))/zoom
  }
  if(solo||cut){
   const k=solo?1:cut,a=solo?rotation:-.21
   const z=dealer.root.position.z
   const d=solo?2.17/zoom:2.18
   target.lerp(point(0,mobile?.50:.53,z+.27),k)
   cam.position.lerp(point(sin(a)*d,1.38+(solo?incline*d:0),z+.27+cos(a)*d),k)
   sceneWidth+=(Math.max(1.55,aspect*1.94)-sceneWidth)*k
  }
  dealer.root.visible=!seen||dealer.root.position.distanceTo(cam.position)>2.08
  cam.aspect=aspect
  cam.fov=2*atan(sceneWidth/2/aspect/cam.position.distanceTo(target))*180/PI
  cam.lookAt(target);cam.updateProjectionMatrix();cam.updateMatrixWorld()
  shade(cam)
  for(const [id,u] of users){
   const s=u.seat
   const dir=atan((to.x-s.x)*cos(s.yaw)-(to.z-s.z)*sin(s.yaw))
   const peeking=u.peek!=null&&time>=u.peek&&time-u.peek<1.68
   const elapsed=time-(peeking?u.peek:u.since)
   const action=elapsed<0||elapsed>4||reduced?'idle':peeking?'peek':u.action
   u.update({time:reduced?1:time,dt,voice:reduced?0:speech?.(id),focus:u.active,folded:u.p.folded,look:seen&&id===focus?0:clamp(dir*.74,-1,1),elapsed,action})
   // A close-up uses the camera on the felt: foreground seats cannot block the shot.
   u.root.visible=!(seen||solo||cut>.5)||seen===u||u.root.position.distanceTo(cam.position)>2.08
  }
  for(const a of animatePieces){
   const u=reduced?1:clamp((time-a.t)/a.dur,0,1),v=ease(u)
   const obj=a.obj
   obj.position.lerpVectors(a.from,a.to,v)
   if(a.kind==='pay')obj.scale.setScalar(1-.34*v)
   obj.position.y+=sin(PI*v)*(a.kind==='pay'?.26:.044)
  }
  return cam
 }
 return {scene,cam,light,users,layout,sync,frame,motion,dealer,get ending(){return ending},get directing(){return directing},get phase(){return phase}}
}
