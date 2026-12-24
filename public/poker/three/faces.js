import * as T from './three.js'
import {pigment} from './pigments.js'
import {brushLocks} from './brushlocks.js'

// All sculpting takes place in millimetres, relative to the chin. A single
// indexed, vertex-painted surface holds the fixed parts of each head.
const {sin,cos,PI,abs,min,max,sqrt,pow,exp}=Math
const tau=2*PI, clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const color=c=>new T.Color(c), tint=(c,f)=>c.clone().multiplyScalar(f)
const tone=(a,b,f)=>a.clone().lerp(b,f)
const diffuse=(r=.69,m=.015)=>new T.MeshStandardMaterial({vertexColors:true,roughness:r,metalness:m,side:T.FrontSide})

// Hair atlas. The loft's CPU renderer reads the same strand texture and UVs
// as WebGL. Fixed skin and jewellery vertices sample the solid white margin.
let fibers
function hairAtlas(){
 const w=384,h=128
 if(!fibers){
  fibers=new Uint8Array(w*h*4)
  for(let j=0;j<h;j++)for(let i=0;i<w;i++){
   const v=j/h,x=i+sin(i*.046+v*5)*1.8+sin(v*11+i*.043)*.45
   const shine=sin(x*.262+v*2)*.035+sin(x*.12-v*4)*.039
   const thread=.061*cos(x*.98)+.044*cos(x*1.67)+.048*sin(x*2.37)
   const glint=.066*max(0,sin(v*11+x*.026))**4
   const k=4*(j*w+i),shade=i<26?1:clamp(.85+shine+thread+glint)
   fibers[k]=fibers[k+1]=fibers[k+2]=Math.round(shade*255)
   fibers[k+3]=255
  }
 }
 const tex=new T.DataTexture(fibers,w,h)
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
 tex.generateMipmaps=true;tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true
 return tex
}
function sculpt(){
 const xyz=[],rgb=[],uv=[],idx=[]
 function grid(n,m,fn){
  const first=xyz.length/3
  for(let j=0;j<=m;j++)for(let i=0;i<=n;i++){
   const [x,y,z,c,u=0,v=0]=fn(i/n,j/m,i,j)
   xyz.push(x,y,z);rgb.push(c.r,c.g,c.b);uv.push(u,v)
   if(j<m&&i<n){
    const a=first+i+j*(n+1), b=a+n+1
    idx.push(a,a+1,b,b,a+1,b+1)
   }
  }
 }
 function oval(c,x,y,z,w,h,d,lean=0,n=12,m=7){
  grid(n,m,(u,v)=>{
   const a=tau*u,b=PI*(v-.5),f=sin(a)*cos(b)*w,g=h*sin(b)
   return [x+f*cos(lean)-g*sin(lean),y+f*sin(lean)+g*cos(lean),z+d*cos(a)*cos(b),c]
  })
 }
 // A tapered sweep with a stable transverse frame. Control points specify a
 // three-dimensional centre and a half-width; depth controls the section.
 function sweep(c,points,depth=1,n=6,steps=0,gloss=0){
  const span=points.length-1
  const curve=new T.CatmullRomCurve3(points.map(p=>new T.Vector3(p[0],p[1],p[2])))
  const cross=new T.Vector3(),normal=new T.Vector3(),up=new T.Vector3(0,0,1)
  let pos,rad
  grid(n,steps||span*2,(u,v,i)=>{
   if(i===0){
    const k=min(span-1,Math.floor(v*span)),fraction=v*span-k
    rad=points[k][3]*(1-fraction)+points[k+1][3]*fraction
    pos=curve.getPoint(v)
    const tangent=curve.getTangent(v)
    if(!v&&abs(tangent.z)>.94)up.set(0,1,0)
    cross.crossVectors(tangent,up).normalize()
    normal.crossVectors(cross,tangent).normalize()
    up.copy(normal)
   }
   const a=tau*u,p=sin(a)*rad,q=cos(a)*rad*depth
   return [pos.x+p*cross.x+q*normal.x,pos.y+p*cross.y+q*normal.y,pos.z+p*cross.z+q*normal.z,
    gloss?tint(c,1.34+gloss*(.92*cos(a+.65)+.44*cos(a*3))):c,gloss?.10+.88*u:0,v]
  })
 }
 function finish(parent,mat,withUV=false){
  if(!idx.length)return
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3))
  g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
  if(withUV)g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(idx);g.computeVertexNormals()
  const mesh=new T.Mesh(g,mat)
  parent.add(mesh)
  return mesh
 }
 return {grid,oval,sweep,finish}
}

// Round pupils, a dark limbal ring, window reflections and a second glint.
// Sliding the UVs keeps both eyes tucked under the moving eyelids.
function eyesMap(pigment){
 const w=192,h=144,data=new Uint8Array(w*h*4),iris=color(pigment)
 const white=color(0xffe6d0),dark=color(0x211526),pupil=color(0x120e1a)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const x=i+.5-w/2,y=j+.5-h/2,d=Math.hypot(x,y),a=Math.atan2(y,x)
  const p=white.clone()
  if(d<41){
   const ray=.96+.085*cos(a*25)+.16*sin(a*47+d*.08)+.1*sin(a*11+d*.26)
   p.copy(iris).multiplyScalar((1.05-.023*y)*ray)
   p.lerp(dark,.84*clamp((d-34)/5))
   p.lerp(pupil,clamp((23-d)/2))
   if(y>9)p.lerp(color(0x281f32),.6*(y-9)/31)
   if((x+12)**2+(y-10)**2<53||(x-10)**2+(y+13)**2<12)p.setHex(0xffffff)
   if((x+23)**2+(y+1)**2<8)p.setHex(0xfff3d8)
  }
  const k=(i+j*w)*4
  p.convertLinearToSRGB()
  data[k]=min(255,p.r*255);data[k+1]=min(255,p.g*255);data[k+2]=min(255,p.b*255);data[k+3]=255
 }
 const t=new T.DataTexture(data,w,h)
 t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter
 t.generateMipmaps=true;t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true
 return t
}

