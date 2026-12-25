// Keep Khasroy's rig and expressions. The topchan cast has its own facial
// proportions, soft bounce light, brow shapes and corneal highlights.
import * as T from '../poker/three/three.js'
import {face as portrait} from '../poker/three/faces.js'
import {charts} from '../poker/three/pigments.js'

const {min,max,abs,exp,sin,cos}=Math
const sat=t=>max(0,min(1,t))
const bell=(a,r)=>exp(-a*a/(r*r))
const mix=(a,b,f)=>a+(b-a)*f
// Eye centre, upper lid, brow lift, chin width and cheek fullness (mm).
const shapes={
 0:[84,261,1.53,20,.943,1.005],
 2:[79,258,1.39,15,.974,1.008],
 3:[88,257,1.44,22,.948,.993],
 5:[85,260,1.31,14,.954,.995],
 6:[81,258,1.57,20,1.01,1.007],
 7:[80,261,1.43,16,.957,1.014],
 9:[80,253,1.43,15,.965,1.021],
 11:[82,260,1.42,14,.969,.997],
 13:[84,258,1.55,21,.964,1.004]
}

// Direct each portrait's sideburns and beard back into the skin rather than
// stretching the last column of the painted jaw across the ear and nape.
function complexion(mesh,i,skinHex){
 const {position:p,normal:n,color:c,uv}=mesh.geometry.attributes
 const [,cell,axis]=charts[i]
 const source=mesh.material.map.image
 const {width,height}=source
 const scale=width/800
 const skin=new T.Color(skinHex)
 const shades=[1.45,1,1.34,1.47,1,1.36,1.32,1.28,1,1.24,1,1.37,1,1.42]
 const [eyeX,eyeY]=shapes[i]
 const u0=(cell%2)*400+axis,v0=Math.floor(cell/2)*400
 for(let k=0;k<p.count;k++){
  const x=p.getX(k),y=p.getY(k),z=p.getZ(k)
  const ax=abs(x)
  const cheek=bell(ax-107,55)*bell(y-203,46)
  const under=bell(ax-eyeX,61)*bell(y-eyeY+15,25)
  const brow=bell(ax-53,69)*bell(y-eyeY-27,29)
  const lamp=1+.09*cheek+.08*under+.13*brow
  const shade=shades[i]*lamp
  c.setXYZ(k,c.getX(k)*shade,c.getY(k)*shade*(1.06-.08*cheek),c.getZ(k)*shade*1.13)
  const latitude=1-sat((y-348)/76)
  // Bring the cheek coloured sample closer to the temple at the sides.
  const q=sat((139-z)/121)*latitude
  if(q>.01){
   const u=u0+(x<0?-1:1)*(98+7*sin(y*.019+ax*.011))
   const v=v0+208+9*cos(x*.048)
   uv.setXY(k,mix(uv.getX(k),u/800,q*q),mix(uv.getY(k),1-v*scale/height,(i===6?Math.sqrt(q):q*q)))
  }
  // Indirect light softens the hard studio planes under the eyes and chin.
  const f=sat((z+45)/156)
  const t=.38*f
  const normal=new T.Vector3(n.getX(k),n.getY(k),n.getZ(k)).lerp(
    new T.Vector3(x/233,(y-190)/465,.91).normalize(),t
  ).normalize()
  n.setXYZ(k,normal.x,normal.y,normal.z)
 }
 // Isolate the chart so players never rewrite the shared poker atlas.
 const old=mesh.material.map, size=400*scale
 const texels=new Uint8Array(size*size*4),fill=[188,126,94]
 for(let y=0;y<size;y++){
  const v=400-y/scale
  const row=(height-(v0+400)*scale+y)*width+(cell%2)*size
  texels.set(source.data.subarray(row*4,(row+size)*4),y*size*4)
  const soft=1-.42*bell(v-115,34)
  const blend=sat((v-165)/47)
  const dy=v-charts[i][9]
  const jawline=i===6?sat((v-315)/31):0
  const taper=sat((dy+67)/29)*sat((-dy-4)/8)
  const browHeight=i===6?10:i===9||i===11?13:15.6
  const underBrow=sat((dy+22)/13)*sat((7-dy)/9)
  const cheekRow=(height-(v0+218)*scale)*width+(cell%2)*size
  for(let x=0;x<size;x++){
   const k=(y*size+x)*4,ax=abs(x/scale-axis)
   const side=sat((ax-92)/46)*blend
   const edge=i===6?max(side,max(sat((ax-20)/26),sat((v-349)/21))*jawline):side*.46
   const eyebrow=sat((116-ax)/69)*sat((ax+5)/29)
   const shift=min(-dy-.5,eyebrow*taper*browHeight)
   const field=row+x-Math.round(max(0,shift)*scale)*width
   const lift=sat(eyebrow*1.37)*underBrow
   const arch=row+x+(Math.floor((v-91)*scale))*width
   const j=(cheekRow+Math.floor((axis+(x/scale<axis?-98:98))*scale))*4
   const f=soft+.19*sat((ax-100)/50)
   const soften=sat(.37-f*.33)
   for(let n=0;n<3;n++){
    const base=lift>0?mix(source.data[field*4+n],source.data[arch*4+n],lift*.49):source.data[field*4+n]
    const tone=mix(base,source.data[j+n],edge)
    texels[k+n]=mix(tone,fill[n],soften)
   }
  }
 }
 for(let k=0;k<p.count;k++){
  uv.setXY(k,uv.getX(k)*2-cell%2,(uv.getY(k)-1)*height/size+Math.floor(cell/2)+1)
 }
 const tex=new T.DataTexture(texels,size,size)
 tex.colorSpace=T.SRGBColorSpace
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
 tex.generateMipmaps=true;tex.needsUpdate=true
 mesh.material.map=tex
 old.dispose()
 mesh.material.roughness=.79
 mesh.material.emissive.copy(skin)
 mesh.material.emissiveIntensity=.027
}

