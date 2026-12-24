import * as T from './three.js'
import {face} from './faces.js'
import {batch} from './batch.js'
import {dress} from './skins.js'
import {grasp} from './chip-motion.js'

// Local coordinates are relative to the cushion's centre, at felt height.
// Positive z points toward the pot. All poses use the same landmarks.
const skin=[0xc68964,0xe5ab87,0xd39a78,0x8e5138,0xf0ad86,0xae704d,0xe8af8f,0xac6e49,
 0xd99e77,0xe6ad81,0x8b4e39,0xe1aa88,0xffc59d,0xba7c57,0xc68c6a,0xe5a481]
const neutral=[0x171f38,0x921635,0x243451,0xe6c89f,0x12453f,0x641834,0x142f43,0x402539,
 0x045750,0x623a36,0xb25a21,0x0c4847,0xeacebb,0x241f2e,0x4b2e78,0x861031]
const colors=[null,0x06836b,0x225fae,0x7846ae,0xc62950,0xf6dfc6]
const gold=0xffbd50,steel=0xbedaff,white=0xf6eee5,ink=0x191830
const accent=[gold,0xffc873,0xaccfff,0xe12448,0x5ce6bc,0xe6a952,steel,0xefa94b,
 0x24dcc9,0x55b3ca,0xffcf67,0xee7650,0xc63662,0x67c8d3,0xdec4ff,0xff6267]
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

// Art-directed shadows at the seams and cuffs are baked into the model.
// They survive the single-material batch and the low-power renderer.
function cloth(rows,n,tones){
 const g=loft(rows,n),rgb=[]
 for(let i=0;i<rows.length;i++){
  for(let j=0;j<n;j++){
   const t=tones[i]
   rgb.push(t,t,t+.05*(1-t))
  }
 }
 g.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 return g
}

// Paint a broken edge light into the existing yarn surface. Both the normal
// and the highlight follow the sleeve when the player's arm turns.
function twill(rows,n,tones,cuff=false){
 const g=cloth(rows,n,tones),{position:p,color:c}=g.attributes
 for(let i=0;i<p.count;i++){
  const j=Math.floor(i/n),a=2*PI*(i%n)/n
  const bias=sin(3*a+j*.64),rib=cos(7*a-j*.31),lift=max(0,rib)**5
  const v=tones[j]*(.89+.14*bias+.42*lift-.084*cos(5*a+j*.84))
  c.setXYZ(i,v*.985,v,v*(1+.16*lift)+.035)
  if(cuff&&j>1&&j<rows.length-2){
   const fold=.0045*cos(a*2+j*.88)*sin(PI*j/(rows.length-1))
   p.setXYZ(i,p.getX(i)+fold*sin(a),p.getY(i)+.006*sin(a+j*.55),p.getZ(i)+fold*cos(a))
  }
 }
 if(cuff)g.computeVertexNormals()
 return g
}

