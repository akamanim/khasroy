// The actor lives in seat space. Positive Z points toward the low table.
// Clothing is cut to the posed body; only fingertips and head use joint pivots.
import * as T from '../poker/three/three.js'
import {studio,child,loft,cloth,tailoring} from '../poker/three/actors.js'
import {batch} from '../poker/three/batch.js'
import {face} from './faces.js'
export {child}

const {min,max,cos,sin,abs,PI,sqrt}=Math
const mix=(a,b,u)=>a+(b-a)*u
const sat=x=>min(1,max(0,x))
const smooth=(a,b,x)=>{const u=sat((x-a)/(b-a));return u*u*(3-2*u)}
const tint=(color,f)=>new T.Color(color).multiplyScalar(f).getHex()
const point=(x,y,z)=>new T.Vector3(x,y,z)
const gold=0xe5b771
// complexion, coat, lapel, shirt, braid, build, height, resting inclination
const cut={
 0: [0xc68964,0x193758,0x0e203f,0xf0dbc1,0xefc783,1,1,.072],
 2: [0xd39a78,0x344755,0x1f293c,0xede4cf,0xcddfee,.984,.99,.145],
 3: [0x8e5138,0xb77f4c,0x462a33,0x30232c,0xffda94,1.085,1.03,-.03],
 5: [0xae704d,0x772e37,0x42182d,0xffe0bd,0xffbf64,1.04,1,.029],
 6: [0xe8af8f,0x1b4d57,0x173144,0x9bc2bc,0x83d9cb,.935,.983,.147],
 7: [0xac6e49,0x583f55,0x352340,0xffedcc,0xddb582,.973,1.019,.035],
 9: [0xe6ad81,0x75422c,0x41292e,0xf7d8b4,0xf1ba72,.99,1.039,-.015],
 11:[0xe1aa88,0x10524d,0x0c313b,0xeee2ba,0xdcbf80,1.073,1.028,.117],
 13:[0xba7c57,0x363455,0x191e33,0xb5c1d5,0xd1cdf4,1.026,1.012,.088]
}

