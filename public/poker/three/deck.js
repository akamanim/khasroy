import * as T from './three.js'
import {card} from './props.js'
import {contact} from './loft.js'

const {sin,cos,PI}=Math
const W=.18,L=W/.715,H=.052
const layers=26,step=H/layers
const mix=(a,b,t)=>a+(b-a)*t
function ease(u,a=0,b=1){
 const t=Math.max(0,Math.min(1,(u-a)/(b-a)))
 return t*t*(3-2*t)
}

// Two cards per flexible leaf. All 52 cards share one indexed draw and the
// ordinary back print. The underside deliberately uses that same print.
function packets(parent,print){
 const stations=[0,.012,.042,.15,.27,.39,.5,.61,.73,.85,.958,.988,1]
 const count=stations.length,stride=count*8+8
 const geo=new T.BufferGeometry()
 const dynamic=()=>new T.BufferAttribute(new Float32Array(layers*stride*3),3).setUsage(T.DynamicDrawUsage)
 const p=dynamic(),n=dynamic(),uv=[],rgb=[],idx=[]
 function vertex(u=.008,v=.008,shade=1){
  uv.push(u,v)
  rgb.push(shade,shade,shade)
 }
 function quad(a,b,c,d){
  idx.push(a,b,c,c,b,d)
 }
 for(let i=0;i<layers;i++){
  const off=i*stride,tone=i%2?.98:.68
  for(let j=0;j<count;j++){
   const t=stations[j]
   vertex(0,1-t);vertex(1,1-t);vertex(0,1-t);vertex(1,1-t)
   for(let k=0;k<4;k++)vertex(k%2?.006:.022,.12+.76*t,tone)
   if(!j)continue
   const a=off+(j-1)*8
   quad(a,a+8,a+1,a+9)
   quad(a+2,a+3,a+10,a+11)
   quad(a+4,a+5,a+12,a+13)
   quad(a+6,a+14,a+7,a+15)
  }
  const b=off+count*8
  for(let k=0;k<8;k++)vertex(k%4<2?.006:.022,k%2?.28:.72,tone)
  quad(b,b+1,b+2,b+3)
  quad(b+4,b+6,b+5,b+7)
 }
 geo.setAttribute('position',p);geo.setAttribute('normal',n)
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 geo.setIndex(idx)
 const paper=print.clone()
 paper.vertexColors=true
 const mesh=new T.Mesh(geo,paper)
 mesh.name='Riffle & bridge'
 mesh.frustumCulled=false
 parent.add(mesh)

 // Integrate the tangent of a circular arc, so a bent card never stretches.
 // The outer edge stays in the fingers while the inner edge springs free.
 function bend(i,s,x,y,z,yaw,a,b){
  const start=i*stride,c=cos(yaw)*s,d=sin(yaw)*s
  const sa=sin(a),ca=cos(a),radius=Math.abs(b)>.0001?L/b:0
  for(let j=0;j<count;j++){
   const k=start+j*8,t=stations[j],sn=sin(a+b*t),cs=cos(a+b*t)
   const run=radius?(sn-sa)*radius:ca*t*L
   const rise=radius?(ca-cs)*radius:sa*t*L
   const edge=Math.min(j,count-j-1)
   const half=W*(edge===0?.441:edge===1?.486:.5)
   const mx=x-c*run,mz=z+d*run,h=y+rise
   for(let u=0;u<2;u++){
    const side=2*u-1,px=mx+d*half*side,pz=mz+c*half*side
    const top=k+u,rim=k+4+u*2
    p.setXYZ(top,px,h+step,pz);p.setXYZ(top+2,px,h,pz)
    n.setXYZ(top,c*sn,cs,-d*sn);n.setXYZ(top+2,-c*sn,-cs,d*sn)
    p.copyAt(rim,p,top);p.copyAt(rim+1,p,top+2)
    n.setXYZ(rim,d*side,0,c*side);n.copyAt(rim+1,n,rim)
    if(!edge){
     const end=start+count*8+(j?4:0)+u,sign=j?-1:1
     p.copyAt(end,p,top);p.copyAt(end+2,p,top+2)
     n.setXYZ(end,sign*c*cs,-sign*sn,-sign*d*cs);n.copyAt(end+2,n,end)
    }
   }
  }
 }
 return {mesh,bend,flush(){p.needsUpdate=n.needsUpdate=true}}
}

