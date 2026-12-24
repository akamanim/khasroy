import * as T from './three.js'
import {batch} from './batch.js'

// Fold the upper locks and pins under the tilted band in its local space.
// The rig creates fresh meshes for each outfit. Leave the cranium, eyes,
// expressions and everything below the hairline in their original positions.
function fitBand(head,hat,crown){
 const model=head.children[0]
 model.updateMatrix();hat.updateMatrix()
 const toHat=hat.matrix.clone().invert().multiply(model.matrix)
 const toHead=toHat.clone().invert(),v=new T.Vector3()
 for(const mesh of [model.children[0],model.children[2]]){
  const geometry=mesh?.geometry
  if(!geometry||mesh.name==='Facial planes'||geometry.attributes.position.usage===T.DynamicDrawUsage)continue
  const p=geometry.attributes.position
  for(let j=0;j<p.count;j++){
   if(p.getY(j)<292)continue
   v.fromBufferAttribute(p,j).applyMatrix4(toHat)
   if(v.y<=325)continue
   if(v.y>400)v.y=400+(v.y-400)*(crown?.62:.72)
   const radius=Math.hypot(v.x,(v.z+14)/1.12)
   const limit=crown?206:219-.25*Math.max(0,v.y-398)
   if(radius>limit){
    const f=T.MathUtils.smoothstep(v.y,325,crown?374:385)
    const k=1+f*(limit/radius-1)
    v.x*=k;v.z=(v.z+14)*k-14
   }
   v.applyMatrix4(toHead)
   p.setXYZ(j,v.x,v.y,v.z)
  }
  p.needsUpdate=true
  geometry.computeVertexNormals()
 }
}