// Preserve the original animated lip and eyelid seams. The expression rig
// writes to its own buffer and these rest offsets are added exactly once.
function contour(mesh,i){
 const {position:p}=mesh.geometry.attributes
 const [cx,cy,height,lift,jaw,apple]=shapes[i]
 const src=p.array,delta=new Float32Array(src.length)
 const display=src.slice(),eyelids=[]
 for(let k=0;k<p.count;k++){
  const x=p.getX(k),y=p.getY(k),z=p.getZ(k),ax=abs(x)
  const front=sat((z+1)/94)
  const chin=bell(y-63,60),cheek=bell(y-177,57)
  const dx=ax-cx,dy=y-cy
  if(abs(dx)<56&&abs(dy)<19&&front>.95)eyelids.push(k*3)
  const orbit=bell(dx,61)*bell(dy,27)*front
  const brow=bell(ax-59,88)*bell(dy-34,21)*front
  const lid=bell(dx,66)*bell(dy,17)*front
  const mouth=bell(ax-73,34)*bell(y-110,32)*front
  delta[k*3]=x*((jaw-1)*chin+(apple-1)*cheek)+
    Math.sign(x)*(dx*.021*orbit+mouth*1.4)
  delta[k*3+1]=brow*(lift*.28+5)+lid*(dy*(height-1)*.57-.6-dx*.052)+
    4.7*mouth-5*bell(y-179,97)*front+8*bell(y,34)
  delta[k*3+2]=6*cheek*bell(ax-106,59)*front+3.2*orbit-
    5*front*bell(x,56)*bell(y-172,49)-6*chin
 }
 let last=-1
 function draw(blink=0){
  p.array=display
  if(p.version===last)return
  for(let j=0;j<src.length;j++)display[j]=src[j]+delta[j]
  if(blink>0)for(const j of eyelids){
   // Let the original rig close the lid completely, without a pale gap.
   for(let m=j;m<j+3;m++)display[m]-=delta[m]*blink
  }
  last=p.version
 }
 draw()
 return {base(){p.array=src},draw}
}

