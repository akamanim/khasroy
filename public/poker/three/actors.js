import * as T from './three.js'
import {face} from './faces.js'
import {batch} from './batch.js'

// Local coordinates are relative to the cushion's centre, at felt height.
// Positive z points toward the pot. All poses use the same landmarks.
const skin=[0xc68964,0xe5ab87,0xd39a78,0x8e5138,0xf0ad86,0xae704d,0xe8af8f,0xac6e49]
const neutral=[0x292a33,0x942847,0x293653,0xf2d9b8,0x096454,0x711b33,0x202630,0x463338]
const colors=[null,0x127566,0x23599d,0x754ca2,0xbe2f4c,0xf4e3c9]
const gold=0xe7b865, steel=0xb8c8d8, white=0xf5ede1, ink=0x171923
const X=new T.Vector3(1,0,0), Y=new T.Vector3(0,1,0)
const {sin,cos,PI,abs,max,min,sqrt}=Math
const mix=(a,b,t)=>a+(b-a)*t
const sat=t=>min(1,max(0,t))
const smooth=(a,b,t)=>{const u=sat((t-a)/(b-a));return u*u*(3-2*u)}
const pulse=(t,on,peak,hold,end)=>smooth(on,peak,t)*(1-smooth(hold,end,t))
const tint=(color,f)=>new T.Color(color).multiplyScalar(f).getHex()
const point=(x=0,y=0,z=0)=>new T.Vector3(x,y,z)
const child=(parent,x=0,y=0,z=0)=>{
 const g=new T.Group()
 g.position.set(x,y,z)
 parent.add(g)
 return g
}
function shape(positions,indices){
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 g.setIndex(indices)
 g.computeVertexNormals()
 return g
}
// Sculpted horizontal cross-sections, with a continuous normal at the seam.
// [height, half width, half depth, forward, arch depth, horizontal offset]
function loft(rows,n=16){
 const pos=[],ix=[]
 for(let i=0;i<rows.length;i++){
  const [y,rx,rz,z=0,arc=0,x=0]=rows[i]
  for(let k=0;k<n;k++){
   const a=2*PI*k/n,u=sin(a)
   pos.push(x+rx*u,y,z+rz*cos(a)+arc*u*u)
   if(i){
    const p=(i-1)*n+k,q=(i-1)*n+(k+1)%n
    ix.push(p,q,p+n,q,q+n,p+n)
   }
  }
 }
 const end=(rows.length-1)*n
 for(let k=1;k<n-1;k++)ix.push(0,k+1,k,end,end+k,end+k+1)
 return shape(pos,ix)
}

function studio(){
 const mats=new Map()
 const mesh=(group,geometry,color,metal=false)=>{
  const key=color+(metal?0x1000000:0)
  if(!mats.has(key))mats.set(key,new T.MeshStandardMaterial({color,roughness:metal?.32:.66,metalness:metal?.55:0}))
  const m=new T.Mesh(geometry,mats.get(key))
  group.add(m)
  return m
 }
 const orb=(g,c,x,y,z,w,h,d,metal=false,n=10,m=6)=>{
  const o=mesh(g,new T.SphereGeometry(1,n,m),c,metal)
  o.scale.set(w,h,d)
  o.position.set(x,y,z)
  return o
 }
 const line=(g,c,pts,r=.003,metal=false,seg=0,sides=4)=>{
  const path=pts.length===2?new T.LineCurve3(point(...pts[0]),point(...pts[1])):new T.CatmullRomCurve3(pts.map(p=>point(...p)))
  return mesh(g,new T.TubeGeometry(path,seg||pts.length+2,r,sides,false),c,metal)
 }
 const rod=(g,c,start,end,r0,r1=r0,metal=false,n=10)=>{
  const a=point(...start),b=point(...end)
  const geom=new T.CylinderGeometry(r1,r0,a.distanceTo(b),n)
  const o=mesh(g,geom,c,metal)
  o.position.lerpVectors(a,b,.5)
  o.quaternion.setFromUnitVectors(Y,b.sub(a).normalize())
  return o
 }
 return {mesh,orb,line,rod}
}

