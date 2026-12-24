import * as T from './three.js'
import {batch} from './batch.js'
import {skyline} from './skyline.js'
import {penthouse} from './penthouse.js'
const PI=Math.PI, tau=2*PI
export const point=(x,y,z)=>new T.Vector3(x,y,z)
export const clamp=(a,l,r)=>Math.min(r,Math.max(l,a))
export function texture(w,h,draw){
 const c=document.createElement('canvas')
 c.width=w;c.height=h;draw(c.getContext('2d'),w,h)
 const map=new T.CanvasTexture(c)
 map.colorSpace=T.SRGBColorSpace;map.anisotropy=4
 return map
}
const plane=new T.PlaneGeometry(1,1)
let dark
export function contact(parent,x,y,z,width,depth,opacity=.62){
 dark??=texture(96,96,c=>{
  const g=c.createRadialGradient(48,48,0,48,48,48)
  g.addColorStop(0,'#010309');g.addColorStop(.41,'#010309c7');g.addColorStop(.8,'#01030944');g.addColorStop(1,'#02040a00')
  c.fillStyle=g;c.fillRect(0,0,96,96)
 })
 const shadow=new T.Mesh(plane,new T.MeshBasicMaterial({transparent:true,map:dark,depthWrite:false,opacity}))
 shadow.rotation.x=-PI/2;shadow.scale.set(width,depth,1);shadow.position.set(x,y,z)
 parent.add(shadow)
 return shadow
}
export function lighting(scene){
 scene.add(new T.HemisphereLight(0xfff2ea,0x9385ac,1.12))
 const sun=(c,p,x,y,z)=>{
  const l=new T.DirectionalLight(c,p)
  l.position.set(x,y,z);scene.add(l);return l
 }
 const sunKey=sun(0xffe3c7,2.75,-3,4.5,3)
 sun(0x99c9ff,1.75,4.2,2.1,-1.4)
 sun(0xffb478,2.65,-1,1.65,-4.5)
 return sunKey
}
export function seats(mobile){
 // Positions measured along ellipse normals, not radii, to keep the elbows on the rail.
 const rx=mobile?1.32:2.24,rz=mobile?2.64:1.38
 const angles=mobile?[-30,-69,-134,134,69,30]:[-31,-83,-141,141,83,31]
 return angles.map((angle,i)=>{
  const a=angle*PI/180,x=rx*Math.sin(a),z=rz*Math.cos(a)
  const yaw=Math.atan2(-x/(rx*rx),-z/(rz*rz))
  const sin=Math.sin(yaw),cos=Math.cos(yaw)
  return {x:x-.407*sin,z:z-.407*cos,yaw,point:(side,y,inset)=>point(x+side*cos+(inset-.407)*sin,y,z-side*sin+(inset-.407)*cos)}
 })
}
function rug(c,w,h){
 c.translate(w/2,h/2)
 let seed=39142
 const random=()=>((seed=Math.imul(seed,16807)>>>0)%65536)/65536
 const finish=c.createRadialGradient(0,0,305,0,0,w/2)
 finish.addColorStop(0,'#11151b');finish.addColorStop(.5,'#2a232a');finish.addColorStop(.8,'#31232b');finish.addColorStop(1,'#131424')
 c.fillStyle=finish;c.fillRect(-w/2,-h/2,w,h)
 for(let i=0;i<70;i++){
  c.rotate(tau/70);c.fillStyle=i%2?'#4f383115':'#100f1610';c.fillRect(0,0,765,38)
  c.strokeStyle='#bc875e2d';c.beginPath();c.moveTo(0,0);c.lineTo(770,0);c.stroke()
 }
 for(const [r,color,line] of [[597,'#111722',20],[575,'#121d2b',18],[589,'#b68553',3],[580,'#e8c289',1],[551,'#988567',2],[519,'#ad8255',1],[509,'#a0815b',2],[448,'#5e4c38',1]]){
  c.beginPath();c.arc(0,0,r,0,tau);c.strokeStyle=color;c.lineWidth=line;c.stroke()
 }
 c.strokeStyle='#b68f5969'
 for(let i=0;i<116;i++){
  c.rotate(tau/116)
  c.beginPath();c.moveTo(520,0);c.lineTo(535,14);c.lineTo(550,0);c.lineTo(535,-14);c.closePath();c.stroke()
 }
 for(let i=0;i<27000;i++){
  c.fillStyle=i%2?'#cac4ff0a':'#0002072a'
  c.fillRect((random()-.5)*w,(random()-.5)*h,1+random()*5,1.2)
 }
}
export function loft(scene){
 scene.add(skyline())
 const floor=new T.Mesh(new T.CircleGeometry(4.43,80),new T.MeshBasicMaterial({map:texture(1536,1536,rug)}))
 floor.rotation.x=-PI/2;floor.position.y=-.9;scene.add(floor)
 contact(scene,0,-.896,0,6.1,5,.93)
 const fixed=new T.Group(),box=new T.BoxGeometry(),cyl=new T.CylinderGeometry(1,1,1,10)
 const mat=c=>new T.MeshStandardMaterial({color:c,roughness:.44,metalness:.39})
 const wood=mat(0x301c24),brass=mat(0xd38d44),base=mat(0x141021)
 const lamp=new T.MeshBasicMaterial({color:0xffe3a3})
 function solid(g,geo,mat,x,y,z,a,b,d){
  const o=new T.Mesh(geo,mat)
  o.scale.set(a,b,d);o.position.set(x,y,z);g.add(o)
 }
 const halo=texture(128,128,c=>{
  const grad=c.createRadialGradient(64,64,0,64,64,64)
  for(const [stop,color] of [[0,'#fffcd8ad'],[.2,'#ffbf6566'],[.5,'#f3823522'],[1,'#c3480600']])grad.addColorStop(stop,color)
  c.fillStyle=grad;c.fillRect(0,0,128,128)
 })
 for(let i=3;i<9;i++){
  const a=tau*(i+.5)/12
  const g=new T.Group()
  g.position.set(Math.sin(a)*4.46,0,Math.cos(a)*4.46)
  g.rotation.y=a+PI
  solid(g,box,base,0,1,0,.075,4.1,.085)
  solid(g,box,brass,0,1,.05,.011,4.1,.011)
  if(i%3!==1){
   solid(g,box,wood,0,1,.04,.36,4.1,.06)
   for(const dir of [-1,1]){
    solid(g,box,brass,.151*dir,1,.084,.013,4.1,.012)
    solid(g,box,brass,.12*dir,1,.084,.005,4.1,.012)
   }
   solid(g,box,brass,0,.29,.11,.14,.43,.07)
   for(let j=-1;j<=1;j++){
    const l=.92-Math.abs(j)*.25
    solid(g,cyl,lamp,j*.064,.3,.177,.025,l,.025)
    for(let s of [-1,1])solid(g,cyl,brass,j*.064,.3+s*l*.5,.177,.032,.045,.032)
   }
   const glow=new T.Mesh(plane,new T.MeshBasicMaterial({map:halo,transparent:true,opacity:.95,depthWrite:false,blending:T.AdditiveBlending}))
   glow.scale.set(1.26,2,1);glow.position.set(0,.34,.218);g.add(glow)
  }
  fixed.add(batch(g))
 }
 scene.add(fixed)
 const suite=penthouse(scene,texture,contact,halo)
 // Cut away the two walls between the camera and the table.
 const forward=point(0,0,0)
 return (cam,time=0)=>{
  cam.getWorldDirection(forward)
  for(const g of fixed.children)g.visible=g.position.x*forward.x+g.position.z*forward.z>0
  suite(forward,time)
 }
}