function coat(body,id,fit,tools){
 const [skin,outer,lapel,linen,thread,build]=fit
 const {mesh,orb,line}=tools
 const split=[0,3,7,11,13].includes(id)
 const formal=[2,7,13].includes(id)
 const clasp=[3,6,11].includes(id)
 const rows=[
  [-.293,.242,.187,-.026],[-.236,.268,.198,-.031],[-.124,.261,.173,-.002],
  [-.051,.253,.144,.012],[-.015,.262,.157,.011],[.008,.258,.153,.013],
  [.053,.25,.147,.014],[.114,.249,.154,.017],[.172,.257,.17,.017],
  [.211,.27,.178,.022],[.249,.279,.18,.021],[.298,.293,.183,.018],
  [.339,.305,.181,.012],[.383,.32,.165,.007],[.412,.325,.152,.006],
  [.44,.318,.141,.006],[.459,.292,.131,.005],[.475,.245,.123,.007],
  [.489,.193,.112,.012],[.503,.144,.104,.017],[.51,.107,.09,.02]
 ].map(([y,w,d,z])=>[y,w*build,d,z])
 const tone=[.54,.56,.55,.65,.83,.62,.83,.85,.94,1,1.05,1.04,1,.96,.98,1,1.08,.98,.74,.51,.41]
 const n=48, jacket=cloth(rows,n,tone)
 const {color:c,position:p}=jacket.attributes
 // Vary the warp, relief and shading at the lower back and under the arms.
 for(let i=0;i<p.count;i++){
  const j=Math.floor(i/n),u=2*PI*(i%n)/n,a=sin(u),b=cos(u)
  const zone=(b<0?.57:.2)+.48*a*a
  const d=.37*sin(6*u+j*.93)+.45*sin(8*u-j*.41)+.27*cos(14*u+j*.67)
  const crease=zone*d*(j<8?1.8:.86)
  const f=tone[j]*(.96+.18*crease+.09*cos(3*u)-.25*abs(a)**6)
  p.setXYZ(i,p.getX(i)+a*crease*.007,p.getY(i),p.getZ(i)+b*crease*.008)
  c.setXYZ(i,f*.98,f,f+.03)
 }
 jacket.computeVertexNormals()
 const base=mesh(body,jacket,outer)
 if(!formal){
  // A small woven diamond repeats symmetrically across the back and chest.
  // The mirrored UVs avoid a visible join down the back of the garment.
  const swatch=document.createElement('canvas')
  swatch.width=swatch.height=256
  const ctx=swatch.getContext('2d')
  ctx.fillStyle='#e7e5df'
  ctx.fillRect(0,0,256,256)
  ctx.lineWidth=6
  for(let row=0;row<=2;row++)for(let col=0;col<=2;col++){
   const x=128*col,y=128*row
   if((row+col)%2)continue
   for(let j=0;j<3;j++){
    const q=26+j*42
    ctx.strokeStyle=j===1?'#c8bfba':'#fff5e0'
    ctx.beginPath()
    ctx.moveTo(x,y+q)
    ctx.lineTo(x+q*.55,y+q*.58)
    ctx.lineTo(x+q*.72,y+q*.22)
    ctx.lineTo(x+q,y)
    ctx.lineTo(x,y-q)
    ctx.lineTo(x-q*.55,y-q*.58)
    ctx.lineTo(x-q*.72,y-q*.22)
    ctx.lineTo(x-q,y)
    ctx.closePath()
    ctx.stroke()
   }
  }
  ctx.strokeStyle='#6f525121'
  ctx.lineWidth=2
  for(let i=-64;i<64;i++){
   ctx.beginPath()
   ctx.moveTo(i*4,0);ctx.lineTo(i*4+256,256);ctx.stroke()
  }
  const tex=new T.CanvasTexture(swatch)
  tex.wrapS=tex.wrapT=T.RepeatWrapping
  tex.colorSpace=T.SRGBColorSpace
  tex.anisotropy=2
  tex.repeat.set(6,4)
  const uv=[]
  for(let i=0;i<p.count;i++){
   const a=(i%n)/n
   uv.push(1-2*abs(a-.5),p.getY(i)+.28)
  }
  jacket.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  base.material=base.material.clone()
  base.material.map=tex
  base.material.color.multiplyScalar(1.19)
 }

 const {trim,panel,surface}=tailoring(body,rows,tools)
 mesh(body,cloth([[.45,.104,.092,.021],[.466,.114,.096,.023],[.493,.109,.094,.024],
  [.534,.097,.089,.029],[.571,.096,.089,.037],[.622,.106,.096,.048],
  [.679,.099,.086,.051]],28,[.54,.84,.87,.84,.71,.48,.34]),skin)

 // Band collar with a rolled lip and two cloth layers.
 const roll=cloth([[.43,.161,.139,.011],[.465,.153,.132,.018],
  [.491,.139,.123,.018],[.507,.131,.111,.023],[.533,.121,.107,.026],
  [.537,.121,.107,.026],[.541,.116,.103,.026],[.537,.107,.098,.026]],36,[.6,.78,.86,.94,1,1.3,.95,.58])
 const rp=roll.attributes.position
 for(let j=0;j<rp.count;j++){
  const u=cos(PI*(j%36)/18)
  rp.setY(j,rp.getY(j)+(.017*max(0,-u)-.057*max(0,u)**5)*smooth(.441,.525,rp.getY(j)))
 }
 roll.computeVertexNormals()
 mesh(body,roll,lapel)
 const silk=clasp?.066:split?.121:.109
 const bias=clasp?.044:split?.017:.028
 const trimRows=rows.slice(1,-2).map(([y])=>{
  const a=smooth(.082,.52,y),d=mix(bias,silk,a)
  return [y,d-.012,d+(formal?.035:.045)-.009*a]
 })
 panel(linen,trimRows.map(([y,d])=>[y,-d-.011,d+.011]),.008,1,12,.22)
 trim(tint(linen,.7),[[0,.013],[0,.179],[0,.224],[0,.315],[0,.401],[0,.494]],.004,false,.019)
 for(const y of [.144,.233,.322,.411]){
  if(y<.25&&split)continue
  if(clasp) {
   for(const sign of [-1,1]){
    trim(lapel,[[0,y],[sign*.052,y],[sign*.077,y+.011],[sign*.092,y],[sign*.077,y-.011],[sign*.052,y]],.006,false,.034)
    trim(thread,[[0,y],[sign*.05,y]],.0022,false,.04)
   }
  }
  orb(body,thread,0,y,surface(0,y,clasp?.042:.021),clasp?.013:.009,.009,.007,true,8,4)
 }
 for(const s of [-1,1]){
  panel(lapel,trimRows,.016,s,7,.52)
  const inner=trimRows.map(([y,a])=>[s*(a+.007),y])
  const border=trimRows.map(([y,,b])=>[s*(b-.007),y])
  trim(thread,inner,.003,false,.026)
  trim(tint(thread,.62),border,.0027,false,.024)
  if(!formal)for(let k=-3;k<9;k++){
   const y=.011+k*.054
   const place=(dx,dy)=>[s*(mix(bias,silk,smooth(.082,.52,y+dy))+.012+dx),y+dy]
   const w=clasp?.006:.011
   trim(k%2?tint(thread,.67):thread,[place(-w,0),place(0,.019),place(w,0),place(0,-.019),place(-w,0)],.003,false,.032)
  }
  // A contrasting folded facing crossing the chest near the collar.
  if(!clasp) {
   panel(linen,[[.39,.036,.047],[.419,.022,.067],[.467,.014,.098],[.491,.039,.101],[.504,.079,.098]],.023,s,6,.4)
   trim(tint(linen,.57),[[s*.036,.392],[s*.022,.419],[s*.014,.467],[s*.039,.491],[s*.079,.504]],.003,false,.028)
  }
  if(formal){
   panel(tint(outer,1.43),[[.123,.061,.071],[.161,.091,.117],[.212,.107,.167],
    [.28,.13,.211],[.315,.139,.224],[.336,.14,.182],[.369,.137,.214],[.43,.123,.174],[.471,.113,.141]],.024,s,9,1.2)
   trim(tint(thread,.74),[[.148*s,.333],[s*.182,.336],[s*.213,.365]],.0026,false,.036)
   if(s>0){
    trim(lapel,[[.173,.207],[.197,.21],[.222,.212],[.24,.213]],.01,false,.022)
    trim(thread,[[.173,.207],[.197,.21],[.222,.212],[.24,.213]],.0026,false,.032)
   }
  }

 }
 // The embroidered yoke is visible from the player's own seat too.
 const back=(x,y,off=.008)=>{
  const j=rows.findIndex(r=>r[0]>=y)
  const a=rows[j-1],b=rows[j],f=(y-a[0])/(b[0]-a[0])
  const depth=mix(a[2],b[2],f),width=mix(a[1],b[1],f)
  return [x,y,mix(a[3],b[3],f)-depth*sqrt(max(0,1-(x/width)**2))-off]
 }
 for(const s of [-1,1]){
  const shoulder=[back(0,.338),back(.073*s,.349),back(.169*s,.379),back(.23*s,.401),back(.269*s,.416)]
  line(body,lapel,shoulder,.009)
  line(body,tint(thread,.68),shoulder.map(([x,y,z])=>[x,y,z-.005]),.003)
  const seam=[.04,.095,.159,.215,.278,.326,.365].map(y=>back(s*(.147+.011*cos(y*15)),y))
  line(body,tint(outer,.46),seam,.003)
  if(!formal)for(let k=0;k<4;k++){
   const x=.042+k*.046,y=.383+k*.011
   const angle=[[0,.021],[.016,0],[0,-.02],[-.016,0],[0,.021]]
   line(body,tint(thread,k%2?.45:.7),angle.map(([a,b])=>back(s*(x+a),y+b)),.0031,false,8)
  }
 }
 for(const r of [.032,.019])line(body,thread,[[0,r],[r*.68,0],[0,-r],[-r*.68,0],[0,r]].map(([a,b])=>back(a,.31+b)),.0032)
}

