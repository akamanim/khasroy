// All props are static cosmetics, mounted on the same joints as the clothes.
// They never receive the game state, hand, or pointer events.
import * as T from '../poker/three/three.js'
import {studio,child,loft} from '../poker/three/actors.js'
import {batch} from '../poker/three/batch.js'

const {sin,cos,PI}=Math
const gold=0xffbc43,light=0xffe5a0,bronze=0xb1682c,ruby=0xf42e4d,jade=0x15cab6
const ink=0x171e2e,steel=0x435064,wood=0xa7461e,leather=0x8e411d,trim=0x4a2118
const slots=[
 ['doppa','crown','fedora'],['rifle','sword','pack'],
 ['pistol','beads','coins'],['ruby','star','rose']
]

// Tuck the tall part of each hairstyle under the hat. Preserve the original
// vertices so repeatedly trying on a hat never changes the original haircut.
function tuckHair(avatar,on){
 if(!on&&!avatar.hair)return
 const p=avatar.head.children[0].children[0].geometry.attributes.position
 if(!avatar.hair)avatar.hair=p.array.slice()
 else p.array.set(avatar.hair)
 if(on)for(let i=0;i<p.count;i++){
  const y=p.getY(i)
  if(y<305)continue
  const t=Math.min(1,(y-305)/70)
  p.setXYZ(i,p.getX(i)*(1-.19*t),y-Math.max(0,y-365)*.63,p.getZ(i)*(1-.21*t))
 }
 p.needsUpdate=true
}