function studio(){
 const mats=new Map()
 const mesh=(group,geometry,color,metal=false)=>{
  const vertexColors=!!geometry.attributes.color
  const key=color+(metal?0x1000000:0)+(vertexColors?0x2000000:0)
  if(!mats.has(key))mats.set(key,new T.MeshStandardMaterial({color,vertexColors,roughness:metal?.31:.73,metalness:metal?.46:0}))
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

function seat(g,index,{mesh,orb,line,rod},rise=0){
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
 const turn=(rows,c,metal=false,n=18)=>mesh(g,loft(rows.map(([y,r])=>[y<-.6?y-rise:y,r,r]),n),c,metal)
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
function legs(g,index,suit,{rod,orb},rise=0){
 const side=[1,1,-1,-1,-1,-1,1,1,-1,1,-1,1,-1,-1,1,1][index]
 const pants=[1,3,4,6,7,9,10,12,14].includes(index)?ink:tint(suit,.65)
 const spread=[.186,.069,.112,.237,.067,.216,.198,.094,.085,.127,.094,.221,.074,.206,.126,.093][index]
 for(const s of [-1,1]){
  const knee=s*spread+([1,4,7,8,10,12,15].includes(index)?side*.136:0)
  const foot=knee+(s===side?.068:-.082)
  const end=s===side?.626:.471
  rod(g,pants,[s*.129,-.222,.039],[knee,-.192-rise*.5,.498],.132,.089)
  orb(g,pants,knee,-.193-rise*.5,.493,.097,.094,.101)
  rod(g,pants,[knee,-.195-rise*.5,.486],[foot,-.756-rise,end],.089,.067)
  orb(g,0x201d24,foot,-.81-rise,end+.053,.081,.072,.162)
  orb(g,0x100e16,foot,-.866-rise,end+.061,.083,.026,.166)
  rod(g,0x372c2f,[foot,-.807-rise,end],[foot,-.742-rise,end],.063,.057)
 }
}

function tailoring(g,section,{mesh,line}){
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
 const panel=(c,rows,depth=.008,s=1,cols=6,roll=0)=>{
  const pos=[],ix=[],tones=[]
  for(let j=0;j<rows.length;j++){
   const [y,a,b,r=depth]=rows[j]
   for(let k=0;k<=cols;k++){
    const f=k/cols,x=mix(s>0?a:-b,s>0?b:-a,f)
    const arc=sin(f*PI),edge=max(0,1-abs(f-.28-.06*sin(j*.91))*5)
    const light=roll*(.4*arc+.62*edge-.41+.078*sin(j*1.8+f*5))
    const t=max(.24,1+light)
    pos.push(x,y,surface(x,y,r+roll*(.008*arc+.003*edge)))
    tones.push(t,t,t+.12*roll*edge)
    if(j&&k){
     const p=j*(cols+1)+k
     ix.push(p-cols-2,p-cols-1,p,p-cols-2,p,p-1)
    }
   }
  }
  const face=shape(pos,ix)
  if(roll)face.setAttribute('color',new T.Float32BufferAttribute(tones,3))
  mesh(g,face,c)
 }
 return {surface,trim,panel}
}

// The open neckline blends the chest into the curved neck. Follow the two
// different radii here rather than closing the fabric with a horizontal cap.
function neckline(g,skinHex,rows,mesh,surface,neck){
 const xyz=[],indices=[],rgb=[]
 const start=rows.length
 const openShirt=neck>.1
 const rings=openShirt?
  [[.463,neck*1.13,.034,.141,.81],[.479,neck*1.1,.035,.129,.84],
   [.503,neck*1.06,.034,.117,.86],[.527,neck,.032,.109,.84],
   [.553,neck*.962,.03,.103,.72],[.608,neck,.038,.104,.43],
   [.651,neck*.86,.05,.097,.58]]:
  [[.463,.135,.032,.123,.94],[.479,.116,.035,.109,.92],
  [.499,neck*1.01,.028,.106,.89],[.517,neck*.951,.029,.102,.88],
  [.553,neck*.936,.03,.096,.72],[.608,neck*.99,.038,.104,.43],
  [.656,neck*.965,.05,.099,.58]]
 for(const [j,[y,w,depth,curve,shade=1]] of rows.concat(rings).entries()){
  const at=xyz.length/3,sections=j<start?16:32
  for(let k=0;k<=sections;k++){
   const t=(k-8)*PI/16,u=sin(t),x=w*u
   const front=!openShirt&&j<start+2&&cos(t)>0?cos(t)**.22:cos(t)
   const z=curve?depth+curve*front:surface(x,y,depth)
   const v=shade*(1-.085*u*u+.052*sin(4*u+j*.22))
   rgb.push(v,v,v);xyz.push(x,y,z)
   const n=at+k
   if(j&&k&&(k<=16||j>start)){
    const prev=n-(j>start?33:17)
    indices.push(prev-1,prev,n,prev-1,n,n-1)
   }
  }
 }
 const piece=shape(xyz,indices)
 piece.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 mesh(g,piece,skinHex)
}

// Bias-cut satin. The strips trace the same underlying body sections as the
// neckline, with a narrow lip and individually shaded folds below the bust.
function eveningDress(g,suit,skinHex,{mesh,orb},{surface,trim,panel}){
 const deep=tint(suit,.41),mint=tint(suit,1.96)
 const front=[[.285,.018,.009],[.310,.091,.009],[.37,.139,.009],[.405,.157,.009],
  [.442,.159,.009],[.463,.133],[.479,.114],[.49,.103]]
 neckline(g,skinHex,front.slice(0,5),mesh,surface,.093)
 for(const side of [-1,1]){
  const edge=[[0,.282],...front.map(([y,x])=>[side*x,y]),[side*.089,.5,.039]]
  trim(deep,edge,.008,false,.012)
  trim(mint,edge,.004,false,.019)
  trim(0xc99248,edge.slice(2),.002,true,.022)
  // Roll the silk over the shoulder and taper towards the waist.
  panel(tint(suit,.76),[[.104,.055,.06],[.18,.067,.114],[.214,.063,.142],
   [.269,.036,.171],[.31,.084,.193],[.37,.135,.231],[.405,.152,.249],
   [.442,.154,.231],[.463,.131,.179],[.479,.113,.146],
   [.49,.099,.119],[.498,.093,.097]],.013,side,9,1.2)
 }
 for(let fold=0;fold<5;fold++){
  const positions=[],indices=[],colors=[]
  for(let j=0;j<=16;j++){
   const u=j/16,x=.398*u-.199,tip=sin(PI*u)
   const h=.193+.102*u*u-.034*fold+.011*fold*u
   for(let k=0;k<4;k++){
    const y=h+.036*tip*k/3,z=surface(x,y,.031*tip**.29+.014*tip*sin(k*PI/3))
    const v=[.29,.86,1.46,.47][k]+.18*sin(u*10-1.56*fold)
    positions.push(x,y,z);colors.push(.86*v,v,v+.04)
    const base=4*j+k
    if(j&&k)indices.push(base-5,base-1,base,base-5,base,base-4)
   }
  }
  const foldMesh=shape(positions,indices)
  foldMesh.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  mesh(g,foldMesh,suit)
 }
 const chain=[[-.084,.508,.052],[-.101,.48,.126],[-.096,.423],[-.079,.396],[-.046,.369],[0,.35],
  [.046,.369],[.079,.396],[.096,.423],[.101,.48,.126],[.084,.508,.052]]
 trim(0xe1a35a,chain,.0031,true,.027)
 const z=surface(0,.332,.036)
 const drop=mesh(g,new T.OctahedronGeometry(1),gold,true)
 drop.scale.set(.023,.033,.014);drop.position.set(0,.33,z)
 const emerald=mesh(g,new T.OctahedronGeometry(1),0x078776)
 emerald.scale.set(.017,.027,.01);emerald.position.set(0,.33,z+.008)
 orb(g,0xbbfff2,-.004,.336,z+.016,.003,.005,.003)
 for(const s of [-1,1]){
  const side=s*.204
  const brooch=mesh(g,new T.OctahedronGeometry(1),gold,true)
  brooch.scale.set(.013,.025,.008);brooch.position.set(side,.407,surface(side,.407,.041))
  brooch.rotation.z=-s*.356
  orb(g,0x28bfae,side,.407,brooch.position.z+.007,.007,.012,.005)
 }
}

function suitModel(g,i,suit,width,femme,tools){
 const {mesh,orb,line}=tools,skinHex=skin[i],jewel=accent[i]
 const accents=[6,9,12,14].includes(i)?steel:gold
 const formal=[2,3,5,7,9,11].includes(i)
 const shawl=[1,4,10,12,15].includes(i)
 const biker=[6,13,14].includes(i)
 const pale=suit===colors[5]||suit===neutral[3]||suit===neutral[12]
 const lapel=suit===neutral[i]?[0x233051,0x7c0b2b,0x17243f,0x4a192b,0x003c33,0x200e22,0x0b1827,0x2a1730,
  0x00362c,0x362024,0x272445,0x093939,0x301932,0x18192b,0x231738,0x5f0c25][i]:tint(suit,pale?.73:shawl?.53:1.42)
 const inner=[0x0b0d1a,0x7c0d2c,white,ink,0x072421,0xf1dace,0x1c2639,white,0x0f1f35,
  0xfadcbf,0x191b34,white,0xffefdf,0x19132c,0x171528,0x380f29][i]
 const broad=[0,3,5,11,13].includes(i)
 const waist=femme?.226:broad?.304:.279
 const chest=femme?.296:broad?.379:.356
 // A set-in sleeve begins below the sloping shoulder line. Carry the back
 // and front continuously across the socket, up to the base of the neck.
 const section=[
  [-.25,femme?.225:.263,.119,.024],[-.16,femme?.274:.305,.16,.02],[-.035,waist+.018,.159,.016],
  [.06,waist,.164,.018],[.12,waist+.009,.174,.02],
  [.214,chest-.033,femme?.216:.211,.026],
  [.269,chest-.016,femme?.218:.214,.026],
  [.31,chest,femme?.206:.206,.02],[.37,chest+.025,femme?.183:.19,.013],
  [.405,chest+.035,femme?.164:.173,.009],[.442,chest+.021,femme?.138:.154,.006],
  [.463,chest-(femme?.023:.012),femme?.121:.14,.004],
  [.479,chest-(femme?.098:.064),femme?.102:.127,.008],
  [femme?.493:.503,femme?.132:.213,femme?.091:.113,.011],
  [femme?.503:.531,femme?.094:.144,femme?.076:.091,.013]
 ].map(([y,w,r,z])=>[y,w*width,r,z])
 mesh(g,twill(section,36,[.58,.69,.67,.8,.96,1.03,1.12,1.05,.95,1.01,1.06,1.13,1.05,.89,.61]),suit)
 const {surface,trim,panel}=tailoring(g,section,tools)
 const neck=femme?.093:broad?.128:.119
 const openShirt=[0,2,3].includes(i)
 if(openShirt)neckline(g,skinHex,[[i===3?.389:.425,.005,.025,0,.65],
    [.442,.035,.025,0,.74]],mesh,surface,neck)
 else if(!femme||i===1)mesh(g,cloth([[.399,neck*1.25,.095,.011],[.448,neck*1.15,.116,.016],
    [.478,neck*(femme?1.23:1.17),femme?.105:.109,.024],
    [.491,neck*1.12,.108,.026],
    [.511,neck*1.04,.108,.029],[.553,neck*.962,.103,.03],[.608,neck,.104,.038],
    [.651,neck*.86,.097,.05]],24,[.86,.83,.88,.91,.92,.72,.43,.58]),skinHex)
 if(i===8)return eveningDress(g,suit,skinHex,tools,{surface,trim,panel})
 // Shirts curve around the sternum instead of a flat V on top of the jacket.
 panel(inner,[[.012,-.007,.007],[.088,-.051,.051],[.165,-.081,.081],[.214,-.094,.094],
  [.269,-.113,.113],[.31,-.12,.12],[.37,-.135,.135],[.405,-.141,.141],
  [.442,-.136,.136]].concat(femme?[[.463,-.121,.121],[.479,-.103,.103]]:
   [[.463,-.141,.141],[.479,-.136,.136],[.503,-.131,.131],[.529,-.126,.126]]),.011,1,12,.44)
 if(femme&&i!==1){
  const u=i===14?.321:.35
  neckline(g,skinHex,[[u,.016,.02],[u+.013,.071,.02],[u+.034,.11,.02],[.405,.117,.02],
   [.442,.122,.02]],mesh,surface,neck)
  trim(tint(inner,.66),[[-.106,u+.025],[-.068,u+.008],[0,u-.004],[.068,u+.008],[.106,u+.025]],.009,false,.018)
  trim(accents,[[-.103,u+.029],[-.068,u+.012],[0,u],[.068,u+.012],[.103,u+.029]],.0036,true,.026)
 }else if(!femme&&!formal&&i!==0){
  mesh(g,cloth([[.404,.153,.135,.024],[.438,.169,.155,.019],[.464,.171,.149,.019],
   [.49,neck+.049,.14,.018],[.52,neck+.031,.13,.018],[.535,neck+.018,.124,.021],
   [.542,neck+.019,.121,.021],[.545,neck+.008,.117,.023],[.541,neck-.003,.11,.026]],30,
   [.67,1,.94,.84,1,.73,1.1,.88,.54]),inner)
 }else if(!femme){
  // A continuous, rolled shirt collar rises behind the neck. A dropped
  // front edge leaves room for the chin even when the player looks down.
  const edge=i===0?0x20263e:inner
  const layers=[[.432,.042,.151,.98],[.465,.032,.147,.83],[.504,.023,.132,1.05],
   [.536,.014,.121,1.14],[.547,.01,.118,1.05],[.549,.002,.109,.77],[.54,-.011,.098,.49]]
  const collar=cloth(layers.map(([y,r,d])=>[y,neck+r,d,.024]),36,layers.map(v=>v[3]))
  const p=collar.attributes.position
  for(let k=0;k<p.count;k++){
   const front=cos(k%36*PI/18),drop=(openShirt?.086:.042)*max(0,front)**4
   p.setY(k,p.getY(k)+(.016*max(0,-front)-drop)*smooth(.446,.536,p.getY(k)))
  }
  collar.computeVertexNormals()
  mesh(g,collar,edge)
 }
 const lapelSize=biker?.224:femme?.194:broad?.265:.244
 for(const s of [-1,1]){
  if(i===2||i===11||i===9){
   for(const xx of [.146,.185,.224,.263]){
    const stripe=section.slice(3,10).map(([y,w])=>[y,min(xx,w-.008)-.0018,min(xx,w-.008)+.0018])
    panel(tint(suit,i===2?3.1:2.15),stripe,.006,s,1)
   }
  }
  // Three distinct jacket cuts: continuous satin roll, peaked evening
  // lapel, and a wide folded leather collar with visible hardware.
  const shape=shawl?
   [[-.02,.002,.007],[.068,.025,.096],[.134,.05,.142],[.214,.076,.177],[.269,.094,.192],
    [.31,.108,.197],[.37,.119,.193],[.405,.122,.181],[.442,.12,.158],[.463,.111,.133],[.479,.098,.116]]:
   [[-.02,.002,.007],[.068,.025,.092],[.135,.05,.132],[.214,.076,.183],[.269,.094,lapelSize*.847],
    [.31,.108,lapelSize*.936],[.359,.129,lapelSize+.007],[.369,.133,lapelSize+.008],
    [.383,.135,lapelSize-.033],[.401,.136,lapelSize-.008],[.413,.135,lapelSize-.01],
    [.442,.129,lapelSize-.045],[.463,.121,.19],[.479,.118,.174],
    [femme?.492:.501,.113,femme?.123:.155]]
  if(i===1)continue
  panel(lapel,shape,.019,s,10,1.36)
  const outer=shape.slice(0,shawl?10:7).map(([y,,x])=>[x*s,y])
  trim(tint(lapel,.4),outer,.0053,false,.017)
  trim(tint(lapel,1.6),outer,.0026,false,.021)
  const innerEdge=shape.slice(1).map(([y,x])=>[x*s,y])
  trim(tint(lapel,.44),innerEdge,.005,false,.021)
  if(shawl||i===5)trim(pale?0xc69364:accents,innerEdge,.0023,true,.025)
  // Keep the gorge seam on the rolled surface, below the shoulder.
  if(!shawl&&!biker){
   trim(tint(lapel,1.74),[[s*.16,.367],[s*(lapelSize-.064),.376],[s*(lapelSize-.033),.383]],.0028,false,.033)
   trim(tint(lapel,.5),[[s*(lapelSize-.032),.385],[s*(lapelSize-.018),.396],[s*(lapelSize-.008),.401]],.004,false,.025)
  }
  if(i===0){
   // Folded shirt points and a gold silk thread along the lapel roll.
   panel(0x171e31,[[.355,.117,.122],[.367,.1,.13],[.405,.063,.149],
    [.442,.041,.158],[.463,.033,.164],[.479,.041,.163],[.503,.066,.154],
    [.517,.079,.148],[.53,.105,.131]],.038,s,10,.94)
   trim(0x36415a,[[s*.119,.356],[s*.102,.371],[s*.064,.405],[s*.042,.442],[s*.034,.463],[s*.041,.479],[s*.066,.503]],.0027,false,.044)
   trim(0x0c1223,[[s*.089,.227],[s*.109,.303],[s*.13,.356],[s*.151,.409],[s*.165,.452],[s*.16,.48]],.005,false,.039)
   trim(0xedb858,[[s*.112,.301],[s*.119,.326],[s*.13,.357],[s*.148,.405],[s*.157,.434],[s*.164,.461]],.0032,true,.048)
  }else if(formal){
   const open=i===2||i===3
   panel(inner,[[.331,.1,.105],[.37,.076,.135],[.405,.054,.146],
    [.437,open?.048:.035,.148],[.463,open?.043:.034,.151],[.479,.045,.151],
    [.504,.066,.145],[.527,.103,.129]],.036,s,7,.63)
   trim(tint(inner,.59),[[s*.1,.331],[s*.076,.37],[s*.054,.405],[s*(open?.048:.035),.437],[s*(open?.043:.034),.463],[s*.045,.479],[s*.066,.504]],.003,false,.041)
  }
  if(biker){
   trim(steel,[[s*.012,-.053],[s*.043,.091],[s*.083,.214],[s*.116,.306],[s*.13,.388]],.005,true,.028)
   for(const [x,y] of [[.206,.329],[.151,.403]])
    orb(g,steel,s*x,y,surface(s*x,y,.035),.013,.013,.009,true,9,6)
   panel(lapel,[[.41,.185,.29],[.422,.194,.283],[.439,.217,.258]],.008,s)
   orb(g,steel,s*.223,.425,surface(.223,.425,.014),.012,.01,.008,true,8,5)
  }
  if([5,11].includes(i))for(const y of [.077,-.014,-.105]){
   const x=.088*s
   orb(g,tint(lapel,.4),x,y-.006,surface(x,y,.025),.02,.02,.01)
   orb(g,gold,x,y,surface(x,y,.033),.017,.017,.012,true)
  }
 }
 if(i!==5)for(const y of [.013,-.072])
  orb(g,i===6?steel:tint(lapel,.52),0,y,surface(0,y,.026),.017,.017,.011,i===6)
 if([4,10,13,15].includes(i)){
  const y=femme?.276:.201
  const chain=d=>trim(accents,[[-.113,.477,.086],[-.105,.43],[-.094,.37],[-.07,d+.05],[-.031,d+.01],[0,d],
   [.031,d+.01],[.07,d+.05],[.094,.37],[.105,.43],[.113,.477,.086]],.0046,true,.032)
  chain(y)
  if(i===13)chain(.265)
  if(femme){
   const z=surface(0,y-.015,.037)
   orb(g,accents,0,y-.015,z,.022,.031,.015,true,12,8)
   orb(g,i===10?0x66246a:jewel,0,y-.014,z+.012,.014,.021,.011,false,12,8)
   orb(g,white,-.005,y-.006,z+.022,.004,.006,.003)
  }
 }
 if([7,9,11].includes(i)){
  const tie=i===7?0xae3d67:i===9?0x107492:0xc44b37
  panel(tie,[[.016,-.005,.005],[.087,-.044,.044],[.166,-.049,.049],[.214,-.045,.045],
   [.269,-.038,.038],[.31,-.029,.029],[.37,-.027,.027],[.415,-.019,.019]],.028,1,10,1)
  panel(tint(tie,.88),[[.371,-.018,.018],[.395,-.036,.036],[.437,-.048,.048],[.464,-.037,.037]],.048,1,8,1)
  if(i!==11)for(const y of [.146,.224,.302]){
   const r=y>.26?.029:.041
   trim(tint(tie,1.88),[[-r,y-.015],[0,y],[r,y+.015]],.004,false,.04)
  }
  trim(gold,[[-.04,.25],[.042,.253]],.006,true,.042)
 }else if(i===0){
  trim(0x28314a,[[.008,.116],[.008,.203],[.008,.269],[.008,.31],[.008,.37],[.007,.405],[.004,.425]],.003,false,.02)
  for(const y of [.184,.267,.342,.413]){
   const z=surface(0,y,.021)
   orb(g,0x333549,0,y,z,.012,.012,.007)
   orb(g,0x988363,0,y,z+.005,.006,.006,.004,true)
  }
  panel(0xcda86b,[[.171,.19,.288],[.188,.2,.281],[.203,.254,.273]],.017)
  trim(tint(suit,.48),[[.177,.171],[.237,.175],[.294,.18]],.008,false,.024)
  trim(tint(suit,1.55),[[.178,.178],[.235,.183],[.293,.188]],.003,false,.025)
  // Enamel club insignia set in a polished, raised brass bezel.
  const x=.178,y=.33,z=surface(x,y,.042)
  const pin=child(g,x,y,z)
  pin.rotation.set(-.27,.33,.05)
  for(const [tone,r,d] of [[0xa36425,.028,-.003],[0xffda85,.025,.001],[0x181c34,.019,.005]])
   orb(pin,tone,0,0,d,r,r,.005,true,18,7)
  for(const [a,b] of [[0,.006],[-.007,-.002],[.007,-.002]])
   orb(pin,0xffcd65,a,b,.011,.007,.007,.003,true)
  line(pin,0xf4c063,[[0,-.004,.011],[0,-.013,.011]],.0026,true)
  // Bake the planes of the pin into the same two draw calls as the cloth.
  for(const m of [...pin.children])g.attach(m)
  g.remove(pin)
 }else if(i===2||i===3){
  panel(tint(inner,.68),[[.113,-.011,-.007],[.214,-.011,-.007],[.31,-.011,-.007],[.322,-.011,-.007]],.021,1,1)
  for(const y of [.172,.244,.311])orb(g,tint(inner,.55),0,y,surface(0,y,.023),.009,.009,.005)
 }else if(i===5){
  for(const s of [-1,1]){
   const bow=orb(g,0x1b152c,s*.065,.398,surface(.065,.398,.048),.067,.048,.033,false,16,10)
   bow.rotation.z=s*.18
   line(g,0x483048,[[s*.028,.4,.238],[s*.057,.416,.234],[s*.096,.43,.221]],.006)
  }
  orb(g,0x341a30,0,.397,surface(0,.397,.077),.033,.035,.028)
 }
 if(formal){
  const linen=i===3?0x98263d:i===2?0x90c9ff:i===11?0xf79963:white
  panel(linen,[[.182,.169,.263],[.204,.17,.259],[.227,.207,.223]],.024)
  panel(tint(linen,.7),[[.181,.203,.26],[.231,.243,.25]],.027)
  trim(tint(suit,.48),[[.166,.18],[.217,.186],[.263,.193]],.01,false,.031)
 }
 if([4,7,10,12,14,15].includes(i)){
  const x=.157,y=.311,z=surface(x,y,.037)
  if(i===12){
   for(let k=0;k<5;k++){
    const a=2*PI*k/5
    const petal=orb(g,jewel,x+.019*sin(a),y+.019*cos(a),z-.011*sin(a),.013,.019,.013,false,9,6)
    petal.rotation.z=-a
   }
   orb(g,gold,x,y,z+.017,.013,.013,.013,true)
  }else{
   orb(g,accents,x,y,z,.019,.028,.012,true)
   orb(g,jewel,x,y,z+.01,.012,.019,.009)
  }
 }
 // Each character keeps their cut, jewellery and contrast fabric across
 // all six dye choices. Sewn details follow the same curved cross-sections
 // as the base garment and are merged into the two body draw calls.
 const bead=(c,x,y,r=.009,d=.044,metal=true)=>{
  const z=surface(x,y,d)
  return orb(g,c,x,y,z,r,r,r,metal,7,5)
 }
 const diamond=(x,y,w,h,c,edge=gold,d=.042)=>{
  trim(edge,[[x,y-h],[x+w,y],[x,y+h],[x-w,y],[x,y-h]],w*.205,true,d)
  const z=surface(x,y,d+.004)
  const gem=mesh(g,new T.OctahedronGeometry(1,0),c)
  gem.scale.set(w*.88,h*.85,w*.72)
  gem.position.set(x,y,z)
  gem.rotation.y=1.55*x
 }
 const floret=(x,y,c,r)=>{
  for(let k=0;k<5;k++){
   const a=k*PI*.4
   const dx=x+r*.55*sin(a),dy=y+r*.55*cos(a)
   const petal=orb(g,k%2?tint(c,.68):c,dx,dy,surface(dx,dy,.046),r*.31,r*.55,r*.21,false,8,5)
   petal.rotation.z=-a
  }
  bead(gold,x,y,r*.29,.055)
 }
 const studs=(color,from,to,count,depth,r)=>{
  for(let j=0;j<count;j++){
   const u=j/(count-1)
   bead(color,mix(from[0],to[0],u),mix(from[1],to[1],u),r,depth,false)
  }
 }
 if(i===0||i===5||i===10){
  // Collar seam and back yoke are also visible from the home seat.
  const backSeam=(x,y)=>{
   const j=section.findIndex(row=>row[0]>=y)
   const midpoint=mix(section[j-1][3],section[j][3],(y-section[j-1][0])/(section[j][0]-section[j-1][0]))
   return [x,y,2*midpoint-surface(x,y,.006)]
  }
  for(const s of [-1,1]){
   line(g,tint(suit,1.92),[[0,.31],[.071,.316],[.14,.339],[.205,.366],[.259,.391]].map(([x,y])=>backSeam(x*s,y)),.0038)
   line(g,0xb98348,[[0,.395],[.043,.403],[.09,.422],[.13,.441],[.157,.454]].map(([x,y])=>backSeam(x*s,y)),.0035,true)
  }
  orb(g,gold,...backSeam(0,.419),.008,.014,.007,true,8,5)
  // Raised laurel embroidery and faceted gems around the satin revers.
  const gilt=i===10?0xffb43b:0xd29a49
  if(i!==0)for(const s of [-1,1]){
   const stem=(x,y)=>[(x+.07+.31*(y-.081))*s,y]
   trim(gilt,[stem(0,.07),stem(0,.156),stem(0,.215),stem(0,.28),stem(0,.343)],.0037,true,.039)
   for(let j=0;j<5;j++){
    const [x,y]=stem(0,.123+j*.049)
    diamond(x,y,.019,.021,i===5?0xad2850:0x2fc8cf,gilt)
   }
   panel(ink,[[.374,.195,.244],[.39,.158,.28],[.407,.152,.275],[.43,.153,.264],[.442,.168,.214]],.011,s,5,.61)
   trim(gilt,[[s*.174,.42],[s*.205,.411],[s*.266,.401]],.0047,true,.026)
  }
 }
 if(i===0||i===7||i===9||i===11){
  // Overlapping waistcoat with graduated buttons, curved pocket chain.
  const backing=i===9?0x1c3845:i===0?0x202c43:tint(suit,.57)
  for(const s of [-1,1]){
   panel(backing,[[-.115,.002,.15],[-.035,-.008,.136],[.06,-.012,.112],[.12,.013,.089],
     [.17,.04,.078],[.214,.057,.086],[.269,.089,.096],[.31,.112,.117]],.042,s,7,1)
   trim(tint(backing,1.9),[[s*.119,.31],[s*.088,.26],[s*.04,.17],[s*.009,.12],[0,.044],[0,-.075]],.005,false,.048)
  }
  for(const y of [-.057,.011,.079])bead(gold,0,y,.011,.06)
  if(i===7||i===11){
   trim(gold,[[.012,.086],[.067,.061],[.118,.055],[.174,.083],[.208,.126]],.0044,true,.063)
   trim(gold,[[.012,.086],[.071,.033],[.143,.029],[.197,.069],[.208,.126]],.0032,true,.063)
   diamond(.205,.128,.014,.022,ink)
  }
 }
 if(i===1){
  // Asymmetric silk cheongsam with a stand collar and plum blossom motif.
  panel(suit,[[-.08,-.19,.19],[.035,-.196,.196],[.12,-.197,.197],[.214,-.2,.2],
   [.269,-.21,.21],[.31,-.201,.201],[.37,-.19,.19],[.405,-.18,.18],[.442,-.16,.16],
   [.463,-.137,.137],[.479,-.107,.107]],.047,1,14,.3)
  mesh(g,cloth([[.407,.159,.156,.022],[.451,.132,.15,.024],[.48,.121,.136,.028],
   [.50,.113,.114,.032],[.524,.108,.108,.031],[.529,.106,.106,.033]],22,
   [.64,.82,.92,1,1.1,.82]),suit)
  mesh(g,loft([[.523,.111,.111,.031],[.531,.109,.109,.034]],22),gold,true)
  const cord=[[0,.525,.151],[0,.46,.188],[.05,.408],[.13,.36],[.185,.307],[.207,.24],[.192,.151],[.166,.064],[.155,-.042]]
  trim(lapel,cord,.012,false,.056)
  trim(gold,cord,.004,true,.064)
  for(const [x,y] of [[.015,.445],[.097,.377],[.171,.317],[.202,.242]]){
   trim(gold,[[x-.026,y-.018],[x-.012,y-.019],[x,y],[x+.01,y+.019],[x+.022,y+.021]],.004,true,.069)
   bead(gold,x,y,.013,.073)
  }
  trim(0x681226,[[-.206,.065],[-.165,.152],[-.054,.233],[-.025,.292]],.006,false,.053)
  trim(gold,[[-.183,.153],[-.166,.267],[-.188,.366]],.004,true,.059)
  for(const [x,y,r] of [[-.18,.326,.043],[-.114,.23,.062],[-.153,.19,.033],[-.048,.27,.032],[-.203,.376,.028]]){
   for(let j=0;j<5;j++){
    const a=j*1.257,px=x+sin(a)*r*.56,py=y+cos(a)*r*.56
    const petal=orb(g,j%2?0xffcdad:0xffe6c9,px,py,surface(px,py,.068),.294*r,.49*r,.008,false,7,5)
    petal.rotation.z=-a
   }
   bead(gold,x,y,r*.234,.076)
  }
 }
 if(i===2){
  // Folded burgundy cravat, tipped with a gold stick pin.
  for(const s of [-1,1]){
   panel(0x811c36,[[.255,0,.003],[.31,0,.042],[.37,0,.034],
    [.405,0,.057],[.435,0,.069],[.47,.029,.064],[.485,.058,.066]],.052,s,6,1.2)
   trim(0xbb4954,[[s*.062,.455],[s*.021,.406],[-s*.019,.387]],.005,false,.064)
   trim(0xb4a181,[[s*.124,.39],[s*.132,.367],[s*.159,.336],[s*.22,.347]],.003,false,.034)
  }
  diamond(0,.365,.018,.022,0x245483,gold,.074)
 }
 if(i===3){
  floret(.187,.329,0xa5022c,.056)
  floret(.139,.295,0xe12842,.033)
  trim(gold,[[.147,.303],[.178,.238],[.222,.241],[.236,.316]],.0038,true,.042)
  for(const s of [-1,1])trim(gold,[[s*.141,.407],[s*.195,.392],[s*.235,.38]],.004,true,.031)
 }
 if(i===4||i===13){
  // Rolled shearling collar draped over the shoulder, tapered at the tip.
  const base=i===4?0xecddc7:0x534047
  for(const s of [-1,1]){
   const points=[[.129,.009,.011,.215,.082],[.17,.03,.025,.232,.104],[.224,.047,.04,.236,.129],
    [.288,.065,.055,.218,.173],[.355,.076,.075,.184,.202],[.413,.086,.088,.138,.206],
    [.452,.082,.099,.085,.19],[.484,.066,.099,.025,.169],[.517,.052,.09,-.011,.164],[.533,.012,.027,-.067,.159]]
   const collar=cloth(points.map(([y,w,d,z,x])=>[y,w,d,z,0,x*s]),20,[.54,.73,.82,.97,1.15,1,.91,.95,.84,.67])
   const p=collar.attributes.position
   for(let k=0;k<p.count;k++){
    const r=.0045*sin(k*23.51)
    p.setXYZ(k,p.getX(k)+r,p.getY(k)-r,p.getZ(k)+r)
   }
   collar.computeVertexNormals()
   mesh(g,collar,base)
   for(let j=2;j<8;j++){
    const [y,w,d,z,x]=points[j]
    for(const side of [-1,0,1]){
     const f=orb(g,tint(base,.95+.15*sin(6.76*j+side*3.39)),s*(x+.66*side*w),y,z+d*(.915-.25*abs(side)),w*.416,.056,.014,false,7,4)
     f.rotation.z=-s*(.193-.144*side+.225*sin(j))
    }
   }
  }
 }
 if(i===5){
  for(const x of [-.059,-.033,.033,.059])
   trim(0xa99087,[[x,.188],[x,.269],[x,.349]],.0027,false,.024)
  for(const y of [.181,.237,.293,.341])bead(ink,0,y,.01,.026,false)
 }
 if(i===10||i===12){
  // Tiered necklace of individually modelled gems and pearls.
  const pearls=i===12
  for(let j=0;j<(i===10?3:2);j++){
   const h=.387-.042*j
   const tone=pearls?0xffebde:j===1?0x28c2c4:gold
   const chain=[]
   for(let k=0;k<15;k++){
    const u=(k-7)/7,x=.114*u,y=h+(.467-h)*u*u
    bead(tone,x,y,(pearls?.0125:.01)-.0018*u*u,.045,!pearls&&tone===gold)
    chain.push([x,y])
   }
   trim(pearls?0xc59e86:gold,chain,.0023,true,.044)
  }
  if(!pearls)diamond(0,.28,.023,.03,0x28c2c4,gold,.054)
 }
 if(i===9||i===12){
  // Windowpane checks on the front panels.
  const check=tint(suit,.56)
  for(const s of [-1,1]){
   for(const x of [.137,.19,.243])
    panel(check,section.slice(3,11).map(([y,w])=>[y,min(w-.007,x)-.002,min(w-.007,x)+.002]),.005,s,1)
   for(const y of [.074,.13,.186,.242,.298,.354,.41]){
    const end=.208+.068*smooth(.06,.28,y)
    panel(check,[[y,.091,end],[y+.004,.091,end]],.008,s,9)
   }
  }
  if(i===12)for(const s of [-1,1]){
   studs(white,[s*.053,.098],[s*.144,.34],12,.041,.008)
   studs(white,[s*.143,.361],[s*.125,.443],5,.036,.008)
  }
 }
 if(i===6||i===14){
  const trimColor=i===6?0x66ebf8:0xf0d4ff
  for(const s of [-1,1]){
   panel(ink,[[.07,.128,.173],[.12,.14,.247],[.214,.19,.262],[.269,.224,.269],[.31,.257,.28],[.322,.27,.278]],.012,s,6,.61)
   trim(trimColor,[[s*.184,.19],[s*.215,.239],[s*.242,.283]],.011,false,.028)
   for(let n=0;n<3;n++){
    const y=.399+n*.018
    trim(trimColor,[[s*.176,y+.022],[s*.216,y+.011],[s*.261,y]],.005,false,.026)
   }
  }
  diamond(.137,.287,.031,.043,suit,steel)
 }
 if(i===15){
  floret(-.132,.315,0xce2640,.067)
  floret(-.179,.35,0x9f1835,.05)
  floret(-.127,.371,0xff586a,.032)
  trim(gold,[[-.109,.42],[-.033,.352],[.036,.334],[.111,.343],[.167,.393]],.0035,true,.055)
  diamond(.061,.313,.015,.025,0xe32848,gold,.053)
 }
}
// Independently pose the thumb and first finger for pinches, signs and a
// knuckle tap. The remaining three fingers follow the natural grasp arc.
function glove(root,s,i,bodyScale,{mesh,orb,line,rod}){
 const hand=child(root)
 const c=skin[i]
 hand.scale.setScalar(bodyScale)
 const palm=child(hand),prox=child(hand,0,0,.093),tips=child(prox,0,0,.048)
 const index=child(hand,0,0,.093),tip=child(index,0,0,.048),thumb=child(hand,-s*.035,.002,.025)
 const profile=cloth([[-.043,.036,.031],[-.01,.048,.037],[.026,.061,.04],[.054,.069,.037],
  [.083,.068,.034],[.099,.062,.025],[.113,.045,.014],[.116,.025,.009]],14,[.82,.92,.99,1,.96,.95,.9,.84])
 profile.rotateX(PI/2)
 mesh(palm,profile,c)
 orb(palm,c,-s*.038,-.011,.042,.036,.032,.04)
 line(thumb,c,[[0,0,0],[-s*.03,-.004,.031],[-s*.051,-.021,.067],[-s*.054,-.028,.087]],.021,false,7,9)
 orb(thumb,c,-s*.054,-.028,.087,.021,.021,.022)
 const polish=[1,4,8,10,12,14,15].includes(i)?(i===14?0x804b94:0xac3a54):null
 if(polish)orb(thumb,polish,-s*.057,-.009,.081,.012,.003,.017).rotation.x=.32
 for(let k=0;k<4;k++){
  const x=s*(k-1.5)*.031, w=k===3?.014:.017, z=[.05,.059,.05,.034][k]
  const to=x*1.076,knuckle=k?prox:index,fingernail=k?tips:tip
  // Rounded knuckles and fingertips wrap around the existing joint pivots.
  const segment=(joint,sections)=>{
   const finger=loft(sections.map(([at,r,h,dx])=>[at,w*r,w*r,-h,0,dx]),9)
   mesh(joint,finger.rotateX(PI/2),c)
  }
  segment(knuckle,[[-.006,1.11,-.001,x],[.012,1.06,0,x],[.033,.93,0,to],
    [.046,.99,0,to],[.055,.86,0,to],[.061,.52,0,to],[.063,.19,0,to]])
  segment(fingernail,[[-.012,.45,0,to],[-.007,.8,0,to],[.004,.96,0,to],
    [z*.46,.89,-.002,to*1.03],[z*.8,.86,-.005,to*1.06],[z,.85,-.006,to*1.07],
    [z+w*.57,.68,-.006,to*1.07],[z+w*.84,.31,-.006,to*1.07]])
  if(polish)orb(fingernail,polish,to*1.065,-.004+w*.86,z-.005,w*.68,.0024,.013,false,8,4).rotation.x=.11
  if(k===2&&s===1&&[0,1,3,5,7,8,10,11,14,15].includes(i))rod(prox,gold,[x,0,.016],[x,0,.027],.0188,.0188,true,10)
 }
 batch(palm);batch(prox);batch(tips);batch(index);batch(tip);batch(thumb)
 return {hand,prox,tips,index,tip,thumb}
}

function sleeves(upper,lower,hand,s,size,shoulderX,armLength=.393*size){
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
 return body=>{
  // Analytic elbow solve on the plane of the sleeve. A soft pole at table
  // height keeps both elbows out of the jacket and clear of the rail.
  shoulder.set(s*shoulderX,.365,.016).applyMatrix4(body.matrix)
  direction.subVectors(hand.position,shoulder)
  const distance=direction.length()
  direction.normalize()
  bend.set(s*(.55+.3*(1-size)),-1,.20).addScaledVector(direction,-bend.dot(direction)).normalize()
  const radius=sqrt(max(.0025,armLength*armLength-.25*distance*distance))
  elbow.lerpVectors(shoulder,hand.position,.5).addScaledVector(bend,radius)
  elbow.x=s*max(elbow.x*s,.318*size)
  elbow.y=max(elbow.y,mix(.078,.099,smooth(.124,.313,elbow.z))*size)
  aim(upper,shoulder,elbow);aim(lower,elbow,hand.position)
 }
}

function arm(root,s,i,suit,size,shoulderX,t){
 const {mesh,orb,rod}=t
 const upper=child(root),lower=child(root)
 const {hand,prox,tips,index,tip,thumb}=glove(root,s,i,size,t)
 hand.name=s<0?'Right hand':'Left hand'
 const whiteCuff=[2,5,7,9,11].includes(i),puff=[1,4,8,10,12,15].includes(i)
 const cap=i===4||i===15?.105:puff?.122:[0,3,5,11,13].includes(i)?.133:.125
 const sleeve=i===11?white:i===7?0xe3cabb:i===15||i===6?ink:suit
 // Rounded sleeve heads are inset into the coat. Cloth billows over
 // the biceps, eases in above the elbow and gathers into a cuff.
 const banded=[6,7,11,13,14].includes(i)
 const bicep=banded?.099:cap*.91
 const top=mesh(upper,twill([[-.106,.026,.023],[-.099,.059,.055],[-.085,.084,.082],
   [-.058,cap*.862,cap*.875],[-.024,cap*.97,cap],[.022,cap,cap*1.04],
   [.069,cap*.962,cap*1.016],[.114,bicep,bicep*1.045],[.172,bicep*.949,bicep],
   [.228,.095,.1],[.264,.089,.094],[.294,.096,.097],[.308,.092,.091],
   [.321,.096,.097],[.355,.094,.093],[.385,.091,.089],[.411,.081,.076],
   [.434,.061,.057],[.45,.038,.036],[.457,.017,.015]],20,
   [.88,1,1.13,1.15,1.04,.98,.9,.88,.97,.84,.77,1.13,.61,.96,.87,.8,.7,.69,.65,.54],true),sleeve)
 const bottom=mesh(lower,twill([[-.081,.017,.016],[-.068,.05,.05],[-.042,.078,.076],[-.013,.091,.09],
   [.027,.096,.094],[.047,.094,.091],[.067,.099,.097],[.103,.095,.092],
   [.164,.087,.085],[.206,.078,.077],[.252,.073,.071],[.286,.074,.072],[.303,.076,.073],[.312,.07,.068]],18,
   [.68,.77,.87,.92,1.06,.78,1.16,.97,.99,.91,.82,.71,.94,.61],true),sleeve)
 // Lay trims on the actual folds. Trace each longitudinal seam so no
 // stitch sinks into the cloth when the silhouette narrows or flares.
 const band=(target,c,start,end,lift=.0025,metal=false)=>{
  const p=(target===upper?top:bottom).geometry.attributes.position
  const n=target===upper?20:18,rows=Math.ceil((end-start)/.021)
  const pos=[],ix=[]
  for(let j=0;j<=rows;j++){
   const y=mix(start,end,j/rows)
   for(let k=0;k<n;k++){
    let a=k
    while(a+2*n<p.count&&p.getY(a+n)<y)a+=n
    const u=sat((y-p.getY(a))/(p.getY(a+n)-p.getY(a)))
    const x=mix(p.getX(a),p.getX(a+n),u),z=mix(p.getZ(a),p.getZ(a+n),u)
    const ratio=1+lift/Math.hypot(x,z)
    pos.push(x*ratio,y,z*ratio)
    if(j){
     const r=(j-1)*n+k,t=(j-1)*n+(k+1)%n
     ix.push(r,t,r+n,t,t+n,r+n)
    }
   }
  }
  mesh(target,shape(pos,ix),c,metal)
 }
 const piping=i===6?0x56dce5:i===14?0xbf9bf6:gold
 if(i===5||i===10||i===13){
  band(lower,tint(sleeve,.39),.21,.291)
  for(const y of [.215,.271,.286])band(lower,gold,y,y+.007,.005,true)
  if(i!==13)for(let k=0;k<7;k++){
   const a=k*PI/3.5
   orb(lower,k%2===0?gold:accent[i],.08*sin(a),.245,.08*cos(a),.007,.015,.007,true,6,4)
  }
 }
 if(i===6||i===13||i===14){
  band(upper,ink,.096,.22)
  for(let n=0;n<4;n++){
   const y=.106+.028*n
   const c=n!==0?tint(sleeve,.78):piping
   band(upper,c,y,y+.018,.005)
  }
  band(lower,tint(sleeve,.52),.109,i===13?.21:.28)
  for(const y of i===13?[.118,.151]:[.118,.151,.262])band(lower,piping,y,y+(y===.151?.036:.009),.005)
 }
 if(i===7||i===11){
  band(upper,suit,.142,.211)
  for(const y of [.145,.197])band(upper,gold,y,y+.008,.005,true)
 }
 if(i===4||i===15){
  mesh(upper,cloth([[-.115,.029,.025],[-.107,.067,.065],[-.089,.103,.096],[-.051,.122,.121],
    [.01,.124,.124],[.064,.117,.117],[.099,.111,.107],[.111,.105,.102]],18,
    [.81,.93,.89,1.11,1.08,1,.91,.7]),i===15?suit:0xede0d2)
  rod(upper,i===15?gold:0xceac91,[0,.098,0],[0,.111,0],.113,.108,true,18)
 }
 if(i===12||i===1){
  band(lower,i===12?ink:0x670e24,.232,.299)
  for(const y of [.231,.292])band(lower,gold,y,y+.006,.005,true)
 }
 if([0,2,3,9,15].includes(i)){
  for(let n=0;n<4;n++)
   orb(lower,i===15?0xffe4d1:gold,-s*.04,.211+.026*n,.063,.009,.01,.008,true,7,5)
 }
 const cuff=whiteCuff?white:i===3||i===15?ink:tint(suit,.63)
 rod(lower,cuff,[0,.305,0],[0,.341,0],.067,.064,false,12)
 if(puff||i===0||i===5||i===13)
  rod(lower,i===13?steel:gold,[0,.313,0],[0,.317,0],.068,.067,true,16)
 mesh(lower,loft([[.323,.049,.048],[.353,.046,.045],[.374,.043,.04],[.389,.037,.033],
  [.397,.029,.026],[.403,.014,.014]],14),skin[i])
 if(s===1&&[0,2,3,6,7,9,11,13,14].includes(i)){
  const col=i===6?steel:gold
  rod(lower,i===6?ink:col,[0,.336,0],[0,.369,0],.057,.054,i!==6)
  rod(lower,col,[0,.353,.045],[0,.353,.066],.034,.034,true,12)
  rod(lower,ink,[0,.353,.066],[0,.353,.07],.027,.027,false,12)
  rod(lower,gold,[0,.353,.071],[.012,.365,.071],.0025,.0025,true,5)
  rod(lower,gold,[0,.353,.071],[-.016,.358,.071],.0025,.0025,true,5)
 }else if([1,4,8,10,12,15].includes(i)){
  for(const y of [.336,.352,.368])rod(lower,gold,[0,y,0],[0,y+.008,0],.053,.053,true,10)
 }else{
  orb(lower,gold,-s*.037,.325,.051,.009,.009,.008,true,7,5)
 }
 batch(upper);batch(lower)
 const solve=sleeves(upper,lower,hand,s,size,shoulderX)
 const pose=[]
 let pointer=0,pinch=0,sign=0
 return (body,goal,rate)=>{
  for(let k=0;k<7;k++)pose[k]=mix(pose[k]??goal[k],goal[k],rate)
  const [x,y,z,inward,lift,roll,curl]=pose
  hand.position.set(s*x,y,z)
  hand.rotation.set(-lift,-s*inward,-s*roll,'YXZ')
  prox.rotation.x=curl*1.32
  tips.rotation.x=curl*1.85
  pointer=mix(pointer,goal.pointer??curl*.83,rate)
  pinch=mix(pinch,goal.pinch??curl*.22,rate)
  index.rotation.x=pointer*1.32
  tip.rotation.x=pointer*1.85
  sign=mix(sign,goal.sign??0,rate)
  thumb.rotation.y=pinch*s
  thumb.rotation.x=pinch*.71+sign*.63
  thumb.rotation.z=sign*s*1.38
  if(goal.grip)grasp(goal.grip,{hand,prox,tips,index,tip,thumb},s,size)
  solve(body)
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
 [[.051,.012,-.034,.956,1.02,1],[.134,.284,.421,1.18,.842,1.28,.06],[.134,.284,.421,1.18,.842,1.28,.06]],
 [[.114,.011,.013,.956,1.016,1],[.16,.072,.53,1.026,.04,.47,.14],[.094,.167,.469,.676,.01,.22,.39]],
 [[-.071,.157,.012,1.012,1.04,-1],[.263,.087,.557,.38,.073,.22,.25],[.33,.085,.397,.94,.023,.218,.27]],
 [[.055,-.183,-.057,1.005,.97,1],[.22,.068,.545,.41,.032,.124,.21],[.126,.402,.323,.99,.781,1.36,.54]],
 [[.139,.084,.008,1.075,1.04,-1],[.143,.153,.54,1.06,.011,.34,.45],[.166,.072,.536,1.11,.045,.211,.23]],
 [[-.008,-.095,-.056,.961,.975,-1],[.316,.11,.431,1.17,.28,.64,.2],[.128,.07,.556,.971,.057,.302,.16]],
 [[.175,.056,.071,1.036,1.03,1],[.338,.118,.506,.44,.094,.73,.67],[.297,.08,.561,.317,.048,.39,.17]],
 [[.041,.171,-.077,.955,.996,1],[.227,.349,.363,.95,.69,1.39,.33],[.29,.113,.477,.23,.084,.44,.41]],
 [[-.012,-.089,.038,.963,1.017,-1],[.116,.135,.476,1.078,.118,.27,.19],[.217,.067,.55,.77,.073,.198,.15]]
]
const tempo=[1.02,.92,.84,1.06,.975,.91,1.17,.87,.894,1.03,.966,.82,.936,1.041,1.11,.90]

export function actor(avatarIndex=0,colorIndex=0,skinIndex=0){
 const i=avatarIndex&15,femme=[1,4,8,10,12,14,15].includes(i)
 const suit=([null,0x191524,0x192642,0x791b37,0xe8dcc8][skinIndex])||colors[colorIndex]||neutral[i]
 const trait=style[i]
 const [slope,angle,lean,width,height,dominant]=trait[0]
 const size=width*(femme?.87:1)
 const phase=i*2.397+.63
 const root=new T.Group(),base=child(root),body=child(root)
 root.name='player-'+i
 const t=studio()
 seat(base,i,t);legs(base,i,suit,t);batch(base)
 suitModel(body,i,suit,width,femme,t)
 const head=face(i,skin[i],skinIndex===2||skinIndex===3)
 body.add(head.root)
 head.root.position.set(0,.57,.05)
 head.root.scale.setScalar(.98)
 if(skinIndex>0)dress({root,body,head:head.root},skinIndex,i)
 batch(body)
 const span=(femme?.283:[0,3,5,11,13].includes(i)?.367:.346)*width
 const right=arm(root,-1,i,suit,size,span,t), left=arm(root,1,i,suit,size,span,t)
 const turn=point()
 const spine=point()
 const previous={smile:0,frown:0,surprise:0,talk:0}
 const signature=i%8
 let listening=0,dropped=0,gaze=0,first=true
 function update({time=0,dt=.016,focus=false,folded=false,action='idle',elapsed=0,look=0,voice=0,chips=null,portrait=0}={}){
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
  let nod=-.104+.12*listening+.145*inspect+.043*dropped+.026*sin(t*1.23)
  let pan=scan,tilt=-.35*lean+.045*sin(t*.72)
  let blink=0,smile=[.14,.112,.164,.15,.161,.074,.09,.117,.161,.108,.17,.13,.127,.087,.149,.114][i],surprise=0,frown=.14*listening,talk=0
  let eyesX=sat(.5+scan+.082*sin(t*1.2))*2-1,eyesY=-.154-.211*inspect-.123*listening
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
  if([0,4,5,8,10,12].includes(i)){
   const beat=still*pulse((t+phase)%8.3,3.7,4.54,5.2,6.16)
   pose(lead,beat,.214,.102,.57,.328,.17,.21,.4+.18*cos(8*t))
  }
  // Quiet personal habits between turns. Pauses vary with the person's tempo.
  if(action==='idle'&&!focus&&!folded){
   const habit=pulse((t+phase)%18,8.3,9.34,10.18,11.21)
   if([1,8,12,15].includes(i)){
    tilt+=habit*.17*dominant
    pose(lead,habit,.233,.679,.205,.612,1.234,1.34,.231)
   }else if([2,9,11].includes(i)){
    pan+=habit*.17
    nod+=habit*.23
    pose(b,habit,.111,.218,.463,.882,.197,.36,.267)
    pose(a,habit,.168,.289,.426,1.076,.101,.148,.156)
   }else if([5,7].includes(i)){
    nod-=habit*.083
    pose(lead,habit,.247,.656,.252,.677,1.12,1.19,.52)
    lead.pointer=mix(lead[6],.092,habit)
   }else if([3,6,13,14].includes(i)){
    pitch-=habit*.078
    pan-=habit*.15
    pose(lead,habit,.129,.35,.341,1.15,.48,2.162,.344)
   }
  }
  // Reactions follow a personal style. The same player can also trigger
  // each gesture directly. Keep one timeline, including the recovery.
  const result=action
  if(action==='win')action=({3:'victory',6:'disco',8:'bow',10:'disco',14:'victory',15:'kiss'})[i]||action
  if(action==='lose')action=({1:'doubt',3:'angry',4:'bow',6:'despair',9:'facepalm',10:'doubt',11:'respect',12:'despair',14:'angry',15:'facepalm'})[i]||action
  if(result==='win'||result==='lose'){
   const catchBreath=pulse(e,.025,.162,.22,.47)
   const eyeContact=pulse(e,.36,.75,1.74,2.42)
   const won=result==='win'
   pitch+=.082*catchBreath
   nod+=.111*catchBreath
   surprise+=.68*catchBreath
   smile+=won?.36*eyeContact:0
   talk+=catchBreath*.42
   eyesY=mix(eyesY,-.04,eyeContact)
   eyesX=mix(eyesX,.13*dominant,eyeContact)
   pan=mix(pan,.04*dominant,eyeContact)
  }
  if(chips){
   // The staking hand follows the pile exactly during contact. Body and gaze
   // anticipate the reach, then follow the chips as they travel to the pot.
   const h=chips.side>0?b:a,support=h===a?b:a
   const {weight,follow,side,push}=chips
   h.grip=chips
   pitch=mix(pitch,.25+.119*follow+(push?.075:0)+.14*(1-size),weight)
   yaw=mix(yaw,-side*(.115+.074*follow),weight)
   roll=mix(roll,-side*.046,weight)
   nod=mix(nod,.34-.235*follow,weight)
   pan=mix(pan,side*(.24-.31*follow),weight)
   eyesY=mix(eyesY,-.69+.28*follow,weight)
   eyesX=mix(eyesX,side*(.39-.57*follow),weight)
   frown+=.12*weight
   pose(support,weight,.249,.082,.507,.614,.075,.37,.298)
  }else if(action==='peek'){
   // A glance, a reach, and only then a look. The far palm screens the edges
   // while thumb and index flex around the near corner. Keep timing common
   // across the cast so the card mesh moves at the same beat as the fingers.
   const u=elapsed
   const hands=pulse(u,.015,.305,1.51,1.96)
   const cover=pulse(u,0,.35,1.6,2.01)
   const leanIn=pulse(u,.056,.455,1.48,2.08)
   const glance=pulse(u,0,.31,1.48,1.94)
   // Let the hand anticipate the card curl by one pose-smoothing interval.
   const pinch=pulse(u,.25,.55,1.15,1.51)
   const sideLook=dominant*(.11-.23*smooth(.73,1.12,u))
   pitch=mix(pitch,.271+.007*signature+.016*pinch,leanIn)
   yaw=mix(yaw,.032*dominant,leanIn)
   roll=mix(roll,-dominant*.034,leanIn)
   nod=mix(nod,.414+.041*pinch,glance)
   pan=mix(pan,sideLook,glance)
   tilt=mix(tilt,.082*dominant,glance)
   eyesX=mix(eyesX,sideLook*1.6,glance)
   eyesY=mix(eyesY,-.819,glance)
   pose(lead,hands,.119-.023*pinch,.077+.064*pinch+.018*(size-1),.678-.024*pinch+.155*(1-size),.305,-.121-.091*pinch,.105,.158+.056*pinch)
   lead.pointer=.049+.022*pinch
   lead.pinch=.12+.22*pinch
   pose(other,cover,.18,.091,.66,.176,-.058,-1.22,.22)
   other.pointer=.18
   frown+=.21*glance
   smile*=1-glance
  }else if(action==='wave'){
   const wave=pulse(e,0,.42,1.87,2.49)
   const flutter=sin(10.2*e)
   smile+=.79*wave
   nod+=.114*pulse(e,.14,.43,.66,1.11)
   tilt+=.09*dominant*wave
   pose(lead,wave,.378+.068*flutter,.583+.027*beat,.303,.14+.243*flutter,1.49-.133*flutter,2.95,.057)
   pose(other,.55*wave,.194,.08,.519,.81,.011,.15,.21)
  }else if(action==='shrug'){
   const shrug=pulse(e,0,.414,1.71,2.3),bob=pulse(e,.18,.48,.55,.95)
   pitch-=.121*shrug
   nod-=.107*shrug
   tilt+=.236*dominant*shrug
   pan+=.15*dominant*shrug
   surprise+=.51*shrug
   smile+=.118*shrug
   for(const h of [a,b])pose(h,shrug,.426,.259+.07*bob+.022*beat,.406,-.554,.28+.104*bob,2.975,.13)
  }else if(action==='heart'){
   const lift=pulse(e,0,.46,1.99,2.62),beat1=pulse(e,.51,.72,.836,1.08),beat2=pulse(e,1.12,1.31,1.53,1.76)
   const thump=beat1+beat2
   smile+=.94*lift
   pitch=mix(pitch,.056,lift)
   yaw*=1-lift
   nod+=.151*lift
   tilt+=.129*dominant*lift
   blink+=.45*thump
   for(const h of [a,b]){
    pose(h,lift,.122*size,.316+.029*thump,.426+.06*thump,1.55,1.09,.013,.596)
    h.pointer=mix(h[6],.585,lift)
    h.pinch=mix(0,.08,lift)
    h.sign=lift*1.04
   }
  }else if(action==='shush'){
   const hush=pulse(e,0,.435,1.94,2.47)
   pitch=mix(pitch,.085,hush)
   yaw=mix(yaw,0,hush)
   roll*=1-hush
   pan=mix(pan,.049*dominant,hush)
   nod=mix(nod,.035,hush)
   tilt=mix(tilt,-.053*dominant,hush)
   smile+=.305*hush
   pose(lead,hush,.057,.491+(1-size)*.122,.334,.186,1.425,.113,.914)
   lead.pointer=mix(lead[6],.011,hush)
  }else if(action==='facepalm'){
   const cover=pulse(e,0,.46,1.83,2.53)
   const shake=cover*sin(5.76*e)*.044
   pitch=mix(pitch,.181,cover)
   yaw*=1-cover
   roll*=1-cover
   nod=mix(nod,.296,cover)
   pan=mix(pan,shake,cover)
   frown+=.89*cover
   smile*=1-cover
   blink+=.97*cover
   const specs=i===5||i===7||i===12
   pose(lead,cover,.066+shake*dominant,.636+.05*(1-size),specs?.519:.479,.69,1.227,3.021,.042)
   pose(other,cover,.217,.082,.532,.865,.092,.162,.196)
  }else if(action==='salute'){
   const lift=pulse(e,0,.389,1.44,2.24),send=pulse(e,1.08,1.57,1.83,2.16)
   pitch=mix(pitch,0,lift)
   yaw*=1-lift
   roll*=1-lift
   smile+=.544*lift
   nod+=.136*pulse(e,.49,.76,1,1.43)
   tilt+=.054*dominant*lift
   pose(lead,lift,.296+.098*send,.814+.038*send,.255+.18*send,1.51-.611*send,.462,.419,.028)
  }else if(action==='kiss'){
   const touch=pulse(e,0,.41,.85,1.28),blow=pulse(e,.789,1.32,1.81,2.56)
   const hold=max(touch,blow)
   pitch=mix(pitch,.038+.134*blow,hold)
   nod=mix(nod,-.07+.052*blow,hold)
   roll*=1-hold
   yaw*=1-hold
   pan*=1-hold
   blink+=touch*.874
   tilt+=dominant*.154*blow
   talk+=.42*pulse(e,.47,.68,1.04,1.46)
   smile+=.77*blow
   pose(lead,hold,.063+.196*blow,.499+.11*(1-size)-.091*blow,.355+.295*blow,.741-.76*blow,1.531-1.498*blow,2.48+.562*blow,.056)
   pose(other,.92*hold,.21,.088,.525,.573,.071,.157,.215)
  }else if(action==='point'){
   const extend=pulse(e,.016,.427,1.74,2.413),skip=pulse(e,.509,.754,.813,1.048)+pulse(e,1.13,1.39,1.46,1.698)
   const wind=pulse(e,.012,.321,.351,.54)
   pitch+=.09*extend
   nod+=.117*skip
   frown+=.33*extend
   smile+=.39*extend
   pan+=dominant*.239*extend
   tilt+=.104*dominant*extend
   pose(lead,extend,.257,.366+.084*wind-.061*skip,.638-.253*wind,-.345+.252*wind,.26+.78*wind-.238*skip,.987,.887)
   lead.pointer=mix(lead[6],.064,extend)
   pose(other,extend,.145,.082,.564,1.18,.086,.096,.336)
  }else if(action==='doubt'){
   const recoil=pulse(e,.022,.369,.91,1.26),search=pulse(e,.619,1.046,1.947,2.62)
   const shake=sin(9*e)*search
   pitch+=.131*search-.195*recoil
   nod+=.131*search-.123*recoil
   pan+=dominant*.118*recoil+.263*shake
   tilt+=dominant*(.115*recoil-.149*search)
   talk+=.589*recoil+.232*search
   surprise+=.921*recoil
   frown+=.964*search
   smile*=1-event
   blink+=.32*search
   pose(lead,event,.322+.061*shake,.376+.158*recoil,.44,.15+.51*search,1.37-.46*search,2.983,.119)
   pose(other,event,.274,.249+.116*recoil,.466,.215,.39,2.884,.191)
  }else if(action==='pray'){
   const hope=pulse(e,0,.512,1.924,2.607)
   const lift=.023*cos(6*e)
   yaw*=1-hope
   roll*=1-hope
   pitch=mix(pitch,.071,hope)
   nod=mix(nod,-.165+.065*sin(6*e),hope)
   eyesY=mix(eyesY,.67,hope)
   blink+=pulse(e,.581,.792,1.53,1.787)
   smile+=.242*hope
   for(const h of [a,b])pose(h,hope,.036*size,.35+lift,.472,.01,1.45,1.58,.054)
  }else if(action==='bow'){
   const gather=pulse(e,0,.492,1.898,2.46)
   const bow=pulse(e,.267,.856,1.296,1.889)
   const open=pulse(e,1.509,1.958,2.076,2.442)
   yaw*=1-bow
   pitch=mix(pitch,.357,bow)
   roll=mix(roll,-dominant*.096,bow)
   nod=mix(nod,.389,bow)
   blink+=.889*bow
   smile+=.537*gather
   pose(lead,gather,.113+.241*open,.355-.109*bow,.313+.158*bow+.149*open,1.291-1.668*open,.271,1.733+1.011*open,.126)
   pose(other,gather,.371,.079,.435,.426,.031,.086,.155)
  }else if(action==='disco'){
   const dance=pulse(e,0,.303,2.049,2.754)
   const sway=cos(e*7.68),dip=sin(e*7.68)
   tilt+=.15*dance*dip
   yaw+=.285*sway*dance
   nod+=.093*cos(15.36*e)*dance
   roll+=.149*sway*dance
   pitch-=.072*dance
   smile+=.863*dance
   blink+=.52*dance
   talk+=.262*flourish
   for(const h of [a,b]){
    const hi=h===lead?1:-1
    pose(h,dance,.385+.076*dip*hi,.587+.246*sway*hi,.289+.104*dip*hi,.24+.392*dip*hi,1.312-.221*sway*hi,1.24,.913)
    h.pointer=mix(h[6],.009,dance)
   }
  }else if(action==='victory'){
   const lift=pulse(e,.087,.576,1.928,2.683)
   const build=pulse(e,0,.24,.271,.453),pump=pulse(e,.741,.986,1.082,1.401)+.64*pulse(e,1.483,1.67,1.79,2.091)
   pitch+=.147*build-.184*lift+.082*pump
   nod+=.225*build-.189*lift+.176*pump
   pan+=.188*dominant*sin(4*e)*lift
   smile+=.93*lift
   blink+=.44*pump
   talk+=.74*lift*(1-.59*pump)
   for(const h of [a,b]){
    const delay=h===lead?0:.094
    pose(h,build,.219,.351,.412,.459,1.2,1.473,.945)
    pose(h,lift,.456+.024*beat,.794-.24*pump-delay,.22+.12*pump,.33-.51*pump,1.378,1.586,.98)
   }
  }else if(action==='despair'){
   const cover=pulse(e,.06,.54,1.883,2.54)
   const sink=pulse(e,.372,.905,1.664,2.267)
   const shake=sin(7.62*e)*sink
   yaw*=1-cover
   roll*=1-cover
   pan=mix(pan,.109*shake,cover)
   pitch=mix(pitch,.066+.162*sink,cover)
   nod=mix(nod,.146+.139*sink,cover)
   smile*=1-cover
   frown+=.852*cover
   blink+=.942*cover
   for(const h of [a,b])pose(h,cover,.093+.021*shake*(h===a?-1:1),.615-.048*sink+.074*(1-size),.366+.132*sink+(i===5||i===7||i===12?.037:0),.465,1.388-.111*sink,2.831,.063)
  }else if(action==='check'){
   const tap=pulse(e,.04,.24,1,1.39)
   const dip=(.5-.5*cos(e*14))*tap
   nod+=.13*pulse(e,.25,.51,.59,.87)
   pitch+=.036*tap
   pose(lead,tap,.237,.071+.068*dip,.588,.32,-.155-.15*dip,.11,.058+.47*tap)
   lead.pointer=.044
  }else if(action==='allin'){
   // Both hands gather in from the sides, then send the stacks inward.
   const gather=pulse(e,0,.36,.81,1.67),push=pulse(e,.264,.73,.86,1.59)
   const spread=pulse(e,.627,.95,1.26,1.71)
   pitch+=.181*push-.092*spread
   roll*=1-gather
   yaw*=1-gather
   nod+=.211*gather-.274*push
   frown+=.32*gather
   for(const h of [a,b])pose(h,gather,.333-.197*push+.271*spread,.103+.047*spread,.548+.187*push,.334+.358*push,.036+.189*spread,1.51+.642*spread,.27-.24*spread)
  }else if(action==='call'){
   const place=pulse(e,0,.316,.697,1.24),slide=pulse(e,.15,.554,.711,1.096)
   pitch+=.09*place
   nod+=.175*pulse(e,.13,.347,.468,.89)
   pose(lead,place,.319-.101*slide,.149-.057*slide,.563+.121*slide,.314,-.124,.216,.414-.228*slide)
   lead.pointer=.116
  }else if(action==='raise'){
   const windup=pulse(e,0,.251,.387,.651)
   const flick=pulse(e,.263,.643,.817,1.56)
   pitch+=.114*flick
   yaw-=dominant*.088*windup
   nod+=.092*windup-.071*flick
   pose(lead,windup,.26,.286,.472,.408,.554,.896,.568)
   pose(lead,flick,.196,.146,.726,.26,-.041,.691,.061)
   lead.pointer=.052
   pose(other,.67*flick,.211,.104,.494,.4,.014,.126,.385)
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
   const calm=!cheers&&[2,5,7,11,12,13].includes(i)
   smile+=rise*(calm?.63:.96)
   surprise+=jump*.47
   pitch-=.142*rise
   tilt+=dominant*rise*.12
   nod-=.097*jump-.078*flourish
   pan+=.107*dominant*flourish
   if(calm){
    if(i===2||i===11)pose(lead,rise,.223,.382+.058*beat,.444,.21,.99,1.48,.19)
    if(i===5||i===12){
     pan-=.172*rise
     pose(lead,rise,.23,.596,.18,.88,.984,1.31,.32)
    }
    if(i===7||i===13){
     pitch+=.185*rise
     pose(lead,rise,.148,.323,.347,1.35,.235,2.476,.11)
     pose(other,rise,.207,.096,.518,.25,.129,.18,.31)
    }
    nod+=.137*flourish
   }else{
    roll+=dominant*.083*rise
    const punch=.632+.225*jump+.09*beat
    const high=cheers||i===9
    pose(lead,rise,.404,punch,.287,.44,1.37,1.5,.97)
    if(high)pose(other,rise,.444,.653-.086*beat,.278,.53,1.27,1.5,.98)
    else pose(other,rise,.293,.222,.457,.43,.417,1.79,.74)
   }
  }else if(action==='lose'||action==='angry'){
   const angry=action==='angry'
   const calm=action==='lose'&&[2,5,7,8,13].includes(i)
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
  if(portrait){
   smile+=.1*portrait
   frown*=1-portrait
   eyesX=mix(eyesX,gaze*.95,portrait)
   eyesY=mix(eyesY,.27,portrait)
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
  head.animate({time,blink:sat(max(blink,smooth(0,.58,close))),lookX:eyesX,lookY:eyesY,...previous,talk:max(previous.talk,voice)})
 }
 update()
 return {root,update,head:head.root}
}

export {studio,child,loft,cloth,seat,legs,tailoring,sleeves}
