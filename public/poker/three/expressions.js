import * as T from './three.js'
import {charts} from './pigments.js'

const {min,max,abs,sin,cos,PI,pow,exp}=Math
const sat=x=>min(1,max(0,x))
const mix=(a,b,t)=>a+(b-a)*t
const bell=(x,w)=>exp(-x*x/(w*w))
const irises=[0x744523,0x583223,0x5b7995,0x6e3d20,0x578763,0x744631,0x543721,0x79432b,0x714129,0x5386ad,0x693b23,0x7a8441,0x5c8cab,0x6e3a1d,0x703958,0x5c9996,0x488877]
const eyeSizes=[40,43,42,41,45,39,42,40,44,41,45,40,44,39,43,44,43]
const openings=[19,23,19,21,25,20,18,21,25,21,24,20,25,19,23,24,24]
const eyeTilts=[10,18,9,10,14,9,15,7,14,9,16,8,11,9,18,12,14]
const lips=[74,68,75,81,68,73,62,72,67,72,77,72,70,69,69,68,67]

// Skin rings split at the lip seam and lid margins only. Vertices at
// those seams are also the rim of the moving eye and mouth interiors.
export function portrait({i,model,woman,painted,profile,depth,eyeX,eyeY,tipY,eyesMap}){
 const [page,cell,axis,left,innerL,innerR,right,innerY,outerY,top,bottom,nx,ny,base,lx,mx,rx,my,ly,ry,chin,temple]=charts[i]
 const eyeW=eyeSizes[i],eyeH=openings[i],lipW=lips[i]
 const lipY=[102,104,107,113,102,102,99,103,105,109,97,109,96,104,95,98,99][i]
 const asym=[-5,3,1,-2,4,-4,2,3,5,6,-2,1,-3,-2,3,2,2][i]
 const tint=[1.04,1.13,1.01,.98,1.05,.85,1.14,.82,1.05,1.08,.94,1.01,1.08,.89,.98,1.1,1.045][i]
 const N=28,B=12,stride=(N+B)*2+1
 const P=[],UV=[],C=[],norm=[],idx=[],motion=[]
 const L=10,inner=5,outer=17
 const lipRow=10,eyeRow=28
 const centre=N+B
 const geom=new T.BufferGeometry()
 // Sample each half separately to preserve the artist's asymmetry.
 for(let column=-centre;column<=centre;column++){
  const k=abs(column),s=column<0?-1:1
  const t=min(1,k/N),o=s<0?left:right,h=s<0?innerL:innerR
  const ec=sat((k-inner)/(outer-inner)),u=min(1,k/L)
  const a=pow(max(0,sin(PI*ec)),.77),bow=pow(max(0,1-u*u),.69)
  const lipCorner=7*u**3+asym*u*s
  const lip=lipY+lipCorner, seam=mix(my,s<0?ly:ry,.56*u*u+.44*u**5)
  const yEye=eyeY+eyeTilts[i]*(ec-.5)
  const yDown=yEye-eyeH*.43*a*(.72+.56*ec)
  const yUp=yEye+eyeH*.57*a*(1.42-.84*ec)
  const eyeLine=mix(innerY,outerY,ec)
  const lower=mix(eyeLine,bottom+.65,pow(a,.83))
  const upper=mix(eyeLine,top-.62,pow(a,.92))
  const mouthX=k<=L?u*lipW:lipW+(k-L)*(178-lipW)/(N-L)
  const eyelidX=k<inner?(eyeX-eyeW)*k/inner:k<=outer?eyeX+eyeW*(2*ec-1):eyeX+eyeW+(190-eyeX-eyeW)*(k-outer)/(N-outer)
  const lipSample=k<=L?mix(mx,s<0?lx:rx,u):mix(s<0?lx:rx,mx+s*135,(k-L)/(N-L))
  const eyeSample=k<inner?mix(axis,h,k/inner):k<=outer?mix(h,o,ec):mix(o,axis+s*temple,(k-outer)/(N-outer))
  const topY=eyeY+41, yLow=tipY-14
  const landmarks=[
   [0,chin],[6,chin-5],[15,chin-12],[25,chin-21],[40,chin-33],
   [lip*.55,mix(seam,chin,.43)],[lip-33,seam+29],[lip-21,seam+19],
   [lip-13,seam+12],[lip-6,seam+5],[lip,seam+.7*bow],[lip,seam-.7*bow],
   [lip+5,seam-4],[lip+11,seam-10],[lip+18,seam-17],[mix(lip,yLow,.7),mix(seam,base,.7)],
   [yLow,base],[tipY-6,ny+9],[tipY,ny],[tipY+9,ny-8],[tipY+19,ny-17],
   ...[.33,.45,.56,.68,.78,.87,.945].map(f=>[mix(tipY,yDown,f),mix(ny,lower,f)]),
   [yDown,lower],[yUp,upper],
   ...[.12,.26,.45,.64,.82].map(f=>[mix(yUp,topY,f),mix(upper,top-32,f)]),
   [topY,top-32],[topY+11,top-42],[topY+22,top-51],[topY+35,top-61],
   [topY+50,top-78],[topY+68,top-92],[topY+90,38],[408,35],[425,35],[444,35],[458,35],[469,35],[480,35],[490,35],[496,35],[500,35]
  ]
  for(let j=0;j<landmarks.length;j++){
   let [y,v]=landmarks[j]
   const [w,f,b]=profile(y),front=k<=N
   const side=sat((k-18)/10)
   const bl=sat((y-lip-8)/(tipY-lip-8)),be=sat((y-tipY-4)/(eyeY-tipY-25))
   const lipX=mouthX/178,ex=eyelidX/190
   const proportion=mix(mix(lipX,t,bl),ex,be)
   const arc=mix(proportion,1-(1-t)**1.6,side**2*.86)
   const x=front?s*w*arc:s*w*cos(PI*.5*(k-N)/B)
   const z=front?depth(x,y,[w,f,b]):(f+b-(f-b)*sin(PI*.5*(k-N)/B))*.5
   const ax=abs(x),noseZone=bell(x,41)
   const cheek=bell(ax-110,59)*bell(y-198,55)
   const orbital=bell(ax-eyeX,60)*bell(y-eyeY,24)
   // The upper and lower lip roll into one another at rest.
   const volume=bow*(j===9||j===12?5:j===10||j===11?3:j===8||j===13?3.2:0)
   const p=(j*stride+column+centre),n=p*3
   P[n]=x;P[n+1]=y;P[n+2]=z+(front?volume+4.8*orbital:0)
   const tipSample=nx+s*mix(0,temple-4,t)
   let q=mix(mix(lipSample,tipSample,bl),eyeSample,be)
   const chinEase=sat((lip-20-y)/(lip-12))
   q=mix(q,mx+s*ax*(woman?.72:.75),chinEase)
   const roll=sat((abs(q-axis)-103)/45)
   const edge=min(temple-3,temple-6-18*sat((106-v)/60))
   const maxU=woman?mix(edge-6,24,sat((v-(chin-137))/129)**1.17):
      mix(edge-2,36,sat((v-(chin-110))/105)**1.3)
   const nape=sat((k-26)/5)
   const px=axis+s*mix(min(maxU,abs(q-axis)),105,nape)
   const py=mix(min(chin-5,max(37,v)),207,nape)
   UV[p*2]=((cell%2)*400+px)/800
   UV[p*2+1]=1-(Math.floor(cell/2)*400+py)/(page===4?400:800)
   let shade=tint*(.98+.04*cheek-.13*roll-.14*side-.075*sat((y-349)/42))
   if(!front)shade*=mix(1,.81,nape)
   const warm=sat((149-y)/35)*.04
   C[n]=shade;C[n+1]=shade*(1.006-warm);C[n+2]=shade*(1.016-warm)
   // Smooth analytic normals keep the seams stable during blinks and speech.
   const dx=min(w*.015,.8),dy=.65
   let sx=front?(depth(min(w,x+dx),y,[w,f,b])-depth(max(-w,x-dx),y,[w,f,b]))/(2*dx):0
   let sy=front&&y>1&&y<499?(depth(x,y+dy)-depth(x,y-dy))/(2*dy):0
   const soften=.53+.26*bell(y-166,50)*noseZone
   const normal=front?new T.Vector3(mix(-sx,x*.0033,soften),mix(-sy,(y-140)*.0016,soften),1).normalize():
     new T.Vector3(x/w,(y-235)/240,-sin(PI*.5*(k-N)/B)).normalize()
   if(front&&k>=N-3)normal.lerp(new T.Vector3(s,(y-235)/240,0).normalize(),sat((k+3-N)/3))
   normal.toArray(norm,n)
   if(column<centre&&j<landmarks.length-1&&j!==eyeRow&&j!==lipRow)idx.push(p,p+1,p+stride,p+stride,p+1,p+1+stride)
   if(!front||k>=N-1||y>380||y<1)continue
   const mouth=sat(1-abs(y-lip)/(j<=lipRow?96:45))*sat((19-k)/7)
   const corner=bell(k-L,6.5)*bell(y-lip,42)
   const upperHalf=j>eyeRow
   const lid=upperHalf?sat((topY-y)/(topY-yUp)):sat((y-eyeY+57)/(yDown-eyeY+57))
   const brow=bell(ax-eyeX,85)*bell(y-eyeY-42,22)
   const splitLid=j===eyeRow||j===eyeRow+1
   const weight=splitLid?1:lid
   motion.push({n,x,y,z:P[n+2],mouth,corner,upper:j>lipRow,bow,s,
    brow:splitLid?0:brow,cheek:splitLid?0:cheek,
    lid:weight*a,blink:weight*(yDown+(yUp-yDown)*.27-(upperHalf?yUp:yDown)),high:upperHalf,
    tension:weight*(upperHalf?4:-3)*a,orbital})
  }
 }

 function geometry(g,attr,tri){
  for(const [key,ary,size] of attr)g.setAttribute(key,new T.Float32BufferAttribute(ary,size))
  g.setIndex(tri)
 }
 geometry(geom,[['position',P,3],['uv',UV,2],['color',C,3],['normal',norm,3]],idx)
 const mat=new T.MeshStandardMaterial({map:painted,vertexColors:true,roughness:.87,metalness:0})
 const face=new T.Mesh(geom,mat)
 face.name='Facial planes'
 model.add(face)
 const pos=geom.attributes.position.setUsage(T.DynamicDrawUsage)
 function trim(title,spans,steps,map){
  const g=new T.BufferGeometry(),tri=[],bindings=[]
  let count=0
  for(const [start,end,row] of spans){
   const span=end-start+1
   for(let b=0;b<=steps;b++)for(let a=0;a<span;a++){
    const id=count++,lo=centre+start+a+stride*row
    bindings.push({id,lo,hi:lo+stride,t:b/steps,u:a/(span-1),s:start<0?-1:1})
    if(a+1<span&&b<steps)tri.push(id,id+1,id+span,id+span,id+1,id+span+1)
   }
  }
  const attrs=[['position',new Float32Array(count*3),3],['color',new Float32Array(count*3),3],['normal',new Float32Array(count*3),3]]
  if(map)attrs.push(['uv',new Float32Array(count*2),2])
  geometry(g,attrs,tri)
  const surface=new T.Mesh(g,new T.MeshStandardMaterial({vertexColors:true,map:map||null,roughness:map?.62:.9}))
  surface.name=title;surface.frustumCulled=false;model.add(surface)
  for(const v of Object.values(g.attributes))v.setUsage(T.DynamicDrawUsage)
  return {bindings,...g.attributes}
 }
 const eyes=trim('Corneas',[[-outer,-inner,eyeRow],[inner,outer,eyeRow]],5,eyesMap(irises[i]))
 const mouth=trim('Oral cavity',[[-L,L,lipRow]],10)
 const pupil=woman?.45:.407
 let previous='',direction=''
 function animate({blink=0,smile=0,surprise=0,frown=0,talk=0,lookX=0,lookY=0}={}){
  const quant=x=>Math.round(sat(x)*50)/50
  const b=quant(blink),s=quant(smile),p=quant(surprise),f=quant(frown),t=quant(talk)
  const h=1-b,xdir=Math.round(min(1,max(-1,lookX))*32),ydir=Math.round(min(1,max(-1,lookY))*32)
  const next=[b,s,p,f,t].join(','),gaze=xdir+','+ydir
  if(next===previous&&gaze===direction)return
  const update=next!==previous
  previous=next;direction=gaze
  const open=min(36,23*p+max(0,s-.28)*26+20*t)
  const grin=s*8.5-f*13-p*4
  if(update){
   for(const v of motion){
    const {n,x,y,z,upper,mouth:m,corner,high,lid,blink,brow,cheek,s:side,bow}=v
    const dilation=(p*1.26-f*.34)*h
    const pull=side*(s*10-p*11-t*4)*corner
    const gap=open*m*bow
    const squint=s*(high?-2.1:4.8)*h*lid
    const corrugation=brow*(p*16-f*(12-abs(x)*.11)+s*(2+side*1.9))
    pos.array[n]=x+pull-side*brow*f*3.8
    pos.array[n+1]=y+(upper?.27:-.73)*gap+grin*corner+blink*b+v.tension*dilation+corrugation+squint+s*cheek*4
    pos.array[n+2]=z+corner*(p*4-s*3)+v.orbital*b*1.5+cheek*s*3.5
   }
   pos.needsUpdate=true
  }
  for(const {id,lo,hi,u,t:v,s:side} of eyes.bindings){
   const x=mix(pos.getX(lo),pos.getX(hi),v)
   const y=mix(pos.getY(lo),pos.getY(hi),v)
   const z=mix(pos.getZ(lo),pos.getZ(hi),v)
   const fall=max(0,sin(PI*u)),bulge=4.2*sin(PI*v)*fall*h
   if(update){
    eyes.position.setXYZ(id,x,y,z+bulge)
    const shadow=(.26+.65*fall**.56)*(.64-.55*v**3+.115*sin(v*PI))
    eyes.color.setXYZ(id,shadow,shadow*.981,shadow*.97)
    eyes.normal.setXYZ(id,(x-side*eyeX)*.008+x*.002,(v-.4)*.39,1)
   }
   const cx=pos.getX(centre+side*(inner+outer)/2+stride*eyeRow)
   const gx=x-side*(abs(cx)-1.3)-xdir*.355
   eyes.uv.setXY(id,.5+gx/(192*pupil),.5+(y-eyeY-2.8-ydir*.18)/(144*pupil))
  }
  eyes.uv.needsUpdate=true
  if(!update)return
  for(const {id,lo,hi,u,t:v} of mouth.bindings){
   const x=mix(pos.getX(lo),pos.getX(hi),v)
   const y=mix(pos.getY(lo),pos.getY(hi),v)
   const z=mix(pos.getZ(lo),pos.getZ(hi),v)
   const inlay=sin(PI*v)*sin(PI*u)
   const across=abs(2*u-1)
   const shine=(.08+.86*(1-across**2))*(.52+.45*sin(PI*v))*(1-.36*v**6)
   const enamel=sat((s-.28)*4+t*1.1)*sat((open-1)*.28)*sat((v-.36-across**2*.26)*16)*sat((.9-across)*4)*shine*.73*(.96-.065*cos(u*PI*14))
   const tongue=.19*sin(PI*v)*sat(1-v*3)*sat((open-10)/17)*shine
   mouth.position.setXYZ(id,x,y,z-2*inlay)
   mouth.color.setXYZ(id,.05+enamel+tongue,.006+enamel*.93+tongue*.17,.011+enamel*.86+tongue*.26)
   mouth.normal.setXYZ(id,x*.005,-.05,1)
  }
  for(const obj of [mouth,eyes]){
   obj.position.needsUpdate=true;obj.color.needsUpdate=true;obj.normal.needsUpdate=true
  }
 }
 animate()
 return animate
}