// These pieces move with the existing neck rig. Units here are millimetres.
export function dress({head},skin,index){
 const hat=new T.Group()
 hat.scale.setScalar(.001);head.add(hat)
 const gold=0xf1ab3d,light=0xffdc86,wine=0x84042e,gem=0xeb1942,black=0x161324,ice=0x68fff5,blue=0x263d70
 const tau=Math.PI*2
 function put(geometry,color,x,y,z){
  const metal=color===gold||color===light
  const m=new T.Mesh(geometry,new T.MeshStandardMaterial({color,side:T.DoubleSide,metalness:metal?.45:.08,roughness:metal?.29:.54,emissive:color===ice?0x25b9bf:0}))
  m.position.set(x,y,z);hat.add(m)
  return m
 }
 function stone(c,x,y,z,w,h,d){
  const a=put(new T.OctahedronGeometry(1),c,x,y,z)
  a.scale.set(w,h,d)
  return a
 }
 function curve(c,r,points,loop=false){
  const path=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(...p)),loop)
  return put(new T.TubeGeometry(path,points.length*2,r,5,loop),c,0,0,0)
 }
 function crownBand(color,y,h,top,bottom=top,z=1.12){
  const a=put(new T.CylinderGeometry(top,bottom,h,48),color,0,y,-14)
  a.scale.z=z;return a
 }
 function feather(x,y,z,h,dir,color){
  const pts=[]
  for(let j=0;j<=9;j++){
   const f=j/9,w=Math.sin(Math.PI*f)**.6*h*.245
   const p=[x+dir*h*(.62*f-.22*f*f),y+h*f,z-h*.38*f*f]
   pts.push(p)
   for(const s of [-1,1])if(w>2){
    const blade=stone(s===1?color:black,p[0]+s*w*.5,p[1]+w*.4,p[2],w*.27,w*.86,9)
    blade.rotation.z=-.67*s
   }
  }
  curve(gold,3.3,pts)
 }
 if(skin===1){
  crownBand(black,415,76,224,215)
  crownBand(gold,396,14,222)
  crownBand(light,443,9,226)
  for(let i=0;i<14;i++){
   const a=tau*i/14,X=Math.sin(a),Z=Math.cos(a)
   const h=i%2?56:i?96:127
   const point=(r,y)=>[X*r,y,Z*r*1.12-14]
   const spire=put(new T.ConeGeometry(54,h,4),gold,...point(225,444+h/2))
   spire.rotation.y=a
   spire.scale.z=.48
   const x=point(229,440+h)
   stone(light,...x,11,16,11)
   stone(light,...point(228,427),26,33,19).rotation.y=a
   stone(i%2?light:gem,...point(240,429),18,25,11).rotation.y=a
   for(const s of [-1,1]){
    const b=a+s*.17
    stone(gold,Math.sin(b)*222,419,Math.cos(b)*248-14,6,7,6)
   }
  }
  hat.rotation.z=-.034
 }else if(skin===2){
  for(const s of [-1,1]){
   for(const [c,x,r,h] of [[black,208,102,54],[blue,241,90,34],[ice,260,74,10],[black,266,58,12],[ice,275,21,6]]){
    const ear=put(new T.CylinderGeometry(r,r,h,26),c,x*s,221,-9)
    ear.rotation.z=Math.PI/2
   }
   curve(blue,15,[[0,555,-24],[s*148,520,-23],[s*220,414,-14],[s*231,260,-8]])
   curve(ice,4,[[0,571,-24],[s*151,536,-23],[s*233,417,-14],[s*247,260,-8]])
  }
  const edge=(a,y,d=0)=>[Math.sin(a)*(215+d),y+11*Math.abs(a),Math.cos(a)*(251+d)-5]
  const arc=(h,d)=>Array.from({length:21},(_,i)=>edge((i-10)*.14,h,d))
  for(const [y,c,r] of [[213,ice,5],[311,blue,9],[281,ice,3]])curve(c,r,arc(y,2))
  const screen=put(new T.CylinderGeometry(215,215,94,40,1,true,-1.4,2.8),0x102141,0,268,-5)
  screen.scale.z=1.165
  for(let i=-6;i<=6;i++)curve(i%2?blue:ice,2.6,[edge(i*.17,236,3),edge(i*.17+.05,252,3)])
 }else if(skin===3){
  // Curved brocade with holes, swept eyelids and metal piping.
  const wrap=(x,y)=>[x,y,244-.00245*x*x]
  for(const s of [-1,1]){
   const inner=[],outer=[],v=[],idx=[]
   for(let j=0;j<=36;j++){
    const u=j*tau/36,a=Math.cos(u),b=Math.sin(u)
    const tip=Math.max(0,a*b*2)**4
    const p=wrap(s*(81+59*a),255+38*b+10*a)
    const q=wrap(s*(90+100*a+38*tip),262+85*b+26*a+56*tip)
    inner.push(p);outer.push(q);v.push(...p,...q)
    const k=j*2
    if(j)idx.push(k-2,k-1,k,k,k-1,k+1)
   }
   const cloth=new T.BufferGeometry()
   cloth.setAttribute('position',new T.Float32BufferAttribute(v,3));cloth.setIndex(idx);cloth.computeVertexNormals()
   put(cloth,wine,0,0,0)
   curve(light,4,inner);curve(gold,5,outer)
   for(let j=0;j<36;j+=3){
    const [x,y,z]=inner[j].map((n,k)=>(n+outer[j][k])/2)
    stone(j%2?light:gem,x,y,z+4,8,10,8)
   }
   curve(gold,5,[[s*164,242,181],[s*205,264,66],[s*198,248,-52]])
  }
  stone(gold,0,287,239,27,89,20)
  stone(gem,0,310,257,17,34,12)
  feather(-184,345,103,211,-1,wine)
  feather(-186,345,105,138,-1,gem)
 }else if(skin===4){
  const snow=0xffedd0
  crownBand(snow,398,20,337,330,1.01)
  crownBand(gold,389,6,332,330,1.01)
  crownBand(snow,482,168,193,234)
  crownBand(snow,569,15,175,193)
  crownBand(wine,431,51,228,240)
  crownBand(gold,455,8,229)
  crownBand(gold,409,5,241)
  feather(184,426,133,159,1,wine)
  stone(gold,186,426,139,21,30,24)
  hat.rotation.set(.042,0,-.062)
 }
 if(skin===1||skin===4)fitBand(head,hat,skin===1)
 batch(hat)
}
