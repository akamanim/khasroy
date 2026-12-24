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

// Round pupils, a dark limbal ring, window reflections and a second glint.
// Sliding the UVs keeps both eyes tucked under the moving eyelids.
function eyesMap(pigment){
 const w=192,h=144,data=new Uint8Array(w*h*4),iris=color(pigment)
 const white=color(0xfffcf6),dark=color(0x211526),pupil=color(0x120e1a)
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){
  const x=i+.5-w/2,y=j+.5-h/2,d=Math.hypot(x,y),a=Math.atan2(y,x)
  const p=white.clone()
  if(d<41){
   const ray=.95+.065*cos(a*25)+.048*sin(a*47+d*.08)
   p.copy(iris).multiplyScalar((1.1-.023*y)*ray)
   p.lerp(dark,.92*clamp((d-33)/5))
   p.lerp(pupil,clamp((27-d)/2))
   if(y>7)p.lerp(color(0x302941),.47*(y-7)/39)
   if((x+13)**2+(y-13)**2<76||(x-11)**2+(y+14)**2<13)p.setHex(0xffffff)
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

export function face(index,skinHex){
 const dealer=index===16
 const i=dealer?16:index&15, woman=dealer||[1,4,8,10,12,14,15].includes(i)
 const root=new T.Group(),model=new T.Group()
 model.scale.setScalar(.001);root.add(model)
 const fixed=sculpt(),jewels=sculpt()
 const skin=color(skinHex).multiplyScalar(1.032)
 const lip=color([0x974939,0xb83353,0x9d5542,0x7e3532,0xc43b46,0x873629,0xb65d53,0x924b3b,0xae324d,0xaa5743,0xbd3c56,0x9a5142,0xd14b5b,0x89352e,0xac3457,0xc03750,0xb22a4b][i])
 const hair=color([0x342022,0x321d32,0xbeb5ac,0x2f1c29,0xad4020,0x221722,0xdddce7,0x4b3840,0x372129,0x864526,0x431e22,0x873d20,0xedaa53,0x292030,0x543061,0x7b302e,0x5b2825][i])
 const eyebrow=color([0x3a2322,0x512734,0x735345,0x341a22,0x81331d,0x362022,0x60535b,0x3e2731,0x512734,0x723719,0x3e1a20,0x693015,0x955025,0x33212a,0x451d42,0x722825,0x542622][i])
 const black=color(0x211322),gold=color(0xffbd59),silver=color(0xfff8ea)
 const blush=tone(skin,color(i===10?0xb4404c:0xec5143),woman?.41:.23)
 const jaw=[1.02,.913,1.06,1.075,.91,1.067,.92,.968,.88,.96,1.03,1.08,.94,1.012,.896,.928,.90][i]
 const wide=[1,.998,1.034,1.05,.99,1.015,.971,.978,.98,.981,1.054,1.05,1.01,.98,.966,1.02,.987][i]
 const nose=[1,.75,1.172,1.17,.787,1.085,.86,1.12,.812,.924,1.038,1.21,.74,.985,.786,.814,.794][i]
 const eyeX=[87,88,86,89,86,86,85,84,85,84,88,89,84,87,87,87,86][i]
 const eyeY=[243,235,243,239,234,247,241,246,238,236,240,240,235,241,233,237,238][i]
 const hasBeard=[2,3,5,7,11,13].includes(i)
 const stubble=i===0||i===9
 // Spline sections soften the temples, cheek pads and chin. Nose, eyelids
 // and smile all sample this one surface, including in near-profile views.
 const rows=[
  [0,3,97,87],[6,51*jaw,128,26],[20,94*jaw,150,-26],
  [44,130*jaw,161,-76],[78,155*jaw,169,-121],[112,172*jaw,173,-152],
  [146,182*(.84*jaw+.16*wide),174,-172],[177,190*(.45*jaw+.55*wide),172,-187],
  [211,195*wide,173,-200],[241,196*wide,174,-208],[270,198*wide,177,-212],
  [305,200*wide,180,-211],[345,199*wide,176,-205],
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
 const tipY=woman?158:i===7?157:i===2?171:165
 function depth(x,y,r=profile(y)){
  const [w,z,b]=r,ax=abs(x),q=clamp(1-(x/w)**2)
  const cheek=bell(ax-113,y-166,51,39)
  const eye=bell(ax-eyeX,y-eyeY,64,47)
  const ridge=bell(x,y-198,26*nose,55)
  const tip=bell(x,y-tipY,(i===7?30:i===3?39:33)*nose,(i===7?35:27)*nose)
  const muzzle=bell(x,y-101,86,45)
  return (z+b)*.5+(z-b)*.5*pow(q,woman?.37:.33)+12*cheek+8*eye+
    11*nose*ridge+31*nose*tip+7*muzzle
 }
 const meridians=76,rings=(rows.length-1)*2+6
 fixed.grid(meridians,rings,(u,v,k,j)=>{
  // Extra rings across the tip and nostrils preserve a round profile.
  const t=j<10?j*.5:j<22?5+(j-10)*.25:(j-6)*.5
  const row=min(rows.length-1,Math.floor(t)+1)
  const y=section(row,t-row+1,0),r=profile(y),[w,f,b]=r
  const a=tau*(u-.5)-.54*sin(tau*(u-.5)),x=w*sin(a),front=cos(a)>=0
  const z=front?depth(x,y,r):(f+b+(f-b)*cos(a))*.5
  const c=tint(skin,(.82+.18*clamp(y/130))*(1-.08*clamp((y-311)/80)))
  if(front){
   const spot=bell(abs(x)-123,y-162,47,31)
   const shadow=bell(abs(x)-eyeX,y-eyeY,70,46)
   c.lerp(blush,spot).multiplyScalar((1-.15*shadow)*(1-.08*pow(abs(sin(a)),4)))
   c.lerp(blush,.75*bell(x,y-tipY,37*nose,24*nose))
   c.multiplyScalar(1-.19*bell(abs(x)-17*nose,y-tipY+14*nose,9*nose,5*nose))
   if(woman)c.lerp(lip,.17*bell(abs(x)-99,y-eyeY-38,49,18))
   if(stubble)c.lerp(eyebrow,clamp(.35-(y-36-abs(x)*.32)*.005,0,.39))
  }
  return [x,y,z,c]
 })
 for(const s of [-1,1]){
  fixed.oval(tint(skin,.965),s*194*wide,204,-6,41,55,29,-s*.32,16,10)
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
 if(i===8||i===14)fixed.oval(eyebrow,-114,166,depth(-114,166)+2,4,3.7,3,0,8,5)
 // Each scalp is a fitted cap. Larger volumes sit on the continuous surface
 // so the part, silhouette and colour stay readable from across the table.
 const loose=i===1||i===4||i===12||i===15, knot=i===8||i===13||dealer
 const hairline=[392,389,413,373,390,387,393,427,382,393,362,395,390,383,389,390,393][i]
 const crown=[34,33,27,7,47,19,33,25,26,41,26,38,47,13,37,47,28][i]
 const cap=tint(hair,i===6?.31:i===2?.8:i===13?.56:.78)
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
  const flare=(i===10?54:loose?33:i===3?9:18)+fold
  const thick=(4+flare*min(v*9,1))*(1-q**5)
  const c=tint(cap,(.92+.31*q)*(1+(curly?.09*curls:.078*ridge)*(1-v*v)))
  return v===1?[0,y+crown,-20,c]:[x+sin(a)*thick,y+q*q*crown+fold*q*(1-v*v)**2,z+cos(a)*thick,c]
 })
 const lock=(points,light=1,depth=.72)=>fixed.sweep(tint(hair,light),points,depth,12,(points.length-1)*3,.24)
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
   return [hx+w*r*sin(a),hy+h*sin(b),hz+d*r*cos(a),c]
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
   return [sin(a)*r,y+7*cos(a*6+v),-46+cos(a)*r,tint(hair,.85+.12*wave+.25*v)]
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
 // Each beard has its own neckline, fullness, upper contour and pigment.
 // A few tapered sideburns connect the cheek line to the temple.
 if(hasBeard){
  const fox=i===2,full=i===11,broad=i===3,pepper=i===7,goatee=i===5
  const beard=fox?color(0xb1a49c):pepper?color(0x765f58):full?hair:eyebrow
  const extent=fox?11:pepper?19:full?24:broad?15:goatee?7:13
  const limit=goatee?.53:1.47
  fixed.grid(46,13,(u,v)=>{
   const a=(u*2-1)*limit,t=abs(a)/limit
   const contour=fox?46+47*t:pepper?59+78*t*t:full?60+95*t*t:broad?61+66*t*t:goatee?73-20*t:53+44*t
   const top=contour+(goatee?0:145)*t**5
   const y=3+(top-3)*v,[w,f,b]=profile(y),x=w*sin(a)
   const d=(1-v**5)*extent+2.8-(goatee?7*t**7:0)
   const ash=pepper?.14+.27*t**2:fox?.033:0
   const c=tone(beard,silver,ash*(.97+.16*cos(a*24+v))*(.96-.64*v))
   const light=.68+.37*v+.042*cos(16*a)
   return [x+sin(a)*d,y-extent*(1-v)**2*(1-.45*t)+(goatee?8*t**4:0),depth(x,y,[w,f,b])+cos(a)*d,tint(c,light)]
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
 if(i===5||i===7||i===12){
  const dark=i===5,round=i===7,frame=dark?color(0xaa7b48):round?gold:color(0x773147)
  const rx=dark?81:round?73:73,ry=dark?65:round?63:55
  const lens=(s,a)=>{
   const k=sin(a),l=cos(a)
   const x=95+Math.sign(k)*pow(abs(k),dark?.79:round?1:.85)*rx
   const y=eyeY+Math.sign(l)*pow(abs(l),dark?.835:round?1:.86)*ry+(i===12?.136:.028)*(x-95)
   return [x*s,y,226-.0026*x*x]
  }
  for(const s of [-1,1]){
   const ring=Array.from({length:33},(_,k)=>[...lens(s,k*tau/32),dark?5:round?4:6])
   jewels.sweep(frame,ring,1,7,36)
   jewels.sweep(frame,[[s*158,eyeY+28,164,6],[s*184,eyeY+26,118,6],[s*204,246,19,5],[s*201,227,-28,3]],1,6,8)
   if(dark){
    // Gently curved tinted glass with a single reflected strip of hotel lights.
    const cx=95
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
 const surface=fixed.finish(model,diffuse(.72))
 // Broaden the shallow fill across the face so that the button nose stays
 // softly lit in overhead views as well as in the software renderer.
 const {position}=surface.geometry.attributes
 const normals=surface.geometry.attributes.normal
 const normal=new T.Vector3(),fill=new T.Vector3()
 for(let k=0;k<(meridians+1)*(rings+1);k++){
  const x=position.getX(k),y=position.getY(k),z=position.getZ(k)
  if(z<98)continue
  const f=.095+.455*bell(x,y-143,63,43)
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

 const iris=[0x9b6129,0x8d4f34,0x558aa2,0x9d6339,0x4ba985,0x704539,0x5b9abc,0x925830,0x77923e,0x5b8fb5,0xa16127,0x4e8970,0x53a0c9,0x945027,0x904f95,0x519671,0x369f92][i]
 const eyeW=[58,60,55,57,62,55,57,55,61,59,63,56,62,56,59,63,61][i]
 const eyeH=[37,37,34,35,45,36,38,35,42,41,43,35,45,35,37,43,42][i]
 const browRight=[6,5,8,0,-4,3,0,-2,-3,6,-3,4,2,-5,8,-2,3][i]
 let blink=0,smile=0,surprise=0,frown=0,lookX=0,lookY=0,talk=0
 const eyeBase=u=>eyeY+(u-.5)*(dealer?6:woman?10:3)
 const eyeOuter=u=>pow(max(0,sin(PI*u)),i===1||i===14?.74:.63)
 const eyeHigh=u=>eyeBase(u)+eyeOuter(u)*((1-blink)*(eyeH+10*surprise-7*frown-5*smile)-blink*(5-13*smile))
 const eyeLow=u=>eyeBase(u)-eyeOuter(u)*((1-blink)*(eyeH*.81+9*surprise-13*smile)+blink*(5-13*smile))
 function eyeDepth(x,y,u){
  return depth(x,y)+2.8+2.1*eyeOuter(u)
 }
 function eyeUV(uv,j,s,x,y){
  const q=(woman?1:.943)*(i===1||i===14?.926:1)
  uv.setXY(j,.5+(x-s*(eyeX-3.5)-clamp(lookX,-1,1)*18)/(192*q),
    .5+(y-eyeY-5-clamp(lookY,-1,1)*13)/(144*q))
 }
 const pupils=patches(add=>{
  if(i===5)return
  for(const s of [-1,1])add(20,7,(p,c,uv,j,u,v)=>{
   if(s<0)u=1-u
   const x=s*(eyeX+(u-.5)*2*eyeW),low=eyeLow(u),y=low+(eyeHigh(u)-low)*v
   const z=eyeDepth(x,y,u)+2.9*sin(v*PI)*eyeOuter(u)
   p.setXYZ(j,x,y,z)
   const shade=(1-.19*v**4)*(.96+.19*eyeOuter(u))
   c.setXYZ(j,shade,shade,shade)
   eyeUV(uv,j,s,x,y)
  })
 },i===5?null:eyesMap(iris))
 const mouthGap=color(0x501829),shadow=tone(blush,lip,.31),tongue=color(0xe06668)
 const lowerLip=woman?tint(lip,1.24):tone(skin,lip,.76),topLip=tint(lip,.86)
 const mustache=i===2?color(0xb5a399):i===7?color(0x65504b):i===11?color(0x923d1a):eyebrow
 const lipW=[71,59,70,77,66,67,62,63,63,67,71,69,64,65,60,65,63][i]
 const gap=u=>pow(max(0,1-u*u),1.15)*(5.2+max(0,smile-.27)*43+surprise*36+talk*32)
 const width=()=>lipW+smile*17-surprise*32-talk*9
 const mouthLine=u=>94+(13+smile*12-frown*30-surprise*16)*u*u+u*(i===4||i===9?4:i===0||i===14?-5:0)
 const brow=i===2?color(0x988171):i===7?color(0x735445):eyebrow
 const features=patches(add=>{
  for(const s of [-1,1]){
   if(i!==5){
    for(const high of [0,1])add(20,1,(p,c,uv,j,u,v)=>{
     if(s<0)u=1-u
     const x=s*(eyeX+(u-.5)*2*eyeW)
     const w=high?(woman?10:6)*(.71+.39*u):3.5
     const y=(high?eyeHigh(u)+(v-.19)*(w*(.30+.7*eyeOuter(u))+blink):eyeLow(u)+(v-.88)*w*eyeOuter(u))
     const b=high?black:shadow
     p.setXYZ(j,x,y,eyeDepth(x,y,u)+1.6);c.setXYZ(j,b.r,b.g,b.b)
    })
    if(woman)add(4,1,(p,c,uv,j,u,v)=>{
     if(s<0)u=1-u
     const x=s*(eyeX+eyeW-6+17*u)
     const y=eyeBase(1)+u*9+7*(1-u)*v
     p.setXYZ(j,x,y,depth(x,y)+6);c.setXYZ(j,black.r,black.g,black.b)
    })
   }
   add(18,3,(p,c,uv,j,u,v)=>{
    if(s<0)u=1-u
    const x=s*(eyeX+(u-.485)*(i===11?136:127))
    const arch=dealer?13:woman?16:i===2?15:i===11?9:i===5?5:i===13?19:11
    const width=woman?16:i===2?32:i===3?24:i===7?18:i===11?34:i===6?18:22
    const y=eyeY+eyeH+(i===7?34:i===12?28:24)+surprise*20-frown*16*(1-u*1.6)+s*browRight*.68
      +(dealer?9:woman?3:2)*(1-u)**2+arch*sin(PI*u)-6*u**2+(v-.5)*width*pow(max(0,sin(u*PI)),.38)*(1.34-.73*u)
    p.setXYZ(j,x,y,depth(x,y)+4+5*sin(v*PI));c.setXYZ(j,brow.r,brow.g,brow.b)
   })
   if(hasBeard&&i!==13)add(20,4,(p,c,uv,j,u,v)=>{
    if(s<0)u=1-u
    const wide=i===11||i===2
    const x=s*(u*(width()+(i===11?33:i===2?28:i===5?2:8)))
    const curve=i===11?16*u**3:i===2?-8*u**5:i===7?2*u:u**3
    const size=i===11?35:i===2?31:i===3?14:i===5?9:19
    const fullness=pow(max(0,sin(PI*(u*.82+.18))),wide?.67:.87)
    const y=mouthLine(min(1,u*(wide?1.39:1.06)))+6+gap(min(1,u*1.32))*.33+
     size*(.04+v)*fullness+curve-(wide?9:6)*u**2
    const z=depth(x,y)+8+(wide?18:7)*sin(PI*v)*fullness
    const f=.69+.37*v
    p.setXYZ(j,x,y,z);c.setXYZ(j,mustache.r*f,mustache.g*f,mustache.b*f)
   })
  }
  for(let part=0;part<5;part++)add(22,part<2?2:1,(p,c,uv,j,t,v)=>{
   const u=t*2-1,bow=(1-u*u)**.74,opening=gap(u)
   const x=u*width(),y0=mouthLine(u)+opening*.34
   let y,paint,z
   if(part===0){
    y=y0+v*bow*((woman?11:6)-2*exp(-u*u*20))
    z=4+(1-v)*2+3*bow*sin(PI*v);paint=topLip
   }else if(part===1){
    y=y0-opening-(1-v)*bow*(woman?15:10)
    z=4+v*2+3*bow*sin(PI*v);paint=lowerLip
   }else if(part===2){
    y=y0-opening*(1-v)
    z=5;paint=mouthGap
   }else if(part===3){
    y=y0-(1-v)*min(opening*.52,max(0,smile-.315)*32*bow)
    z=6.2;paint=silver
   }else{
    y=y0-opening+v*max(0,opening-20)*.45*bow
    z=6;paint=tongue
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