function seat(g,index,{mesh,orb,line,rod}){
 const navy=0x171c2b, velvet=0x28334b, edge=0x594129
 // Curved leather club chair. Low enough to see the shoulders in reverse view.
 const back=[[-.27,.402,.07,-.264,.142],[-.15,.443,.081,-.28,.14],
 [.13,.453,.085,-.308,.132],[.326,.441,.079,-.328,.125],
 [.428,.392,.073,-.341,.099],[.502,.299,.061,-.348,.071],
 [.543,.165,.048,-.35,.025],[.554,.035,.028,-.35,0]]
 mesh(g,loft(back,22),navy)
 mesh(g,loft(back.slice(0,-1).map(([y,w,d,z,b])=>[y,w*.944,d*.74,z+.048,b]),18),velvet)
 // Brass welt with dark edging. Channel stitching continues around the outside.
 for(const side of [-1,1]){
  for(const s of [-1,1]){
   const outline=back.map(([y,w,d,z,b])=>[s*w*.93,y,z+b*.86+side*d*.41])
   line(g,edge,outline,.012,false,11)
   line(g,gold,outline.map(([x,y,z])=>[x,y,z+.009*side]),.006,true,11)
  }
  for(const u of [-.70,-.47,-.235,0,.235,.47,.70]){
   const points=back.slice(1,-1).map(([y,w,d,z,b])=>[
    u*w,y,z+b*u*u+(side>0?.046+.75*d*sqrt(1-u*u):-.993*d*sqrt(1-u*u))
   ])
   line(g,side>0?navy:0x394154,points,.004,false,6,3)
  }
 }
 // Art Deco lozenge set in the rear leather.
 for(const s of [-1,1]){
  line(g,gold,[[0,.457,-.414],[s*.068,.38,-.411],[s*.118,.291,-.407],[s*.064,.206,-.402],[0,.135,-.395]],.006,true,7)
  line(g,gold,[[s*.045,.288,-.411],[s*.045,.343,-.414]],.012,true,1,5)
 }
 rod(g,gold,[0,.253,-.413],[0,.377,-.413],.014,.014,true,6)
 mesh(g,loft([[-.426,.32,.294,.02],[-.398,.418,.35,.02],[-.333,.416,.351,.02],[-.304,.368,.32,.02],[-.289,.24,.22,.02]],16),velvet)
 // Bell-shaped ebony base. Aged brass only catches the light at the edges.
 const bronze=0xa27240
 const turn=(rows,c,metal=false,n=18)=>mesh(g,loft(rows.map(([y,r])=>[y,r,r]),n),c,metal)
 turn([[-.896,.312],[-.885,.35],[-.857,.348],[-.844,.332],[-.83,.301],
       [-.804,.174],[-.785,.112],[-.737,.083],[-.514,.072],[-.461,.117],[-.402,.244]],0x171a24,true,22)
 turn([[-.864,.35],[-.854,.35],[-.849,.346]],bronze,true,22)
 turn([[-.79,.13],[-.772,.107],[-.753,.099],[-.746,.091]],bronze)
 turn([[-.509,.082],[-.493,.095]],bronze)
 mesh(g,loft([[-.425,.336,.306,.02],[-.41,.403,.343,.02],[-.395,.412,.346,.02]],20),navy)
 mesh(g,loft([[-.407,.409,.345,.02],[-.397,.421,.353,.02]],20),bronze,true)
 for(const s of [-1,1]){
  line(g,edge,[[s*.41,-.14,-.17],[s*.408,-.083,.076],[s*.408,-.116,.26],[s*.36,-.34,.21]],.026,false,7,6)
  orb(g,navy,s*.406,-.074,.067,.058,.043,.237)
  line(g,gold,[[s*.454,-.092,-.067],[s*.46,-.091,.08],[s*.454,-.092,.205]],.006,true,4)
 }
}
function legs(g,index,suit,{rod,orb}){
 const side=[1,1,-1,-1,-1,-1,1,1][index]
 const pants=[1,3,4,6,7].includes(index)?ink:tint(suit,.65)
 const spread=[.186,.069,.112,.237,.067,.216,.198,.094][index]
 for(const s of [-1,1]){
  const knee=s*spread+([1,4,7].includes(index)?side*.136:0)
  const foot=knee+(s===side?.068:-.082)
  const end=s===side?.626:.471
  rod(g,pants,[s*.129,-.222,.039],[knee,-.192,.498],.132,.089)
  orb(g,pants,knee,-.193,.493,.097,.094,.101)
  rod(g,pants,[knee,-.195,.486],[foot,-.756,end],.089,.067)
  orb(g,0x201d24,foot,-.81,end+.053,.081,.072,.162)
  orb(g,0x100e16,foot,-.866,end+.061,.083,.026,.166)
  rod(g,0x372c2f,[foot,-.807,end],[foot,-.742,end],.063,.057)
 }
}