// A sleeve is woven as a single deforming tube. Its centerline is straight
// at the biceps and wrist and tangent-continuous through the elbow crease.
const profile=[
 [-.29,.027,.65],[-.236,.059,.79],[-.159,.087,.89],[-.052,.102,1.09],
 [.045,.107,1.04],[.19,.103,.96],[.32,.097,.87],[.496,.093,.81],
 [.595,.086,.78],[.675,.089,.96],[.739,.082,.58],[.802,.087,1.09],
 [.87,.083,.72],[.95,.08,.89],[1.018,.079,.97],[1.089,.083,.78],
 [1.135,.09,1.14],[1.18,.084,.78],[1.22,.086,.97],[1.33,.083,.94],
 [1.45,.075,.87],[1.57,.068,.96],[1.67,.065,.98],[1.75,.063,.73],
 [1.782,.065,1.03],[1.81,.063,.68],[1.817,.06,.65]
]
const resolution=18
function arm(root,side,id,fit,tools){
 const [skin,coat,lapel,linen,thread,size]=fit
 const upper=child(root),lower=child(root)
 const {mesh,rod,orb}=tools
 const garment=cloth(profile.map(([y,r])=>[y,r,r]),resolution,profile.map(r=>r[2]))
 const axes=[],hues=garment.attributes.color
 for(let i=0;i<hues.count;i++){
  const j=Math.floor(i/resolution),angle=2*PI*(i%resolution)/resolution
  const [u,r,t]=profile[j]
  const fold=.62*sin(3*angle+j*.48)+.38*cos(5*angle-j*.72)
  const strength=smooth(.21,.8,u)*(1-smooth(1.36,1.78,u))
  const v=(1.01+fold*.18+strength*fold*.14)*t
  hues.setXYZ(i,v,v,v+.026)
  const radius=r*(1+.042*fold+.04*strength*fold)
  axes.push([size*radius*sin(angle),size*radius*cos(angle)*1.04])
 }
 garment.attributes.position.setUsage(T.DynamicDrawUsage)
 garment.attributes.normal.setUsage(T.DynamicDrawUsage)
 const sleeve=({3:0x673e2b,7:0x705365,11:0x2d655b})[id]||coat
 const tube=mesh(upper,garment,sleeve)
 tube.frustumCulled=false
 upper.userData.deform={axes,garment}
 const cuff=cloth([[.768,.062,.061],[.791,.065,.065],[.822,.065,.063],[.86,.062,.061],
   [.881,.062,.061],[.882,.058,.056],[.897,.055,.054]],20,[.56,.95,1,.95,.83,.55,.72])
 mesh(lower,cuff,lapel)
 for(const y of [.804,.862])rod(lower,thread,[0,y,0],[0,y+.011,0],.0655,.0655,false,20)
 rod(lower,linen,[0,.881,0],[0,.906,0],.057,.055,false,18)
 rod(lower,skin,[0,.89,0],[0,1.014,0],.046,.036,false,16)
 if(side===1&&[0,2,5,11].includes(id)){
  rod(lower,0x331f21,[0,.904,0],[0,.979,0],.052,.05,false,16)
  // Fitted around the wrist. The dial faces the player.
  orb(lower,gold,0,.941,.046,.033,.077,.013,true,16)
  orb(lower,0x182739,0,.941,.052,.029,.069,.01,false,14)
  rod(lower,thread,[0,.941,.063],[.016,.929,.063],.002,.002,false,6)
  rod(lower,thread,[0,.941,.063],[0,.98,.063],.002,.002,false,6)
 }
 batch(lower)
 return handModel(root,side,id,size,skin,tools)
}
export function sleeves(upper,lower,hand,s,size,span){
 const {axes,garment}=upper.userData.deform
 const p=garment.attributes.position
 const a=point(),b=point(),c=hand.position,f=point(),g=point(),da=point(),db=point()
 const shoulder=point(),elbow=point(),wr=point(),x=point(),y=point(),z=point(),pole=point(0,0,1)
 const rot=new T.Matrix4()
 const shift=.292
 return body=>{
  a.set(s*span,.364,.012).applyMatrix4(body.matrix)
  y.subVectors(c,a)
  const d=y.length()
  y.normalize()
  x.set(s*.83,-1,-.06)
  x.addScaledVector(y,-x.dot(y)).normalize()
  const height=sqrt(max(.0019,(.36*size)**2-.25*d*d))
  b.lerpVectors(a,c,.5).addScaledVector(x,height)
  b.x=s*max(b.x*s,.327*size)
  b.y=max(.086*size,b.y)
  da.subVectors(b,a)
  db.subVectors(c,b)
  f.copy(b).addScaledVector(da,-shift)
  g.copy(b).addScaledVector(db,shift)
  // The seam follows the forearm's plane to avoid any twist at the cuff.
  z.crossVectors(da,db).normalize()
  if(z.lengthSq()<.5)z.copy(pole)
  z.multiplyScalar(s)
  let k=0
  const joint=shoulder.set(s*.049,0,0).applyQuaternion(body.quaternion)
  const jointX=joint.x,jointY=joint.y,jointZ=joint.z
  for(const [u] of profile){
   if(u<1-shift){
    wr.copy(a).addScaledVector(da,u)
    y.copy(da)
   }else if(u>1+shift){
    wr.copy(b).addScaledVector(db,u-1)
    y.copy(db)
   }else{
    const t=(u-1+shift)/(2*shift)
    shoulder.lerpVectors(f,b,t)
    elbow.lerpVectors(b,g,t)
    wr.lerpVectors(shoulder,elbow,t)
    y.subVectors(elbow,shoulder)
   }
   const socket=1-smooth(-.285,.14,u)
   wr.x-=jointX*socket;wr.y-=jointY*socket;wr.z-=jointZ*socket
   y.normalize()
   x.crossVectors(y,z).normalize()
   for(let j=0;j<resolution;j++,k++){
    const [r,v]=axes[k]
    p.setXYZ(k,wr.x+r*x.x+v*z.x,wr.y+r*x.y+v*z.y,wr.z+r*x.z+v*z.z)
   }
  }
  p.needsUpdate=true
  garment.computeVertexNormals()
  lower.position.copy(b)
  lower.scale.set(size,db.length(),size)
  lower.quaternion.setFromRotationMatrix(rot.makeBasis(x,y,z))
 }
}