// A slightly larger pupil, amber lower iris and two small reflections.
// The UVs still follow the player's gaze; the lids suppress glints on blink.
function eyes(mesh){
 const tex=mesh.material.map
 const {data,width,height}=tex.image,boost=[18,15,9]
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  const a=x-width*.5,b=y-height*.5,r=Math.hypot(a,b),k=(x+width*y)*4
  const light=bell(r-30,7)*sat(-b/17)
  const white=sat(8-Math.hypot(a+12,b-8))
  const bounce=sat(4-Math.hypot(a-13,b+11))
  for(let j=0;j<3;j++){
   const from=data[k+j]+light*boost[j]
   data[k+j]=min(255,mix(from,255,max(white,bounce)))
  }
 }
 tex.needsUpdate=true
 mesh.material.roughness=.55
 mesh.material.emissive.setHex(0xffffff)
 mesh.material.emissiveMap=tex
 mesh.material.emissiveIntensity=.11
 let prev=-1
 return ()=>{
  const {color,uv}=mesh.geometry.attributes
  if(uv.version===prev)return
  prev=uv.version
  for(let k=0;k<uv.count;k++){
   uv.setXY(k,.5+(uv.getX(k)-.5)*.837,.5+(uv.getY(k)-.5)*.928)
   // Each animated cornea has six rings of thirteen vertices.
   const v=Math.floor((k%78)/13)/5
   const u=(k%13)/12
   const shade=(.39+.64*Math.pow(sin(Math.PI*u),.5))*(.84-.52*v**3)
   color.setXYZ(k,shade,shade*.995,shade)
  }
  color.needsUpdate=true
 }
}

export function face(i,skinHex,coverEyes=false){
 const head=portrait(i,skinHex,coverEyes)
 const model=head.root.children[0]
 const skin=model.getObjectByName('Facial planes')
 const corneas=model.getObjectByName('Corneas')
 const mouth=model.getObjectByName('Oral cavity')
 if(!corneas||!skin||!mouth||!shapes[i])return head
 model.scale.set(.000855,.000968,.000947)
 const locks=model.children[0]
 locks.material.roughness=.79
 const {position:crown,color:dye,uv}=locks.geometry.attributes
 for(let k=0;k<crown.count;k++){
  const x=crown.getX(k),y=crown.getY(k),z=crown.getZ(k)
  // Vary the nap and taper the hairline over the ears. The vertex
  // colour is baked once and works in both the GPU and CPU renderers.
  if(y>134&&uv.getX(k)>.04){
   const angle=Math.atan2(x,z+20)
   const root=bell(y-253,118)*sat((abs(angle)-.9)/.75)
   const ridge=sin(17*angle+y*.025)+.56*sin(31*angle-y*.013)
   const fall=1+root*(.21+.16*ridge)
   const glint=.003*root*(1+.45*ridge)
   dye.setXYZ(k,dye.getX(k)*fall+glint*2,dye.getY(k)*fall+glint,dye.getZ(k)*fall+glint)
   if(root>.04)crown.setY(k,y+root*ridge*2.9)
  }
  if(y>365){
   const q=sat((y-365)/150)
   crown.setY(k,crown.getY(k)+q*(2.6*sin(.045*x+.033*z)+2*cos(z*.09)))
  }
 }
 complexion(skin,i,skinHex)
 const moving=[skin,corneas,mouth].map(m=>contour(m,i))
 const catchlight=eyes(corneas)
 catchlight()
 function animate(a={}){
  for(const layer of moving)layer.base()
  head.animate({...a,smile:min(.86,.164+(a.smile||0)*.69),frown:(a.frown||0)*.74,talk:(a.talk||0)*.84})
  for(const layer of moving)layer.draw(sat(a.blink||0))
  catchlight()
 }
 animate()
 return {root:head.root,animate}
}