function suitModel(g,i,suit,width,femme,tools){
 const {mesh,orb,line,rod}=tools,skinHex=skin[i]
 const accents=i===6?steel:gold
 const lapel=i===5&&suit===neutral[5]?0x2a1e28:tint(suit,suit===colors[5]||suit===neutral[3]?.82:1.38)
 const inner=[0x15161f,0x261f35,white,ink,0xffe7c5,0x161420,ink,white][i]
 const formal=[2,3,5,7].includes(i)
 const section=[
 [-.255,.225,.115,.025],[-.16,.278,.158,.018],[-.035,femme?.222:.26,.156,.016],
 [.098,femme?.212:.26,.168,.017],[.214,femme?.256:.304,femme?.211:.2,.025],
 [.305,femme?.273:.337,femme?.202:.19,.021],[.37,femme?.29:.352,.168,.012],
 [.403,femme?.297:.348,.147,.009],[.431,femme?.276:.307,.127,.005],
 [.452,.218,.114,.002],[.466,.155,.106,.005]
 ].map(([y,w,r,z])=>[y,w*width,r,z])
 mesh(g,loft(section,28),suit)
 const surface=(x,y,extra=0)=>{
  const j=section.findIndex(row=>row[0]>=y)
  const a=section[max(0,j-1)],b=section[j<0?section.length-1:j]
  const q=sat((y-a[0])/(b[0]-a[0]||1))
  return mix(a[3],b[3],q)+mix(a[2],b[2],q)*sqrt(max(0,1-(x/mix(a[1],b[1],q))**2))+extra
 }
 const trim=(c,pts,r=.004,gold=false,extra=.015)=>{
  const p=pts.map(([x,y,z])=>[x,y,z??surface(x,y,extra)])
  return line(g,c,p,r,gold,p.length*2)
 }
 // Inset panels are draped onto the torso cross-sections. Notched revers,
 // shirt fronts, pocket welts and tie blades have independent seams.
 const panel=(c,rows,depth=.008,s=1,cols=6)=>{
  const pos=[],ix=[]
  for(let j=0;j<rows.length;j++){
   const [y,a,b,r=depth]=rows[j]
   for(let k=0;k<=cols;k++){
    const x=mix(s>0?a:-b,s>0?b:-a,k/cols)
    pos.push(x,y,surface(x,y,r))
    if(j&&k){
     const p=j*(cols+1)+k
     ix.push(p-cols-2,p-cols-1,p,p-cols-2,p,p-1)
    }
   }
  }
  mesh(g,shape(pos,ix),c)
 }
 const neck=femme?.092:[3,5].includes(i)?.126:.108
 mesh(g,loft([[.403,neck*1.17,.092,.011],[.452,neck*1.07,.102,.014],[.489,neck,.101,.023],[.538,neck*.96,.099,.029],[.642,neck*1.11,.099,.057]],18),skinHex)
 panel(inner,[[.012,-.005,.005],[.1,-.048,.048],[.214,-.078,.078],[.305,-.11,.11],[.37,-.127,.127],[.403,-.134,.134],[.431,-.131,.131],[.452,-.119,.119],[.466,-.09,.09]],.011)
 if(femme){
  const u=i===1?.326:.367
  panel(skinHex,[[u,-.036,.036],[u+.021,-.099,.099],[.403,-.115,.115],[.431,-.118,.118],[.452,-.112,.112],[.466,-.092,.092]],.014)
  trim(gold,[[-.095,u+.026],[-.056,u+.007],[0,u],[.056,u+.007],[.095,u+.026]],.003,true,.017)
 }else if(!formal){
  mesh(g,loft([[.42,.138,.117,.023],[.456,.134,.121,.017],[.488,neck+.015,.118,.018],[.497,neck+.012,.113,.02]],22),inner)
 }else{
  // A folded shirt collar, split at the placket. Its high back is nested
  // inside the lapels, leaving the open throat of the shirt unobstructed.
  const pos=[],ix=[],gap=(i===2||i===3)?.49:.21
  for(const [j,y] of [.431,.47,.498].entries()){
   const w=neck+[.04,.025,.013][j],d=[.128,.124,.109][j]
   for(let k=0;k<=20;k++){
    const a=mix(gap,2*PI-gap,k/20),p=j*21+k
    pos.push(w*sin(a),y-.013*max(0,cos(a)),.021+d*cos(a))
    if(j&&k)ix.push(p-22,p-21,p,p-22,p,p-1)
   }
  }
  mesh(g,shape(pos,ix),inner)
 }
 const seamColor=tint(lapel,1.27)
 const lapelSize=i===6?.253:femme?.178:.222
 for(const s of [-1,1]){
  if(i===2){
   for(const xx of [.145,.18,.215,.25]){
    // A flat seam follows each section rather than cutting through the chest.
    const stripe=section.slice(2,9).map(([y])=>[y,xx-.00165,xx+.00165])
    panel(tint(suit,1.89),stripe,.004,s,1)
   }
  }
  panel(lapel,[[-.031,.006,.008],[.098,.025,.093],[.214,.068,.165],[.305,.103,lapelSize],[.359,.117,lapelSize+.004],[.368,.119,lapelSize-.058],[.393,.126,lapelSize-.01],[.431,.116,.177],[.452,.112,.142],[.466,.105,.118]],.017,s)
  trim(seamColor,[[.014*s,.01],[.093*s,.098],[.165*s,.214],[lapelSize*s,.305],[s*(lapelSize+.004),.359]],.0028,false,.018)
  if(formal){
   const open=i===2||i===3
   panel(inner,[[.317,.108,.111],[.368,.081,.124],[.403,.064,.124,.032],
     [.429,open?.052:.037,.12,.036],[.457,open?.055:.033,.12,.034],
     [.478,open?.06:.032,.108,.029],[.486,.078,.102,.023]],.027,s)
   trim(tint(inner,.57),[[.108*s,.32],[.081*s,.368],[.065*s,.403,.18],[s*(open?.052:.037),.429,.166]],.0028,false,.029)
  }
  if(i===6){
   trim(steel,[[s*.012,-.064],[s*.042,.098],[s*.081,.214],[s*.117,.305],[s*.131,.39]],.004,true,.024)
   for(const [x,y] of [[.207,.329],[.148,.409]]){
    orb(g,steel,s*x,y,surface(s*x,y,.022),.011,.011,.009,true,7,4)
   }
  }
  if(i===5){
   for(const y of [.063,-.02,-.105]){
    const x=.09*s
    orb(g,gold,x,y,surface(x,y,.016),.015,.015,.009,true,7,4)
   }
  }
 }
 if(i!==5)for(const y of [.013,-.072]){
  orb(g,i===6?steel:tint(lapel,.52),0,y,surface(0,y,.02),.015,.015,.009,i===6,8,4)
 }
 if(i===0||i===4){
  const y=i===0?.205:.294,chain=i===0?gold:accents
  trim(chain,[[-.104,.401],[-.079,.35],[-.047,y+.032],[0,y],[.047,y+.032],[.079,.35],[.104,.401]],.004,true,.028)
  if(i===4)orb(g,chain,0,.276,surface(0,.276,.027),.017,.025,.011,true)
 }
 if(i===7){
  panel(0x583452,[[.017,-.009,.009],[.098,-.043,.043],[.214,-.043,.043],[.305,-.026,.026],[.37,-.024,.024],[.414,-.017,.017]],.026)
  panel(0x522842,[[.379,-.021,.021],[.427,-.041,.041],[.449,-.036,.036]],.044)
  trim(gold,[[-.036,.254],[.039,.257]],.006,true,.038)
 }else if(i===2||i===3){
  panel(tint(skinHex,.81),[[i===2?.361:.326,-.002,.002],[.402,-.035,.035],[.43,-.055,.055],
    [.462,-.061,.061,.023],[.484,-.064,.064,.01],[.50,-.065,.065,.002]],.024)
  panel(tint(inner,.68),[[.113,-.011,-.007],[.214,-.011,-.007],[.305,-.011,-.007],[i===2?.353:.322,-.011,-.007]],.014,1,1)
  for(const y of [.172,.245,.315]){
   orb(g,tint(inner,.54),0,y,surface(0,y,.013),.007,.007,.004,false,7,4)
  }
 }else if(i===5){
  for(const s of [-1,1])orb(g,0x332735,s*.053,.398,surface(.053,.398,.044),.064,.041,.032).rotation.z=s*.17
  orb(g,0x231a27,0,.397,surface(0,.397,.067),.031,.03,.021)
 }
 if([2,3,5,7].includes(i)){
  panel(i===3?0x323141:white,[[.204,.169,.253],[.221,.171,.245],[.249,.193,.205]],.017)
  panel(i===3?0x57526b:0xcac7c2,[[.21,.197,.258],[.248,.236,.242]],.018)
  trim(tint(lapel,.64),[[.162,.204],[.218,.207],[.263,.213]],.009,false,.017)
 }
 if([1,4,7].includes(i)){
  const x=.147,y=.317,z=surface(x,y,.024)
  orb(g,accents,x,y,z,.018,.025,.012,true,8,5)
  orb(g,i===4?0x60edbf:0xe9d2a2,x,y,z+.01,.01,.016,.008,false,7,4)
 }
}