function handModel(root,s,i,size,skin,{mesh,orb,line,rod}){
 const hand=child(root)
 hand.name=s<0?'Right hand':'Left hand'
 hand.scale.setScalar(size)
 const palm=child(hand),fingers=child(hand,0,0,.086),ends=child(fingers,0,0,.043)
 const index=child(hand,0,0,.086),indexEnd=child(index,0,0,.043)
 const thumb=child(hand,-s*.037,-.006,.021)
 const g=cloth([[-.042,.035,.031],[-.013,.041,.033],[.018,.054,.034],
  [.053,.063,.036],[.078,.062,.028],[.091,.058,.023],[.1,.041,.011]],
  16,[.7,.85,.95,1,.98,.94,.78])
 mesh(palm,g.rotateX(PI/2),skin)
 orb(palm,skin,-s*.032,-.006,.039,.032,.029,.039)
 line(thumb,skin,[[0,0,0],[-s*.022,-.004,.031],[-s*.042,-.02,.059],[-s*.044,-.033,.078]],.019,false,8,8)
 orb(thumb,skin,-s*.044,-.033,.078,.019,.018,.019)
 const nail=new T.Color(skin).lerp(new T.Color(0xffb592),.29).getHex()
 for(let j=0;j<4;j++){
  const x=s*(j-1.5)*.029,r=j===3?.0128:.0153
  const length=[.049,.053,.045,.033][j]
  const knuckle=j?fingers:index,tip=j?ends:indexEnd
  const segment=(joint,profile)=>{
   const geometry=loft(profile.map(([h,u,dy,w])=>[h,r*u,r*u,dy,0,x*w]),9)
   mesh(joint,geometry.rotateX(PI/2),skin)
  }
  segment(knuckle,[[-.01,1.02,.002,1],[.005,1.08,0,1],[.029,.96,0,1.04],
    [.04,.98,0,1.05],[.052,.79,.002,1.05],[.055,.3,.001,1.05]])
  segment(tip,[[-.011,.45,0,1.05],[-.005,.87,0,1.05],[.005,.94,0,1.05],
   [length*.65,.86,.002,1.06],[length,.816,.005,1.07],[length+r*.52,.65,.005,1.07],
   [length+r*.834,.26,.005,1.07]])
  orb(tip,nail,x*1.07,-.005+r*.81,length-.004,r*.61,.0017,.011,false,7,4)
  if(j===2&&s===1&&[0,2,7,11].includes(i))
   rod(fingers,gold,[x,0,.013],[x,0,.024],.0165,.0165,true,10)
 }
 for(const part of [palm,ends,fingers,index,indexEnd,thumb])batch(part)
 return hand
}

