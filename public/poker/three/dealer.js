import * as T from './three.js'
import {dealerModel} from './dealer-model.js'
import {dealerDeck,release,muck} from './deck.js'
import {card} from './props.js'
import {detail} from './card-detail.js'
import {clamp,point,contact} from './loft.js'
import {openHands} from '../finale.js'

const {PI,sin}=Math
const unit=x=>clamp(x,0,1)
const smooth=x=>{x=unit(x);return x*x*(3-2*x)}
const mix=(a,b,t)=>a+(b-a)*t
const closest=(a,b)=>a+Math.atan2(sin(b-a),Math.cos(b-a))

// Showdown lanes on the felt, clear of the community cards, chip racks and
// payout piles. Each row gives the pair's centre and a single card's width.
const wide=[[.825,.495,.226],[1.354,.007,.238],[.938,-.491,.235]]
const tall=[[.265,1.335,.214],[.393,.683,.207],[.248,-1.016,.212]]

// A peek uses only the anonymous back, even on the underside of its curl.
// Only public cards (the board and confirmed showdowns) get a face.
function piece(parent,pos,index,code){
 const mesh=new T.Group(),back=card()
 mesh.name=code?'Community':'Pocket back'
 mesh.add(back)
 let face
 function print(value){
  face?.removeFromParent()
  if(!code)mesh.name=value?'Showdown':'Pocket back'
  if(!value){face=null;return}
  face=card(value)
  face.visible=false
  face.rotation.z=PI
  mesh.add(face)
 }
 if(code)print(code)
 parent.add(mesh)
 const shadow=contact(parent,0,.003,0,.29,.38,.34)
 const target=point(0,0,0)
 const decorate=detail(mesh,back)
 function draw(p,yaw,width,flip=0,tilt=0,stretch=1,rise=0,lit=false){
  decorate(rise,lit,!!face)
  if(face)face.visible=flip!==0
  mesh.visible=true
  mesh.position.copy(p)
  mesh.rotation.set(tilt,yaw,flip,'YXZ')
  mesh.scale.set(width/.18,1,stretch*width/.18)
  shadow.position.set(p.x+.05*p.y,.003,p.z-.09*p.y)
  shadow.rotation.z=yaw
  shadow.scale.set(width*(1.45-.74*Math.abs(sin(flip))),width*1.93*stretch,1)
  shadow.material.opacity=.39/(1+9*p.y)
  shadow.visible=true
 }
 function hide(){mesh.visible=shadow.visible=false}
 function drop(){mesh.removeFromParent();shadow.removeFromParent();shadow.material.dispose()}
 hide()
 return {pos,index,mesh,target,draw,hide,drop,print,board:!!code,fold:null}
}

