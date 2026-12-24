import * as T from './three.js'

// All sculpting takes place in millimetres, relative to the chin. A single
// indexed, vertex-painted surface holds the fixed parts of each head.
const {sin,cos,PI,abs,min,max,sqrt,pow,exp}=Math
const tau=2*PI, clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x))
const color=c=>new T.Color(c), tint=(c,f)=>c.clone().multiplyScalar(f)
const tone=(a,b,f)=>a.clone().lerp(b,f)
const diffuse=(r=.69,m=.015)=>new T.MeshStandardMaterial({vertexColors:true,roughness:r,metalness:m,side:T.FrontSide})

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
    gloss?tint(c,1+gloss*(.78*cos(a+.65)+.32*cos(a*3))):c]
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

// Procedural irises are painted once. The UVs move beneath the lids rather
// than the eyes rotating out of their sockets.
function eyesMap(pigment){
 const w=128,h=64,data=new Uint8Array(w*h*4)
 const tone=color(pigment)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const x=i+.5-64,y=j+.5-32,d=Math.hypot(x,y),a=Math.atan2(y,x)
  const p=new T.Color(0xfff4e8)
  if(d<22.4){
   p.copy(tone).multiplyScalar((1.12-.026*y)*(.9+.13*cos(a*27)+.12*sin(a*18+d)))
   if(d>18.9)p.lerp(color(0x170f15),.84)
   if(d<12.5)p.copy(color(0x100c15))
   if(y>=4&&d>12)p.multiplyScalar(.67)
   if((x+5.7)**2+(y-6.8)**2<13||(x-5)**2+(y+6)**2<2.5)p.setHex(0xffffff)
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

export function face(index,skinHex){
 const i=index|0, woman=i===1||i===4, old=i===2||i===7
 const root=new T.Group(),model=new T.Group()
 model.scale.setScalar(.001);root.add(model)
 const fixed=sculpt(),jewels=sculpt()
 const skin=color(skinHex)
 const lip=color([0x96554b,0x92243c,0xa56256,0x773e35,0xb23743,0x764436,0xbc685f,0x93513d][i])
 const hair=color([0x241b1a,0x291c22,0xa3978b,0x24191a,0x923c21,0x211a1a,0xc5bbb0,0x403739][i])
 const eyebrow=color([0x291c1b,0x332027,0x51413c,0x22171b,0x6c3021,0x201619,0x493532,0x302024][i])
 const black=color(0x1c1218),gold=color(0xe9b257),silver=color(0xeaf8ff)
 const blush=tone(skin,color(0xba4a39),woman?.21:.12)
 const jaw=[1.05,.90,1.04,1,.90,1.1,.94,1.02][i]
 const wide=[1,.96,.99,.97,.98,1.04,.97,1.01][i]
 const nose=[1,.83,1.06,1.16,.8,1.03,.9,1.03][i]
 const eyeX=[80,80,79,79,81,80,78,79][i]
 const eyeY=278
 // Height, width, depth at the centre of the face, depth of the occiput.
 const rows=[
  [2,4,109,101],[7,47*jaw,143,43],[21,87*jaw,159,-5],[45,123*jaw,163,-45],
  [77,146*jaw,163,-90],[105,157*jaw,166,-134],[135,164*jaw,166,-165],
  [165,170*(.53+.47*jaw),164,-183],[198,177*wide,167,-194],[221,184*wide,168,-197],
  [245,185*wide,166,-201],[265,182*wide,164,-205],[281,181*wide,163,-208],
  [300,181*wide,167,-208],[318,182*wide,172,-207],[340,183*wide,170,-203],
  [377,180*wide,160,-192],[414,168*wide,142,-175],[444,147*wide,115,-154],
  [468,111*wide,81,-120],[486,73*wide,48,-93],[495,2,-17,-21]
 ]
 function profile(y){
  let j=1
  while(j<rows.length-1&&y>rows[j][0])j++
  const a=rows[j-1],b=rows[j],k=clamp((y-a[0])/(b[0]-a[0]))
  return [a[1]+k*(b[1]-a[1]),a[2]+k*(b[2]-a[2]),a[3]+k*(b[3]-a[3])]
 }
 function depth(x,y,r=profile(y)){
  const [w,z,b]=r,s=clamp(1-(x/w)**2)
  const socket=(abs(x)-eyeX)**2/1350
  const cheek=exp(-((abs(x)-106)**2)/1800-(y-221)**2/1100)
  return (z+b)*.5+(z-b)*.5*pow(s,woman?.39:.354)
    +6*cheek-8*exp(-socket-(y-eyeY)**2/710)+3*exp(-(x*x)/1500-(y-290)**2/1800)
 }
 fixed.grid(44,rows.length-1,(u,v,k,j)=>{
  const [y,w,f,b]=rows[j],a=tau*u+PI,x=w*sin(a),front=cos(a)>=0
  const z=front?depth(x,y,[w,f,b]):(f+b+(f-b)*cos(a))*.5
  const light=.76+.24*clamp(y/170)
  let c=tint(skin,light)
  if(front){
   const spot=exp(-((abs(x)-106)**2)/2450-((y-210)**2)/1500)
   const shadow=exp(-((abs(x)-eyeX)**2)/2500-((y-eyeY)**2)/770)
   c.lerp(blush,spot).multiplyScalar(1-.18*shadow)
   if(i===0||i===5)c.lerp(eyebrow,clamp(.45-(y-45-abs(x)*.33)*.007,0,.5))
  }
  return [x,y,z,c]
 })
 for(const s of [-1,1]){
  fixed.oval(tint(skin,.92),s*185,214,0,36,58,23,-s*.24)
  fixed.oval(tint(blush,.68),s*191,216,15,20,35,12,-s*.2,10,5)
  fixed.oval(blush,s*180,207,25,11,26,6,-s*.15,8,4)
  if(i===1||i===4||i===6&&s===1){
   jewels.oval(gold,s*185,167,i===6?19:73,9,9,9,0,8,5)
   if(i===4){
    jewels.oval(silver,s*185,143,75,11,17,11,0,10,7)
    jewels.oval(gold,s*185,155,75,7,11,6,0,8,4)
   }else{
    const hoop=[]
    for(let k=0;k<=12;k++)hoop.push([s*(188+14*sin(k*PI/6)),144+24*cos(k*PI/6),(i===6?16:73)+7*sin(k*PI/6),4])
    jewels.sweep(gold,hoop,1,5,15)
   }
  }
 }
 // Continuous bridge, tip and nostril wings, fitted precisely into the cheeks.
 const bridge=[[157,19,0],[166,28,16],[171,39,33],[182,42,46],[192,37,52],[207,31,46],[231,26,32],[260,25,16],[290,27,5],[313,28,0]]
 fixed.grid(12,bridge.length-1,(u,v,k,j)=>{
  const [y,w,p]=bridge[j],x=(2*u-1)*w*nose
  const a=sin(u*PI),z=depth(x,y)-1.3+p*a**1.47*(woman?.84:1)
  const c=j<3?tint(blush,.69+.11*j):j<6?blush:skin
  return [x,y,z,c]
 })
 for(const s of [-1,1]){
  fixed.oval(blush,s*25*nose,179,174,15*nose,12,14,0,10,5)
  fixed.oval(tone(skin,black,.86),s*23*nose,171,186,7*nose,3.8,4,s*.18,8,4)
 }
 // A continuous hair shell carries separate, individually tapered locks.
 // The hairline is defined in azimuth so temples and nape wrap around.
 const line=[384,398,414,377,413,383,394,403][i]
 const hairline=a=>{
  const t=Math.acos(clamp(cos(a),-1,1))
  const temple=line+(i===0?-11:14)*min(t,.63)+7*sin(5*a+i)
  if(t<.77)return temple
  if(t<1.24)return temple+(.5-.5*cos(PI*(t-.77)/.47))*(269-temple)
  return 268-110*clamp((t-1.46)/.85)
 }
 const cap=tint(hair,i===6?.52:i===2?.76:.82)
 const crown=[34,28,32,20,39,17,34,18][i]
 fixed.grid(46,13,(u,v,k,j)=>{
  const a=u*tau+PI,base=hairline(a),yy=base+(494-base)*v
  const [w,f,b]=profile(yy),x=w*sin(a),front=cos(a)>=0
  const z=front?depth(x,yy,[w,f,b]):(f+b+(f-b)*cos(a))*.5
  const l=i===3?3.8*sin(14*a+j*1.5):0
  const thick=(j?12:3)+6*v+l
  const c=tint(cap,(.82+.4*v)*(1+.12*sin(23*a+v*2.2)+.05*cos(17*a-2*v)))
  return [x+sin(a)*thick*(1-v*v),yy+v*v*crown+(i===3?l*v:0),z+cos(a)*thick*(1-v*v),c]
 })
 const lock=(pts,b=1,d=.68,n=8,steps=0)=>fixed.sweep(tint(hair,b),pts,d,n,steps,.42)
 if(woman){
  // Large satin sections layered over a full bob or long wavy back.
  const bob=i===1,length=bob?75:-110
  fixed.grid(28,12,(u,v)=>{
   const a=(.39+u*1.22)*PI,y=length+(391-length)*v+10*sin(a*5+v)
   const r=(bob?185:186)+(bob?36:28)*sin(v*PI)+9*sin(11*a+v*3)
   return [sin(a)*r*(1-.14*v*v),y,-30+cos(a)*r*(1-.16*v*v),tint(hair,(.7+.2*cos(11*a+v*2))*(.72+.31*v))]
  })
  for(const s of [-1,1]){
   for(let k=0;k<5;k++){
    const a=1.32+k*.36,front=cos(a),lat=sin(a)*s
    const level=length+15*cos(k*3+s)
    lock([[lat*109,446,front*98-26,7],[lat*184,355,front*175-16,29],
      [lat*193,254,front*191-33,47],[lat*213,165,front*206-30,47],
      [lat*(bob?199:222),84,front*196-21,45],[lat*(bob?161:211),level,front*180-9,bob?23:42],
      [lat*(bob?139:186),level-15,front*175,2]],1.08+k*.07,.81,7,11)
   }
  }
  if(bob){
   for(let k=0;k<4;k++){
    const q=k*11
    lock([[76,422,88-q,6],[36,477,120-q,23],[-45,469-q*.18,141-q,41],
     [-137,398-q*.4,135-q,37],[-177-q*.44,279,106-q,40],[-184-q*.6,167,87-q,39],[-163,94,92-q,28],[-115,78-q*.25,95-q,1]],1.18+.16*k,.77,8,18)
   }
   lock([[55,422,104,1],[86,443,107,24],[145,388,107,34],[179,291,56,33],[187,236,21,2]],1.05,.9)
   lock([[62,439,113,4],[3,464,164,22],[-74,434,165,19],[-137,344,164,9],[-154,243,132,1]],1.5,.46,6,12)
  }else{
   for(let k=0;k<4;k++){
    const q=k*16
    lock([[61,423,106-q,2],[17,486,135-q,44],[-93,454,143-q,54],
     [-149-q*.64,358,149-q,46],[-176-q*.47,275,121-q,38],[-201-q*.4,202,132-q,53],
     [-193-q*.5,113,130-q,49],[-159-q*.28,30,135-q,49],[-194-q*.64,-55,168-q,56],
     [-159-q*.36,-137,180-q,43],[-184-q*.46,-226,205-q,36],[-124,-298+q,222-q,2]],1.13+.15*k,.77,8,23)
   }
   lock([[35,432,129,6],[99,456,123,32],[155,356,108,46],[186,285,54,18],[194,262,5,2]],1.4)
   lock([[64,442,128,1],[5,470,181,39],[-82,416,182,37],[-132,338,159,32],[-183,300,166,24],[-213,268,127,2]],1.37,.69,8,14)
   lock([[-62,414,204,3],[-149,327,173,15],[-222,289,167,10],[-237,192,120,1]],1.89,.62)
   lock([[-222,213,160,3],[-204,124,167,22],[-174,40,176,19],[-184,-7,199,18],[-227,-70,168,2]],1.68)
   lock([[174,357,24,1],[211,237,-20,38],[222,112,3,44],[198,14,65,38],[230,-73,90,27],[208,-130,108,3]],1.15)
  }
 }else if(i===3){
  // Close fade, a clean edge and tight textured waves on top.
  for(let k=0;k<16;k++){
   const a=tau*k/16
   lock([[144*sin(a),393,139*cos(a)-18,1],[151*sin(a+.2),429,142*cos(a+.2)-14,24],
    [117*sin(a+.4),471,107*cos(a+.4)-16,28],[52*sin(a+.72),506,48*cos(a+.72)-16,16],
    [8*sin(a+1),511,6*cos(a+1)-16,1]],.88+.25*(k%3),.63,6,8)
  }
 }else{
  const silverFox=i===2,rock=i===6,short=i===5||i===7
  // Combed-back ridges, tapering towards the nape.
  for(let k=-5;k<=5;k++){
   const f=k/5,q=1-f*f,w=short?19:26
   lock([[f*119,389+q*(line-380),71+q*57,9],[f*137-8,413+26*q,89+q*52,w+7],
    [f*144-11,440+(short?48:59)*q,47+q*47,w*1.57],[f*152,439+63*q,-40,w*1.33],
    [f*138+10,410+40*q,-107-54*q,w],[f*116+17,340,-135-38*q,6]],.87+.15*((k+5)%3),.64,7,12)
  }
  if(short){
   const left=i===5?1:-1
   // The two short cuts have opposing part lines and different temples.
   for(let k=0;k<4;k++){
    const q=k*12
    lock([[-147*left,349,61-q,3],[-95*left,line+33+q,134-q,29],
     [-10*left,line+42+q,160-q,33],[70*left,line+48+q,140-q,34],
     [147*left,407+q,82-q,20],[162*left,323,7,3]],1.1+k*.11,.78,8,13)
   }
  }
  if(rock){
   for(let k=0;k<6;k++){
    const q=k*12
    lock([[92,397+q,38,3],[75,480+q*.3,103-q,23],[14-q,471+q*.24,163-q,40],
      [-28-q*1.5,404+q*.42,185-q,31],[-58-q*1.91,343,176-q,21],[-91-q*1.88,289-q*.64,140-q,2]],1.05-.065*k,.61,7,13)
   }
   lock([[36,427,123,3],[77,451,154,28],[123,392,164,33],[149,342,145,26],[152,261,122,1]],.97)
   lock([[84,470,114,2],[131,447,113,23],[167,392,117,33],[194,285,51,2]],.78)
   lock([[51,451,169,4],[4,414,196,21],[-5,359,187,12],[-19,329,185,1]],1.05)
  }else if(!short){
   for(let k=0;k<4;k++){
    const q=k*17
    lock([[108,line,118-q,2],[62,441+q*.75,149-q,29],[3,441+q*.97,163-q,41],
     [-88,426+q*.93,153-q,45],[-153,387+q*.55,105-q,33],[-189,330+q*.56,42-q,2]],1.03+k*.16,.7,8,13)
   }
   if(silverFox)lock([[113,399,101,2],[63,449,157,21],[0,454,178,24],[-108,409,161,29],[-173,350,110,2]],1.4,.57)
   else lock([[95,403,136,2],[52,404,174,16],[-39,392,182,22],[-96,406,165,1]],1.24,.65)
  }
  for(const s of [-1,1]){
   for(let k=0;k<3;k++){
    const q=k*12
    lock([[s*(108+q*.49),379-q,108-q,4],[s*(154+q*.69),386-q,82-q,29],
      [s*(171+q*.56),380-q,-3,30],[s*(146+q*.69),358-q,-95+q,17],[s*121,282,-116,7]],(i===7?1.3:1.05)+k*.12,.68,8,12)
   }
  }
 }
 // Beards grow from the sideburns along the individual jaw contour.
 if([0,2,3,5,7].includes(i)){
  const beard=i===2?color(0x9f9488):i===7?color(0x5c5050):eyebrow
  const extent=i===0?5:i===5?9:14
  fixed.grid(36,7,(u,v)=>{
   const a=(u-.5)*PI*1.05,t=abs(a)/1.65,top=79-12*sin(PI*t)+177*t**3+2*cos(10*a)
   const yy=7+(top-7)*v, [w,f,b]=profile(yy),x=w*sin(a)
   const thick=(1-v**4)*extent+2
   const c=tone(beard,skin,(i===0?.22:.026)+.017*sin(22*a)+v*.05)
   if(old)c.lerp(silver,.07*abs(cos(11*a)))
   return [x+sin(a)*thick,yy-(1-v)**3*extent*.8,depth(x,yy,[w,f,b])+cos(a)*thick,tint(c,.58+.49*v)]
  })
 }
 if(old)for(const y of [356,372]){
  const mark=tint(skin,.81)
  fixed.grid(18,1,(u,v)=>{
   const x=(u-.5)*(y===356?152:119)
   const j=y+4*(2*u-1)**2+1.75*sin(PI*u)*v
   return [x,j,depth(x,j)+.6,mark]
  })
 }
 if(i===5||i===7){
  const dark=i===5,frame=dark?color(0x362f31):gold
  const lens=(s,a)=>{
   const k=sin(a),l=cos(a)
   const x=87+Math.sign(k)*pow(abs(k),dark?.68:.56)*68
   const y=275+Math.sign(l)*pow(abs(l),.72)*(dark?54:44)+.035*(x-87)
   return [x*s,y,208-.0026*x*x]
  }
  for(const s of [-1,1]){
   const ring=Array.from({length:21},(_,k)=>[...lens(s,k*tau/20),dark?5.5:3])
   jewels.sweep(frame,ring,1,6,22)
   jewels.sweep(frame,[[s*151,299,144,6],[s*177,299,130,6],[s*197,262,19,5],[s*192,237,-28,3]],1,6,6)
   if(dark){
    jewels.grid(24,5,(u,v)=>{
     const [x,y,z]=lens(s,s*u*tau)
     const c=tone(color(0x060718),color(0x364764),clamp((y-277)*v/70+.17))
     return [x*v+s*87*(1-v),y*v+275*(1-v),z*v+198*(1-v),c]
    })
   }else{
    jewels.sweep(silver,[[s*143,296,158,1],[s*137,305,165,2.2],[s*116,314,174,1]],1,5,5)
   }
  }
  jewels.sweep(frame,[[-20,291,209,4],[0,298,215,5],[20,291,209,4]],1,6,6)
  if(dark)jewels.sweep(gold,[[-57,323,202,2],[0,325,202,3],[57,323,202,2]],1,5,6)
 }
 fixed.finish(model,diffuse(.72))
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
  const mat=diffuse(.55)
  if(map)mat.map=map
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

 const iris=[0x764525,0x552b19,0x447384,0x55331e,0x477d66,0x704539,0x5d7076,0x4a3229][i]
 const eyeW=[49,50,48,50,52,50,50,48][i]
 const browRight=[0,7,5,1,-6,2,0,-2][i]
 let blink=0,smile=0,surprise=0,frown=0,lookX=0,lookY=0,talk=0
 const eyeBase=(u)=>eyeY+(u-.5)*(woman?12:4)-4*u*u
 const eyeOuter=(u)=>pow(max(0,sin(PI*u)),.78)
 const eyeHigh=u=>eyeBase(u)+eyeOuter(u)*(1-blink)*((i===1?18:22)+11*surprise-8*frown-6*smile)
 const eyeLow=u=>eyeBase(u)-eyeOuter(u)*(1-blink)*(15+5*surprise-7*smile)
 function eyeDepth(x,y,u){
  return depth(x,y)+3.7+9.6*eyeOuter(u)
 }
 function eyeUV(uv,j,s,x,y){
  uv.setXY(j,.5+(x-s*(eyeX-4)-clamp(lookX,-1,1)*13)/128,
    .5+(y-eyeY-3-clamp(lookY,-1,1)*7)/64)
 }
 const pupils=patches(add=>{
  if(i===5)return
  for(const s of [-1,1]){
   add(14,4,(p,c,uv,j,u,v)=>{
    if(s<0)u=1-u
    const x=s*(eyeX+(u-.5)*2*eyeW),low=eyeLow(u),y=low+(eyeHigh(u)-low)*v
    const z=eyeDepth(x,y,u)+1.4*sin(v*PI)
    p.setXYZ(j,x,y,z)
    const shade=1-.24*v*v*v
    c.setXYZ(j,shade,shade,shade)
    eyeUV(uv,j,s,x,y)
   })
  }
 },i===5?null:eyesMap(iris))
 const mouthGap=color(0x381821),shadow=tint(blush,.7)
 const lowerLip=tint(lip,1.12),topLip=tint(lip,.84)
 const mustache=old?i===2?color(0x71645b):color(0x34282a):eyebrow
 const lipW=[65,62,63,65,65,65,61,63][i]
 const gap=u=>pow(max(0,1-u*u),1.1)*(2.3+max(0,smile-.25)*23+surprise*24+talk*22)
 const width=()=>lipW+smile*12-surprise*25-talk*7
 const mouthLine=u=>106+(smile*19-frown*19+5)*u*u+u*(i===4?4:i===0?-3:0)
 const features=patches(add=>{
  for(const s of [-1,1]){
   if(i!==5){
    // Upper lash, softer lower lid, and an independent arch for the brow.
    for(const high of [0,1])add(14,1,(p,c,uv,j,u,v)=>{
    if(s<0)u=1-u
     const x=s*(eyeX+(u-.5)*2*eyeW)
     const w=high?(woman?9:6):3
     const y=(high?eyeHigh(u)+(v-.13)*(w*(.35+.65*eyeOuter(u))+blink):eyeLow(u)+(v-.9)*w*eyeOuter(u))
     const b=high?black:shadow
     p.setXYZ(j,x,y,eyeDepth(x,y,u)+1.8);c.setXYZ(j,b.r,b.g,b.b)
    })
   }
   if(woman)add(4,1,(p,c,uv,j,u,v)=>{
    if(s<0)u=1-u
    const x=s*(eyeX+eyeW-4+14*u)
    const y=eyeBase(1)+u*8+6*(1-u)*v
    p.setXYZ(j,x,y,depth(x,y)+6)
    c.setXYZ(j,black.r,black.g,black.b)
   })
   add(12,2,(p,c,uv,j,u,v)=>{
    if(s<0)u=1-u
    const x=s*(eyeX+(u-.49)*117)
    const y=eyeY+(woman?42:40)+surprise*20-frown*13*(1-u*1.4)+s*browRight*.5
      +(woman?17:11)*sin((u-.13)*PI*1.14)+(v-.5)*(woman?14:20)*(.7+.51*sin(u*PI*1.3))-(u**3)*6
    p.setXYZ(j,x,y,depth(x,y)+4+3*sin(v*PI));c.setXYZ(j,eyebrow.r,eyebrow.g,eyebrow.b)
   })
   if(!woman&&i!==6)add(12,2,(p,c,uv,j,u,v)=>{
    if(s<0)u=1-u
    const x=s*(.28+u*(width()+12))
    const y=mouthLine(u)+7+6*sin((1-u)*PI*.58)+v*(i===0?12:22)*(.64+.45*sin(u*PI*1.05))-14*u**3+gap(u)*.21
    p.setXYZ(j,x,y,depth(x,y)+8+6*sin(PI*v));c.setXYZ(j,mustache.r,mustache.g,mustache.b)
   })
  }
  for(let part=0;part<4;part++)add(20,part<2?2:1,(p,c,uv,j,t,v)=>{
   const u=t*2-1,bow=(1-u*u)**.72,opening=gap(u)
   const x=u*width(),y0=mouthLine(u)+opening*.27
   let y,paint,z
   if(part===0){
    y=y0+v*bow*((woman?12:8)-3*exp(-u*u*20))
    z=5+(1-v)*2+4*bow*sin(PI*v);paint=topLip
   }else if(part===1){
    y=y0-opening-(1-v)*bow*(woman?14:10)
    z=5+v*2+6*bow*sin(PI*v);paint=lowerLip
   }else if(part===2){
    y=y0-opening*(1-v)
    z=6;paint=mouthGap
   }else{
    y=y0-(1-v)*min(opening*.69,max(0,smile-.24)*15*bow)
    z=6.7;paint=silver
   }
   p.setXYZ(j,x,y,depth(x,y)+z);c.setXYZ(j,paint.r,paint.g,paint.b)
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