export function face(index,skinHex,coverEyes=false){
 const dealer=index===16
 const i=dealer?16:index&15, woman=dealer||[1,4,8,10,12,14,15].includes(i)
 const root=new T.Group(),model=new T.Group()
 model.scale.set(woman?.000832:.000855,.00101,.001);root.add(model)
 const fixed=sculpt(),jewels=sculpt(),cranium=sculpt()
 const skin=color(skinHex).multiplyScalar(1.032)
 const lip=color([0x974939,0xb83353,0x9d5542,0x7e3532,0xc43b46,0x873629,0xb65d53,0x924b3b,0xae324d,0xaa5743,0xbd3c56,0x9a5142,0xd14b5b,0x89352e,0xac3457,0xc03750,0xb22a4b][i])
 const hair=color([0x342022,0x321d32,0xbeb5ac,0x2f1c29,0xad4020,0x221722,0xdddce7,0x4b3840,0x372129,0x864526,0x431e22,0x873d20,0xedaa53,0x292030,0x543061,0x7b302e,0x5b2825][i])
 const eyebrow=color([0x3a2322,0x512734,0x735345,0x341a22,0x81331d,0x362022,0x60535b,0x3e2731,0x512734,0x723719,0x3e1a20,0x693015,0x955025,0x33212a,0x451d42,0x722825,0x542622][i])
 const black=color(0x211322),gold=color(0xffbd59),silver=color(0xfff8ea)
 const blush=tone(skin,color(i===10?0xb4404c:0xec5143),woman?.41:.23)
 const jaw=[.985,.965,1.01,1.069,.887,1.01,.918,.958,.931,.968,1.026,1.075,1.002,1.022,.901,.943,.963][i]
 const wide=[1,.979,1.014,1.049,.989,1,.955,.965,.972,.985,1.05,1.046,1.012,.995,.96,1.02,.994][i]
 const nose=[1,.75,1.172,1.17,.787,1.085,.86,1.12,.812,.924,1.038,1.21,.74,.985,.786,.814,.794][i]
 const eyeX=[84,87,79,88,83,85,81,80,87,80,89,82,82,84,88,84,81][i]
 const eyeY=[261,253,258,257,256,260,258,261,255,253,257,260,256,258,254,256,255][i]
 const hasBeard=[2,3,5,7,11,13].includes(i)
 const stubble=i===0||i===9
 const painted=pigment(woman,stubble)
 const neutral=color(woman?0xdc9267:0xc1764d)
 const tintSkin=skin.clone()
 for(const ch of ['r','g','b'])tintSkin[ch]=pow(skin[ch]/neutral[ch],.84)*(ch==='b'?.88:ch==='g'?.91:1)
 // Spline sections soften the temples, cheek pads and chin. Nose, eyelids
 // and smile all sample this one surface, including in near-profile views.
 const rows=[
  [0,3,119,113],[8,(woman?42:58)*jaw,153,68],[22,(woman?74:83)*jaw,172,0],
  [49,(woman?120:126)*jaw,174,-65],[81,(woman?153:159)*jaw,172,-122],[113,(woman?169:178)*jaw,177,-155],
  [144,(woman?179:184)*(.68*jaw+.32*wide),176,-181],[177,189*(.28*jaw+.72*wide),174,-200],
  [211,200*wide,175,-207],[245,197*wide,173,-211],[271,194*wide,174,-213],
  [304,197*wide,182,-213],[345,195*wide,178,-205],
  [383,188*wide,165,-194],[417,170*wide,144,-175],[450,144*wide,110,-151],
  [475,108*wide,73,-115],[492,61*wide,31,-74],[500,1,-19,-21]
 ]
 const section=(j,t,k)=>{
  const a=rows[j-1][k],b=rows[j][k]
  const m=.5*(b-rows[max(j-2,0)][k]),n=.5*(rows[min(j+1,rows.length-1)][k]-a)
  return a+t*(m+t*(3*(b-a)-2*m-n+t*(2*(a-b)+m+n)))
 }
 function profile(y){
  let j=1
  while(j<rows.length-1&&y>rows[j][0])j++
  const a=rows[j-1][0],t=clamp((y-a)/(rows[j][0]-a))
  return [section(j,t,1),section(j,t,2),section(j,t,3)]
 }
 const bell=(x,y,w,h)=>exp(-(x*x)/(w*w)-(y*y)/(h*h))
 const tipY=[162,166,160,164,165,162,165,158,167,166,165,163,166,161,167,168,167][i]
 const bridge=woman?.92:i===7?1.15:1.08
 const alarX=17+9*nose,alarY=tipY-6
 const noseWide=i===3||i===10?36:i===7?30:32
 function depth(x,y,r=profile(y)){
  const [w,z,b]=r,ax=abs(x),q=clamp(1-(x/w)**2)
  // The orbital sockets recess between a low brow ridge and the cheekbone.
  const malar=bell(ax-114,y-198,70,48)
  const slot=bell(ax-eyeX,y-eyeY,61,37)
  const arch=bell(ax-76,y-293,64,24)
  const ridge=bell(x,y-209,21+4*nose,71)
  const tip=bell(x,y-tipY,noseWide*(.54+.32*nose),25)
  const wings=bell(ax-alarX,y-alarY,17,16)
  const muzzle=bell(x,y-103,79,34)
  const lower=-3*bell(x,y-68,46,13)+4*bell(x,y-37,58,26)
  const plane=(z+b)*.5+(z-b)*.5*pow(q,woman?.368:.343)
  const cut=clamp((ax-81)/74)*clamp((y-80)/68)*clamp((193-y+.12*(ax-120))/37)
  return plane+(woman?10.1:12.9)*malar-7.4*slot+(woman?4.6:8)*arch+6*bell(x,y-277,34,41)
    +26*bridge*ridge+(17+8*nose)*tip+12*nose*wings+6*muzzle+lower-2*cut
    -2.4*bell(x,y-128,8,17)+2*bell(ax-125,y-134,45,53)
 }
 // Concentrate rings on the facial features. Coarser scalp and nape rows
 // keep the animated six-seat table practical on the software renderer.
 const meridians=84,rings=49
 cranium.grid(meridians,rings,(u,v,k,j)=>{
  const t=j<9?j*.5:j<27?4.5+(j-9)/6:j<39?7.5+(j-27)*.25:10.5+(j-39)*.75
  const row=min(rows.length-1,Math.floor(t)+1)
  const y=section(row,t-row+1,0),r=profile(y),[w,f,b]=r
  const a=tau*(u-.5)-.54*sin(tau*(u-.5)),x=w*sin(a),front=cos(a)>=0
  const z=front?depth(x,y,r):(f+b+(f-b)*cos(a))*.5
  const c=tint(skin,(.82+.18*clamp(y/115))*(1-.12*clamp((y-329)/82)))
  if(front){
   const ax=abs(x)
   const spot=bell(ax-120,y-182,51,39)
   const shade=bell(ax-eyeX,y-eyeY-1,66,38)
   const wing=bell(ax-alarX,y-alarY+6,15,7)
   c.lerp(blush,.84*spot).multiplyScalar((1-.22*shade)*(1-.13*pow(abs(sin(a)),4)))
   c.lerp(blush,.47*bell(x,y-tipY,40,25))
   c.multiplyScalar(1-.27*wing-.1*bell(x,y-139,25,11)-.08*bell(x,y-73,42,18))
   if(woman)c.lerp(lip,.19*bell(ax-107,y-eyeY-22,49,14))
   if(stubble)c.lerp(eyebrow,clamp(.40-(y-58-ax*.27)*.005,0,.49))
   if(hasBeard)c.lerp(eyebrow,.21*bell(ax-117,y-89,44,37))
  }
  if(!painted)return [x,y,z,c]
  const cheek=clamp((abs(x)-70)/58)*clamp((y-94)/55)*clamp((220-y)/47)
  const edge=clamp((abs(x)-120)/63)
  const fx=front?x*(woman?.935:.976):Math.sign(x)*198
  const fy=woman?493-1.085*y:503-1.18*y
  const q=front?(1-.09*cheek-.205*edge-.1*clamp((y-330)/42)):.63
  const ink=tint(tintSkin,q*(.985+.045*Math.sin(.14*y+.065*x)))
  if(y>80&&y<350&&front)ink.r*=1+.11*edge
  return [x,y,z,ink,.5+fx*1.5/640,1-clamp(fy/512,.005,.995)]
 })
 for(const s of [-1,1]){
  const nostril=tone(skin,color(0x4c1c1c),.51)
  fixed.grid(12,2,(u,v)=>{
   if(s<0)u=1-u
   const x=(15*nose+u*17)*s,y=alarY-9+4*u+sin(PI*u)*(v*4-1)
   return [x,y,depth(x,y)+1.5,tint(nostril,.8+.15*v)]
  })
  fixed.oval(tint(skin,.965),s*194*wide,213,-6,37,64,29,-s*.26,16,10)
  fixed.oval(tint(blush,.82),s*208*wide,211,12,19,30,13,-s*.24,12,7)
  fixed.oval(tint(skin,.94),s*195*wide,193,23,15,24,8,-s*.15,10,6)
  if(dealer||woman||i===6&&s>0){
   const z=[1,4,12,15].includes(i)?114:16,x=s*202*wide
   jewels.oval(gold,x,164,z,11,11,10,0,10,6)
   jewels.oval(silver,x,164,z+7,6,6,5,0,8,5)
   if([4,8,12,15,16].includes(i)){
    const gem=[8,16].includes(i)?color(0x19b593):i===15?color(0xd0384c):silver
    jewels.sweep(gold,[[x,162,z,3],[x,153,z+7,3],[x,142,z+11,3]],1,6,4)
    jewels.oval(gold,x,132,z+11,14,22,11,0,10,6)
    jewels.oval(gem,x,130,z+15,11.7,17,11,0,9,6)
   }else{
    const hoop=[],r=i===10?32:i===14?20:15
    for(let k=0;k<=12;k++)hoop.push([x+s*r*sin(k*PI/6),152-r+(r+9)*cos(k*PI/6),z+6*sin(k*PI/6),i===10?5:4])
    jewels.sweep(gold,hoop,1,6,18)
   }
  }
  if(i===4||i===9||i===11||i===12)for(const [k,[px,y]] of [[80,158],[94,168],[118,159],[131,178],[108,183],[57,166]].entries()){
   const x=s*px
   fixed.oval(tone(skin,lip,.6),x,y,depth(x,y)+1.2,2.1+k%3*.57,2+k%2,1.7,0,7,4)
  }
 }
 // Tapered graphic accents sit on the cheek, not on the moving lid.
 for(const s of [-1,1]){
  const streak=(ink,x0,y0,dx,dy,w)=>{
   fixed.grid(6,1,(u,v)=>{
    if(s<0)u=1-u
    const x=s*(x0+dx*u),y=y0+dy*u+w*(v-.5)*sin(PI*u)
    return [x,y,depth(x,y)+1.79,ink]
   })
  }
  const facet=tone(skin,color(0xffd69a),woman?.41:.34)
  streak(facet,104,199,37,20,3.6)
  streak(tone(skin,lip,.32),102,190,14,14,1.85)
  if([2,7,11,13].includes(i))streak(tint(skin,.59),109,232,35,9,2.8)
  if(stubble){
   for(let n=0;n<39;n++){
    const x=110+n%7*9.2+4*sin(34*n+s),y=62+Math.floor(n/7)*11+(x-106)*.85+5*cos(n*7)
    if(x>=profile(y)[0]-6)continue
    streak(tone(eyebrow,skin,.11+.16*(n%3)),x,y,6+s*sin(9*n),10+5*sin(3*n),2.25+sin(n))
   }
  }
 }
 if(i===8||i===14)fixed.oval(eyebrow,-114,166,depth(-114,166)+2,4,3.7,3,0,8,5)
 // Each scalp is a fitted cap. Larger volumes sit on the continuous surface
 // so the part, silhouette and colour stay readable from across the table.
 const loose=i===1||i===4||i===12||i===15, knot=i===8||i===13||dealer
 const hairline=[398,389,419,388,391,392,393,433,392,397,364,392,397,395,426,390,398][i]
 const crown=[30,36,27,10,46,12,35,25,25,43,24,35,47,24,37,47,28][i]
 const cap=tint(hair,i===6?.18:i===2?.74:i===13?.43:i===14?.41:.76)
 const curly=i===3||i===10
 fixed.grid(curly?80:56,curly?29:19,(u,v)=>{
  const a=tau*(u-.5),t=abs(a)
  const peak=i===0||i===7||i===13?22:7
  const heart=hairline-peak*exp(-a*a/.109)+4*sin(5*a+i)
  const lower=loose?216:248
  const base=t<.76?heart:t<1.32?heart+(lower-heart)*(.5-.5*cos(PI*(t-.76)/.56)):
    lower-116*clamp((t-1.63)/.87)
  const q=sin(v*PI*.5),y=base+(500-base)*q
  const [w,f,b]=profile(y),x=w*sin(a),z=cos(a)>0?depth(x,y,[w,f,b]):(f+b+(f-b)*cos(a))*.5
  const ridge=cos(a*6+v*4)+.34*sin(a*11+v*3)
  const curls=cos((i===3?16:9)*a+sin(v*8))*cos(v*PI*6)+.45*cos(a*9+v*14)
  const fold=curly?curls*(i===3?6:18):ridge*2
  const flare=(i===10?54:loose?33:i===3?11:i===6||i===14||i===13?9:18)+fold
  const thick=(4+flare*min(v*9,1))*(1-q**5)
  const c=tint(cap,(1.2+.36*q)*(1+(curly?.1*curls:.105*ridge)*(1-v*v)))
  return v===1?[0,y+crown,-20,c,.10+.88*u,v]:[x+sin(a)*thick,y+q*q*crown+fold*q*(1-v*v)**2,z+cos(a)*thick,c,.10+.88*u,v]
 })
 const lock=(points,light=1,depth=.72)=>fixed.sweep(tint(hair,light),points,depth,14,(points.length-1)*3,.28)
 // Folded side fringe and forelock. Sweeps are mirrored and shifted for
 // each performer; wrap-around tips disappear into the nape.
 function wave(s,h,k=0){
  const sweep=(pts,f,r)=>lock(pts.map(([x,y,z,w])=>[s*x,y+h,z+k,w]),f,r)
  sweep([[118,405,58,2],[75,449,83,54],[23,467,96,66],[-62,459,93,60],
   [-137,421,70,50],[-182,361,37,26],[-187,301,12,1]],1.04,.94)
  sweep([[148,389,46,2],[106,432,108,33],[33,452,130,61],[-53,437,135,62],
   [-130,404,128,47],[-184,344,76,29],[-196,293,16,12],[-176,254,-10,1]],1.12,.77)
  sweep([[91,418,111,2],[113,438,93,35],[157,408,66,46],[192,350,33,33],[196,300,-5,16],[179,247,-41,1]],.97,.87)
  sweep([[94,422,151,1],[52,419,175,13],[-12,400,179,21],[-91,382,156,18],[-146,365,126,3],[-171,338,81,1]],1.38,.69)
 }
 if(knot){
  const hx=dealer?20:i===13?0:-15,hy=i===13?399:486,hz=i===13?-200:-156
  const w=i===13?102:131,h=i===13?87:102,d=i===13?85:114
  fixed.grid(38,21,(u,v)=>{
   const a=tau*u,b=PI*(v-.5),r=cos(b)*(1+.025*sin(a*4+b*6))
   const c=tint(hair,1+.112*cos(a*4+b*6)+.085*sin(a*14+b*15))
   return [hx+w*r*sin(a),hy+h*sin(b),hz+d*r*cos(a),tint(c,1.34),.10+.88*u,v]
  })
  if(i===13){
   lock([[-178,322,26,2],[-163,388,78,32],[-103,433,131,45],[-28,453,156,50],
    [79,451,121,47],[148,437,35,31],[166,399,-15,1]],1.15,.83)
   lock([[-5,403,127,2],[24,394,166,15],[102,415,128,22],[163,399,64,11],[180,362,23,1]],1.16)
   jewels.sweep(gold,[[-86,427,-170,3],[-38,456,-132,7],[0,468,-131,7],[54,448,-144,7],[82,424,-168,2]])
  }else if(dealer){
   wave(1,7,7)
   lock([[-150,378,126,2],[-181,321,115,14],[-180,265,108,12],[-174,210,116,7],[-192,168,75,1]],1.33,.72)
   for(let k=0;k<3;k++){
    const x=176-17*k,y=409+22*k
    jewels.sweep(gold,[[103,355,-64,3],[x,y,-43,4],[x+8,y+13,-45,2]],1,6,4)
    jewels.oval(gold,x+7,y+12,-45,13,13,13,0,10,6)
    jewels.oval(k===1?color(0x1fad95):silver,x+13,y+16,-42,10,10,10,0,8,6)
   }
  }else{
   for(const s of [-1,1]){
    lock([[s*3,394,160,3],[s*58,422,157,46],[s*145,404,109,42],
     [s*191,346,46,27],[s*206,301,-23,19],[s*179,351,-110,12],[s*119,388,-161,2]],1.12)
    lock([[s*86,410,129,2],[s*166,356,120,14],[s*180,285,112,12],[s*176,214,104,7],[s*175,161,104,1]],1.39)
   }
   jewels.sweep(gold,[[-125,464,92,3],[-73,483,107,5],[0,493,111,6],[73,483,107,5],[125,464,92,3]],1,8,16)
   for(let k=-2;k<=2;k++)jewels.oval(k?gold:color(0x19e1b8),k*31,497-3*k*k,114-4*k*k,8,k?9:15,6,0,10,6)
  }
 }else if(loose){
  // Continuous swept back, with the temple strands curling out to the front.
  const short=i===1||i===12,bottom=i===1?41:i===12?16:-119
  fixed.grid(46,24,(u,v)=>{
   const a=(.375+u*1.25)*PI,y=bottom+(444-bottom)*v
   const wave=sin(a*8+v*5)
   const r=211+sin(PI*v)*22-84*v**5+5*wave
   return [sin(a)*r,y+7*cos(a*6+v),-46+cos(a)*r,tint(hair,1.14+.18*wave+.36*v),.10+.88*u,v]
  })
  for(const s of [-1,1]){
   if(short){
    fixed.oval(tint(hair,.82),s*165,188,-8,72,150,81,0,14,11)
    const bob=i===1?0:31
    lock([[s*127,438,72,3],[s*179,360,84,59],[s*210,251,64,55],[s*215,162,48,53],
     [s*(207+bob),93,59,54],[s*179,57-bob,69,37],[s*123,51-bob,44,1]],1.02,.96)
    lock([[s*171,397,28,5],[s*205,308,8,41],[s*220,193,-35,54],
     [s*(218+bob),104,-56,60],[s*189,54-bob,-44,38],[s*153,58-bob,-17,2]],.96,.96)
   }else{
    const tilt=i===15?9:1
    lock([[s*131,431,64,2],[s*195,342,53,53],[s*226,217,21,62],
     [s*231,126,18,64],[s*205,11,11,70],[s*239,-86,53,68],[s*218,-151,108,41],[s*150,-151,116,2]],.96,1.23)
    lock([[s*104,443,98,5],[s*183,370,112,45],[s*206,287,95,44],
     [s*198,196,72,37],[s*206,126,81,38],[s*231,40,138,42],[s*203,-59,191,47],
     [s*(186+tilt),-142,207,41],[s*182,-208,213,26],[s*138,-243,168,2]],1.08+.05*s,.85)
   }
  }
  if(i===15){
   for(const s of [-1,1]){
    lock([[s*2,388,149,2],[s*40,424,150,48],[s*111,448,120,70],
     [s*179,379,103,54],[s*197,302,72,39],[s*202,234,72,9],[s*207,211,67,1]],1.15,.94)
    lock([[s*5,408,159,1],[s*35,398,181,13],[s*116,389,154,18],[s*171,341,119,17],[s*189,251,93,2]],1.34)
   }
  }else wave(i===12?-1:1,i===1?-2:6,6)
 }else if(i===10||i===3){
  if(i===10){
   // Soft gathered curls, accented with gold beads on the right temple.
   for(let k=0;k<11;k++){
    const a=k*.571-2.32
    fixed.oval(tint(hair,.98+.15*cos(a*14)),203*sin(a),418+17*cos(8*a),184*cos(a)-16,82,87,76,a,18,11)
   }
   for(let k=0;k<6;k++){
    const a=k*PI/3+.1
    fixed.oval(tint(hair,1.11+.17*cos(4*a)),93*sin(a),478+15*sin(4*a),91*cos(a)-24,105,88,107,a,16,9)
   }
   for(let s of [-1,1]){
    fixed.oval(hair,s*205,341,-6,72,86,80,s*.32,16,10)
    fixed.oval(tint(hair,.92),s*202,289,-61,67,77,83,s*.33,16,10)
   }
   lock([[140,420,65,4],[164,383,100,24],[154,353,125,18],[137,330,135,11],[148,313,131,2]],1.42)
   for(let k=0;k<3;k++)jewels.oval(gold,-216+14*k,341+20*k,142-6*k,10,10,10,0,10,5)
  }
 }else if(i===6||i===14){
  const k=i===6?0:26
  wave(1,23,4)
  lock([[129,432,64,2],[83,473,111,32],[14,471,155,63],[-53,412,178,59],
   [-109,369,161,40],[-146,315+k,135,23],[-156,267+k,106,1]],1.19,.81)
  lock([[103,432,94,1],[55,453,157,21],[18,412,196,27],[-24,360+k,191,19],[-54,322+k,165,1]],1.37,.69)
  if(i===6){
   lock([[130,445,28,2],[140,421,99,41],[170,363,92,28],[189,291,67,2]],1.12,.83)
  }else{
   jewels.sweep(gold,[[136,381,148,2],[174,352,120,5],[187,342,120,2]],1,7,8)
  }
 }else if(i===9||i===0||i===11){
  const s=i===11?-1:1
  wave(s,18,2)
  if(i===9){
   lock([[s*121,401,73,2],[s*90,472,135,43],[s*4,485,141,58],[-s*100,454,143,44],
    [-s*137,416,158,28],[-s*111,383,175,17],[-s*81,391,169,1]],1.32,.93)
   lock([[25,414,146,1],[47,403,166,18],[41,368,192,14],[18,349,180,2]],1.19,.7)
  }else if(i===0){
   lock([[104,411,106,1],[62,454,152,35],[-4,471,171,57],[-89,456,139,51],[-147,412,92,10],[-182,388,26,1]],1.17,.97)
  }else{
   lock([[-105,432,96,2],[-40,495,62,53],[68,496,64,61],[134,471,15,23],[151,432,-32,1]],1.12,.77)
  }
 }else{
  // Slick brushed back hair and silver temples.
  const fox=i===2
  if(i===7){
   lock([[-154,374,48,2],[-137,433,117,42],[-53,473,105,48],[43,457,129,47],[123,421,103,28],[173,384,44,2]],1.23,.76)
  }else if(fox){
   lock([[-150,369,27,2],[-178,389,78,31],[-122,440,107,56],[0,482,119,65],
    [103,462,102,46],[157,398,68,17],[166,374,28,2]],1.28,.83)
   lock([[-179,358,67,2],[-121,398,122,14],[-56,415,154,19],[25,446,147,9],[82,472,81,1]],1.48)
  }else{
   lock([[158,397,31,2],[128,425,96,29],[37,438,145,44],[-56,434,129,50],
    [-129,423,84,36],[-171,380,21,22],[-147,329,-77,1]],1.18,.94)
  }
  for(const s of [-1,1]){
   lock([[s*133,396,24,2],[s*175,371,58,30],[s*194,331,31,30],[s*199,287,0,18],[s*184,233,-24,1]],fox?1.4:i===7?2.06:1.13,.81)
  }
 }
 // Individual cuts, partings and polished temple details. Anchor each
 // accent to the local scalp so it stays in place during head motion.
 const accent=(pts,c=hair,d=.7)=>fixed.sweep(c,pts,d,8,(pts.length-1)*3,.27)
 const chestnut=tint(hair,1.73)
 if(i===0){
  accent([[111,422,130,2],[54,485,168,21],[-37,493,206,18],[-104,454,189,23],[-123,391,165,12],[-88,357,172,1]],tint(hair,1.1))
  accent([[56,467,172,3],[-11,468,217,12],[-92,437,200,12],[-105,394,173,5],[-91,375,175,1]],chestnut)
  accent([[127,389,96,1],[162,395,131,17],[184,369,95,12],[205,322,45,1]],color(0x574340))
 }else if(i===1){
  lock([[114,407,91,1],[60,424,160,41],[1,395,189,40],[-65,365,176,29],
   [-127,352,155,16],[-154,348,137,1]],1.13,.77)
  accent([[107,398,120,1],[53,402,190,10],[-11,376,202,12],[-66,351,181,5],[-123,343,153,1]],color(0x54283d))
  for(const k of [-1,1]){
   jewels.sweep(gold,[[149,338+k*8,143,2],[169,350+k*9,130,3.4],[192,363+k*9,99,1]],1,6,4)
   jewels.oval(k===-1?silver:gold,151,339+k*8,143,5,5,5,0,7,5)
  }
 }else if(i===2){
  accent([[-141,393,92,2],[-80,443,167,18],[-6,470,176,22],[77,478,145,20],
    [148,434,103,17],[178,384,41,1]],tint(hair,1.38))
  accent([[-154,345,61,1],[-174,370,100,13],[-134,405,157,16],[-66,417,173,3]],tint(hair,.89))
 }else if(i===3){
  for(let k=-3;k<=3;k++){
   const a=k*.295
   const x=166*sin(a),z=151*cos(a)
   accent([[x,390,z,2],[x+14,417,z,31],[x+8,454,z*.79,33],[x-14,489-15*abs(k),z*.61,31],
    [x+2,495-6*abs(k),z*.44,20],[x+7,460,z*.32,1]],tint(hair,1.22+.18*sin(k*3)),1)
  }
 }else if(i===4){
  accent([[116,406,118,2],[74,439,175,22],[-4,408,210,27],[-82,374,180,15],[-145,350,133,2]],tint(hair,1.14))
  accent([[-95,392,141,1],[-168,356,148,23],[-188,269,144,17],[-167,180,123,9],[-181,102,106,3]],chestnut)
  accent([[156,408,98,1],[189,351,148,19],[184,270,133,11],[199,192,108,3]],chestnut)
 }else if(i===5){
  accent([[-164,363,27,2],[-144,408,126,26],[-73,437,164,39],[30,454,162,39],[111,448,91,21],[171,385,32,2]],tint(hair,1.21))
  for(const s of [-1,1])jewels.oval(gold,s*203,169,20,8,8,8,0,10,5)
 }else if(i===6){
  accent([[123,445,118,1],[65,483,162,33],[-33,462,196,27],[-124,385,183,18],[-133,318,139,1]],tint(hair,.89))
  accent([[139,406,99,1],[68,436,195,17],[-23,409,212,17],[-85,343,187,10],[-72,306,165,2]],tint(hair,.79))
 }else if(i===7){
  for(const s of [-1,1]){
   accent([[s*167,299,45,1],[s*182,343,89,18],[s*164,384,113,22],[s*139,418,106,9],[s*85,465,74,1]],color(0x856f65))
  }
 }else if(i===8){
  accent([[-25,399,156,2],[-71,388,175,11],[-119,372,157,10],[-159,328,119,5],[-151,275,108,1]],chestnut)
  for(const s of [-1,1])jewels.sweep(gold,[[0,479,142,3],[s*68,459,144,3],[s*119,427,146,2],[s*154,394,116,1]],1,5,8)
  jewels.oval(gold,0,463,152,13,20,8,0,10,6)
  jewels.oval(color(0x1ce9bb),0,463,158,10,14,8,0,10,6)
 }else if(i===9){
  accent([[-116,434,103,2],[-91,440,162,23],[-32,431,194,19],[3,394,192,10],[-6,366,179,1]],chestnut)
 }else if(i===10){
  for(let k=-1;k<=1;k++){
   const x=k*102
   accent([[x-45,434,157,1],[x-23,391,219,20],[x+37,407,217,24],
     [x+35,456,193,16],[x+6,440,192,2]],tint(hair,1.35))
  }
 }else if(i===11){
  accent([[-148,407,91,2],[-109,449,167,29],[-22,483,185,39],[68,487,165,36],[149,470,65,12],[174,417,5,2]],tint(hair,1.17))
 }else if(i===12){
  accent([[-131,400,89,1],[-90,421,162,29],[2,402,207,28],[106,369,170,19],[168,309,117,1]],tint(hair,1.29))
 }else if(i===13){
  accent([[-169,342,54,3],[-163,398,110,18],[-94,445,160,29],[-28,475,166,30],[57,478,129,14],[120,447,79,2]],chestnut)
 }else if(i===14){
  accent([[127,426,82,1],[31,463,202,27],[-61,432,222,23],[-131,370,171,14],[-177,281,119,1]],color(0xa5507a))
 }else if(i===15){
  accent([[14,411,122,2],[64,426,195,16],[133,401,158,14],[181,332,128,11],[176,258,125,4],[181,214,117,1]],chestnut)
 }else if(dealer){
  accent([[84,421,143,2],[31,442,190,18],[-56,416,205,20],[-135,386,164,13],[-177,339,116,3]],tint(hair,1.33))
  accent([[139,407,116,1],[185,359,108,10],[176,287,115,8],[182,249,94,1]],chestnut)
  for(let k=0;k<3;k++){
   const x=134+16*k,y=394-10*k
   jewels.oval(gold,x,y,125-k*9,12,12,11,0,9,6)
   jewels.oval(k===1?color(0x18b59d):silver,x,y+1,133-k*9,9,9,8,0,10,6)
  }
 }
 brushLocks({i,woman,fixed,lock,accent,hair,chestnut,tint,color,jewels,gold})
 // Each beard has its own neckline, fullness, upper contour and pigment.
 // A few tapered sideburns connect the cheek line to the temple.
 if(hasBeard){
  const fox=i===2,full=i===11,broad=i===3,pepper=i===7,goatee=i===5
  const beard=fox?color(0xb1a49c):pepper?color(0x765f58):full?hair:eyebrow
  const extent=fox?11:pepper?19:full?24:broad?15:goatee?7:13
  const limit=goatee?.65:1.47
  fixed.grid(46,13,(u,v)=>{
   const a=(u*2-1)*limit,t=abs(a)/limit
   const contour=fox?53+68*t:pepper?65+82*t*t:full?72+98*t*t:broad?66+78*t*t:goatee?74-19*t:61+52*t
   const top=contour+(goatee?0:145)*t**5+((goatee||full)?0:9)*(1-t*t)
   const y=3+(top-3)*v,[w,f,b]=profile(y),x=w*sin(a)
   const d=(1-v**5)*extent+2.8-(goatee?7*t**7:0)
   const ash=pepper?.14+.27*t**2:fox?.033:0
   const c=tone(beard,silver,ash*(.97+.16*cos(a*24+v))*(.96-.64*v)).lerp(skin,v**14*.44)
   const light=.91+.43*v+.10*cos(16*a+.74*v)
   return [x+sin(a)*d,y-extent*(1-v)**2*(1-.45*t)+(goatee?8*t**4:0),depth(x,y,[w,f,b])+cos(a)*d,tint(c,light),.10+.88*u,v*.4]
  })
  if(!goatee){
   for(const s of [-1,1]){
    fixed.sweep(beard,[[s*180*wide,113,36,2],[s*188*wide,159,46,12],
     [s*190*wide,208,41,13],[s*193*wide,258,21,12],[s*187*wide,283,11,2]],.69,8,13)
   }
  }
 }
 if(i===2||i===7){
  const mark=tint(skin,.83)
  fixed.grid(14,1,(u,v)=>{
   const x=(u-.5)*132
   const y=372+4*(2*u-1)**2+1.95*sin(PI*u)*v
   return [x,y,depth(x,y)+1.4,mark]
  })
 }
 if(!coverEyes&&(i===5||i===7||i===12)){
  const dark=i===5,round=i===7,frame=dark?color(0xaa7b48):round?gold:color(0x773147)
  const rx=dark?74:round?63:64,ry=dark?55:round?54:47
  const lens=(s,a)=>{
   const k=sin(a),l=cos(a)
   const x=89+Math.sign(k)*pow(abs(k),dark?.79:round?1:.85)*rx
   const y=eyeY+Math.sign(l)*pow(abs(l),dark?.835:round?1:.86)*ry+(i===12?.136:.028)*(x-95)
   return [x*s,y,226-.0026*x*x]
  }
  for(const s of [-1,1]){
   const ring=Array.from({length:33},(_,k)=>[...lens(s,k*tau/32),dark?5:round?4:6])
   jewels.sweep(frame,ring,1,7,36)
   jewels.sweep(frame,[[s*158,eyeY+28,164,6],[s*184,eyeY+26,118,6],[s*204,246,19,5],[s*201,227,-28,3]],1,6,8)
   if(dark){
    // Gently curved tinted glass with a single reflected strip of hotel lights.
    const cx=89
    fixed.grid(36,9,(u,v)=>{
     const [x,y]=lens(s,s*u*tau),px=x*v+s*cx*(1-v),py=y*v+eyeY*(1-v)
     const f=clamp((py-eyeY+56)/120)
     const c=tone(color(0x0e0d1a),color(0x454161),f)
     const gloss=clamp(1-abs(px*.55-py+201)/22)
     c.lerp(color(0x8996b9),gloss*.23)
     return [px,py,226-.0026*px*px+6*(1-v*v),c]
    })
   }else{
    const points=[.34,.51,.68,.85,1.02].map((a,k)=>[...lens(s,a),k===0||k===4?1:2])
    for(const point of points)point[2]+=round?4:6
    jewels.sweep(silver,points,1,5,6)
   }
  }
  jewels.sweep(frame,[[-27,eyeY+8,224,4],[0,eyeY+15,228,5],[27,eyeY+8,224,4]],1,8,9)
  if(dark)jewels.sweep(frame,[[-49,eyeY+51,220,3],[0,eyeY+53,225,3],[49,eyeY+51,220,3]],1,7,6)
 }
 const skinSurface=diffuse(.68)
 skinSurface.map=hairAtlas()
 fixed.finish(model,skinSurface,true)
 const baseCoat=diffuse(.9)
 baseCoat.map=painted
 const surface=cranium.finish(model,baseCoat,!!painted)
 surface.name='Facial planes'
 // Broaden the shallow fill across the face so that the button nose stays
 // softly lit in overhead views as well as in the software renderer.
 const {position}=surface.geometry.attributes
 const normals=surface.geometry.attributes.normal
 const normal=new T.Vector3(),fill=new T.Vector3()
 for(let k=0;k<(meridians+1)*(rings+1);k++){
  const x=position.getX(k),y=position.getY(k),z=position.getZ(k)
  if(z<98)continue
  const f=.28+.36*bell(x,y-146,57,37)+.26*bell(x,y-76,57,25)+.22*bell(abs(x)-113,y-142,59,77)
  fill.set(x*.003,(y-136)*.0013,1).normalize()
  normal.fromBufferAttribute(normals,k).lerp(fill,f).normalize()
  normals.setXYZ(k,normal.x,normal.y,normal.z)
 }
 jewels.finish(model,diffuse(.27,.49))

 // Paired dynamic strips share one draw for expression and one for irises.
 let shiftGaze
 function patches(painter,map){
  const buffer=sculpt(),fields=[]
  const patch=(w,h,fn)=>{
   buffer.grid(w,h,(u,v)=>{
    const j=fields.length
    fields.push([u,v,fn,j])
    return [0,0,0,silver]
   })
  }
  painter(patch)
  const mat=diffuse(map?.51:.795)
  if(map){mat.map=map;mat.emissive.setHex(0x100c0d);mat.emissiveIntensity=.21}
  const mesh=buffer.finish(model,mat,!!map)
  if(!mesh)return ()=>{}
  const g=mesh.geometry,{position:P,color:C,uv:UV}=g.attributes
  mesh.frustumCulled=false
  // A gaze change affects only the cornea texture coordinates. Avoid
  // rebuilding the lips, eyelids and normals on otherwise idle frames.
  if(map)shiftGaze=()=>{
   for(let j=0;j<P.count;j++){
    const x=P.getX(j),s=x<0?-1:1
    eyeUV(UV,j,s,x,P.getY(j))
   }
   UV.needsUpdate=true
  }
  for(const attr of [P,C,UV,g.attributes.normal])if(attr)attr.setUsage(T.DynamicDrawUsage)
  return ()=>{
   for(const [u,v,fn,j] of fields)fn(P,C,UV,j,u,v)
   P.needsUpdate=true;C.needsUpdate=true
   if(UV)UV.needsUpdate=true
   g.computeVertexNormals()
  }
 }

 const iris=[0x9b6129,0x8d4f34,0x558aa2,0x9d6339,0x4ba985,0x704539,0x5b9abc,0x925830,0x866139,0x5b8fb5,0xa16127,0x4e8970,0x53a0c9,0x945027,0x904f95,0x519671,0x369f92][i]
 const eyeW=[49,50,48,49,50,46,48,46,51,49,51,47,49,48,50,51,50][i]
 const eyeH=[16,17,16,17,19,16,18,15,19,17,19,17,19,16,18,19,19][i]
 const browRight=[6,5,8,0,-4,3,0,-2,-3,6,-3,4,2,-5,8,-2,3][i]
 let blink=0,smile=0,surprise=0,frown=0,lookX=0,lookY=0,talk=0
 const slope=[6,16,2,8,11,6,11,4,14,6,15,6,12,10,16,11,12][i]
 const eyeBase=u=>eyeY+(u-.5)*slope+(1-blink)*smile*2
 const eyeOuter=u=>pow(max(0,sin(PI*u)),i===1||i===14?.94:.84)
 const eyeHigh=u=>eyeBase(u)+eyeOuter(u)*((1-blink)*(eyeH+9*surprise-5*frown-4*smile)*(1.18-.36*u)-blink*(5-9*smile))
 const eyeLow=u=>eyeBase(u)-eyeOuter(u)*((1-blink)*(eyeH*.77+5*surprise-9*smile)*(.82+.36*u)+blink*(5-9*smile))
 function eyeDepth(x,y,u){
  return depth(x,y)+2.6+3.2*eyeOuter(u)
 }
 function eyeUV(uv,j,s,x,y){
  const q=(woman?.519:.456)*(i===1||i===14?.965:1)
  uv.setXY(j,.5+(x-s*(eyeX-2.3)-clamp(lookX,-1,1)*13)/(192*q),
    .5+(y-eyeY-2.6-clamp(lookY,-1,1)*8.2)/(144*q))
 }
 const pupils=patches(add=>{
  if(i===5&&!coverEyes)return
  for(const s of [-1,1])add(20,7,(p,c,uv,j,u,v)=>{
   if(s<0)u=1-u
   const x=s*(eyeX+(u-.5)*2*eyeW),low=eyeLow(u),y=low+(eyeHigh(u)-low)*v
   const z=eyeDepth(x,y,u)+2.9*sin(v*PI)*eyeOuter(u)
   p.setXYZ(j,x,y,z)
   const shade=(1-.46*v**4)*(.42+.61*eyeOuter(u))
   c.setXYZ(j,shade,shade,shade)
   eyeUV(uv,j,s,x,y)
  })
 },i===5&&!coverEyes?null:eyesMap(iris))
 const mouthGap=color(0x3b121d),shadow=tone(blush,lip,.31),tongue=color(0xe06668)
 const lowerLip=woman?tone(lip,skin,.16):tone(skin,lip,.51),topLip=woman?tint(lip,.74):tone(skin,lip,.48)
 const mustache=i===2?color(0xb5a399):i===7?color(0x65504b):i===11?color(0x923d1a):eyebrow
 const lipW=[76,65,71,76,69,71,68,68,68,71,71,74,68,71,66,69,68][i]
 const gap=u=>pow(max(0,1-u*u),.83)*(3.8+max(0,smile-.27)*30+surprise*29+talk*25)
 const width=()=>lipW+smile*11-surprise*28-talk*7
 const mouthLine=u=>101+((woman?12:9)+smile*18-frown*22-surprise*10)*u*u+u*(i===4||i===9||i===8?5.4:i===0||i===14?-6.7:0)-.92*cos(PI*2*u)
 const brow=i===2?color(0x988171):i===7?color(0x735445):eyebrow
 const features=patches(add=>{
  for(const s of [-1,1]){
   if(i!==5||coverEyes){
    for(const high of [0,1])add(20,1,(p,c,uv,j,u,v)=>{
     if(s<0)u=1-u
     const x=s*(eyeX+(u-.5)*2*eyeW)
     const w=high?(woman?8.6:5.7)*(.58+.89*u):2.9
     const y=(high?eyeHigh(u)+(v-.19)*(w*(.30+.7*eyeOuter(u))+blink):eyeLow(u)+(v-.88)*w*eyeOuter(u))
     const b=high?black:tint(shadow,.73)
     p.setXYZ(j,x,y,eyeDepth(x,y,u)+1.6);c.setXYZ(j,b.r,b.g,b.b)
    })
    // Orbital folds follow the blink and smile, never painted on the iris.
    for(const upper of [true,false])add(16,2,(p,c,uv,j,u,v)=>{
     if(s<0)u=1-u
     const x=s*(eyeX+(u-.5)*2*eyeW)
     const y=upper?eyeHigh(u)+eyeOuter(u)*(4+v*(11+blink*9)):eyeLow(u)-eyeOuter(u)*(12-v*10)
     const f=upper?.67-.4*v**3:.87-.24*(1-v)**2
     const shade=.83+.17*eyeOuter(u)
     const d=upper?3.4+1.9*sin(PI*v):3.4+1.3*sin(PI*v)
     const k=upper&&woman?.72:.93
     p.setXYZ(j,x,y,depth(x,y)+d)
     c.setXYZ(j,skin.r*f*shade,skin.g*f*k*shade,skin.b*f*shade)
    })
    if(woman)add(4,1,(p,c,uv,j,u,v)=>{
     if(s<0)u=1-u
     const x=s*(eyeX+eyeW-13+32*u)
     const y=eyeBase(1)-2+19*u*u+(1-u)*(2+15*v)
     p.setXYZ(j,x,y,depth(x,y)+6);c.setXYZ(j,black.r,black.g,black.b)
    })
   }
   add(18,3,(p,c,uv,j,u,v)=>{
    if(s<0)u=1-u
    const x=s*(eyeX+(u-.459)*(i===11?141:134))
    const arch=dealer?21:woman?25:i===2?15:i===11?10:i===5?9:i===13?21:16
    const width=woman?14:i===2?22:i===3?21:i===7?18:i===11?26:i===6?18:20
    const peak=woman?.759:.74
    const lift=u<peak?Math.pow(u/peak,.81):1-.36*Math.pow((u-peak)/(1-peak),1.2)
    const y=eyeY+eyeH+(i===7?26:i===12?26:woman?15:8)+surprise*22-frown*14*(1-u*1.6)+s*browRight*.58
      +arch*lift+(v-.5)*width*pow(max(0,sin(u*PI)),.24)*(1.49-.99*u)*clamp((1-u)*8)
    const line=.65+.43*v+.18*Math.sin(13*u)
    p.setXYZ(j,x,y,depth(x,y)+7+4*sin(v*PI));c.setXYZ(j,brow.r*line,brow.g*line,brow.b*line)
   })
   if((hasBeard&&i!==13)||i===0)add(20,4,(p,c,uv,j,u,v)=>{
    if(s<0)u=1-u
    const wide=i===11||i===2
    const x=s*((i===0?2:0)+u*(width()+(i===11?33:i===2?28:i===5?2:i===0?12:8)))
    const curve=i===11?16*u**3:i===2?-8*u**5:i===7?2*u:i===0?-11*u**4+6*sin(PI*u):u**3
    const size=i===11?30:i===2?24:i===3?14:i===5?11:i===0?15:20
    const fullness=pow(max(0,sin(PI*(u*.82+.18))),wide?.67:.87)
    const y=mouthLine(min(1,u*(wide?1.39:1.06)))+(i===0?13:10)+gap(min(1,u*1.32))*.4+
     size*(.04+v)*fullness+curve-(wide?9:6)*u**2
    const z=depth(x,y)+8+(wide?12:i===0?3:7)*sin(PI*v)*fullness
    const f=.8+.7*v+.45*cos(15*PI*u-1.6*v)
    p.setXYZ(j,x,y,z);c.setXYZ(j,mustache.r*f,mustache.g*f,mustache.b*f)
   })
  }
  for(let part=0;part<5;part++)add(24,part<2?4:1,(p,c,uv,j,t,v)=>{
   const u=t*2-1,bow=(1-u*u)**.79,opening=gap(u)
   const x=u*width(),y0=mouthLine(u)+opening*.40
   let y,paint,z
   if(part===0){
    y=y0+v*bow*((woman?15:9)-4.1*exp(-u*u*32)+1.6*cos((abs(u)-.3)*10))
    z=4+(1-v)*2+1.9*bow*sin(PI*v);paint=topLip
   }else if(part===1){
    y=y0-opening-(1-v)*bow*(woman?20:12)
    z=4+v*2+2.7*bow*sin(PI*v);paint=lowerLip
   }else if(part===2){
    y=y0-opening*(1-v)
    z=6;paint=mouthGap
   }else if(part===3){
    y=y0-(1-v)*min(opening*.62,max(0,smile-.32)*30*bow)
    z=6.4;paint=silver
   }else{
    y=y0-opening+v*max(0,opening-20)*.45*bow
    z=6.4;paint=tongue
   }
   p.setXYZ(j,x,y,depth(x,y)+z)
   const f=part===1?.81+.36*v+.62*bell(u-.22,v-.6,.27,.23):part===2?.72+.17*(1-bow):part===0?.81+.16*v:1
   c.setXYZ(j,paint.r*f,paint.g*f,paint.b*f)
  })
 })
 let initial=true
 const step=v=>Math.round((v||0)*40)/40
 function animate(a={}){
  const b=step(a.blink),s=step(a.smile),p=step(a.surprise),f=step(a.frown)
  const x=step(a.lookX),y=step(a.lookY),t=step(a.talk)
  const expression=initial||b!==blink||s!==smile||p!==surprise||f!==frown
  const gaze=x!==lookX||y!==lookY,speech=t!==talk
  blink=b;smile=s;surprise=p;frown=f;lookX=x;lookY=y;talk=t;initial=false
  if(expression)pupils()
  else if(gaze)shiftGaze?.()
  if(expression||speech)features()
 }
 animate()
 return {root,animate}
}