// A single continuous trouser cut follows each thigh, folded knee and shin.
// One foot tucks under the other with enough room between the two ankles.
export function seated(root){
 const fit=cut[root.userData.avatar]||cut[0]
 const size=fit[5],ink=new T.Color(fit[2]).lerp(new T.Color(0x1a2333),.73).getHex()
 const legs=child(root)
 const {mesh}=studio()
 mesh(legs,cloth([[-.341,.204,.112,-.001],[-.29,.282,.175,-.007],
  [-.202,.273,.168,.004],[-.135,.252,.133,.019]],24,[.35,.54,.73,.8]),ink)
 for(const side of [-1,1]){
  const h=side===1?.017:-.026
  // x, z, y, radius in the seating plane, vertical radius, light
  const path=[
   [.055,-.024,-.219,.136,.114,.56],[.163,-.022,-.208,.164,.127,.68],
   [.222,-.008,-.19,.152,.131,.81],[.289,.021,-.18,.138,.127,.94],
   [.343,.053,-.17,.131,.123,.92],[.391,.092,-.162,.119,.115,.97],
   [.421,.122,-.157,.115,.113,.78],[.434,.144,-.154,.113,.113,1.08],
   [.447,.169,-.151,.11,.115,.92],[.451,.196,-.15,.105,.113,.97],
   [.442,.232,-.156,.105,.113,.86],[.423,.258,-.166,.102,.109,.8],
   [.396,.275,-.169,.097,.102,.67],[.374,.286,-.175,.1,.1,.86],
   [.349,.296,-.179,.095,.096,.7],[.316,.307,-.185,.099,.096,1],
   [.274,.319,-.178,.103,.096,.84],[.21,.329,-.185,.094,.092,.92],
   [.148,.342,-.197,.083,.079,.75],[.08,.35,-.209,.076,.075,.64],
   [.029,.352,-.219,.069,.069,.53],[-.023,.348,-.231,.066,.061,.64],
   [-.05,.337,-.231,.071,.068,.72],[-.067,.329,-.226,.063,.064,.62]
  ]
  const n=20
  const pants=cloth(path.map(([,z])=>[z,.01,.01]),n,path.map(v=>v[5]))
  const p=pants.attributes.position
  for(let j=0;j<path.length;j++){
   const [x,z,y,r,ry]=path[j]
   const before=path[max(0,j-1)],after=path[min(path.length-1,j+1)]
   const dx=side*(after[0]-before[0]),dz=after[1]-before[1]
   const length=Math.hypot(dx,dz)
   for(let k=0;k<n;k++){
    const u=2*PI*k/n
    const pleat=(1+.033*sin(j*1.37+u*3)+.022*cos(u*5-j*.8))
    // Along the local tangent, the cross section keeps its vertical axis.
    const v=r*sin(u)*pleat
    p.setXYZ(j*n+k,side*x*size-dz*v/length,y+h*smooth(5,20,j)+ry*cos(u)*pleat,z+dx*v/length)
   }
  }
  pants.computeVertexNormals()
  mesh(legs,pants,ink)
  const sock=mesh(legs,cloth([[-.077,.06,.057],[-.034,.063,.059],[.023,.057,.057],
   [.107,.071,.057],[.157,.063,.043],[.174,.041,.034],[.186,.023,.022]],16,[.44,.61,.67,.81,.7,.57,.35]),0x171827)
  sock.position.set(-side*.079,-.224+h,.315)
  sock.rotation.z=side*1.69
  sock.rotation.y=-side*1.06
 }
 batch(legs)
}