// Decorative silhouettes in local art coordinates. All the inlays are
// geometry, so the low-power renderer gets the same motifs without maps.
function engraved(g,long,{mesh,rod}){
 const black=0x090b13,blue=0x233044,silver=0xa3b3be,brass=0xf1aa39
 const scale=long ? .0102 : .00365
 const xy=(x,y)=>long?[y,x-56]:[45-x,-y]
 function panel(color,z,points,bevel=0){
  const path=new T.Shape(points.map(([x,y])=>new T.Vector2(...xy(x,y))))
  path.closePath()
  const shape=new T.ExtrudeGeometry(path,{depth:z*2,bevelEnabled:bevel>0,
   bevelSize:bevel,bevelThickness:bevel,bevelSegments:1})
  shape.translate(0,0,-z).scale(scale,scale,long ? scale : .00285)
  mesh(g,shape,color,color!==black)
 }
 function bar(color,z,x,y,w,h,b=0){
  panel(color,z,[[x,y],[x+w,y],[x+w,y+h],[x,y+h]],b)
 }
 function jewel(color,z,x,y,w,h){
  panel(color,z,[[x-w,y],[x,y-h],[x+w,y],[x,y+h]])
 }
 function crest(x,y,r,z){
  const rose=Array.from({length:16},(_,i)=>{
   const radius=i%2?r*.57:r,k=i*PI/8
   return [x+cos(k)*radius,y+sin(k)*radius]
  })
  panel(black,z,rose)
  jewel(light,z+.18,x,y,r*.5,r*.5)
  jewel(jade,z+.36,x,y,r*.34,r*.34)
 }
 function frieze(x,y,n,d,z){
  for(let i=0;i<n;i++){
   const cx=x+i*d
   jewel(black,z,cx,y,d*.5,d*.43)
   jewel(brass,z+.16,cx,y,d*.32,d*.23)
   jewel(black,z+.32,cx,y,d*.15,d*.12)
  }
 }
 if(long){
  // Ebony and burnished gold, with an eight-pointed jade seal.
  panel(blue,3,[[1,-5],[20,-5],[29,-3],[35,-4],[35,4],[25,4],[6,13],[1,13]],.65)
  panel(brass,3.8,[[3,-4],[19,-4],[28,-2],[32,-2],[32,2],[22,3],[5,11]],.2)
  panel(black,4.15,[[5,-3],[17,-3],[25,0],[13,3],[6,8]])
  jewel(wood,4.36,14,0,8,2.6)
  jewel(light,4.53,12,0,4.2,1.1)
  bar(black,4,-.5,-5,3,18,.55)
  bar(brass,4.7,2,-5,1,17)
  panel(black,3,[[39,4],[49,5],[42,21],[34,20]],.42)
  panel(brass,3.6,[[40,7],[46,7],[41,19],[36,18]])
  panel(wood,3.8,[[41,8],[45,8],[40,17],[37,17]])
  panel(brass,2,[[46,12],[54,12],[56,5],[58,5],[55,14],[45,14]])
  panel(blue,3.35,[[57,4],[69,4],[70,13],[74,21],[81,26],[72,33],[64,26],[60,19],[58,12]],.6)
  for(const x of [59,62,65]){
   panel(black,4.1,[[x,7],[x+1.6,7],[x+3,16],[x+7,23],[x+12,28],[x+10.6,29],[x+5.6,24],[x+1.5,17]])
  }
  panel(brass,4.28,[[70,31],[80,24],[82,27],[72,34]])
  const flute=(color,x,x2,y,r)=>rod(g,color,[y*scale,(x-56)*scale,0],[y*scale,(x2-56)*scale,0],r*scale,r*scale,true,10)
  flute(blue,84,119,-1,2.5)
  flute(black,86,101,-5,1.8)
  flute(silver,103,114,-1,2.56)
  flute(black,112,120,-1,3.2)
  for(const x of [98,102,112,118])flute(brass,x,x+1.7,-1,3.4)
  panel(blue,1.65,[[100,-3],[106,-10],[109,-10],[109,-2]],.28)
  bar(brass,2.25,106,-11,3,2)
  panel(blue,3.9,[[30,-5],[36,-9],[69,-9],[74,-6],[92,-6],[92,4],[70,4],[66,6],[31,6]],.6)
  bar(black,4.55,31,-5,40,11)
  bar(silver,4.65,36,-8.5,31,1)
  for(let i=0;i<6;i++)bar(black,4.7,38+i*4.5,-10,2.6,3.5)
  bar(brass,4.84,32,-4.6,37,9.4,.17)
  bar(light,5.1,33,-4,35,.65)
  crest(41,.1,4.55,5.22)
  frieze(48,0,4,5.5,5.22)
  for(const x of [30,69,90])bar(brass,4.8,x,-6,2.4,11,.3)
  bar(wood,4.68,72,-4.7,17.5,8.5,.25)
  for(let i=0;i<4;i++)bar(black,5.1,73.4+i*4,-4,2,6.6,.3)
  bar(light,5.1,73,3,16,.8)
 }else{
  panel(black,4,[[49,1],[58,0],[60,6],[66,15],[64,18],[26,18],[26,14],[60,14],[55,7],[49,7]],.4)
  panel(brass,4.7,[[27,17],[63,17],[62,18.5],[27,18.5]])
  panel(brass,3,[[52,2],[56,3],[56,8],[52,12],[49,12],[52,8]])
  panel(blue,5.4,[[1,-8],[38,-8],[35,4],[28,17],[24,40],[-2,40],[6,11],[6,3],[1,2]],1.2)
  panel(brass,6.95,[[9,4],[31,4],[21,37],[1,37]],.45)
  panel(black,7.65,[[10,6],[28,6],[20,35],[3,35]])
  for(let i=0;i<3;i++){
   const x=6+i*5
   panel(blue,7.91,[[x,33],[x+6,8],[x+8,8],[x+2,33]])
  }
  jewel(brass,8.14,15.4,20.5,8.6,11.8)
  crest(15.4,20.5,7.3,8.37)
  bar(black,7,-3,38,28,5,.7)
  bar(brass,8,-3,38,28,2)
  panel(blue,5.6,[[3,-13],[85,-13],[85,-1],[75,3],[33,3],[27,7],[5,4]],.7)
  bar(black,6.55,36,-1,46,4)
  bar(brass,6.83,37,.25,43,1.2)
  bar(black,4.5,5,-24,8,5,.6)
  bar(black,4.5,78,-24,6,4,.6)
  bar(blue,6.7,0,-20,89,18,1.05)
  bar(brass,7.9,1,-19,87,14,.48)
  bar(light,8.55,3,-18.4,83,1)
  bar(black,8.55,2,-6,86,1.1)
  for(let i=0;i<5;i++){
   const x=4+i*4
   panel(black,8.6,[[x,-7],[x+3,-17],[x+5.3,-17],[x+2.3,-7]])
  }
  crest(32,-12,5.9,8.63)
  frieze(43,-12,5,9,8.65)
  bar(black,8.7,85,-18,2,12)
 }
}