// The palm and thumb follow a three-axis wrist. The two groups of phalanges
// share pivots, so fingertips can close into the palm without a skinning pass.
function glove(root,s,i,bodyScale,{mesh,orb,line,rod}){
 const hand=child(root)
 const c=skin[i]
 hand.scale.setScalar(bodyScale)
 const palm=child(hand),prox=child(hand,0,0,.093),tips=child(prox,0,0,.048)
 const profile=loft([[-.037,.038,.031],[-.006,.05,.038],[.051,.066,.035],[.091,.065,.03],[.114,.048,.014]],10)
 profile.rotateX(PI/2)
 mesh(palm,profile,c)
 line(palm,c,[[-s*.035,.002,.025],[-s*.065,-.002,.056],[-s*.086,-.019,.092],[-s*.089,-.026,.112]],.020,false,5,7)
 orb(palm,c,-s*.089,-.026,.112,.02,.02,.02,false,7,4)
 for(let k=0;k<4;k++){
  const x=s*(k-1.5)*.029, w=k===3?.013:.016, z=[.05,.059,.05,.031][k]
  const to=x*1.06
  rod(prox,c,[x,0,-.002],[to,0,.052],w,w*.935,false,7)
  orb(prox,c,to,0,.047,w*.92,w*.95,w,false,7,4)
  rod(tips,c,[to,0,-.002],[to*1.04,-.007,z],w*.935,w*.78,false,7)
  orb(tips,c,to*1.04,-.007,z,w*.8,w*.8,w*.9,false,7,4)
  if(k===2&&s===1&&[0,1,3,5,7].includes(i))rod(prox,gold,[x,0,.016],[x,0,.027],.0178,.0178,true,8)
 }
 batch(palm);batch(prox);batch(tips)
 return {hand,prox,tips}
}