const bearing={0:-.056,2:.113,3:-.108,5:-.153,6:.083,7:-.06,9:.138,11:.067,13:.041}
export function actor(avatarIndex=0){
 const i=cut[avatarIndex]?avatarIndex:0
 const fit=cut[i], [skin,,,,,size,height,incline]=fit
 const root=new T.Group()
 root.name='kort-player-'+i
 root.userData.avatar=i
 // Keep the seat slot to support the separate topchan seat attachment.
 child(root)
 const body=child(root),tools=studio()
 coat(body,i,fit,tools)
 const head=face(i,skin,false)
 body.add(head.root)
 head.root.position.set(0,.559,.046)
 head.root.scale.setScalar(.92)
 batch(body)
 arm(root,-1,i,fit,tools)
 arm(root,1,i,fit,tools)
 const shoulder=.296*size,phase=i*2.397+.63
 const tempo=.886+((i*13)%7)*.05
 const posture=point(),angle=point()
 const mood={smile:.18,frown:0,surprise:0,talk:0}
 let attentive=0,gaze=0,first=true
 function update({time=0,dt=.016,focus=false,action='idle',elapsed=0,look=0,voice=0}={}){
  const lag=first?1:1-Math.exp(-min(.1,dt)*5)
  const fast=first?1:1-Math.exp(-min(.1,dt)*11)
  first=false
  attentive=mix(attentive,focus?1:0,lag)
  gaze=mix(gaze,look,lag)
  const t=time*tempo+phase,e=elapsed*tempo
  const breath=sin(t*1.83),scan=sin(t*.74),side=(i%2?1:-1)
  const lookDown=smooth(1.6,2.2,t%9.87)*(1-smooth(3.23,4.16,t%9.87))
  const beat=smooth(0,.28,e)*(1-smooth(1.57,2.53,e))
  const bow=smooth(.14,.51,e)*(1-smooth(.78,1.19,e))
  const laugh=action==='laugh',wins=action==='win',calls=action==='salute',respect=action==='respect'
  const palm=action==='facepalm',shrug=action==='shrug',wave=action==='wave',clap=action==='clap'
  const shake=laugh?sin(elapsed*16):0
  const smile=.16+.073*sin(t*.96)+(laugh||wins?.78:wave||clap?.54:respect?.41:calls?.31:palm?-.21:0)*beat
  const talk=voice||(laugh?.62*beat*(.8+.2*shake):calls||wins?.27*beat*(.64+.36*sin(e*21)):0)
  const nod=respect?.23*bow:clap?.092*beat*sin(elapsed*16):palm?.153*beat:
   laugh?(-.187+.074*shake)*beat:wins?-.09*beat:calls||wave?-.05*bow:shrug?-.16*beat:0
  let pitch=incline+.083*attentive+.013*breath+.011*scan
  pitch+=respect?.084*bow:laugh?(-.104+.057*shake)*beat:palm?.107*beat:wins?-.075*beat:calls?.037*beat:0
  const yaw=bearing[i]+.06*gaze+.019*cos(t*.59)+(wave?.096*beat:0)
  const lean=side*.027+.017*scan+(wins?.051*side:wave?.073:palm?.075:shrug?-.109:0)*beat
  posture.set(mix(posture.x,pitch,lag),mix(posture.y,yaw,lag),mix(posture.z,lean,lag))
  body.rotation.set(posture.x,posture.y,posture.z,'YXZ')
  body.scale.y=height
  body.position.set(-.161*sin(posture.z),.16*(height*cos(posture.x)*cos(posture.z)-1)+.0035*breath+
    (shrug?.059:laugh?.018*shake:wins?.036:0)*beat,.005+.16*sin(posture.x))
  body.updateMatrix()
  const pan=.17*gaze+.085*sin(phase+t*.51)+(palm?.118*sin(e*9):shrug?.261*sin(e*5):wins?.074*side:0)*beat
  const tilt=.018*side+.032*sin(t*.59)+(shrug?.23:wave?.13:calls?.07*side:0)*bow
  const lift=.061+.073*attentive+.13*lookDown+.024*sin(t*.93)+nod
  angle.set(mix(angle.x,lift-posture.x*.86,fast),mix(angle.y,pan-posture.y*.61,lag),mix(angle.z,tilt-posture.z*.62,lag))
  head.root.rotation.set(angle.x,angle.y,angle.z,'YXZ')
  const blink=max(smooth(0,.68,1-abs((t%(3.7+.08*i))-.52)/.119),palm?.97*beat:laugh?.58*beat:0)
  mood.smile=mix(mood.smile,smile,fast)
  mood.frown=mix(mood.frown,.096*attentive+(palm?.8:shrug?.28:0)*beat,lag)
  mood.surprise=mix(mood.surprise,(wins?.35:shrug?.92:calls||wave?.31:0)*beat,fast)
  mood.talk=mix(mood.talk,talk,fast)
  head.animate({time,blink,lookX:pan*1.85+.085*sin(t*1.21),lookY:-.138-.22*lookDown-.092*attentive,...mood})
 }
 update()
 return {root,update,head:head.root,shoulder}
}
