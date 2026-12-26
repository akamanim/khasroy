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
    mesh(g,loft([[-.545,.101,.039,0,0,.026],[-.513,.1,.038,0,0,.026],[-.26,.045,.035]],8),wood)
    box(g,steel,.026,-.542,0,.192,.028,.069,true)
    box(g,steel,0,-.085,0,.109,.369,.078,true)
    box(g,ink,.044,-.059,-.004,.046,.305,.086)
    box(g,wood,.102,-.241,0,.143,.057,.049,false,-.56)
    line(g,steel,[[.036,.049,0],[.141,.052,0],[.221,.088,0],[.272,.128,0]],.057,true,7,6)
    box(g,wood,0,.208,0,.094,.232,.068)
    for(const y of [-.251,.118,.3,.524])box(g,gold,0,y,0,.103,.022,.075,true)
    rod(g,ink,[-.013,.311,0],[-.013,.593,0],.028,.025,true)
    rod(g,steel,[.032,.312,0],[.032,.45,0],.019,.017,true)
    box(g,steel,-.039,.518,0,.099,.039,.052,true)
    rod(g,steel,[-.013,.572,0],[-.013,.635,0],.036,.036,true)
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
   box(g,ink,0,.032,0,.274,.05,.038)
   box(g,gold,0,.046,0,.277,.042,.04,true)
   box(g,trim,.106,-.038,0,.066,.135,.038,false,.31)
   box(g,ink,.106,-.038,-.007,.052,.117,.032,false,.31)
   box(g,gold,.128,-.098,0,.078,.016,.043,true,.31)
   orb(g,gold,.104,-.04,-.024,.014,.014,.008,true)
   line(g,gold,[[.005,.026,0],[.007,-.026,0],[.073,-.027,0]],.007,true)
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
