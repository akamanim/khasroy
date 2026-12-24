import * as T from './three.js'
import {face} from './faces.js'
import {batch} from './batch.js'

// Local coordinates are relative to the cushion's centre, at felt height.
// Positive z points toward the pot. All poses use the same landmarks.
const skin=[0xc68964,0xe5ab87,0xd39a78,0x8e5138,0xf0ad86,0xae704d,0xe8af8f,0xac6e49,
 0xd99e77,0xe6ad81,0x8b4e39,0xe1aa88,0xffc59d,0xba7c57,0xc68c6a,0xe5a481]
const neutral=[0x272d45,0xc52652,0x26467b,0xf6d9ac,0x067c63,0x8e1a3e,0x20394e,0x583748,
 0x096c80,0x49303a,0xf19931,0x115756,0xf9d5c2,0x292843,0x683b96,0xd63759]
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
    const t=roll?1+roll*(.58*sin(f*PI)-.39):1
    pos.push(x,y,surface(x,y,r+.011*roll*sin(f*PI)))
    tones.push(t,t,t)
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

function suitModel(g,i,suit,width,femme,tools){
 const {mesh,orb,line}=tools,skinHex=skin[i],jewel=accent[i]
 const accents=[6,9,12,14].includes(i)?steel:gold
 const formal=[2,3,5,7,9,11].includes(i)
 const shawl=[1,4,8,10,12,15].includes(i)
 const biker=[6,13,14].includes(i)
 const pale=suit===colors[5]||suit===neutral[3]||suit===neutral[12]
 const lapel=suit===neutral[i]?[0x404963,0x881739,0x365f9a,0xe7bb86,0x005248,0x231933,0x102333,0x382439,
  0x08465b,0x291b2a,0xc5631c,0x197772,0xe49b93,0x171a33,0x3c285f,0x941b3b][i]:tint(suit,pale?.73:shawl?.53:1.42)
 const inner=[0x17172f,0x2c1b35,white,ink,0xffe5b8,0x301724,0x162137,white,0x14203b,
  white,0x29203a,white,0x72213b,0x19132c,0x1c1437,white][i]
 const broad=[3,5,11,13].includes(i)
 const waist=femme?.196:broad?.274:.236
 const chest=femme?.272:broad?.348:.315
 const section=[
  [-.25,.225,.119,.024],[-.16,.274,.16,.02],[-.035,waist+.018,.159,.016],
  [.06,waist,.164,.018],[.12,waist+.009,.174,.02],
  [.214,chest-.023,femme?.216:.206,.026],
  [.269,chest-.008,femme?.218:.207,.026],
  [.31,chest,femme?.206:.196,.02],[.37,chest+.024,.175,.013],
  [.405,chest+.017,.155,.009],[.442,chest-.013,.128,.006],
  [.463,.217,.118,.004],[.479,.142,.1,.008]
 ].map(([y,w,r,z])=>[y,w*width,r,z])
 mesh(g,cloth(section,32,[.58,.69,.67,.8,.96,1.03,1.12,1.05,.95,.88,.85,.72,.6]),suit)
 const {surface,trim,panel}=tailoring(g,section,tools)
 const neck=femme?.093:broad?.127:.111
 mesh(g,cloth([[.399,neck*1.25,.095,.011],[.448,neck*1.12,.1,.016],
    [.478,neck*(femme?1.18:1.02),femme?.119:.103,.024],
    [.491,neck*1.03,.105,.026],
    [.511,neck*.963,.102,.029],[.553,neck*.936,.096,.03],[.608,neck*.99,.104,.038],
    [.68,neck*1.14,.112,.05]],20,[.86,.83,.93,.98,1,.82,.56,.65]),skinHex)
 // Shirts curve around the sternum instead of a flat V on top of the jacket.
 panel(inner,[[.012,-.007,.007],[.088,-.051,.051],[.165,-.081,.081],[.214,-.094,.094],
  [.269,-.113,.113],[.31,-.12,.12],[.37,-.135,.135],[.405,-.141,.141],
  [.442,-.136,.136],[.463,-.117,.117],[.479,-.09,.09]],.011,1,10,.44)
 if(femme){
  const u=[1,8,14].includes(i)?.321:.35
  panel(skinHex,[[u,-.016,.016],[u+.013,-.071,.071],[u+.034,-.11,.11],[.405,-.117,.117],
    [.442,-.122,.122],[.463,-.114,.114],[.479,-.094,.094]],.02,1,10,.2)
  trim(tint(inner,.66),[[-.106,u+.025],[-.068,u+.008],[0,u-.004],[.068,u+.008],[.106,u+.025]],.009,false,.018)
  trim(accents,[[-.103,u+.029],[-.068,u+.012],[0,u],[.068,u+.012],[.103,u+.029]],.0036,true,.026)
 }else if(!formal){
  mesh(g,cloth([[.404,.152,.118,.024],[.438,.148,.127,.019],[.464,.142,.131,.016],
   [.479,neck+.021,.12,.018],[.497,neck+.017,.12,.018],[.508,neck+.014,.115,.019]],24,[.67,1,.83,.74,1,.73]),inner)
 }else{
  const pos=[],ix=[],gap=(i===2||i===3)?.46:0
  for(const [j,y] of [.425,.472,.505].entries()){
   const w=neck+[.038,.024,.013][j],d=[.131,.125,.115][j]
   for(let k=0;k<=20;k++){
    const a=mix(gap,2*PI-gap,k/20),p=j*21+k
    pos.push(w*sin(a),y-.009*max(0,cos(a)),.021+d*cos(a))
    if(j&&k)ix.push(p-22,p-21,p,p-22,p,p-1)
   }
  }
  mesh(g,shape(pos,ix),inner)
 }
 const lapelSize=biker?.224:femme?.194:broad?.268:.237
 for(const s of [-1,1]){
  if(i===2||i===11){
   for(const xx of [.146,.185,.224,.263]){
    const stripe=section.slice(3,10).map(([y,w])=>[y,min(xx,w-.008)-.0018,min(xx,w-.008)+.0018])
    panel(tint(suit,2),stripe,.004,s,1)
   }
  }
  // Three distinct jacket cuts: continuous satin roll, peaked evening
  // lapel, and a wide folded leather collar with visible hardware.
  const shape=shawl?
   [[-.02,.002,.007],[.068,.025,.096],[.134,.05,.142],[.214,.076,.177],[.269,.094,.192],
    [.31,.108,.197],[.37,.119,.193],[.405,.122,.181],[.442,.12,.158],[.463,.111,.133],[.479,.098,.116]]:
   [[-.02,.002,.007],[.068,.025,.092],[.135,.05,.13],[.214,.076,.172],[.269,.094,lapelSize*.925],
    [.31,.108,lapelSize],[.353,.118,lapelSize+.014],[.361,.119,lapelSize-.059],
    [.394,.125,lapelSize-.004],[.442,.115,.171],[.463,.107,.139],[.479,.101,.121]]
  panel(lapel,shape,.019,s,10,1)
  const outer=shape.slice(0,shawl?10:7).map(([y,,x])=>[x*s,y])
  trim(tint(lapel,.4),outer,.0053,false,.017)
  trim(tint(lapel,1.6),outer,.0026,false,.021)
  const innerEdge=shape.slice(1).map(([y,x])=>[x*s,y])
  trim(tint(lapel,.44),innerEdge,.005,false,.021)
  if(shawl||i===0||i===5)trim(pale?0xc69364:accents,innerEdge,.0023,true,.025)
  if(formal){
   const open=i===2||i===3
   panel(inner,[[.306,.099,.106],[.37,.076,.136],[.405,.056,.137,.038],
    [.437,open?.054:.036,.124,.039],[.463,open?.054:.034,.12,.032],[.487,.064,.107,.022]],.032,s,7,.51)
   trim(tint(inner,.59),[[.101*s,.309],[.077*s,.37],[.057*s,.405,.203],[s*(open?.054:.036),.436,.176]],.003,false,.035)
  }
  if(biker){
   trim(steel,[[s*.012,-.053],[s*.043,.091],[s*.083,.214],[s*.116,.306],[s*.13,.388]],.005,true,.028)
   for(const [x,y] of [[.206,.329],[.151,.403]])
    orb(g,steel,s*x,y,surface(s*x,y,.035),.013,.013,.009,true,9,6)
   panel(lapel,[[.41,.185,.29],[.422,.194,.283],[.439,.217,.258]],.008,s)
   orb(g,steel,s*.223,.425,surface(.223,.425,.014),.012,.01,.008,true,8,5)
  }
  if([5,8,11].includes(i))for(const y of [.077,-.014,-.105]){
   const x=.088*s
   orb(g,tint(lapel,.4),x,y-.006,surface(x,y,.025),.02,.02,.01)
   orb(g,gold,x,y,surface(x,y,.033),.017,.017,.012,true)
  }
 }
 if(i!==5)for(const y of [.013,-.072])
  orb(g,i===6?steel:tint(lapel,.52),0,y,surface(0,y,.026),.017,.017,.011,i===6)
 if([0,1,4,8,10,13,15].includes(i)){
  const y=femme?.276:.201
  const chain=d=>trim(accents,[[-.113,.477,.086],[-.105,.43],[-.094,.37],[-.07,d+.05],[-.031,d+.01],[0,d],
   [.031,d+.01],[.07,d+.05],[.094,.37],[.105,.43],[.113,.477,.086]],.0046,true,.032)
  chain(y)
  if(i===13)chain(.265)
  if(femme||i===0){
   const z=surface(0,y-.015,.037)
   orb(g,accents,0,y-.015,z,.022,.031,.015,true,12,8)
   orb(g,i===10?0x66246a:i===0?0x19273c:jewel,0,y-.014,z+.012,.014,.021,.011,false,12,8)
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
 }else if(i===2||i===3){
  panel(tint(skinHex,.81),[[i===2?.351:.328,-.002,.002],[.405,-.038,.038],[.43,-.057,.057],
   [.462,-.062,.062,.026],[.484,-.064,.064,.013],[.5,-.065,.065,.002]],.027)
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
 if([1,3,4,7,10,12,14,15].includes(i)){
  const x=.157,y=.311,z=surface(x,y,.037)
  if([1,3,12].includes(i)){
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
 const whiteCuff=[2,7,9,11].includes(i),puff=[1,8,10,12,15].includes(i)
 const cap=puff?.131:[3,5,11,13].includes(i)?.125:.117
 mesh(upper,cloth([[-.114,.031,.03],[-.101,.07,.069],[-.079,.1,.092],
   [-.044,cap*.979,cap*.951],[.009,cap,cap],[.066,cap*.95,cap*.96],
   [.123,.097,.098],[.181,.089,.09],[.27,.082,.083],[.301,.086,.083],
   [.319,.081,.079],[.347,.085,.082],[.377,.085,.083],[.413,.073,.068],
   [.439,.054,.054],[.454,.025,.025]],16,
   [.92,1.04,1.14,1.11,1.05,.99,.92,.89,.85,.84,.73,.83,.88,.78,.68,.62]),suit)
 mesh(lower,cloth([[-.075,.017,.016],[-.064,.049,.048],[-.042,.069,.065],[-.013,.084,.083],
   [.028,.09,.088],[.056,.087,.086],[.078,.09,.087],[.094,.085,.082],
   [.176,.079,.079],[.256,.073,.071],[.287,.074,.071],[.302,.075,.073],[.312,.07,.068]],16,
   [.68,.77,.87,.91,1,.83,.97,1.02,1,.88,.8,.92,.63]),suit)
 const cuff=whiteCuff?white:i===3?ink:tint(suit,.63)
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

export function actor(avatarIndex=0,colorIndex=0){
 const i=avatarIndex&15,femme=[1,4,8,10,12,14,15].includes(i)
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
 head.root.position.set(0,.568,.055)
 head.root.scale.setScalar(1.16)
 const span=(femme?.263:.307)*width
 const right=arm(root,-1,i,suit,size,span,t), left=arm(root,1,i,suit,size,span,t)
 const turn=point()
 const spine=point()
 const previous={smile:0,frown:0,surprise:0,talk:0}
 const signature=i%8
 let listening=0,dropped=0,gaze=0,first=true
 function update({time=0,dt=.016,focus=false,folded=false,action='idle',elapsed=0,look=0,voice=0}={}){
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
  if(action==='peek'){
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
   pose(lead,hush,.057,.514+(1-size)*.122,.347,.186,1.425,.113,.914)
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
   pose(lead,cover,.066+shake*dominant,.658+.05*(1-size),specs?.556:.513,.69,1.227,3.021,.042)
   pose(other,cover,.217,.082,.532,.865,.092,.162,.196)
  }else if(action==='salute'){
   const lift=pulse(e,0,.389,1.44,2.24),send=pulse(e,1.08,1.57,1.83,2.16)
   pitch=mix(pitch,0,lift)
   yaw*=1-lift
   roll*=1-lift
   smile+=.544*lift
   nod+=.136*pulse(e,.49,.76,1,1.43)
   tilt+=.054*dominant*lift
   pose(lead,lift,.296+.098*send,.847+.038*send,.278+.18*send,1.51-.611*send,.462,.419,.028)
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
  }else if(action==='clap'||(action==='win'&&(i===1||i===10||i===15))){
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
   const calm=!cheers&&[2,5,7,8,11,12,13].includes(i)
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
     pose(lead,rise,.237,.624,.198,.88,.984,1.31,.32)
    }
    if(i===7||i===8||i===13){
     pitch+=.185*rise
     pose(lead,rise,.148,.323,.347,1.35,.235,2.476,.11)
     pose(other,rise,.207,.096,.518,.25,.129,.18,.31)
    }
    nod+=.137*flourish
   }else{
    roll+=dominant*.083*rise
    const punch=.632+.225*jump+.09*beat
    const high=cheers||i===3||i===6||i===14
    pose(lead,rise,.404,punch,.287,.44,1.37,1.5,.97)
    if(high)pose(other,rise,.444,.653-.086*beat,.278,.53,1.27,1.5,.98)
    else pose(other,rise,.293,.222,.457,.43,.417,1.79,.74)
   }
  }else if(action==='lose'||action==='angry'){
   const angry=action==='angry'
   const calm=action==='lose'&&[2,4,5,7,8,11,13].includes(i)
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
  head.animate({time,blink:sat(max(blink,smooth(0,.58,close))),lookX:eyesX,lookY:eyesY,...previous,talk:max(previous.talk,voice)})
 }
 update()
 return {root,update}
}

export {studio,child,loft,cloth,seat,legs,tailoring,sleeves}
