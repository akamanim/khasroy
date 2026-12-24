import * as T from './three.js'
import {texture} from './loft.js'

// Seat-local +Z points into the table. The quarter furthest from the player
// never leaves the felt. Roll the remaining paper back towards the fingers.
const w=.18,len=w/.715,steps=32
const cache=new Map()
function bend(geometry,step,thickness){
 const {position:p}=geometry.attributes
 const theta=step/steps*1.29
 const radius=.75*len/theta
 for(let i=0;i<p.count;i++){
  const z=p.getZ(i),d=.25*len-z
  if(d<=0)continue
  const arc=Math.min(theta,d/radius),end=Math.max(0,d-.75*len)
  const cs=Math.cos(arc),sn=Math.sin(arc)
  p.setZ(i,.25*len-radius*sn-end*cs)
  p.setY(i,thickness+radius*(1-cs)+end*sn)
 }
 p.needsUpdate=true
 geometry.computeVertexNormals()
 return geometry
}
function shape(step,rim){
 const key=2*step+Number(rim)
 if(cache.has(key))return cache.get(key)
 const pad=rim?.20*w:0
 const g=new T.PlaneGeometry(w+2*pad,len+2*pad,1,28)
 g.rotateX(-Math.PI/2)
 if(!rim){
  // Soften corners at the end of the rolled edge.
  const {position:p,uv}=g.attributes
  for(let i=0;i<p.count;i++){
   const edge=Math.min(uv.getY(i),1-uv.getY(i))
   const x=p.getX(i)*(edge===0?.906:edge<.042?.984:1)
   p.setX(i,x);uv.setX(i,.5+x/w)
  }
 }
 if(step)bend(g,step,0)
 cache.set(key,g)
 return g
}

let gold,paper
function finish(){
 if(!gold){
  const map=texture(350,450,c=>{
   const grad=c.createLinearGradient(40,52,310,401)
   ;['#ffbd1f','#fff7b3','#ffc11c','#ff9b02','#fff2a1','#ffd128'].forEach((v,i)=>grad.addColorStop(i/5,v))
   c.beginPath();c.roundRect(50,50,250,350,17)
   c.shadowColor='#ffa900';c.shadowBlur=29
   c.lineWidth=20;c.strokeStyle='#fc9400';c.stroke()
   c.shadowBlur=12;c.stroke()
   c.shadowBlur=0;c.lineWidth=19;c.strokeStyle='#a85700';c.stroke()
   c.lineWidth=15;c.strokeStyle=grad;c.stroke()
   c.lineWidth=4;c.strokeStyle='#fff4a8';c.stroke()
  })
  gold=new T.MeshBasicMaterial({map,transparent:true,depthWrite:false,side:T.DoubleSide})
 }
 return gold
}

// Keep the private-card geometry anonymous, even when the camera is below
// the curved edge. Only the same blue back is painted on either side.
export function detail(parent,back){
 const flat=back.geometry,print=back.material
 let prev=0,rim
 return function update(rise,lit,faceUp){
  const step=Math.round(steps*rise)
  if(step!==prev){
   if(step){
    if(!paper){paper=print.clone();paper.side=T.DoubleSide}
    back.material=paper;back.geometry=shape(step,false)
    back.position.y=.002;back.scale.setScalar(1)
   }else{
    back.material=print;back.geometry=flat
    back.position.y=0;back.scale.set(w,.002,w)
   }
   prev=step
  }
  if(!lit){if(rim)rim.visible=false;return}
  if(!rim){
   rim=new T.Mesh(shape(step,true),finish())
   rim.name='Local combination'
   rim.renderOrder=3
   parent.add(rim)
  }
  // The same rim runs along the reverse during a private peek and along
  // the printed face after the public showdown flip.
  rim.position.y=faceUp?-.0032:.0032
  rim.geometry=shape(step,true)
  rim.visible=true
 }
}