function arm(root,s,i,suit,size,shoulderX,t){
 const {mesh,orb,rod}=t
 const upper=child(root),lower=child(root)
 const {hand,prox,tips}=glove(root,s,i,size,t)
 const whiteCuff=[2,7].includes(i)
 mesh(upper,loft([[-.091,.021,.021],[-.078,.052,.049],[-.057,.086,.081],[-.018,.11,.106],[.062,.109,.113],[.193,.092,.096],[.303,.087,.084],[.371,.083,.08],[.423,.053,.049],[.442,.014,.014]],14),suit)
 mesh(lower,loft([[-.065,.023,.022],[-.039,.068,.061],[.019,.087,.087],[.082,.087,.083],[.208,.078,.075],[.291,.071,.068],[.313,.072,.068]],12),suit)
 const cuff=whiteCuff?white:i===3?ink:tint(suit,.63)
 rod(lower,cuff,[0,.305,0],[0,.341,0],.067,.064,false,12)
 rod(lower,skin[i],[0,.323,0],[0,.392,0],.049,.044,false,10)
 if(s===1&&[0,2,3,6,7].includes(i)){
  const col=i===6?steel:gold
  rod(lower,i===6?ink:col,[0,.336,0],[0,.369,0],.057,.054,i!==6)
  rod(lower,col,[0,.353,.045],[0,.353,.066],.034,.034,true,12)
  rod(lower,ink,[0,.353,.066],[0,.353,.07],.027,.027,false,12)
  rod(lower,gold,[0,.353,.071],[.012,.365,.071],.0025,.0025,true,5)
  rod(lower,gold,[0,.353,.071],[-.016,.358,.071],.0025,.0025,true,5)
 }else if([1,4].includes(i)){
  for(const y of [.336,.352,.368])rod(lower,gold,[0,y,0],[0,y+.008,0],.053,.053,true,10)
 }else{
  orb(lower,gold,-s*.037,.325,.051,.009,.009,.008,true,7,5)
 }
 batch(upper);batch(lower)
 const shoulder=point(),elbow=point(),direction=point(),bend=point()
 const dir=point(),right=point(),up=point(),orient=new T.Matrix4()
 function aim(target,from,to){
  dir.subVectors(to,from)
  const len=dir.length()
  dir.normalize()
  right.crossVectors(dir,abs(dir.y)>.99?X:Y).normalize()
  up.crossVectors(right,dir)
  target.position.copy(from)
  target.scale.set(size,len/.38,size)
  target.quaternion.setFromRotationMatrix(orient.makeBasis(right,dir,up))
 }
 const pose=[]
 return (body,goal,rate)=>{
  for(let k=0;k<7;k++)pose[k]=mix(pose[k]??goal[k],goal[k],rate)
  const [x,y,z,inward,lift,roll,curl]=pose
  hand.position.set(s*x,y,z)
  hand.rotation.set(-lift,-s*inward,-s*roll,'YXZ')
  prox.rotation.x=curl*1.32
  tips.rotation.x=curl*1.85
  // Analytic elbow solve on the plane of the sleeve. A soft pole at table
  // height keeps both elbows out of the jacket and clear of the rail.
  shoulder.set(s*shoulderX,.365,.016).applyMatrix4(body.matrix)
  direction.subVectors(hand.position,shoulder)
  const distance=direction.length()
  direction.normalize()
  bend.set(s*(.55+.3*(1-size)),-1,.20).addScaledVector(direction,-bend.dot(direction)).normalize()
  const armLength=.393*size
  const radius=sqrt(max(.0025,armLength*armLength-.25*distance*distance))
  elbow.lerpVectors(shoulder,hand.position,.5).addScaledVector(bend,radius)
  elbow.x=s*max(elbow.x*s,.318*size)
  elbow.y=max(elbow.y,mix(.078,.099,smooth(.124,.313,elbow.z))*size)
  aim(upper,shoulder,elbow);aim(lower,elbow,hand.position)
 }
}