export const release=[-.08,.2,.76],muck=[-.1,.02,.76]
const holdX=.12,holdY=.128,holdZ=.702,holdYaw=-.18
function target(pose,x,y,z,grip){
 return {pose,x,y,z,grip}
}
function packet(x,y,z,yaw,height,width,grip=.82){
 return {pose:'packet',x,y,z,yaw,height,width,grip}
}
const rest=()=>target('rest',-.18,.012,.65,.13)

export function dealerDeck(){
 const root=new T.Group()
 root.name='Dealer stock'
 const stock=card(),top=card(),pile=card()
 root.add(stock,top,pile)
 const flex=packets(root,stock.material)
 const shade=contact(root,holdX,.003,holdZ,.44,.38,.38)
 function place(m,x,y,z,yaw,h,w){
  m.position.set(x,y,z)
  m.rotation.set(0,yaw,0)
  m.scale.set(w,h,w)
  m.visible=true
 }
 function shadow(x,z,spread,lift){
  shade.position.set(x,.003,z)
  shade.scale.set(.46+spread,.4+lift*.4,1)
  shade.material.opacity=.56-lift*1.1
 }

 function shuffle(u,width){
  const k=width/W
  const set=ease(u,0,.139),part=ease(u,.08,.21)
  const cock=ease(u,.174,.294),riffle=ease(u,.285,.508)
  const bridge=ease(u,.49,.615),close=ease(u,.691,.786)
  const cut=ease(u,.756,.85)-ease(u,.884,.967)
  const swap=ease(u,.845,.889),lift=ease(u,.933,1)
  const cx=holdX*(1-set+lift),cz=holdZ+.051*(set-lift)
  const base=holdY-.086*set-.018*riffle+.024*bridge+.08*lift
  const yaw=mix(holdYaw,-PI/2,set-lift)
  const alpha=yaw+PI/2
  const split=.151*part-.068*cock-.013*riffle-.048*bridge-.022*close
  const gap=split+.144*cut
  const outer=L/2+gap
  flex.mesh.visible=true
  flex.mesh.position.set(cx,base,cz)
  flex.mesh.rotation.y=alpha
  flex.mesh.scale.set(k,1,k)
  shadow(cx,cz,gap*1.95,base)
  const upper=.071*sin(PI*part)
  const cutLift=.062*sin(PI*cut)
  const fan=cock*(1-riffle)
  for(let i=0;i<layers;i++){
   const side=i%2?1:-1,rank=i/(layers-1),half=Math.floor(i/2)
   // Top half lifts away, then the thumbs let the inner short edges fall
   // in turn. The overlap stays strictly in bottom-to-top order.
   let h=half*step+(side>0?H/2*(1-part)+upper:0)
   h=mix(h,i*step,cock)
   const snap=ease(u,.277+.181*rank,.343+.181*rank)
   const arch=bridge*(1-ease(u,.591+.094*rank,.658+.094*rank))
   const flexion=cock*(1-snap)
   const curl=1.25*arch
   const angle=(.045+.11*rank)*flexion+curl
   const bend=(.92+.211*rank)*flexion-L*sin(curl)/outer
   let offset=0
   if(u>.756){
    // A final running cut exchanges unequal packets before squaring up.
    const high=i>=12
    offset=(high?1:-1)*.144*cut
    h+=swap*(high?-12:14)*step
    h+=cutLift*(high?1-swap:swap)
   }
   const offsetZ=side*(.026*sin(PI*part)+.009*fan)+.003*sin(i*7)*riffle*(1-close)
   flex.bend(i,side,side*(L/2+split)+offset,h,offsetZ,side*(.073*sin(PI*part)+.05*cut),angle,bend)
  }
  flex.flush()
  function hand(s){
   const high=s>0
   let y=mix((high?.75-.5*part:.25)*H,H/2,cock)+(high?upper:0)+.009*fan+.016*bridge*(1-close)
   y=mix(H/2,y,ease(u,.064,.12))
   y+=cutLift*(high?1-swap:swap)+s*(.012-.024*swap)*cut
   const x=s*gap*k
   const z= s*(.026*sin(PI*part)+.009*fan)*k
   const grip=.78+.2*fan-.15*riffle*(1-close)
   return packet(cx+x*cos(alpha)+z*sin(alpha),base+y,cz+z*cos(alpha)-x*sin(alpha),yaw,H*(1-.5*part*(1-cock)-.5*cut),width,grip)
  }
  const left=hand(1),right=hand(-1)
  const q=right.engagement=ease(u,0,.086)-ease(u,.929,1)
  const home=rest()
  right.x=mix(home.x,right.x,q)
  right.y=mix(home.y,right.y,q)+.059*sin(PI*q)
  right.z=mix(home.z,right.z,q)
  return {left,right}
 }

 function update({mode='idle',u=0,look=0,remaining=52,mobile=false,first=false,last=false}={}){
  const width=mobile?.154:W
  stock.visible=top.visible=pile.visible=flex.mesh.visible=false
  if(mode==='shuffle')return shuffle(u,width)
  let x=holdX,y=holdY,z=holdZ,yaw=holdYaw
  let h=H*remaining/52,extra=0
  let right=rest(),grip=.82
  if(mode==='deal'){
   const before=u<.5
   const reach=first?ease(u,0,.23):1
   const retract=last?ease(u,.69,1):0
   const slide=Math.max(0,Math.min(1,(u-.16)/.34))
   const draw=ease(slide)
   const sweep=1-Math.max(0,1-Math.max(0,(u-.5)/.19))**2
   const reset=ease(u,.65,1)
   const spring=sin(PI*u)
   x-=.02*spring
   y+=.012*spring
   z+=.018*spring
   grip+=.1*spring
   const sy=y+h-(before?.001:0)
   // A short backswing puts the card in line with the next seat before
   // the release. Its velocity at u=.5 follows the flick of the wrist.
   const wind=4*slide*slide*(1-slide)
   const tx=mix(x,release[0],draw)-.105*look*wind
   const ty=mix(sy,release[1],draw)
   const tz=mix(z,release[2],draw)-.054*wind
   if(before){
    h-=.001
    place(top,tx,ty,tz,holdYaw,.001,width)
    extra=.001*(1-draw)
   }
   const rx=mix(tx+(.099*look-.012)*sweep,x,reset)
   const ry=mix(ty-.032*sweep,sy,reset)+.024*sin(PI*reset)+extra
   const rz=mix(tz+.092*sweep,z,reset)
   const q=reach-retract
   right=target('pitch',mix(right.x,rx,q),mix(right.y,ry,q),mix(right.z,rz,q),q*(.86-.62*sweep*(1-reset)))
   right.engagement=q
  }else if(mode==='gather'){
   const gather=ease(u,.1,.54),raise=ease(u,.57,.86),square=ease(u,.86,.94)
   const pull=ease(u,.45,.75)-ease(u,.86,1)
   x-=.047*pull;y-=.029*pull;z+=.029*pull
   // Match the separated cards on the felt. Their small air gaps close
   // as the right hand presses the collected packet onto the stock.
   const thickness=mix(Math.max(0,(52-remaining)*.0026-.0006),H-h,raise)
   const px=mix(muck[0],x,raise)
   const py=mix(.005,y+h,raise)+.101*sin(PI*raise)
   const pz=mix(muck[2],z,raise)
   if(u>=.57&&u<.94&&thickness>0)place(pile,px,py,pz,yaw*raise,thickness,width)
   if(u>=.94)h=H
   extra=(H-h)*square
   const q=gather-ease(u,.904,1)
   right=target('sweep',mix(right.x,px,q),mix(right.y,py+thickness,q)+.069*sin(PI*q),mix(right.z,pz,q)+.106*sin(PI*gather),.14+.67*q-.44*square*q)
   right.engagement=q
  }
  place(stock,x,y,z,yaw,h,width)
  shadow(x,z,0,y)
  return {left:packet(x,y+(h+extra)/2,z,yaw,h+extra,width,grip),right}
 }
 return {root,update}
}