export function dealerTable(scene,sound=()=>{}){
 const lia=dealerModel(),deck=dealerDeck(),root=new T.Group(),cards=new T.Group()
 root.name='Lia'
 root.add(lia.root,deck.root)
 scene.add(root,cards)
 contact(root,0,-.894,.05,1.65,1.7,.96)
 contact(root,0,.001,.64,.93,.52,.45)
 const from=point(...release),collect=point(...muck),temp=point(0,0,0)
 let mobile=false,width=.18,chairs,round,old=[],live=[],lastFrame=-1
 function layout(seats,narrow){
  chairs=seats;mobile=narrow;width=narrow?.154:.18
  const z=root.position.z=-(narrow?2.64:1.38)-.38
  from.z=z+release[2];collect.z=z+muck[2]
  for(const c of [...old,...live])locate(c)
 }
 function locate(c){
  const i=c.index
  if(c.board){
   c.target.set((i-2)*(mobile?.392:.342),.012,.003)
   c.yaw=PI // by the time it lands it has turned over
   c.width=mobile?.371:.32;c.stretch=mobile?1.21:1.16
  }else{
   const s=chairs[c.pos]
   c.target.copy(s.point((i?1:-1)*.059,.006+i*.004,.842))
   c.yaw=s.yaw+(i?-.12:.14)
   c.width=width;c.stretch=1
   if(c.reveal){
    const r=c.reveal,slot=Math.min(c.pos,5-c.pos)
    const [x,z,w]=(mobile?tall:wide)[slot]
    // Choose the upright orientation requiring the least turn. Keep the
    // left and right leaves travelling outwards without swapping paths.
    const turn=Math.round(s.yaw/PI),side=(turn?-1:1)*(i?1:-1)
    r.target.set((c.pos<3?-x:x)+side*(w+.019)/2,.013,z)
    r.width=w;r.yaw=turn*PI+side*.025
   }
  }
  c.look=clamp(c.target.x*.76,-1,1)
  if(c.fold!=null){
   const k=c.fold.order
   c.discard=point(-.48-.012*(k%3),.006+.0026*k,root.position.z+.77+.014*(k%2))
  }
 }
 function add(pos,i,code,start,period,first,last){
  const c=piece(cards,pos,i,code)
  c.start=start;c.period=period;c.first=first;c.last=last
  c.release=start+period*.5
  c.land=c.release+(code?.45:.38)*(round.online?.82:1)
  locate(c);live.push(c)
  round.until=Math.max(round.until,c.land)
 }
 function discardOld(){for(const c of old)c.drop();old=[]}
 function skip(){
  discardOld()
  if(!round)return
  round.sweep=round.shuffle=round.until=-Infinity
  round.opening=false
  if(round.reveal)round.reveal.start=-Infinity
  for(const c of live){
   c.start=c.release=c.land=-Infinity
   if(c.fold)c.fold.time=-Infinity
  }
 }
 function sync({key,game:g,players,online=false,room,me,marks=0},time){
  if(!g){
   discardOld();for(const c of live)c.drop()
   live=[];round=null;return
  }
  const fresh=key!==round?.key
  // Reconnecting in the middle of a hand should show the current table instantly.
  const ongoing=fresh&&online&&(g.phase!=='preflop'||g.event&&round?.room!==room)
  if(fresh){
   discardOld()
   if(round?.room===room&&!ongoing)old=live
   else for(const c of live)c.drop()
   live=[]
   const sweep=old.length?(online?.74:1.12):0,shuffle=online?1.05:1.94
   round={key,room,online,start:time,sweep,shuffle,until:time,opening:true,board:0,folds:0,played:new Set()}
   const n=players.length,pitch=online?.116:.199
   for(let k=0;k<2*n;k++){
    const p=players[((g.dealer||0)+1+k)%n]
    add(p.pos,Math.floor(k/n),'',time+sweep+shuffle+k*pitch,pitch,k===0,k===2*n-1)
   }
   round.pockets=round.until
  }
  if(!fresh&&round.opening&&online&&g.phase!=='preflop')skip()
  for(const c of live)if(!c.board){
   const owner=players.find(p=>p.pos===c.pos)
   c.id=owner?.id
   if(!c.fold&&(!owner||owner.folded)){
    c.fold={time:fresh?-Infinity:Math.max(c.land,time)+.1+c.index*.058,order:round.folds++}
    locate(c)
   }
  }
  if(g.board.length>round.board){
   const at=Math.max(time,round.until)+(fresh?.09:.02)
   const interval=fresh?.183:.143
   for(let i=round.board;i<g.board.length;i++){
    add(null,i,g.board[i],at+interval*(i-round.board),interval,i===round.board,i===g.board.length-1)
   }
   round.board=g.board.length
  }
  const contenders=openHands({...g,players})
  const publicHands=contenders.length?new Map():null
  let winningBoard=0
  if(publicHands){
   if(!round.reveal){
    const start=Math.max(time,round.until)+.03,duration=online?.48:.62
    round.reveal={start,duration}
    round.until=start+duration+.21
   }
   for(const [i,p] of contenders.entries()){
    // The highest payout turns up last in the staggered fan.
    const bits=p.win>0?p.hand.marks:0
    winningBoard|=bits&31
    publicHands.set(p.id,{cards:p.cards,bits,delay:.18*(1-i/(contenders.length-1))})
   }
  }
  for(const c of live){
   const hand=!c.board&&!c.fold&&publicHands?.get(c.id)
   const value=hand?.cards?.[c.index]
   if(!c.board&&value!==c.reveal?.value){
    c.print(value)
    c.reveal=value?{target:point(0,0,0),value,delay:hand.delay+(c.index?0:.03)}:null
    locate(c)
   }
   if(publicHands){
    const bits=c.board?winningBoard:hand?.bits
    c.lit=!!(bits&(1<<(c.board?c.index:5+c.index)))
    continue
   }
   // Only the viewer gets their pattern. Never infer ownership from seat 0
   // (the first chair may be occupied by a stranger when spectating).
   c.lit=!!(marks&(1<<(c.board?c.index:5+c.index)))&&(c.board||!!me&&me===c.id)
  }
  if(ongoing||fresh&&g.phase==='end')skip()
 }
 function foldPose(c,t){
  const u=unit((t-c.fold.time)/.59),v=1-(1-u)**2
  temp.lerpVectors(c.target,c.discard,v)
  temp.y+=.009*sin(PI*v)
  const turn=closest(c.yaw,.11*sin(c.fold.order*5))+.5*(c.pos%2?1:-1)*sin(PI*v)
  c.draw(temp,mix(c.yaw,turn,v),width)
 }
 function gather(c,i,u){
  const k=smooth((u-.12*i/old.length)/.435),face=c.board||c.reveal?1-smooth(k*2.2):0
  const source=c.reveal||c
  const base=c.discard||source.target
  temp.lerpVectors(base,collect,k)
  temp.x+=sin(PI*k)*base.x*.095
  temp.y=mix(base.y,.005+i*.0026,k)+.037*sin(PI*k)+.19*sin(PI*face)
  const a=c.fold?.order!=null?.11*sin(c.fold.order*5):source.yaw
  c.draw(temp,mix(a,closest(a,0),k),mix(source.width,width,smooth(k*1.8)),face*PI,0,1+(c.stretch-1)*face)
 }
 function reveal(c,time){
  const r=c.reveal,show=round.reveal
  const u=unit((time-show.start-r.delay)/show.duration)
  // Break the overlap before rolling both outside edges up. Each leaf
  // clears the felt by its projected half-width throughout the flip.
  const v=1-(1-smooth(u))**1.62
  const angle=PI*smooth((u-.13)/.68),width=mix(c.width,r.width,v)
  temp.lerpVectors(c.target,r.target,v)
  temp.y+=(.5*width+.025)*sin(angle)+.009*sin(PI*u)
  const lit=c.lit&&time>=round.until
  if(lit)temp.y+=.017*smooth((time-round.until)/.2)
  c.draw(temp,mix(c.yaw,r.yaw,v),width,(c.index?1:-1)*angle,0,1,0,lit)
 }
 function fly(c,t){
  const u=unit((t-c.release)/(c.land-c.release))
  // Airborne until contact, then friction slows the final few centimetres.
  const v=1-(1-u)**1.58,arc=sin(PI*u)
  temp.lerpVectors(from,c.target,v)
  temp.x+=arc*(c.look*.096+.023*sin(c.index*2+c.pos))
  const lift=c.board?.241:.061
  temp.y=mix(from.y,c.target.y,u*u)+arc*lift
  const spin=(c.look<0?-1:1)*PI*2
  const yaw=mix(-.18,closest(-.18,c.yaw)+(c.board?0:spin),v)
  const face=c.board?smooth((u-.22)/.65):0
  c.draw(temp,yaw,mix(width,c.width,smooth(u)),face*PI+arc*.117,-.14*arc,1+(c.stretch-1)*v)
 }
 function frame({time,dt,users,reduced,look:idleLook,talk}){
  if(reduced&&round)skip()
  let mode='idle',u=0,look=idleLook,first=false,last=false,remaining=52,close=0
  const age=round?time-round.start:0
  if(round&&age<round.sweep+round.shuffle){
   if(age<round.sweep){
    mode='gather';u=unit(age/round.sweep);look=-.16
    remaining-=old.length
    if(u<.57)old.forEach((c,i)=>gather(c,i,u))
    else for(const c of old)c.hide()
   }else{
    mode='shuffle';u=unit((age-round.sweep)/round.shuffle);look=0
   }
  }
  if(round?.opening&&!reduced){
   // Follow Lia through the pocket pitches, then pull back as the last
   // card touches the felt. A skip or reconnect never grabs the camera.
   close=smooth((age-round.sweep*.54)/.43)*smooth((round.pockets-time)/.34)
  }
  if(round?.reveal&&time>=round.reveal.start&&time<round.until)mode='reveal'
  if(round&&old.length&&age>=round.sweep)discardOld()
  if(round&&!reduced){
   const cue=(key,start,level)=>{
    if(time<start||round.played.has(key))return
    round.played.add(key)
    if(time-start<.27)sound(key,0,level)
   }
   if(round.sweep>0&&round.opening)cue('gather',round.start,.29)
   if(round.opening)cue('shuffle',round.start+round.sweep+.04,.24)
   if(mode==='reveal')cue('flick',round.reveal.start+.21,.24)
   let flick=false
   for(const c of live)if(c.release>lastFrame&&c.release<=time&&time-c.release<.14)flick=true
   if(flick)sound('flick',0,.24)
  }
  for(const c of live){
   if(time>=c.start&&time<c.start+c.period){
    mode='deal';u=unit((time-c.start)/c.period)
    look=c.look;first=c.first;last=c.last
   }
   if(time<c.release){c.hide();continue}
   remaining--
   if(time<c.land){fly(c,time);continue}
   if(c.fold&&time>=c.fold.time){foldPose(c,time);continue}
   if(c.reveal){reveal(c,time);continue}
   const peek=time-(users.get(c.id)?.peek??-20)
   const rise=c.board||reduced||c.fold?0:smooth((peek-.32)/.30)*smooth((1.58-peek)/.36)
   const lit=c.lit&&!c.fold&&time>=round.until
   temp.copy(c.target)
   if(lit&&c.board)temp.y+=.017*(reduced?1:smooth((time-round.until)/.2))
   c.draw(temp,c.yaw,c.width,c.board?PI:0,0,c.stretch,rise,lit)
  }
  if(round&&time>=round.until)round.opening=false
  const t=reduced?1:time
  const {right,left}=deck.update({time:t,mode,u,look,remaining,mobile,first,last})
  lia.update({time:t,dt,mode,look,right,left,talk:reduced?0:talk})
  lastFrame=time
  return {mode,close}
 }
 return {root,layout,sync,frame,skip,get opening(){return !!round?.opening},
  get pockets(){return round?.pockets??0},get until(){return round?.until??0}}
}