// Each person has a resting spine pitch, turn and tilt, a different shoulder
// span, a dominant hand, tempo, and two sets of hand landmarks. Wrist yaw and
// roll are relative to the body's midline and mirrored on the opposite side.
const style=[
 // posture                      right wrist                       left wrist
 [[.076,-.096,-.044,1,1,-1],    [.22,.067,.561,.45,.00,.12,.11], [.214,.067,.526,.52,.03,.06,.15]],
 [[-.042,.138,.059,.991,.98,1], [.172,.07,.501,1.1,.056,.05,.18],[.113,.489,.275,.68,.9,1.35,.6]],
 [[.13,.022,.001,1.01,1.02,-1],[.128,.076,.531,1.14,.08,.12,.24],[.16,.145,.541,1.22,-.15,.122,.24]],
 [[-.116,-.16,-.077,1.07,1.04,1],[.427,.083,.348,.43,.1,.23,.34],[.196,.082,.56,.36,.03,.2,.16]],
 [[.054,.209,.086,.974,.984,-1],[.2,.07,.495,.954,.049,.12,.14],[.267,.099,.507,.128,.15,.62,.65]],
 [[-.073,-.113,.023,1.05,1.018,1],[.355,.086,.53,.74,.016,.22,.32],[.363,.082,.539,.64,.012,.25,.22]],
 [[.202,-.179,-.086,.947,.978,-1],[.143,.19,.472,.88,.59,1.16,.74],[.193,.072,.56,.16,.041,.17,.14]],
 [[.051,.012,-.034,.956,1.02,1],[.134,.284,.421,1.18,.842,1.28,.06],[.134,.284,.421,1.18,.842,1.28,.06]]
]
const tempo=[1.02,.92,.84,1.06,.975,.91,1.17,.87]

