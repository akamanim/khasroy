// The entire pavilion lives in world coordinates, including the mountain panorama.
import * as T from '../poker/three/three.js'
import {child, loft, studio} from '../poker/three/actors.js'
import {batch} from '../poker/three/batch.js'
const {PI, sin, cos}=Math
const walnut=0x693826, dark=0x301a1a, honey=0xab6841, bronze=0xb27c42, gold=0xf9c775
const {mesh,orb,rod,line}=studio()
const turned=(g,x,z,rows,c,n=12,metal=false)=>{
 const p=mesh(g,loft(rows.map(([y,r])=>[y,r,r]),n),c,metal)
 p.position.set(x,0,z)
 return p
}
function box(g,x,y,z,w,h,d,c,m=false){
 const p=mesh(g,new T.BoxGeometry(w,h,d),c,m)
 p.position.set(x,y,z)
 return p
}
function canvasMap(n,draw){
 const cv=document.createElement('canvas')
 cv.width=cv.height=n
 const c=cv.getContext('2d')
 c.scale(n/1024,n/1024)
 draw(c)
 const map=new T.CanvasTexture(cv)
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=4
 return map
}
function knot(c,x,y,s,colors,thick){
 c.save()
 c.translate(x,y)
 c.scale(s/100,s/100)
 for(let i=0;i<4;i++){
  c.lineWidth=thick
  c.strokeStyle=colors[i%colors.length]
  c.beginPath()
  c.moveTo(0,-98); c.lineTo(30,-68); c.lineTo(12,-50); c.lineTo(29,-33); c.lineTo(51,-55)
  c.lineTo(51,-25); c.lineTo(25,-25); c.lineTo(25,-51); c.lineTo(55,-51)
  c.lineTo(33,-29); c.lineTo(50,-12); c.lineTo(68,-30); c.lineTo(98,0)
  c.stroke()
  c.beginPath()
  c.moveTo(0,-72); c.lineTo(10,-62); c.lineTo(-10,-62); c.closePath()
  c.fillStyle=c.strokeStyle;c.fill()
  c.rotate(PI/2)
 }
 for(const a of [0,PI/4]){
  c.rotate(a)
  c.strokeRect(-20,-20,40,40)
 }
 c.restore()
}
function textile(carpet){
 return canvasMap(1024,c=>{
  const rect=(inset,color,line=0)=>{
   c.fillStyle=c.strokeStyle=color;c.lineWidth=line||1
   if(line)c.strokeRect(inset,inset,1024-2*inset,1024-2*inset)
   else c.fillRect(inset,inset,1024-2*inset,1024-2*inset)
  }
  const g=c.createRadialGradient(485,432,75,512,512,680)
  g.addColorStop(0,carpet?'#b43d32':'#1c665b')
  g.addColorStop(.73,carpet?'#6d1e27':'#104136')
  g.addColorStop(1,carpet?'#341423':'#09201d')
  rect(0,g)
  if(carpet){
   for(let i=0;i<7;i++)for(let j=0;j<7;j++){
    const x=134+i*126,y=134+j*126
    c.save(); c.translate(x,y); c.rotate(PI/4)
    rectDiamond(c,41,'#2d2934');rectDiamond(c,38,'#ebb471');rectDiamond(c,34,'#472330')
    c.restore()
    knot(c,x,y,47,['#e9b38a','#ed754c'],6)
    knot(c,x-63,y-63,36,['#e9a779','#60a3a2'],9)
   }
  }else{
   c.save()
   c.translate(512,512)
   c.strokeStyle='#9ecc941e';c.lineWidth=2
   for(let i=0;i<8;i++){
    c.rotate(PI/4)
    c.beginPath()
    c.moveTo(0,-301); c.bezierCurveTo(12,-253,124,-245,42,-131); c.lineTo(0,-92)
    c.lineTo(-42,-131); c.bezierCurveTo(-124,-245,-12,-253,0,-301);c.stroke()
   }
   knot(c,0,0,130,['#fbd68631'],2.3)
   knot(c,0,0,94,['#fbd68642'],3)
   c.restore()
  }
  rect(31,carpet?'#2a2936':'#12352e',61)
  for(const v of [6,57,63])rect(v,carpet?'#f9b885':'#d0a563',v===6?5:2)
  for(let j=0;j<4;j++){
   c.save();c.translate(512,512);c.rotate(j*PI/2)
   for(let i=-10;i<=10;i++){
    if(carpet || Math.abs(i)===10)knot(c,48*i,-480,22,['#ffd48a','#b8784b'],7)
    else{
     c.save();c.translate(i*48,-480)
     c.strokeStyle='#d49c53';c.lineWidth=2.5
     c.beginPath();c.moveTo(-24,0);c.lineTo(-8,16);c.lineTo(8,0);c.lineTo(0,-8)
     c.lineTo(-4,-4);c.lineTo(0,0);c.stroke()
     c.rotate(PI)
     c.beginPath();c.moveTo(-24,0);c.lineTo(-8,16);c.lineTo(8,0);c.lineTo(0,-8);c.lineTo(-4,-4);c.lineTo(0,0);c.stroke()
     c.rotate(PI/4);c.fillStyle='#ebc17a';c.fillRect(7,-11,4,4);c.restore()
    }
   }
   if(!carpet){
    c.translate(-404,-404)
    c.rotate(PI/4)
    knot(c,0,0,62,['#dbb376','#997244'],4)
   }
   c.restore()
  }
  const pool=(x,y,r,color)=>{
   const gg=c.createRadialGradient(x,y,0,x,y,r)
   gg.addColorStop(0,color+'6f'); gg.addColorStop(1,color+'00')
   rect(0,gg)
  }
  if(!carpet){
   pool(902,902,339,'#f6993d')
   pool(250,186,214,'#002229')
  }else{
   rect(0,'#16122640')
   for(const x of [86,936])for(const y of [86,936])pool(x,y,282,'#e07636')
  }
  // Fine yarn flecks. Fixed seed keeps the weave identical on every device.
  const a=c.getImageData(0,0,1024,1024), px=a.data
  let r=74
  for(let i=0;i<px.length;i+=4){
   r=Math.imul(r,1664525)+1013904223|0
   const t=(r>>27)*.56+((i&4)?1.1:-1.1)
   for(let j=0;j<3;j++)px[i+j]+=t
  }
  c.putImageData(a,0,0)
 })
}
function rectDiamond(c,d,color){c.fillStyle=color;c.fillRect(-d,-d,d*2,d*2)}
function ikat(warm){
 const map=canvasMap(512,c=>{
  c.fillStyle=warm?'#7d172b':'#11575a'
  c.fillRect(0,0,1024,1024)
  const colors=warm?['#e0875d','#fee3af','#ac4941']:['#71b3a2','#eabb76','#2e8288']
  c.globalAlpha=.63
  for(let j=0;j<=8;j++)for(let i=-1;i<=5;i++){
   const x=(i+.5*(j%2))*245,y=j*128
   c.save()
   c.translate(x,y)
   c.scale(1,.86)
   c.rotate(PI/4)
   c.strokeStyle=colors[2];c.lineWidth=8
   c.strokeRect(-62,-62,124,124)
   c.strokeStyle=colors[1];c.lineWidth=3
   c.strokeRect(-54,-54,108,108)
   c.restore()
   knot(c,x,y,57,colors,5)
  }
  for(const k of [0,1]){
   c.save()
   c.translate(k*1024,0)
   c.scale(1-2*k,1)
   for(const [x,w] of [[1,4],[12,2],[21,7],[47,3]]){
    c.fillStyle=colors[1];c.fillRect(x,0,w,1024)
   }
   c.restore()
  }
 })
 return new T.MeshStandardMaterial({map,roughness:.93})
}
function discMap(color,glare=false){
 return canvasMap(128,c=>{
  const g=c.createRadialGradient(512,512,0,512,512,512)
  for(const [t,a] of (glare?[[0,'fd'],[.11,'cf'],[.19,'65'],[.43,'29'],[1,'00']]:[[0,'c8'],[.47,'6b'],[1,'00']]))g.addColorStop(t,color+a)
  c.fillStyle=g;c.fillRect(0,0,1024,1024)
 })
}
function panel(g,x,y,z,w,d,mat){
 const o=new T.Mesh(new T.PlaneGeometry(w,d),mat)
 o.rotation.x=-PI/2
 o.position.set(x,y,z);g.add(o)
 return o
}
// A distant mountain panorama has no parallax. Derive its longitude from
// the world viewing direction and use a cylindrical projection so straight
// ridges stay straight on wide displays, even as the table pitches down.
function mountain(scene){
 const grid=new T.PlaneGeometry(1,1,144,42)
 const tint=new T.BufferAttribute(new Float32Array(grid.attributes.position.count*3),3)
 grid.setAttribute('color',tint)
 const {position,uv}=grid.attributes
 const material=new T.MeshBasicMaterial({color:0x214571,side:T.DoubleSide,depthWrite:false,vertexColors:true})
 const shell=new T.Mesh(grid,material)
 shell.renderOrder=-50
 shell.frustumCulled=false
 scene.add(shell)
 const file=new Image()
 file.onload=()=>{
   if(!shell.parent)return
   const tex=new T.Texture(file)
   tex.colorSpace=T.SRGBColorSpace
   tex.anisotropy=4;tex.needsUpdate=true
   material.map=tex;material.color.set(0xffffff);material.needsUpdate=true
 }
 file.src=new URL('./horizon.webp',import.meta.url).href
 const q=new T.Vector3()
 let last=''
 function frame(cam){
   const m=cam.projectionMatrix.elements
   const yaw=Math.atan2(cam.position.x,cam.position.z)
   const tilt=Math.asin(cam.matrixWorld.elements[9])
   const key=[yaw,tilt,m[0],m[5],m[9]].join(',')
   if(last===key)return
   last=key
   const span=Math.min(.91,.24+.26*cam.aspect)
   const high=cam.aspect<.75?.41:.55
   const y0=(cam.aspect<.8?.085:.036)-(tilt-.55)*.16
   shell.position.copy(cam.position)
   shell.quaternion.copy(cam.quaternion)
   for(let i=0;i<position.count;i++){
     const x=(i%145)/144,y=Math.floor(i/145)/42
     q.set(x*2.01-1.005,1.005-2.01*y,.7).applyMatrix4(cam.projectionMatrixInverse)
     q.multiplyScalar(-14/q.z)
     position.setXYZ(i,q.x,q.y,q.z)
     const u=.327-(yaw-.585)/Math.PI+Math.atan((x-.5)*span*1.35)/1.35
     const tile=u-2*Math.floor(u/2)
     const edge=.11*high+Math.max(0,y0)
     const depth=y<edge?.11*y/edge:.11+(y-edge)/high
     const band=Math.max(0,depth-.79)
     const tx=band?.79+.205*(1-Math.exp(-band*5)):depth
     const brightness=Math.max(.012,1/(1+10*band*band))
     tint.setXYZ(i,brightness,brightness,brightness)
     uv.setXY(i,tile>1?2-tile:tile,Math.max(.002,Math.min(.998,1-tx)))
   }
   position.needsUpdate=true;uv.needsUpdate=true;tint.needsUpdate=true
 }
 return {frame,removeFromParent:()=>shell.removeFromParent()}
}
// The pavilion rests on a grassy knoll. Keep one static mesh for the whole
// patch and one dynamic buffer for the summer fireflies, including in CPU mode.
function knoll(scene){
 let seed=84781
 const rnd=()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
 const height=(x,z)=>-.652-.62*Math.max(0,Math.hypot(x,z)-2.9)**2+.04*sin(5*x)*cos(3*z)
 const geo=new T.PlaneGeometry(11,11,58,58)
 const pos=geo.attributes.position,colors=[]
 for(let i=0;i<pos.count;i++){
  const x=pos.getX(i),z=-pos.getY(i)
  pos.setXYZ(i,x,height(x,z),z)
  const k=.76+.15*rnd()+.09*sin(4*x-5*z)
  colors.push(.011*k,.036*k,.035*k)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 const turf=new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})
 scene.add(new T.Mesh(geo,turf))
 const blades=[],tints=[]
 for(let i=0;i<4900;i++){
  const a=rnd()*2*PI,r=2.36+1.85*rnd()
  const x=r*cos(a),z=r*sin(a),y=height(x,z)
  if(Math.max(Math.abs(x),Math.abs(z))<2.34)continue
  const warm=Math.max(0,sin(4*a-PI/2))**3
  const br=(.6+.67*rnd())/(1+(r-2.84)**2)
  for(let j=0;j<3;j++){
   const d=rnd()*6.28,x1=cos(d)*.012,z1=sin(d)*.012
   const len=.08+.19*rnd(),sway=.052*sin(6*x+7*z)
   blades.push(x-x1,y-.035,z-z1,x+x1,y-.035,z+z1,x+.071*sin(d)+sway,y+len,z+.07*cos(d))
   tints.push(.01,.024,.021,.012,.036,.033,br*(.018+warm*.104),br*(.066+warm*.04),br*(.062-warm*.02))
  }
 }
 const grass=new T.BufferGeometry()
 grass.setAttribute('position',new T.Float32BufferAttribute(blades,3))
 grass.setAttribute('color',new T.Float32BufferAttribute(tints,3))
 scene.add(new T.Mesh(grass,turf))
 const fireflies=Array.from({length:24},(_,i)=>{
   const a=i*2.4,r=2.67+1.58*rnd()
   return [r*sin(a),-.02+.74*rnd(),r*cos(a),rnd()*7]
 })
 const dots=new T.BufferGeometry(),xyz=new T.BufferAttribute(new Float32Array(fireflies.length*18),3)
 dots.setAttribute('position',xyz)
 const cloud=new T.Mesh(dots,new T.MeshBasicMaterial({color:0xffda73,side:T.DoubleSide}))
 cloud.frustumCulled=false
 scene.add(cloud)
 return time=>{
   for(let i=0;i<fireflies.length;i++){
     const [a,b,c,t]=fireflies[i],x=a+.19*cos(time*.47+t),y=b+.186*sin(time*.62+t),z=c+.14*cos(time*.73+t)
     const rad=.014*Math.max(0,sin(time*(.7+t*.07)+t))**3
     const j=i*6
     xyz.setXYZ(j,x-rad,y,z);xyz.setXYZ(j+1,x+rad,y,z);xyz.setXYZ(j+2,x,y+rad*1.46,z)
     xyz.setXYZ(j+3,x,y,z-rad);xyz.setXYZ(j+4,x,y,z+rad);xyz.setXYZ(j+5,x,y+rad*1.46,z)
   }
   xyz.needsUpdate=true
 }
}
function railing(g){
 const rail=child(g,0,0,-2.28)
 for(const [h,w,d,c] of [[.055,.005,.149,bronze],[-.38,.085,.11,walnut],[.012,.05,.12,dark],[.043,.029,.14,honey],[.063,.02,.145,walnut],[-.019,.012,.11,bronze]]){
  box(rail,0,h,0,4.53,w,d,c)
 }
 for(let j=-14;j<=14;j++){
  const x=j*.15
  if(j===0||j%7===0){
   box(rail,x,-.141,0,.11,.44,.11,walnut)
   box(rail,x,-.15,.057,.083,.083,.012,bronze).rotation.z=PI/4
   box(rail,x,-.15,.067,.061,.061,.012,dark).rotation.z=PI/4
  }else{
   turned(rail,x,0,[[-.35,.04],[-.306,.03],[-.29,.039],[-.26,.021],[-.127,.019],[-.087,.037],[-.074,.037],[-.06,.023],[.014,.044]],j%2?walnut:honey,7)
   turned(rail,x,0,[[-.208,.022],[-.15,.044],[-.141,.043],[-.12,.021]],walnut,7)
  }
 }
 batch(rail)
}
function lamp(g,x,y,z,halo){
 const brass=0x996135
 turned(g,x,z,[[y-.267,.028],[y-.194,.061],[y-.154,.13],[y-.138,.085],[y+.134,.081],[y+.15,.128],[y+.22,.05],[y+.25,.033]],dark,8)
 const core=turned(g,x,z,[[y-.142,.084],[y-.065,.11],[y+.08,.112],[y+.142,.082]],0xffe5ac,8)
 core.material=new T.MeshBasicMaterial({color:0xffe2a6})
 for(const s of [-1,1]){
  turned(g,x,z,[[y+.149*s-.015,.112],[y+.149*s,.136],[y+.149*s+.011,.11]],brass,8,true)
  turned(g,x,z,[[y+.08*s-.005,.117],[y+.08*s+.005,.117]],gold,8,true)
  orb(g,bronze,x,y+.257*s,z,.036,.041,.036,true)
 }
 for(let i=0;i<8;i++){
  const a=i*PI/4
  line(g,brass,[-.145,-.07,.075,.145].map(h=>[x+sin(a)*(.10+(.1-Math.abs(h))*.3),y+h,z+cos(a)*(.10+(.1-Math.abs(h))*.3)]),.006,true)
 }
 const shine=panel(g,x,y,z,1.22,1.22,halo)
 shine.renderOrder=2
 return shine
}
function corner(scene,x,z,halo){
 const g=child(scene,x,0,z),dx=-Math.sign(x),dz=-Math.sign(z)
 box(g,0,.71,0,.14,2.3,.14,walnut)
 for(const s of [-1,1]){
  box(g,s*.069,.731,dz*.062,.009,1.183,.016,honey)
  box(g,dx*.062,.731,s*.069,.016,1.183,.009,honey)
 }
 for(const y of [-.25,.01,.08,1.35,1.49,1.77,1.85]){
  box(g,0,y,0,.177,.046,.177,honey)
  box(g,0,y+.024,0,.169,.012,.169,bronze,true)
 }
 turned(g,0,0,[[1.855,.083],[1.9,.042],[1.96,.061],[2.028,.002]],bronze,8,true)
 for(const d of [0,1]){
  const along=1-d
  for(const h of [1.609,1.749]){
   box(g,.388*dx*d,h,.388*dz*along,.693*d+.136,.017,.693*along+.136,honey)
   box(g,.388*dx*d,h-.013,.388*dz*along,.693*d+.136,.01,.693*along+.136,bronze)
  }
  const u=.735*dx*d,v=.735*dz*along
  turned(g,u,v,[[1.505,.022],[1.532,.043],[1.559,.03],[1.612,.081]],honey,8)
  turned(g,u,v,[[1.594,.073],[1.606,.087]],bronze,8,true)
  orb(g,gold,u,1.504,v,.025,.025,.025,true)
  box(g,.385*dx*d,1.68,.385*dz*along,.69*d+.124,.143,.69*along+.124,dark)
  line(g,honey,[[0,1.17,0],[.085*dx*d,1.39,.085*dz*along],[.247*dx*d,1.54,.247*dz*along],[.55*dx*d,1.65,.55*dz*along]],.032)
 }
 rod(g,dark,[0,1.634,0],[.45*dx,1.634,.45*dz],.04)
 rod(g,bronze,[.414*dx,1.634,.414*dz],[.414*dx,1.22,.414*dz],.01)
 const shine=lamp(g,.414*dx,.946,.414*dz,halo)
 batch(g)
 return {g,shine}
}
function tea(g,x,z){
 const blue=0x185575,cream=0xf9edd0
 turned(g,x,z,[[.001,.068],[.018,.075],[.04,.108],[.081,.129],[.135,.117],[.181,.074],[.19,.074]],blue,20)
 for(const [h,r] of [[.035,.107],[.045,.114],[.118,.122],[.138,.117],[.185,.079]]){
  turned(g,x,z,[[h-.003,r],[h+.003,r]],gold,20,true)
 }
 for(let i=0;i<16;i++){
  const a=i*PI/8
  orb(g,cream,x+.128*sin(a),.079,z+.128*cos(a),.009,.024,.009)
 }
 turned(g,x,z,[[.19,.081],[.206,.07],[.213,.02]],cream,16)
 orb(g,bronze,x,.226,z,.025,.025,.025,true)
 line(g,blue,[[x+.09,.049,z],[x+.166,.059,z],[x+.177,.153,z],[x+.08,.16,z]],.017,false,12,6)
 line(g,blue,[[x-.088,.084,z],[x-.134,.101,z],[x-.17,.17,z],[x-.206,.196,z]],.021,false,10,6)
 orb(g,gold,x-.202,.194,z,.024,.012,.024,true)
}
function bowl(g,x,z){
 for(const [c,h,r,R] of [[blueCeramic,.004,.028,.054],[gold,.041,.054,.061],[0xfce1ab,.049,.061,.06],[0x743919,.055,.051,.051]]){
  turned(g,x,z,[[h,r],[h+(h<.01?.04:.008),R]],c,14)
 }
}
const blueCeramic=0x164361
function table(g,shadow,halo){
 const wood=child(g)
 box(wood,0,-.081,0,2.14,.127,2.14,walnut)
 for(const a of [-1,1])for(const b of [-1,1]){
  turned(wood,.902*a,.902*b,[[-.438,.089],[-.40,.089],[-.354,.054],[-.3,.06],[-.205,.09],[-.184,.067],[-.154,.084],[-.104,.084]],honey)
 }
 for(const [w,y,h,c] of [[2.14,-.026,.034,honey],[2.131,-.012,.008,bronze],[2.101,-.007,.009,dark],[2.065,-.005,.009,bronze],[2.16,-.092,.011,honey],[2.144,-.106,.012,dark]]){
  box(wood,0,y,0,w,h,w,c)
 }
 // Glazed tea service in the two far corners.
 tea(wood,.751,-.792)
 for(const [x,z] of [[.549,-.827],[.825,-.573],[-.845,.546],[-.559,.835]]){
  bowl(wood,x,z);panel(wood,x,.002,z,.19,.19,shadow)
 }
 panel(wood,.74,.002,-.78,.48,.44,shadow)
 turned(wood,-.765,-.751,[[.004,.117],[.019,.17],[.026,.156]],blueCeramic,24)
 orb(wood,0xd8873c,-.765,.05,-.751,.145,.036,.145,false,22)
 const bread=mesh(wood,new T.TorusGeometry(.106,.034,6,24),0xe8a356)
 bread.rotation.x=PI/2;bread.position.set(-.765,.076,-.751)
 panel(wood,-.77,.002,-.752,.51,.51,shadow)
 const light=child(g,.801,.2,.8)
 light.scale.setScalar(.61)
 const lantern=lamp(light,0,0,0,halo)
 turned(light,0,0,[[-.327,.127],[-.273,.145],[-.25,.101],[-.237,.061]],bronze,12,true)
 turned(light,0,0,[[.195,.089],[.233,.091],[.26,.044]],bronze,8,true)
 panel(wood,.8,.002,.8,.31,.31,shadow)
 batch(light)
 batch(wood)
 panel(g,0,0,0,2.04,2.04,new T.MeshBasicMaterial({map:textile(false)}))
 return lantern
}
export function topchan(scene){
 const sky=mountain(scene),meadow=knoll(scene)
 const shadow=new T.MeshBasicMaterial({map:discMap('#130b12'),transparent:true,depthWrite:false})
 const halo=new T.MeshBasicMaterial({map:discMap('#ff8f27',true),transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})
 const corners=[],fabric=[ikat(false),ikat(true)]
 box(scene,0,-.531,0,4.68,.169,4.68,walnut)
 panel(scene,0,-.445,0,4.5,4.5,new T.MeshBasicMaterial({map:textile(true)}))
 panel(scene,0,-.441,0,4.28,4.28,shadow)
 for(let i=0;i<4;i++){
  const side=child(scene)
  side.rotation.y=i*PI/2
  railing(side)
  const velvet=i%2?0x901d2e:0x086564
  panel(side,0,-.438,-1.493,1.96,1.57,shadow)
  orb(side,velvet,0,-.393,-1.46,.751,.094,.59,false,24,12).material=fabric[i%2]
  panel(side,0,-.294,-1.484,1.21,.813,shadow)
  panel(side,0,-.434,-1.948,2.037,.787,shadow)
  // Embroidered cylindrical bolsters.
  rod(side,velvet,[-.696,-.247,-1.927],[.696,-.247,-1.927],.187,.187,false,20).material=fabric[i%2]
  for(const s of [-1,1]){
   for(const a of [.46,.50,.598,.64,.683])rod(side,gold,[s*a,-.247,-1.927],[s*(a+.012),-.247,-1.927],.192,.192,false,20)
   orb(side,honey,s*.697,-.247,-1.927,.015,.16,.16)
   orb(side,velvet,s*.702,-.247,-1.927,.027,.123,.123)
   orb(side,gold,s*.73,-.247,-1.927,.034,.034,.034,true)
  }
  batch(side)
  corners.push(corner(scene,(i<2?-1:1)*2.26,(i%2?-1:1)*2.26,halo))
 }
 const lantern=table(scene,shadow,halo)
 const key=new T.DirectionalLight(0xffe2c0,1.58),rim=new T.DirectionalLight(0xc4d9ff,2.14)
 key.position.set(-2,4,2.1)
 rim.position.set(2,2,-3.15)
 scene.add(key,rim,new T.HemisphereLight(0xffefe7,0xb9959e,1.59))
 const fire=new T.PointLight(0xffb35d,.9,2.87)
 fire.position.set(1.02,.53,.997)
 const fill=new T.PointLight(0xffcc8b,1.33,3.24)
 fill.position.set(-.333,1.23,.064)
 scene.add(fire,fill)
 return {shadow,update(cam,time){
  sky.frame(cam)
  meadow(time)
  for(const {g,shine} of corners){
   g.visible=g.position.x*cam.position.x+g.position.z*cam.position.z<4
   shine.quaternion.copy(cam.quaternion)
  }
  lantern.quaternion.copy(cam.quaternion)
  fire.intensity=.915+.035*sin(time*5)+.045*sin(time*8)
  halo.opacity=.87+.07*sin(time*7)
 },dispose(){sky.removeFromParent()}}
}
