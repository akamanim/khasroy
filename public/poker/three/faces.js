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
  if(d<24.55){
   p.copy(tone).multiplyScalar((1.15-.032*y)*(.9+.13*cos(a*27)+.12*sin(a*18+d)))
   if(d>21.25)p.lerp(color(0x170f15),.86)
   if(d<13.4)p.copy(color(0x100c15))
   if(y>=4&&d>12)p.multiplyScalar(.67)
   if((x+7.4)**2+(y-7.1)**2<22||(x-6)**2+(y+7.5)**2<5.2)p.setHex(0xffffff)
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
 const dealer=index===16
 const i=dealer?16:index&15, woman=dealer||[1,4,8,10,12,14,15].includes(i), old=i===2||i===7||i===11
 const root=new T.Group(),model=new T.Group()
 model.scale.setScalar(.001);root.add(model)
 const fixed=sculpt(),jewels=sculpt()
 const skin=color(skinHex)
 const lip=color([0x96554b,0x92243c,0xa56256,0x773e35,0xb23743,0x764436,0xbc685f,0x93513d,0x982e3c,0xab5b4d,0x9e3846,0x9b584c,0xc04355,0x884836,0x9b3250,0xad2b41,0xa32a45][i])
 const hair=color([0x241b1a,0x291c22,0xa3978b,0x24191a,0x923c21,0x211a1a,0xc5bbb0,0x403739,0x251a22,0x855331,0x35201d,0x884222,0xd29654,0x211a1f,0x2b1f3b,0x63302b,0x502626][i])
 const eyebrow=color([0x291c1b,0x332027,0x51413c,0x22171b,0x6c3021,0x201619,0x493532,0x302024,0x382129,0x653e26,0x2b181a,0x71351c,0x81462d,0x27181c,0x30192e,0x642a26,0x451f23][i])
 const black=color(0x1c1218),gold=color(0xe9b257),silver=color(0xeaf8ff)
 const blush=tone(skin,color(0xb7393f),woman?.33:.22)
 const jaw=[1.012,.887,1.024,1,.889,1.035,.94,1.008,.868,.98,.942,1.044,.89,.973,.918,.874,.89][i]
 const wide=[1,.979,.99,.992,.985,1.026,.97,1.01,.96,.975,1.015,1.012,.984,1.018,.969,.984,.97][i]
 const nose=[1,.83,1.03,1.16,.82,1.03,.9,1.02,.85,.915,1.104,1.01,.824,.996,.823,.829,.828][i]
 const eyeX=[79,79,78,80,81,79,79,80,77,78,80,77,78,80,81,79,78][i]
 const eyeY=[266,261,271,264,264,269,265,266,262,267,264,270,263,267,258,263,265][i]
 const lightBrow=dealer||[1,4,6,8,12,14,15].includes(i)
 const hasBeard=[0,2,3,5,7,9,11,13].includes(i)
 const stubble=i===0||i===9
 // Height, width, depth at the centre of the face, depth of the occiput.
 const rows=[
  [2,4,109,101],[8,44*jaw,143,43],[22,83*jaw,160,-5],[43,117*jaw,166,-45],
  [74,141*jaw,165,-90],[97,151*jaw,167,-122],[114,156*jaw,169,-146],[142,163*jaw,167,-168],
  [166,170*(.40+.60*jaw),164,-183],[186,174*(.63+.37*jaw),165,-189],[205,180*wide,166,-194],[225,184*wide,166,-197],
  [248,184*wide,165,-201],[266,182*wide,164,-205],[283,181*wide,165,-208],
  [300,181*wide,168,-208],[318,182*wide,171,-207],[340,183*wide,170,-203],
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
  const cheek=exp(-((abs(x)-99)**2)/2400-(y-213)**2/1310)
  return (z+b)*.5+(z-b)*.5*pow(s,woman?.39:.354)
    +8*cheek-7*exp(-socket-(y-eyeY)**2/1080)+3*exp(-(x*x)/1500-(y-290)**2/1800)
 }
 fixed.grid(48,rows.length-1,(u,v,k,j)=>{
  const [y,w,f,b]=rows[j],a=tau*u+PI,x=w*sin(a),front=cos(a)>=0
  const z=front?depth(x,y,[w,f,b]):(f+b+(f-b)*cos(a))*.5
  const light=(.78+.22*clamp(y/150))*(1-.10*clamp((y-329)/73))
  let c=tint(skin,light)
  if(front){
   const spot=exp(-((abs(x)-117)**2)/2900-((y-213)**2)/1310)
   const shadow=exp(-((abs(x)-eyeX)**2)/2500-((y-eyeY)**2)/770)
   c.lerp(blush,spot).multiplyScalar((1-.20*shadow)*(1-.095*pow(abs(sin(a)),4)))
   if(woman)c.lerp(color(0xd67664),.28*exp(-((abs(x)-88)**2)/2430-((y-eyeY-25)**2)/388))
   if(i===12||i===11||i===4)c.lerp(color(0xf7dcbe),.06*spot)
   if(stubble||i===5||i===13)c.lerp(eyebrow,clamp(.34-(y-39-abs(x)*.33)*.007,0,.4))
  }
  return [x,y,z,c]
 })
 for(const s of [-1,1]){
  fixed.oval(tint(skin,.92),s*185,214,0,36,58,23,-s*.24)
  fixed.oval(tint(blush,.68),s*191,216,15,20,35,12,-s*.2,10,5)
  fixed.oval(blush,s*180,207,25,11,26,6,-s*.15,8,4)
  if(dealer){
   // Matching emerald drops with a small pear-cut stone in a gold cage.
   jewels.oval(gold,s*198,176,21,11,11,10,0,8,6)
   jewels.oval(silver,s*198,176,29,6,6,5,0,8,5)
   jewels.sweep(gold,[[s*198,173,20,3],[s*198,159,27,3],[s*196,143,31,3]],1,6,4)
   jewels.oval(gold,s*196,132,31,14,22,11,0,10,6)
   jewels.oval(color(0x19b593),s*196,130,35,11.7,17,11,0,9,6)
  }else if(woman||i===6&&s===1){
   jewels.oval(gold,s*185,167,i===6?19:73,9,9,9,0,8,5)
   if([4,8,12,15].includes(i)){
    jewels.oval(i===8?color(0x20e6ba):i===15?color(0xd0384c):silver,s*185,143,75,11,17,11,0,10,7)
    jewels.oval(gold,s*185,155,75,7,11,6,0,8,4)
   }else{
    const hoop=[]
    const r=i===10?32:i===14?20:14
    for(let k=0;k<=12;k++)hoop.push([s*(188+r*sin(k*PI/6)),149-r+(r+9)*cos(k*PI/6),(i===6?16:i===10?109:73)+7*sin(k*PI/6),i===10?5:4])
    jewels.sweep(gold,hoop,1,5,15)
   }
  }
 }
 // Continuous bridge, tip and nostril wings, fitted precisely into the cheeks.
 const bridge=[[153,41,0],[161,42,7],[168,46,21],[175,48,34],[182,47,42],[189,46,45],[196,45,43],[210,43,35],[233,41,24],[261,40,13],[290,38,4],[311,35,0]]
 fixed.grid(18,bridge.length-1,(u,v,k,j)=>{
  const [h,w,p]=bridge[j],x=(2*u-1)*w*nose
  const y=h+(1-Math.sin(Math.PI*u))*16*clamp((201-h)/44)
  const a=sin(u*PI),wing=exp(-((abs(x/nose)-28)**2)/81-(y-177)**2/103)
  const z=depth(x,y)-1.2+(p*a**2.02+10*wing)*(woman?.82:1)
  const c=tone(skin,blush,.51*clamp(1-abs(180-y)/24)*a)
  c.multiplyScalar(1-.136*exp(-((y-169)**2)/85)*a)
  return [x,y,z,c]
 })
 for(const s of [-1,1]){
  fixed.oval(tone(skin,black,.74),s*22*nose,172,woman?179:182,6*nose,3.6,3,s*.22,8,4)
  if(i===4||i===9||i===11||i===12){
   for(let k=0;k<16;k++){
    const x=s*(57+((k*47+11*s+3*k*k)%84)),y=194+((k*31+29+17*s+7*k*k)%33)-k*.44,z=depth(x,y)
    fixed.oval(tone(skin,lip,.46),x,y,z+1.4,1.3+k%3*.4,1.6,1.3,0,5,3)
   }
  }
 }
 if(i===8||i===14)fixed.oval(eyebrow,-112,194,depth(-112,194)+2,3.7,3.2,3,0,7,4)
 // A continuous hair shell carries separate, individually tapered locks.
 // The hairline is defined in azimuth so temples and nape wrap around.
 const line=[390,396,407,380,395,383,390,401,394,387,382,407,387,399,375,401,394][i]
 const hairline=a=>{
  const t=Math.acos(clamp(cos(a),-1,1))
  const temple=line+(i===0?-11:14)*min(t,.63)+7*sin(5*a+i)
  if(t<.77)return temple
  if(t<1.24)return temple+(.5-.5*cos(PI*(t-.77)/.47))*(269-temple)
  return 268-110*clamp((t-1.46)/.85)
 }
 const cap=tint(hair,i===6?.52:i===2?.76:.82)
 const crown=[34,28,32,20,39,17,34,18,28,23,38,24,33,29,24,39,31][i]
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
 if(dealer){
  // French roll gathered behind the crown. Crossing bands taper into its base.
  fixed.oval(hair,0,471,-139,137,98,119,.09,18,12)
  for(let k=0;k<12;k++){
   const a=k*tau/12
   lock(Array.from({length:9},(_,j)=>{
    const b=PI*j/8, r=sin(b), w=a+b*1.16
    return [sin(w)*133*r,471-98*cos(b)+10*sin(w)*r,-139+113*r*cos(w),3+29*r]
   }),.89+.16*(k%4),.81,8,14)
  }
  // Low, asymmetrical side part and soft rolled sides, swept up from the nape.
  for(let s of [-1,1]){
   for(let k=0;k<5;k++){
    const q=15*k
    lock([[s*170,273+q*1.19,14-q,3],[s*188,266+q*1.49,-37-q*.39,20],
     [s*159,266+q*1.54,-124,24],[s*114,281+q*1.38,-177,25],
     [s*56,313+q*1.21,-209,24],[-s*17,354+q*1.04,-191,6]],.89+.14*(k%3),.82)
   }
   lock([[s*142,372,63,2],[s*166,322,84,14],[s*166,263,80,12],
    [s*156,212,93,8],[s*166,163,97,5],[s*152,119,112,1]],1.5,.71,7,13)
  }
  for(let k=0;k<5;k++){
   const q=15*k
   lock([[64,406,107-q,3],[32,451+q*.58,142-q,35],[-54,429+q*1.05,159-q,45],
    [-126,390+q*1.13,133-q*.62,39],[-169,334+q*1.12,82-q*.55,31],
    [-182,301+q*1.31,21-q*.81,24],[-183,308+q*1.46,-48-q*.88,23],
    [-131,377+q*.91,-131-q*.43,19],[-63,432,-163,4]],1+.14*(k%3),.7,8,19)
   lock([[67,410,118-q,5],[104,437+q*.58,125-q,33],[159,382+q*.81,89-q,37],
    [181,312+q*1.21,31-q*.73,24],[180,320+q*1.38,-62-q*.9,24],
    [130,387+q*.83,-142-q*.39,21],[72,441,-151,4]],.98+.15*(k%3),.72,8,14)
  }
  for(let k=0;k<6;k++){
   const a=(k-2.5)
   lock([[29*a,183+7*a*a,-174+9*a*a,3],[32*a,237,-201+8*a*a,21],
    [28*a,290,-219+6*a*a,24],[19*a+16,365,-216+4*a*a,21],
    [15*a+37,423,-190+2*a*a,4]],.98+.12*(k%3),.72)
  }
  lock([[62,423,152,1],[13,417,184,12],[-37,391,182,15],[-93,365,164,14],
   [-133,337,136,11],[-149,291,117,4],[-142,265,119,1]],1.51,.66,7,14)
  lock([[-76,382,161,2],[-125,341,144,7],[-155,290,111,8],[-151,240,110,4],[-147,223,114,1]],1.7)
  // A fan of gold hair pins with marble tips.
  for(let k=0;k<3;k++){
   const x=169-19*k,y=408+27*k
   jewels.sweep(gold,[[122,382,-70,3],[x,y,-76,4],[x+8,y+13,-79,2]],1,6,4)
   jewels.oval(gold,x+7,y+12,-79,12,12,12,0,8,5)
   jewels.oval(k===1?color(0x1fad95):silver,x+13,y+16,-76,9,9,9,0,8,6)
  }
 }else if(i===8||i===13){
  // Sculpted braided knot, satin temples and displaced crown part.
  const height=i===8?486:432,back=i===8?-109:-176
  fixed.oval(hair,0,height,back,119,94,98,.06,16,10)
  for(let k=0;k<11;k++){
   const a=k*tau/11
   lock(Array.from({length:7},(_,j)=>{
    const f=PI*j/6,r=sin(f)
    return [sin(a+f*.77)*r*114, height-88*cos(f),back+cos(a+f*.77)*r*96,2+r*27]
   }),1.08+.13*(k%4),.84,7,10)
  }
  for(const s of [-1,1]){
   for(let j=0;j<6;j++){
    const q=j*13
    lock([[s*(3+q*.35),398+q*.54,147-q*.71,4],[s*(58+q),413,153-q,17],
     [s*(128+q*.31),393-q*.51,109-q,21],[s*(173+q*.16),360-q*.71,-q,21],
     [s*144,375,-126-q*.62,21],[s*85,height-44,back-36,16],[0,height-63,back,4]],
     .97+(j%4)*.11,.82,6,11)
   }
   if(i===8){
    lock([[s*104,424,115,1],[s*160,364,126,13],[s*163,303,109,9],[s*150,251,127,6],
     [s*165,188,123,5],[s*146,149,126,1]],1.42,.69,7,12)
   }else{
    lock([[s*142,388,97,3],[s*163,333,93,14],[s*163,245,82,9],[s*140,193,101,1]],1.35)
   }
  }
  if(i===8){
   jewels.sweep(gold,[[-118,453,15,2],[-65,479,60,6],[0,486,78,6],[66,479,60,6],[118,453,15,2]],1,6,10)
   for(let k=-2;k<=2;k++)jewels.oval(k?gold:color(0x34e9b9),k*26,485-3*k*k,85-6*k*k,7,k?8:12,6,0,8,5)
  }
 }else if(i===10){
  // Compact coils with a scalloped outline and a broad side-swept crown.
  const ring=(count,xr,y,zr,h,depth,offset,start,span)=>{
   for(let k=0;k<count;k++){
    const t=k/count,a=start+t*span, lat=sin(a),r=.95+.13*sin(k*5+y)
    const x=xr*lat,z=depth+zr*cos(a),yy=y+offset*lat+10*sin(2*k+.5)
    fixed.oval(tint(hair,.84+.11*(k%5)),x,yy,z,h*r,h*.99*r,h*.91*r,-lat*.31,8,5)
    lock(Array.from({length:7},(_,j)=>{
     const b=1.32+j*.75,c=sin(b)*h*.73
     return [x+.65*c+.38*h*lat,yy+h*.69*cos(b),z+.68*h-.14*c,4+17*sin(j*PI/6)]
    }),1.32+.15*(k%3),.71,5,7)
   }
  }
  ring(9,166,196,161,78,-52,-10,1.50,3.61)
  ring(11,189,291,172,74,-33,-13,1.24,4.12)
  ring(12,164,378,163,71,-10,-25,1.06,4.62)
  ring(13,121,452,139,80,-18,-22,0,tau)
  ring(7,58,488,78,81,-31,-14,0,tau)
  for(let j=0;j<3;j++)lock(Array.from({length:10},(_,k)=>{
   const a=.81*k+j
   return [161+14*sin(a)+5*j,410-12*k,101+13*cos(a)+12*j,k>7?9-(k-7)*4:12]
  }),1.42,.73,5,12)
 }else if(i===14){
  // Violet pixie cut, one long diagonal fringe, narrow tapered temples.
  for(let j=0;j<9;j++){
   const q=j*15
   lock([[123,399+q*.28,75-q,3],[106,447+q*.31,90-q,24],
    [34-q*.24,457+q*.36,153-q*.71,41],[-35-q*.59,409+q*.65,173-q,34],
    [-125-q*.35,351+q*.25,148-q,24],[-165-q*.22,279+q*.52,99-q,11],[-143-q*.49,201+q*.61,93-q,1]],
    1.1+.18*(j%3),.83,7,15)
  }
  for(let j=0;j<3;j++){
   const q=j*18
   lock([[91,417+q,57,2],[129,410+q,102-q,23],[171,337+q,65-q,28],[164,295+q,-34-q,17],[170,227+q,-90-q,1]],1.1+j*.16,.7,7)
  }
  lock([[67,458,130,1],[6,416,187,11],[-43,390,188,9],[-86,361,170,1]],1.94)
  lock([[-35,410,187,2],[-91,353,176,12],[-126,299,148,10],[-132,270,130,1]],1.73)
 }else if(woman){
  // Large satin sections layered over a full bob or long wavy back.
  const bob=i===1||i===12,length=bob?i===12?25:76:-110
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
  if(i===12){
   lock([[-105,423,86,4],[-63,462,154,32],[12,450,177,42],[62,398,177,23],[112,379,130,2]],1.21,.69,8,13)
   // Widely curled bob with a swoop over the right temple.
   for(let k=0;k<5;k++){
    const q=k*13
    lock([[-79,412,101-q,3],[-23,495-q*.2,128-q,40],[77,479-q*.27,159-q,49],
     [127+q*.65,398-q*.16,146-q,47],[172+q*.72,343,123-q,39],[188+q*.72,239,66-q,41],
     [162+q*.5,156,107-q,41],[201+q*.57,71,111-q,48],[147+q*.67,37,106-q,29],[137+q*.38,68,111-q,2]],1.07+k*.082,.69,7,19)
   }
   lock([[-75,426,113,1],[-116,459,119,48],[-166,389,116,53],[-195,289,76,33],[-167,199,94,31],
     [-198,88,87,54],[-149,36,97,37],[-127,87,103,1]],1.17,.98,9,18)
   lock([[-83,411,142,2],[-18,400,181,24],[58,400,181,24],[112,377,146,13],[151,336,121,1]],1.48)
  }else if(i===15){
   // Centre part with two long drapes swept in opposite directions.
   for(const s of [-1,1])for(let k=0;k<4;k++){
    const q=k*14
    lock([[s*4,422,95-q,3],[s*43,467,132-q,38],[s*117,446,143-q,48],
      [s*(161+q*.57),362,129-q,36],[s*(175+q*.82),234,111-q,46],
      [s*(182+q*.78),143,96-q,53],[s*(210+q*.48),46,106-q,44],[s*(182+q*.71),-53,131-q,46],
      [s*(223+q*.78),-136,172-q,38],[s*(203+q*.46),-215+q*.48,201-q,21],[s*(226+q*.65),-246+q*.66,201-q,2]],
      1.03+.112*k,.76,7,20)
   }
   for(const s of [-1,1])lock([[s*4,430,147,3],[s*41,416,176,15],[s*113,399,172,23],
    [s*143,341,147,13],[s*162,261,127,2]],1.44)
  }else if(bob){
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
  if(i===9||i===11){
   const shortWave=i===9
   const dir=shortWave?1:-1
   for(let k=0;k<8;k++){
    const q=k*7
    lock([[-132*dir,365+q,70-q,4],[-113*dir,432+q,103-q,30],
     [-42*dir,463+q,167-q,40],[46*dir,458+q,169-q,38],[125*dir,413+q,117-q,38],
     [173*dir,340+q*.47,104-q,18],[164*dir,289+q*.59,69-q,1]],1.25+.16*(k%3),.74,8,13)
    if(shortWave&&k<4){
     lock([[-100+q,465,119,1],[-59+q,423,152,23],[6+q,405,167,23],
      [60+q,384,173-q*.36,25],[66+q*1.4,319+q,174-q,1]],1.18+.13*k,.68,6,9)
    }
   }
  }else if(rock){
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
 if(hasBeard){
  const beard=i===2?color(0x9f9488):i===7?color(0x5c5050):i===11?hair:eyebrow
  const extent=stubble?4:i===5?9:i===11?35:i===13?16:14
  fixed.grid(36,7,(u,v)=>{
   const a=(u-.5)*PI*1.05,t=abs(a)/1.65,top=(i===13?81-38*sin(PI*t)**2:74-12*sin(PI*t))+181*t**3+1.4*cos(10*a)
   const yy=7+(top-7)*v, [w,f,b]=profile(yy),x=w*sin(a)
   const thick=(1-v**4)*extent+2
   const c=tone(beard,skin,(stubble?.37:.02)+.017*sin(22*a)+v*(stubble?.2:.05))
   if(old)c.lerp(silver,.035*abs(cos(11*a)))
   return [x+sin(a)*thick,yy-(1-v)**3*extent*.8,depth(x,yy,[w,f,b])+cos(a)*thick,tint(c,.58+.49*v)]
  })
 }
 if(i===2||i===7)for(const y of [356,372]){
  const mark=tint(skin,.81)
  fixed.grid(18,1,(u,v)=>{
   const x=(u-.5)*(y===356?152:119)
   const j=y+4*(2*u-1)**2+1.75*sin(PI*u)*v
   return [x,j,depth(x,j)+.6,mark]
  })
 }
 if(i===5||i===7||i===12){
  const dark=i===5,frame=dark?color(0x362f31):i===12?color(0x5b2738):gold
  const lens=(s,a)=>{
   const k=sin(a),l=cos(a)
   const x=87+Math.sign(k)*pow(abs(k),dark?.68:.56)*68
   const y=eyeY+5+Math.sign(l)*pow(abs(l),i===12?.93:.72)*(dark?54:44)+(i===12?.103:.035)*(x-87)+(i===12?9*max(0,l*k):0)
   return [x*s,y,208-.0026*x*x]
  }
  for(const s of [-1,1]){
   const ring=Array.from({length:21},(_,k)=>[...lens(s,k*tau/20),dark?5.5:i===12?4.7:3])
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

 const iris=[0x875326,0x724124,0x46899f,0x704529,0x4a997d,0x704539,0x617d8a,0x704829,0x667351,0x628ca0,0x905731,0x517964,0x549fbb,0x864a20,0x704472,0x548f76,0x47968c][i]
 const eyeW=[49,52,49,51,53,50,50,49,51,49,52,49,52,50,51,53,51][i]
 const browRight=[0,6,5,1,-5,2,0,-2,-3,6,-4,3,2,-4,7,-3,4][i]
 let blink=0,smile=0,surprise=0,frown=0,lookX=0,lookY=0,talk=0
 const eyeBase=(u)=>eyeY+(u-.5)*(woman?11:5)-3*u*u
 const eyeOuter=(u)=>pow(max(0,sin(PI*u)),.76)
 const eyeHigh=u=>eyeBase(u)+eyeOuter(u)*(1-blink)*((i===1||i===14?23:dealer?25:woman?27:24)+11*surprise-8*frown-7*smile)
 const eyeLow=u=>eyeBase(u)-eyeOuter(u)*(1-blink)*((woman?19:17)+5*surprise-6*smile)
 function eyeDepth(x,y,u){
  return depth(x,y)+3.7+9.6*eyeOuter(u)
 }
 function eyeUV(uv,j,s,x,y){
  uv.setXY(j,.5+(x-s*(eyeX-4)-clamp(lookX,-1,1)*13)/128,
    .5+(y-eyeY-4-clamp(lookY,-1,1)*8)/64)
 }
 const pupils=patches(add=>{
  if(i===5)return
  for(const s of [-1,1]){
   add(14,4,(p,c,uv,j,u,v)=>{
    if(s<0)u=1-u
    const x=s*(eyeX+(u-.5)*2*eyeW),low=eyeLow(u),y=low+(eyeHigh(u)-low)*v
    const z=eyeDepth(x,y,u)+1.4*sin(v*PI)
    p.setXYZ(j,x,y,z)
    const shade=(1-.27*v*v*v)*( .86+.18*eyeOuter(u))
    c.setXYZ(j,shade,shade,shade)
    eyeUV(uv,j,s,x,y)
   })
  }
 },i===5?null:eyesMap(iris))
 const mouthGap=color(0x381821),shadow=tint(blush,.7)
 const lowerLip=tint(lip,1.12),topLip=tint(lip,.84)
 const mustache=i===2?color(0x71645b):i===7?color(0x34282a):stubble?tone(eyebrow,skin,.15):eyebrow
 const lipW=[64,59,63,64,62,65,59,61,59,63,65,63,60,62,59,64,61][i]
 const gap=u=>pow(max(0,1-u*u),1.1)*(2.3+max(0,smile-.25)*23+surprise*24+talk*22)
 const width=()=>lipW+smile*12-surprise*25-talk*7
 const mouthLine=u=>104+(smile*21-frown*19+5)*u*u+u*(i===4||i===9?3:i===0||i===14?-3:0)-1.3*exp(-u*u*24)
 const features=patches(add=>{
  for(const s of [-1,1]){
   if(i!==5){
    // Upper lash, softer lower lid, and an independent arch for the brow.
    for(const high of [0,1])add(14,1,(p,c,uv,j,u,v)=>{
    if(s<0)u=1-u
     const x=s*(eyeX+(u-.5)*2*eyeW)
     const w=high?(woman?9:5.5):3.5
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
   // A soft lid crease follows the outer two thirds of the upper eyelid.
   if(i!==5)add(10,1,(p,c,uv,j,u,v)=>{
    if(s<0)u=1-u
    const x=s*(eyeX+(u-.5)*2*eyeW),y=eyeHigh(u)+eyeOuter(u)*(11+2*v)*(1-.7*blink)
    const k=1-(woman?.41:.27)*eyeOuter(u)*(1-.46*blink)
    p.setXYZ(j,x,y,depth(x,y)+3.2)
    c.setXYZ(j,k*skin.r,k*skin.g,k*skin.b)
   })
   add(12,2,(p,c,uv,j,u,v)=>{
    if(s<0)u=1-u
    const x=s*(eyeX+(u-.49)*117)
    const y=eyeY+(woman?50:45)+surprise*20-frown*13*(1-u*1.4)+s*browRight*.5
      +(woman?16:11)*sin((u-.12)*PI*1.14)+(dealer?14*(1-u)**2:0)+(v-.5)*(lightBrow?13:18)*(.64+.52*sin(u*PI*1.3))-(u**3)*5
    p.setXYZ(j,x,y,depth(x,y)+4+3*sin(v*PI));c.setXYZ(j,eyebrow.r,eyebrow.g,eyebrow.b)
   })
   if(hasBeard)add(12,2,(p,c,uv,j,u,v)=>{
    if(s<0)u=1-u
    const x=s*(.72+u*(width()+9))
    const y=mouthLine(u)+8+4*sin((1-u)*PI*.58)+v*(stubble?10:i===11?23:18)*(.41+.69*sin(u*PI*1.04))-10*u**3+gap(u)*.23
    p.setXYZ(j,x,y,depth(x,y)+8+6*sin(PI*v));c.setXYZ(j,mustache.r,mustache.g,mustache.b)
   })
  }
  for(let part=0;part<4;part++)add(20,part<2?2:1,(p,c,uv,j,t,v)=>{
   const u=t*2-1,bow=(1-u*u)**.72,opening=gap(u)
   const x=u*width(),y0=mouthLine(u)+opening*.27
   let y,paint,z
   if(part===0){
    y=y0+v*bow*((woman?12:8)-3*exp(-u*u*20))
    z=5+(1-v)*2+3*bow*sin(PI*v);paint=topLip
   }else if(part===1){
    y=y0-opening-(1-v)*bow*(woman?14:10)
    z=5+v*2+3*bow*sin(PI*v);paint=lowerLip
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