export function actor(avatarIndex=0,colorIndex=0){
 const i=avatarIndex&7,femme=i===1||i===4
 const suit=colors[colorIndex]||neutral[i]
 const trait=style[i]
 const [slope,angle,lean,width,height,dominant]=trait[0]
 const size=width*(femme?.87:1)
 const phase=i*2.397+.63
 const root=new T.Group(),base=child(root),body=child(root)
 root.name='player-'+i
 const t=studio()
 seat(base,i,t);legs(base,i,suit,t);batch(base)
 suitModel(body,i,suit,width,femme,t);batch(body)
 const head=face(i,skin[i])
 body.add(head.root)
 head.root.position.set(0,.551,.055)
 const span=(femme?.263:.307)*width
 const right=arm(root,-1,i,suit,size,span,t), left=arm(root,1,i,suit,size,span,t)
 const turn=point()
 const spine=point()
 const previous={smile:0,frown:0,surprise:0,talk:0}
 let listening=0,dropped=0,gaze=0,first=true
 function update({time=0,dt=.016,focus=false,folded=false,action='idle',elapsed=0,look=0}={}){
  const rate=first?1:1-Math.exp(-min(.1,max(.001,dt))*13)
  const lag=first?1:1-Math.exp(-min(.1,max(.001,dt))*5)
  first=false
  listening=mix(listening,focus?1:0,lag)
  dropped=mix(dropped,folded?1:0,lag)
  gaze=mix(gaze,Math.max(-1,Math.min(1,look)),lag)
  const t=time*tempo[i]+phase, e=elapsed*tempo[i]
  const breath=sin(t*1.92)
  const wave=sin(t*.84)
  const beat=sin(e*10.4)
  const event=pulse(e,0,.31,1.7,2.65)
  const flourish=event*(.5+.5*beat)
  const scan=sin(phase+t*.49)*.078+gaze*.235
  const still=(1-dropped)*.85
  const inspect=pulse((time*tempo[i]+i*3.9)%13,2.1,2.61,3.54,4.27)
  let pitch=slope+.069*listening-.082*dropped+.01*breath+.011*wave
  let yaw=angle+.11*gaze+.018*sin(t*.61)
  let roll=lean+.009*cos(t*.77)
  let nod=-.118+.12*listening+.145*inspect+.043*dropped+.026*sin(t*1.23)
  let pan=scan,tilt=-.35*lean+.045*sin(t*.72)
  let blink=0,smile=[.08,.04,.12,.16,.09,.04,.04,.047][i],surprise=0,frown=.14*listening,talk=0
  const a=trait[1].slice(),b=trait[2].slice()
  const pose=(hand,weight,x,y,z,turn=0,lift=0,spin=0,grip=.08)=>{
   const q=[x,y,z,turn,lift,spin,grip]
   for(let k=0;k<7;k++)hand[k]=mix(hand[k],q[k],weight)
  }
  const lead=dominant>0?b:a,other=dominant>0?a:b
  for(const h of [a,b]){
   const side=h===a?-1:1
   const high=h[1]>.17
   if(high){
    h[1]+=.006*breath
    h[2]+=.012*wave
    h[0]+=side*(.014*sin(t*.72)+.046*lean)
   }
   h[6]+=.029*sin(2.4*t+.63*side)+.031*listening
   h[3]+=.026*cos(.904*t+side)
   pose(h,dropped,.3,.071,.421,.56,.04,.28,.39)
   if(listening>0)pose(h,listening*.21,.181,.082,.591,.371,.066,.23,.25)
  }
  if(i===0||i===5||i===4){
   const beat=still*pulse((t+phase)%8.3,3.7,4.54,5.2,6.16)
   pose(lead,beat,.214,.102,.57,.328,.17,.21,.4+.18*cos(8*t))
  }
  if(action==='check'){
   const tap=pulse(e,.04,.24,1,1.39)
   const dip=(.5-.5*cos(e*14))*tap
   nod+=.13*pulse(e,.25,.51,.59,.87)
   pitch+=.036*tap
   pose(lead,tap,.237,.071+.068*dip,.588,.32,-.155-.15*dip,.11,.058)
  }else if(action==='bet'||action==='fold'){
   const reach=pulse(e,0,.42,.68,1.41)
   const release=smooth(.32,.67,e)
   const toss=action==='fold'
   pitch+=.097*reach
   roll-=dominant*.06*reach
   nod+=.119*reach
   pan-=.075*dominant*reach
   frown+=toss?.34*reach:0
   pose(lead,reach,.23-release*(toss?.151:.042),.119+.016*release,.551+.169*release,.16+release*(toss?.71:.14),-.101+.12*release,.114+.64*release,(1-release)*.38+.051)
   pose(other,reach*.6,.31,.072,.451,.22,.042,.24,.22)
  }else if(action==='clap'||(action==='win'&&i===1)){
   const clap=.5-.5*cos(12.5*e)
   const applause=pulse(e,0,.43,2.01,2.68)
   for(const h of [a,b])pose(h,applause,.061+.143*clap,.343+.034*beat,.483,.145,.81,1.54,.03)
   pitch-=.073*event
   smile+=.74*event
   nod+=.07*flourish
  }else if(action==='win'||action==='fire'){
   const rise=pulse(e,0,.36,1.98,2.83)
   const jump=pulse(e,.18,.39,.53,.95)
   const cheers=action==='fire'
   const calm=!cheers&&(i===2||i===7||i===5)
   smile+=rise*(calm?.63:.96)
   surprise+=jump*.47
   pitch-=.142*rise
   tilt+=dominant*rise*.12
   nod-=.097*jump-.078*flourish
   pan+=.107*dominant*flourish
   if(calm){
    if(i===2)pose(lead,rise,.223,.382+.058*beat,.444,.21,.99,1.48,.19)
    if(i===5){
     pan-=.172*rise
     pose(lead,rise,.237,.624,.198,.88,.984,1.31,.32)
    }
    if(i===7){
     pitch+=.185*rise
     pose(lead,rise,.148,.323,.347,1.35,.235,2.476,.11)
     pose(other,rise,.207,.096,.518,.25,.129,.18,.31)
    }
    nod+=.137*flourish
   }else{
    roll+=dominant*.083*rise
    const punch=.632+.225*jump+.09*beat
    const high=cheers||i===3||i===6
    pose(lead,rise,.404,punch,.287,.44,1.37,1.5,.97)
    if(high)pose(other,rise,.444,.653-.086*beat,.278,.53,1.27,1.5,.98)
    else pose(other,rise,.293,.222,.457,.43,.417,1.79,.74)
   }
  }else if(action==='lose'||action==='angry'){
   const angry=action==='angry'
   const calm=action==='lose'&&(i===2||i===4||i===5||i===7)
   frown+=event*(calm?.58:.93)
   smile*=1-event
   nod+=event*(calm?.19:.31)
   pan+=event*sin(e*6.83)*.204
   pitch+=event*(i===3||i===0?-.068:.126)
   blink=event*.6
   if(angry){
    const drop=pulse(e,.48,.77,.87,1.02)
    pose(lead,event,.263,.124+.21*drop,.484,.52,.192,.64,.99)
   }else if(!calm){
    pose(lead,event,.192,.389,.414,1.02,1.24,1.83,.58)
   }
   pose(other,event,.379,.072,.444,.53,.154,.25,.58)
  }else if(action==='talk'){
   const word=.2+.8*abs(sin(e*13.1)*sin(e*8.65))
   talk=word*event
   nod+=event*.057*beat
   tilt+=dominant*.12*event
   pose(lead,event,.268+.07*beat,.227+.047*beat,.468,.453,.274,2.289,.15)
  }else if(action==='laugh'){
   pitch-=.146*event
   smile+=event
   blink+=.51*event
   talk+=.46*flourish
   nod-=.093*event+.112*flourish
   roll+=.086*dominant*event
   pose(lead,event,.164,.283+.028*beat,.337,1.24,.59,2.64,.19)
  }else if(action==='cool'){
   pan-=dominant*.183*event
   nod-=.098*event
   tilt+=dominant*.127*event
   smile+=.49*event
   pitch-=.122*event
   pose(lead,event,.261,.558,.303,.684,1.109,1.481,.286)
  }else if(action==='think'){
   pitch+=.055*event
   nod+=.143*event
   frown+=.483*event
   tilt-=dominant*.098*event
   pose(lead,event,.104,.431,.407,1.083,.811,1.406,.781)
  }else if(action==='wow'){
   pitch-=.185*event
   surprise+=.985*event
   talk=.63*event
   nod-=.059*event
   for(const hand of [a,b])pose(hand,event,.411,.455+.038*beat,.37,.03,1.275,2.642,.03)
  }else if(action==='respect'){
   smile+=.47*event
   const bow=pulse(e,.21,.654,.92,1.64)
   pitch+=.126*bow
   nod+=.176*bow
   pose(lead,event,.16,.327,.354,1.37,.205,2.472,.115)
  }
  const aim=action==='idle'?lag:rate
  spine.set(mix(spine.x,pitch,aim),mix(spine.y,yaw,aim),mix(spine.z,roll,aim))
  body.rotation.set(spine.x,spine.y,spine.z,'YXZ')
  body.scale.y=height
  // Rotate about a point near the hips and preserve the seat contact.
  body.position.set(-.162*sin(spine.z),.162*(height*cos(spine.x)*cos(spine.z)-1)+.0041*breath,.015+.162*sin(spine.x))
  body.updateMatrix()
  turn.set(mix(turn.x,nod-spine.x*.86,aim),mix(turn.y,pan-spine.y*.456,aim),mix(turn.z,tilt-spine.z*.47,aim))
  head.root.rotation.set(turn.x,turn.y,turn.z,'YXZ')
  right(body,a,rate);left(body,b,rate)
  const period=3.72+.12*i
  const close=1-abs(((t*1.016)%period)-.44)/.139
  previous.smile=mix(previous.smile,sat(smile),rate)
  previous.surprise=mix(previous.surprise,sat(surprise),rate)
  previous.frown=mix(previous.frown,sat(frown),rate)
  previous.talk=mix(previous.talk,sat(talk),rate)
  head.animate({time,blink:sat(max(blink,smooth(0,.58,close))),lookX:sat(.5+scan+.082*sin(t*1.2))*2-1,lookY:-.165-.231*inspect-.123*listening,...previous})
 }
 update()
 return {root,update}
}