export function outfit(a,gear){
 const [hat,back,table,pin]=slots.map(slot=>slot.find(name=>gear.includes(name)))
 tuckHair(a,hat)
 const items=[]
 const {mesh,orb,rod,line}=studio()
 function mount(parent,key,x,y,z){
  const group=child(parent,x,y,z)
  group.name='kort-'+key
  items.push(group)
  return group
 }
 function box(g,c,x,y,z,w,h,d,metal=false,angle=0){
  const m=mesh(g,new T.BoxGeometry(w,h,d),c,metal)
  m.position.set(x,y,z)
  m.rotation.z=angle
  return m
 }
 if(hat){
  const g=mount(a.head,hat,0,.342,-.014)
  const ring=(c,y,r,h)=>mesh(g,loft([[y,r,r*1.08],[y+h,r,r*1.08]],32),c,true)
  if(hat==='doppa'){
   mesh(g,loft([[0,.214,.23],[.105,.21,.225],[.127,.198,.211],[.149,.076,.084]],32),0x10131b)
   ring(gold,.003,.216,.007)
   ring(light,.091,.214,.005)
   for(let j=0;j<16;j++){
    const k=PI*j/8
    const point=(d,y)=>[.216*sin(k+d),y,.232*cos(k+d)]
    const c=j%2?gold:0xfff0d2
    const diamond=[point(0,.016),point(.162,.052),point(0,.086),point(-.162,.052)]
    for(let i=0;i<4;i++)rod(g,c,diamond[i],diamond[(i+1)%4],.006,.006,false,4)
    orb(g,c,...point(0,.052),.009,.012,.009,false,6,4)
    if(j%2===0)line(g,light,[point(0,.099),point(0,.125),[.12*sin(k),.147,.13*cos(k)],[0,.151,0]],.003)
   }
  }else if(hat==='fedora'){
   mesh(g,loft([[-.013,.314,.32],[0,.324,.331],[.018,.27,.293],[.025,.217,.237],
     [.157,.193,.204],[.188,.168,.18],[.173,.097,.105]],32),0x412526)
   ring(bronze,.027,.219,.05)
   ring(gold,.07,.218,.008)
   const feather=orb(g,0xc3ebde,.218,.144,.029,.023,.121,.038)
   feather.rotation.x=-.63
   line(g,gold,[[.221,.039,.081],[.242,.127,.04],[.216,.23,-.035]],.005)
   orb(g,jade,.212,.058,.082,.024,.024,.024,true)
  }else{
   orb(g,0x7f1929,0,.078,0,.207,.092,.219,false,20,10)
   ring(gold,.008,.216,.083)
   ring(light,.012,.22,.009)
   ring(light,.071,.22,.011)
   for(let j=0;j<10;j++){
    const k=j*PI/5
    const x=sin(k),z=cos(k),h=j%2?.177:.235
    rod(g,gold,[.187*x,.087,.202*z],[.25*x,h,.265*z],.067,.009,true,6)
    orb(g,light,.25*x,h,.265*z,.018,.018,.018,true)
    orb(g,j%2?jade:ruby,.219*x,.048,.236*z,.024,.028,.024,true)
   }
  }
 }
 if(back){
  const g=mount(a.body,back,0,.225,-.22)
  if(back==='pack'){
   mesh(g,loft([[-.33,.181,.08],[-.3,.227,.127],[.12,.232,.139],[.18,.197,.113],[.194,.126,.072]]),leather)
   mesh(g,loft([[-.032,.192,.142],[.017,.24,.158],[.158,.23,.14],[.195,.178,.116]]),0xc3672a)
   box(g,trim,0,-.189,-.11,.317,.165,.085)
   box(g,wood,0,-.19,-.122,.294,.143,.086)
   line(g,trim,[[-.078,.18,0],[-.048,.246,0],[.048,.246,0],[.078,.18,0]],.017)
   for(const s of [-1,1]){
    line(g,trim,[[s*.13,.14,.02],[s*.21,.275,.178],[s*.237,.23,.309],[s*.227,.128,.383],[s*.236,-.05,.34],[s*.185,-.217,.047]],.026)
    box(g,trim,s*.112,.029,-.15,.048,.277,.024)
    box(g,gold,s*.112,-.036,-.168,.062,.048,.016,true)
    box(g,leather,s*.112,-.033,-.177,.04,.029,.01)
   }
  }else{
   const strap=mount(a.body,back+'-strap',0,0,0)
   line(strap,trim,[[-.26,.446,-.18],[-.201,.451,.068],[-.155,.344,.18],[.143,.036,.171],[.229,-.09,-.17]],.023)
   g.rotation.z=.756
   if(back==='rifle'){
    engraved(g,true,{mesh,rod})
   }else{
    line(g,steel,[[.151,-.565,0],[.052,-.325,0],[.003,.035,0],[0,.342,0]],.057,true,18,8)
    rod(g,gold,[.146,-.552,0],[.179,-.631,0],.061,.012,true)
    for(const y of [.02,.243,.306])rod(g,gold,[0,y,0],[0,y+.025,0],.061,.061,true)
    line(g,gold,[[-.135,.383,0],[-.09,.34,0],[.097,.342,0],[.129,.298,0]],.022,true)
    rod(g,trim,[0,.341,0],[0,.576,0],.031,.036)
    for(let j=0;j<5;j++)box(g,gold,0,.37+j*.039,0,.069,.011,.067,true,.26)
    orb(g,gold,0,.583,0,.064,.052,.058,true)
    orb(g,jade,0,.585,-.038,.039,.036,.033,true)
   }
  }
 }
 if(table){
  const g=mount(a.root,table,.423,.009,.501)
  if(table==='pistol'){
   g.rotation.x=PI/2
   engraved(g,false,{mesh,rod})
   g.position.y=.027
  }else if(table==='coins'){
   for(const [x,z,n] of [[-.036,-.028,7],[.053,-.015,4],[0,.05,2]]){
    for(let j=0;j<n;j++)rod(g,j%2?gold:light,[x,j*.016,z],[x,j*.016+.015,z],.04,.04,true,14)
    orb(g,bronze,x,n*.016,z,.032,.002,.032,true)
    orb(g,gold,x,n*.016,z,.022,.003,.022,true)
   }
  }else{
   for(let j=0;j<21;j++)orb(g,j%7?jade:gold,.106*cos(2*PI*j/21),.009,.074*sin(2*PI*j/21),.015,.015,.015,true,7,5)
   rod(g,gold,[.108,.012,0],[.177,.012,.033],.009,.026,true)
  }
 }
 if(pin){
  const g=mount(a.body,pin,.144,.316,.176)
  g.rotation.y=.32
  if(pin==='star'){
   const shape=new T.Shape()
   for(let j=0;j<10;j++){
    const r=j%2?.034:.079
    shape[j?'lineTo':'moveTo'](-r*sin(PI*j/5),r*cos(PI*j/5))
   }
   shape.closePath()
   mesh(g,new T.ExtrudeGeometry(shape,{depth:.009,bevelThickness:.004,bevelSize:.004,bevelSegments:1}),gold,true)
   orb(g,light,0,0,.018,.025,.025,.009,true)
  }else if(pin==='ruby'){
   orb(g,gold,0,0,0,.055,.064,.021,true)
   const stone=mesh(g,new T.IcosahedronGeometry(.046),ruby,true)
   stone.scale.set(1,1.2,.64)
   stone.position.z=.021
   orb(g,light,-.011,.024,.042,.008,.012,.005)
  }else{
   orb(g,0x43834c,-.024,-.036,0,.021,.058,.013).rotation.z=-.82
   orb(g,0x43834c,.025,-.029,0,.021,.058,.013).rotation.z=.92
   for(let j=0;j<8;j++){
    const k=2.43*j,r=.037-j*.004
    orb(g,j%2?0xd30926:ruby,r*sin(k),r*cos(k),.009+j*.005,.021,.033,.015).rotation.z=-k+1.13
   }
  }
 }
 return items.map(batch)
}
