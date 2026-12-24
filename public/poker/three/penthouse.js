import * as T from './three.js'
import {batch} from './batch.js'

// The window wall opens onto five adjoining sections of an octagon. Local
// +Z faces inward, so each bay shares its two corner posts with its neighbours.
const {PI,sin,cos}=Math, depth=6.50, radius=depth*Math.tan(PI/8)
const gold=0xcf9750, pale=0xeac582, bronze=0x6d482a, ink=0x151627,
 teak=0x4b2721, oak=0x2e1a21, black=0x110f1b, milk=0xffefc5
const lit=0xffdb97
const cube=new T.BoxGeometry(),tile=new T.PlaneGeometry()
const drum=new T.CylinderGeometry(1,1,1,12)
const bead=new T.SphereGeometry(1,9,6)
const rod=new T.CylinderGeometry(1,1,1,7)
const taper=new T.CylinderGeometry(.45,1,1,10)
const shade=new T.CylinderGeometry(.79,1,1,14)
const cache=new Map()
function mat(tone,unlit=false){
 const key=tone+(unlit?0x1000000:0)
 if(!cache.has(key))cache.set(key,unlit?new T.MeshBasicMaterial({color:tone}):
  new T.MeshStandardMaterial({color:tone,roughness:.61,metalness:.14}))
 return cache.get(key)
}
function put(g,geo,tone,x,y,z,w,h,d,unlit=false){
 const m=new T.Mesh(geo,typeof tone==='number'?mat(tone,unlit):tone)
 m.position.set(x,y,z);m.scale.set(w,h,d);g.add(m)
 return m
}
const box=(g,...a)=>put(g,cube,...a)
const ball=(g,...a)=>put(g,bead,...a)
const col=(g,c,x,y,z,r,h,u=false)=>put(g,drum,c,x,y,z,r,h,r,u)
function beam(g,tone,a,b,r){
 const v=new T.Vector3(...a),u=new T.Vector3(...b)
 const m=put(g,rod,tone,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,u.distanceTo(v),r)
 m.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),u.sub(v).normalize())
 return m
}
function group(parent,x,y,z,angle=0){
 const g=new T.Group()
 g.position.set(x,y,z)
 g.rotation.y=angle
 parent.add(g);return g
}
// Light baked into the panelling keeps the back of the room warm in both
// renderers, without adding point lights or shadow maps to the poker table.
function lightPool(c,x,y,w,h,color){
 c.save();c.translate(x,y);c.scale(w,h)
 const f=c.createRadialGradient(0,0,0,0,0,1)
 f.addColorStop(0,color);f.addColorStop(1,'#00000000')
 c.fillStyle=f;c.fillRect(-1,-1,2,2);c.restore()
}
function panel(c,w,h){
 c.fillStyle='#271720';c.fillRect(0,0,w,h)
 for(let i=0;i<w;i+=3){
  c.fillStyle=i%4?'#7543311c':'#03051648'
  c.fillRect(i,0,1,h)
 }
 for(let i=0;i<9;i++){
  const x=i*w/9
  c.fillStyle='#090d1b64';c.fillRect(x,0,4,h)
  c.strokeStyle='#b4854b80';c.strokeRect(x+9,68,w/9-18,h-112)
  c.strokeStyle='#bb7f3749';c.strokeRect(x+13,72,w/9-26,h-120)
 }
 for(let i=0;i<4;i++)lightPool(c,w*(i+.5)/4,h*.21,w*.23,h*.79,'#ffb95a72')
 lightPool(c,w/2,h*.74,w*.6,h*.56,'#070711df')
}
function parquet(c,w,h){
 c.fillStyle='#201924';c.fillRect(0,0,w,h)
 let seed=515
 const rand=()=>((seed=Math.imul(seed,16807)>>>0)%65536)/65536
 for(let y=0;y<h;y+=24){
  for(let x=-y*2%138;x<w;x+=138){
   c.fillStyle='rgba(115,64,44,'+(.1+.18*rand())+')';c.fillRect(x,y,136,23)
   c.fillStyle='#0d0a1b3d'
   for(let i=0;i<11;i++)c.fillRect(x+rand()*62,y+rand()*21,rand()*72,rand()*1.5)
  }
 }
 for(let i=-2;i<3;i++)lightPool(c,w/2+sin(i*PI/4)*w*.38,h*.18+cos(i*PI/4)*h*.70,w*.23,h*.49,'#d0772b64')
 for(let i=0;i<4;i++)lightPool(c,w/2+sin((i-1.5)*PI/4)*w*.355,h*.18+cos((i-1.5)*PI/4)*h*.67,w*.073,h*.131,'#ffe8ad53')
}
function cornice(c,w,h){
 c.fillStyle='#101121';c.fillRect(0,0,w,h)
 for(let i=0;i<13;i++){
  c.fillStyle=i%2?'#160e1966':'#36213044'
  c.fillRect(i*w/13,0,w/13-2,h)
 }
 lightPool(c,w*.5,h*.84,w*.82,h*.49,'#de94482e')
 for(let i=0;i<4;i++){
  const x=w*(.5+i)/4,y=h*.847
  lightPool(c,x,y,w*.174,h*.224,'#efa64f41')
  c.fillStyle='#bd915a';c.fillRect(x-7,y-1,14,2)
 }
}
function fan(c,w,h){
 c.translate(w/2,h/2)
 const under=c.createRadialGradient(0,0,0,0,0,w*.7)
 under.addColorStop(0,'#416868');under.addColorStop(.49,'#1b343d');under.addColorStop(1,'#081220')
 c.fillStyle=under;c.fillRect(-w/2,-h/2,w,h)
 for(let i=0;i<44;i++){
  c.rotate(PI/22);c.fillStyle=i%2?'#0c101e70':'#faad480f'
  c.beginPath();c.moveTo(0,0);c.lineTo(-37,-w);c.lineTo(37,-w);c.closePath();c.fill()
  c.strokeStyle='#d9a24b88';c.lineWidth=1.5
  c.beginPath();c.moveTo(0,w*.32);c.lineTo(0,w);c.stroke()
 }
 for(const [r,l] of [[.428,3],[.409,1],[.34,1],[.326,6],[.3,2]]){
  c.beginPath();c.arc(0,0,w*r,0,PI*2)
  if(l===6){c.fillStyle='#101a27';c.fill()}
  c.lineWidth=l;c.strokeStyle='#e5b770';c.stroke()
 }
 c.scale(w/155,h/155);c.translate(-32,-32)
 c.shadowColor='#ffbe4f';c.shadowBlur=14;c.fillStyle='#ffdc92'
 c.beginPath();c.moveTo(32,1);c.bezierCurveTo(26,12,3,24,3,39);c.bezierCurveTo(3,52,19,58,29,48)
 c.quadraticCurveTo(28,55,22,61);c.lineTo(42,61);c.quadraticCurveTo(36,55,35,48)
 c.bezierCurveTo(45,58,61,52,61,39);c.bezierCurveTo(61,24,38,12,32,1);c.fill()
 c.shadowBlur=0;c.fillStyle='#121725'
 for(const [x,y,w] of [[15,33,4],[22,26,5],[29,21,6],[31,14,2],[38,29,5],[45,33,4]])c.fillRect(x,y,w,43-y)
 c.fillRect(15,42,34,1)
}
function cabinet(c,w,h){
 const g=c.createLinearGradient(0,0,0,h)
 g.addColorStop(0,'#fff2c0');g.addColorStop(.20,'#f09a42')
 g.addColorStop(.67,'#803c24');g.addColorStop(1,'#ffbd57')
 c.fillStyle=g;c.fillRect(0,0,w,h)
 for(let i=0;i<w;i+=7){
  c.fillStyle='#320f1d20';c.fillRect(i,0,3,h)
 }
 lightPool(c,w*.42,h*.75,w*.72,h*.73,'#ffe7955e')
}
function mural(c,w,h,east=false){
 const bg=c.createLinearGradient(0,0,0,h)
 bg.addColorStop(0,'#102134');bg.addColorStop(.51,east?'#66aaa8':'#b1775c');bg.addColorStop(1,'#2d263d')
 c.fillStyle=bg;c.fillRect(0,0,w,h)
 c.fillStyle='#ffdc93';c.beginPath();c.arc((east?.27:.58)*w,.42*h,.17*h,0,PI*2);c.fill()
 if(east){
  for(let i=0;i<53;i++){
   const x=(i*.618%1)*w,y=(i*.3164%1)*h*.43
   c.fillRect(x,y,1.75,1.75)
  }
 }
 for(let i=0;i<5;i++){
  c.fillStyle=east?['#487e7a','#3b5352','#22454b','#182937','#0b1724'][i]:['#826059','#59454f','#1d2c3b','#0e1929','#101521'][i]
  c.beginPath();c.moveTo(0,h)
  for(let x=0;x<=w;x+=4){
   const t=x*.009+i*37+(east?97:0)
   const y=.51+i*.095+.116*sin(t*1.37)+.043*sin(t*2.9)+.025*sin(t*12)
   c.lineTo(x,h*y)
  }
  c.lineTo(w,h);c.closePath();c.fill()
 }
 c.strokeStyle='#f4cb7766';c.lineWidth=2;c.strokeRect(7,7,w-14,h-14)
}
function deco(c,w,h){
 c.fillStyle='#0f1723';c.fillRect(0,0,w,h)
 for(const [x,y,r,start,stop,color] of [
  [.22,.26,.4,0,2,'#792937'],[.24,.62,.26,0,2,'#c45a3f'],
  [.62,.19,.58,0,1.2,'#ad7a3e'],[.64,.16,.51,0,1.2,'#243e46'],
  [.78,.61,.31,0,2,'#397075'],[.46,.21,.18,0,2,'#f6cf76']
 ]){
  c.fillStyle=color;c.beginPath();c.arc(w*x,h*y,h*r,PI*start,PI*stop);c.fill()
 }
 c.lineWidth=3;c.strokeStyle='#eab15d'
 for(let i=0;i<5;i++){
  c.beginPath();c.arc(.16*w,.83*h,h*(.48+i*.056),PI,PI*2);c.stroke()
  c.beginPath();c.arc(.76*w,.7*h,h*(.52+i*.052),PI*.5,PI*1.5);c.stroke()
 }
 c.strokeRect(7,7,w-14,h-14)
}
function leafTree(g,x,z){
 col(g,bronze,x,.25,z,.23,.48)
 col(g,gold,x,.50,z,.233,.018)
 col(g,black,x,.52,z,.224,.03)
 for(let i=0;i<13;i++){
  const a=i*2.4, l=.55+.54*(1+cos(i*1.3)),s=.16+.22*(1+sin(i*.85))
  const k=ball(g,[0x154b40,0x2a5e47,0x25433d][i%3],x+s*sin(a)*.57,.53+l*.48,z+s*cos(a)*.57,.074,l*.58,.029)
  k.rotation.order='YXZ';k.rotation.y=a;k.rotation.x=s
 }
}
function guest(g,x,z,yaw,kind,animated){
 const seated=kind!=='host'
 const ladies=kind==='jade'||kind==='rose'
 const skin=kind==='royal'?0xad684b:kind==='jade'?0xc98666:0xefb391
 const clothCodes={host:0xffebc8,jade:0x1f786f,rose:0xc04648,royal:0x283e68,black:0x222138}
 const cloth=clothCodes[kind]
 const hair=({host:0x281821,jade:0x1c1320,rose:0x8f3622,royal:0x201522,black:0xc09d7e})[kind]
 const base=seated?.43:.92
 const root=group(g,x,base,z,yaw)
 root.name='Lounge guest'
 if(seated){
  for(const i of [-1,1]){
   beam(root,cloth,[.102*i,.11,.02],[.113*i,.078,.469],.091)
   beam(root,ladies?skin:ink,[.113*i,.07,.469],[.14*i,-.34,.515],.069)
   ball(root,black,.14*i,-.36,.576,.079,.056,.14)
  }
 }
 const torso=group(root,0,0,0)
 torso.name='Conversation'
 const chest=ladies?.192:.221
 ball(torso,cloth,0,.307,0,chest,.346,.135)
 ball(torso,cloth,0,.518,0,chest+.04,.104,.118)
 if(ladies){
  ball(torso,skin,0,.555,.043,.113,.061,.086)
  ball(torso,gold,0,.483,.123,.02,.038,.017)
 }else{
  put(torso,taper,milk,0,.458,.083,.092,.25,.067).rotation.x=PI
  for(const i of [-1,1]){
   const flap=box(torso,kind==='host'?bronze:ink,.077*i,.454,.129,.047,.216,.021)
   flap.rotation.z=-i*.31
   ball(torso,0x791626,.038*i,.539,.158,.041,.026,.015)
  }
  ball(torso,ink,0,.539,.161,.018,.019,.015)
  for(const y of [.354,.273])ball(torso,gold,0,y,.135,.012,.012,.009)
 }
 col(torso,skin,0,.63,0,.071,.17)
 const head=group(torso,0,.784,.025)
 ball(head,skin,0,0,0,.154,.187,.145)
 ball(head,hair,0,.084,-.034,.17,.145,.16)
 if(ladies){
  ball(head,hair,0,.2,-.064,.102,.098,.098)
  for(const i of [-1,1])ball(head,gold,.149*i,-.051,.017,.014,.031,.018)
 }
 const elbow=group(torso,chest,.513,0),wrist=group(elbow,.266-chest,-.214,.164)
 for(const i of [-1,1]){
  ball(head,skin,i*.149,-.009,.008,.024,.041,.024)
  ball(head,black,.059*i,.012,.133,.023,.014,.009)
  ball(head,milk,.059*i-.004,.016,.142,.005,.005,.003)
  ball(head,hair,.059*i,.043,.129,.036,.008,.009)
 }
 beam(torso,cloth,[-chest,.513,0],[-.266,.299,.164],.071)
 ball(torso,cloth,-.266,.299,.164,.071,.071,.071)
 beam(torso,cloth,[-.266,.299,.164],[-.173,.178,.306],.057)
 ball(torso,skin,-.173,.178,.306,.055,.064,.052)
 beam(elbow,cloth,[0,0,0],[.266-chest,-.214,.164],.071)
 ball(elbow,cloth,.266-chest,-.214,.164,.071,.071,.071)
 beam(wrist,cloth,[0,0,0],[-.077,.183,.16],.057)
 ball(wrist,skin,-.077,.183,.16,.055,.064,.052)
 ball(head,skin,0,-.014,.145,.021,.033,.022)
 ball(head,ladies?0x972837:0x864333,0,-.082,.132,.048,.009,.011)
 col(wrist,bronze,-.075,.231,.173,.012,.13)
 put(wrist,taper,0xd18a46,-.075,.317,.173,.056,.098,.056).rotation.x=PI
 col(wrist,milk,-.075,.367,.173,.056,.007,true)
 batch(wrist);batch(elbow)
 batch(head);batch(torso);batch(root)
 animated.push({torso,head,elbow,wrist,phase:3.11+Object.keys(clothCodes).indexOf(kind)*1.921})
}
function sofa(g,x,z,yaw,tone){
 const s=group(g,x,0,z,yaw)
 box(s,oak,0,.176,0,2.74,.284,.863)
 box(s,gold,0,.141,0,2.76,.034,.88)
 box(s,tone,0,.299,0,2.73,.174,.896)
 for(let i=0;i<9;i++){
  const u=(i-4)/4
  ball(s,tone,1.202*u,.606,-.315+.064*u*u,.205,.531-.068*u*u,.19)
 }
 for(const i of [-1,1]){
  ball(s,tone,i*1.328,.472,.06,.142,.265,.493)
  ball(s,tone,i*.588,.397,.049,.655,.074,.419)
  const cushion=box(s,i>0?0xb26e42:0x194752,i*1.029,.604,-.007,.33,.356,.195)
  cushion.rotation.z=.21*i
 }
 batch(s)
}

// The conversation rooms extend through the two diagonal walls. Deep reveals,
// a brass threshold and an inset rug make the doorways legible as we pan.
function bay(g,extension){
 const w=2*radius
 box(g,oak,0,-.031,-extension/2,w,.06,extension+.13)
 box(g,gold,0,.008,.076,w,.016,.031)
 for(const k of [-1,1]){
  const x=radius*k
  box(g,teak,x,1.87,-extension/2,.05,3.75,extension)
  for(let i=0;i<7;i++){
   box(g,bronze,x-.034*k,1.816,-extension*(i+.5)/7,.035,3.401,.02)
  }
  for(const y of [.174,2.887,3.04]){
   box(g,bronze,x-.037*k,y,-extension/2,.101,.121,extension)
   box(g,lit,x-.093*k,y-.042,-extension/2,.026,.017,extension,true)
  }
 }
 box(g,ink,0,3.565,-extension/2,w,.395,extension)
 box(g,bronze,0,2.986,.206,w,.125,.342)
 box(g,lit,0,2.906,.172,w,.017,.171,true)
 const carpet=group(g,0,.009,1.42-extension)
 for(const [c,r,y] of [[black,1,0],[gold,.93,.002],[oak,.904,.004],[bronze,.84,.006],[ink,.82,.008]]){
  put(carpet,drum,c,0,y,0,r*2.035,.007,r*1.028)
 }
 batch(carpet)
}
function reading(g,paint,contact,animated,variant){
 const side=variant>0?1:-1
 const tone=side===1?0x125653:0x702e3d
 box(g,gold,0,1.996,.052,2.79,1.51,.071)
 box(g,black,0,1.996,.09,2.72,1.45,.028)
 put(g,tile,side>0?paint.east:paint.mural,0,1.996,.112,2.66,1.39,1)
 for(const dir of [-1,1]){
  // Stepped sconces and table reading lamps.
  const x=1.65*dir
  box(g,bronze,x,1.916,.127,.18,.5,.108)
  for(let i=-1;i<=1;i++)col(g,milk,x+.064*i,1.916,.217,.023,.84-.17*Math.abs(i),true)
  box(g,oak,x,.30,.71,.47,.584,.54)
  box(g,gold,x,.591,.71,.493,.026,.563)
  col(g,bronze,x,.648,.71,.13,.078)
  col(g,bronze,x,.871,.71,.026,.43)
  put(g,shade,milk,x,1.122,.71,.223,.277,.223,true)
  col(g,gold,x,.983,.71,.225,.025)
  leafTree(g,dir*2.041,.295)
 }
 sofa(g,0,.713,0,tone)
 contact(g,0,.008,.697,3.88,1.86,.97)
 guest(g,.595,.808,-.57,side>0?'royal':'rose',animated)
 guest(g,-.584,.838,.72,side>0?'jade':'black',animated)
 // Low brass-rimmed table, inlaid stone centre, porcelain and fresh flowers.
 contact(g,0,.029,1.69,1.884,1.074,.84)
 col(g,bronze,0,.235,1.7,.12,.472)
 col(g,gold,0,.08,1.7,.31,.065)
 put(g,drum,gold,0,.489,1.7,.779,.07,.382)
 put(g,drum,0x17182c,0,.527,1.7,.75,.014,.362)
 ball(g,0xdcd9bd,0,.65,1.7,.091,.128,.091)
 for(let j=0;j<6;j++){
  const x=.099*sin(j*2.4),y=.844+.039*cos(j*3),z=1.7+.07*cos(j*2.4)
  beam(g,0x184335,[0,.72,1.7],[x,y,z],.009)
  ball(g,j%2?0xcf3e4f:0xffcab2,x,y,z,.059,.048,.055)
 }
 for(const dir of [-1,1]){
  col(g,milk,.473*dir,.547,1.736,.092,.02)
  col(g,milk,.473*dir,.594,1.736,.059,.08)
  col(g,oak,.473*dir,.635,1.736,.048,.006)
 }
}
function lounge(g,paint,contact,animated){
 // Venetian backlit glass with hand-cut decanters and illuminated shelves.
 for(const dir of [-1,1]){
  const cx=1.56*dir
  for(const side of [-1,1])box(g,bronze,cx+.735*side,1.66,.16,.055,2.28,.28)
  for(let row=0;row<4;row++){
   const y=.805+row*.47
   put(g,tile,paint.glass,cx,y+.235,.068,1.44,.475,1)
   box(g,oak,cx,y,.19,1.49,.06,.296)
   box(g,pale,cx,y+.026,.343,1.48,.027,.015)
   for(let j=0;j<9;j++){
    const k=(j*41+row*7+(dir>0?1:0))%17
    if(k===0||k===11)continue
    const x=cx+.15*(j-4)+.006*sin(k*2)
    const h=.126+(k%6)*.021
    const c=[0x13483d,0x753b23,0x381d22,0x26435c,0x96441a][k%5]
    box(g,c,x,y+.033+h*.5,.219,.094,h,.088)
    box(g,c,x,y+h+.083,.219,.042,.1,.05)
    box(g,pale,x,y+h+.132,.219,.046,.029,.055)
    box(g,k%3?pale:0x9c5c30,x,y+.041+h*.55,.264,.074,.074,.006)
   }
  }
  for(let j=0;j<4;j++)box(g,j%2?bronze:gold,dir*(.79-j*.07),1.915,.165,.045,2.122+j*.26,.144)
 }
 box(g,gold,0,1.984,.255,1.484,1.484,.04)
 put(g,tile,paint.fan,0,1.984,.29,1.43,1.43,1)
 // Black onyx worktop, ribbed midnight blue cladding, brass foot rail.
 box(g,0x122738,0,.509,1.314,4.02,1.018,.56)
 for(let i=-31;i<=31;i++)box(g,0x725439,i*.063,.494,1.611,.011,.82,.023)
 for(const y of [.098,.963]){
  box(g,gold,0,y,1.628,3.98,.039,.042)
  box(g,lit,0,y+.03,1.628,3.98,.021,.042,true)
 }
 for(const side of [-1,1])box(g,gold,1.966*side,.533,1.633,.042,.932,.052)
 box(g,gold,0,1.022,1.302,4.174,.053,.794)
 box(g,0x130f18,0,1.073,1.302,4.228,.064,.81)
 box(g,pale,0,1.099,1.702,4.23,.013,.025)
 beam(g,gold,[-1.932,.19,1.764],[1.932,.19,1.764],.029)
 for(const i of [-1,1]){
  const x=1.658*i
  col(g,bronze,x,1.136,1.312,.138,.058)
  col(g,gold,x,1.322,1.312,.023,.352)
  put(g,shade,milk,x,1.571,1.312,.18,.245,.18,true)
  col(g,gold,x,1.45,1.312,.18,.023)
  for(let j=0;j<3;j++){
   const x=i*(.776+j*.179)
   col(g,gold,x,1.121,1.318,.059,.022)
   col(g,pale,x,1.201,1.318,.012,.16)
   put(g,taper,0xffbe76,x,1.295,1.318,.063,.084,.063).rotation.x=PI
   col(g,milk,x,1.344,1.318,.064,.009,true)
  }
 }
 guest(g,-.397,.738,.18,'host',animated)
 for(const x of [-1.414,-.69,.69,1.414]){
  contact(g,x,.005,1.937,.787,.719,.81)
  col(g,bronze,x,.033,1.937,.197,.066)
  col(g,gold,x,.396,1.937,.047,.74)
  col(g,gold,x,.707,1.937,.186,.062)
  col(g,0x6e2a35,x,.797,1.937,.207,.135)
 }
 // Tiered crystal light floats below the ceiling of the salon.
 for(let j=0;j<3;j++){
  const r=.399+j*.119,y=2.837+j*.17
  for(let i=0;i<22;i++){
   const a=2*PI*i/22
   box(g,i%3?milk:lit,r*sin(a),y-.035*cos(i*3),1.025+r*cos(a),.045,.404,.043,true)
  }
  col(g,gold,0,y+.138,1.025,r+.07,.09)
 }
 col(g,bronze,0,3.527,1.025,.052,.632)
}
function library(g,paint,contact,animated,bloom){
 // A recessed stone hearth, flanked by bookshelves.
 for(const side of [-1,1]){
  const x=side*1.744
  for(let i=0;i<5;i++){
   const y=.28+i*.512
   box(g,teak,x,y,.154,1.17,.052,.281)
   box(g,gold,x,y,.302,1.17,.023,.012)
   box(g,lit,x,y+.455,.243,1.16,.021,.059,true)
   for(let j=0;j<10;j++){
    const k=(i*47+j*13+side*2+5)%31
    if(k%6===0)continue
    const h=.27+(k%7)*.018
    const tone=[0x744731,0x4c2a26,0x162a45,0x963d34,0x194238][k%5]
    box(g,tone,x+(j-4.5)*.104,y+h/2+.029,.191,.098,h,.152)
    box(g,pale,x+(j-4.5)*.104,y+h*.8,.27,.087,.013,.005)
   }
  }
 }
 box(g,0x352731,0,.832,.31,2.16,1.65,.61)
 box(g,black,0,.78,.637,1.814,1.122,.114)
 box(g,gold,0,1.422,.628,2.244,.073,.1)
 box(g,0x423442,0,.188,.617,2.173,.116,.442)
 const fire=put(g,tile,paint.glass,0,.62,.705,1.58,.647,1)
 fire.scale.y*=-1
 fire.material=paint.glass.clone();fire.material.side=T.DoubleSide
 const flames=[group(g,0,.38,0),group(g,0,.38,0)]
 for(let i=-10;i<=10;i++){
  const x=.075*i,h=.163+.176*(1+cos(1.505*i)),color=i%2?0xed6a21:0xf9b635
  put(flames[i&1],taper,color,x,h*.5,.755,.076,h,.041,true).rotation.z=.26*sin(i*2)
  ball(g,lit,x,.454,.809,.056,h*.31,.047,true)
  beam(g,oak,[x-.12,.303,.85],[x+.137,.351,.78],.05)
 }
 flames.forEach(batch)
 put(g,tile,bloom,0,.662,.946,3.086,2.027,1)
 box(g,gold,0,2.284,.09,1.271,1.271,.082)
 put(g,tile,paint.fan,0,2.284,.143,1.222,1.222,1)
 for(const dir of [-1,1]){
  const side=group(g,dir*1.331,0,1.106,-dir*.908)
  side.scale.x=.52
  sofa(side,0,0,0,0x733731)
  contact(g,dir*1.33,.005,1.048,2.021,1.478,.79)
 }
 guest(g,1.306,1.184,-1.024,'black',animated)
 return flames
}
function piano(g,paint,contact){
 // Salon across from the fireplace. A grand piano with the lid raised.
 box(g,bronze,0,2.167,.08,2.623,1.356,.093)
 put(g,tile,paint.deco,0,2.167,.134,2.564,1.31,1)
 const p=group(g,-.288,0,1.104,.293)
 for(const [x,z] of [[-.87,.503],[.78,.487],[-.05,-.435]]){
  col(p,black,x,.394,z,.064,.794)
  col(p,gold,x,.074,z,.073,.074)
 }
 put(p,drum,black,0,.898,-.165,1.042,.277,.63)
 box(p,black,0,.895,.174,2.086,.283,.779)
 box(p,gold,0,.961,.167,2.101,.027,.827)
 box(p,black,0,.785,.622,1.966,.077,.326)
 for(let i=-21;i<=21;i++){
  box(p,milk,.044*i,.843,.642,.041,.043,.225)
  if(![2,6].includes((i+21)%7))box(p,black,.044*i+.021,.871,.599,.023,.029,.151)
 }
 const lid=group(p,-.083,1.503,-.057)
 lid.rotation.z=.495
 put(lid,drum,black,0,0,0,1.067,.053,.659)
 put(lid,drum,gold,0,-.036,0,1.071,.019,.666)
 beam(p,gold,[.521,.955,.145],[.836,1.941,.1],.023)
 batch(lid);batch(p)
 contact(g,-.28,.009,1.151,3.399,2.164,.85)
 for(const side of [-1,1]){
  leafTree(g,side*1.965,.512)
  box(g,bronze,side*1.554,1.918,.149,.144,.694,.257)
  col(g,milk,side*1.554,1.953,.289,.063,.926,true)
 }
}
function portal(g,side){
 const x=side*(radius-.13)
 box(g,ink,x,1.933,.217,.283,3.866,.463)
 box(g,teak,x,1.951,.435,.254,3.902,.092)
 for(const u of [-1,1]){
  box(g,gold,x+.101*u,1.9,.504,.019,3.8,.029)
  box(g,bronze,x+.077*u,1.9,.498,.009,3.8,.021)
 }
 for(const y of [.204,.299,2.796,2.914,3.002])box(g,gold,x,y,.263,.324,.044,.579)
 box(g,gold,x,1.657,.574,.13,.477,.177)
 for(let i=-1;i<=1;i++)col(g,milk,x+i*.064,1.659,.666,.023,.985-.34*Math.abs(i),true)
}
export function penthouse(scene,texture,contact,halo){
 const make=(w,h,draw)=>new T.MeshBasicMaterial({map:texture(w,h,draw)})
 const paint={
  panel:make(720,504,panel),fan:make(400,400,fan),cornice:make(384,384,cornice),
  mural:make(512,256,mural),glass:make(128,64,cabinet),
  deco:make(512,256,deco),east:make(512,256,(c,w,h)=>mural(c,w,h,true))
 }
 const bloom=new T.MeshBasicMaterial({map:halo,transparent:true,opacity:.57,depthWrite:false,blending:T.AdditiveBlending})
 const flooring=new T.PlaneGeometry(1,1,8,6)
 const deck=put(scene,flooring,make(1040,736,parquet),0,-.914,(depth-radius)/2,depth*2,depth+radius,1)
 deck.rotation.x=-PI/2
 deck.name='Parquet'
 // Continue the floor under the viewer in the reverse shot while preserving
 // the original line of glass beyond the front edge of the circular rug.
 const apron=put(scene,flooring,deck.material.clone(),0,-.915,-radius-4,14,8,1)
 apron.material.transparent=true;apron.material.depthWrite=false
 apron.rotation.x=-PI/2
 const sections=[]
 for(let n=-2;n<=2;n++){
  const a=n*PI/4
  const g=group(scene,sin(a)*depth,-.9,cos(a)*depth,PI+a)
  g.name=['Library','Wine sofa','Bar','Jade sofa','Grand piano'][n+2]
  const guests=[]
  const alcove=Math.abs(n)===1
  const extension=alcove?1.69:0
  const back=alcove?group(g,0,0,-extension):g
  if(alcove)bay(g,extension)
  put(back,tile,paint.panel,0,1.931,0,2*radius+.005,3.863,1)
  box(back,oak,0,.163,.087,2*radius,.326,.178)
  box(back,bronze,0,.257,.174,2*radius,.039,.034)
  box(back,ink,0,3.367,.149,2*radius,.81,.268)
  for(let i=0;i<3;i++){
   const y=2.98+i*.155
   box(back,bronze,0,y,.203,2*radius,.063,.261)
   box(back,lit,0,y+.043,.294,2*radius,.025,.086,true)
  }
  box(g,black,0,3.776,1.032,2*radius,.075,2.077,true)
  put(g,tile,paint.cornice,0,6.812,0,2*radius+.003,6,1)
  for(const y of [3.82,3.87,4.14])box(g,bronze,0,y,.05,2*radius,.018,.026,true)
  for(const side of [-1,1]){
   portal(g,side)
   put(g,tile,bloom,side*(radius-.13),1.687,.739,1.21,2.06,1)
  }
  let flames
  if(n===0)lounge(g,paint,contact,guests)
  else if(alcove){reading(back,paint,contact,guests,n);batch(back)}
  else if(n<0)flames=library(g,paint,contact,guests,bloom)
  else piano(g,paint,contact)
  batch(g)
  sections.push({g,guests,flames,x:sin(a),z:cos(a)})
 }
 return (forward,time)=>{
  const len=Math.hypot(forward.x,forward.z)||1
  const limit=-.38*len
  apron.material.opacity=Math.min(1,Math.max(0,forward.z/len*4))
  apron.visible=apron.material.opacity>0
  for(const {g,guests,flames,x,z} of sections){
   g.visible=x*forward.x+z*forward.z>limit
   if(!g.visible)continue
   if(flames){
    flames[0].scale.y=1+.106*sin(time*8.25)+.087*cos(time*14.2)
    flames[1].scale.y=.96+.137*sin(time*10.9)
   }
   for(const {torso,head,elbow,wrist,phase} of guests){
    const t=time+phase,breath=sin(t*1.941),nod=sin(3.922*t)
    const speaking=Math.max(0,sin(.7291*t))**2
    torso.rotation.x=.047+.014*breath+.048*speaking
    torso.rotation.y=.048*sin(t*.945)
    const sip=Math.min(1,Math.max(0,(sin(.616*t)-.79)*6))
    const lift=sip*sip*(3-2*sip)
    elbow.rotation.x=-.34*lift
    wrist.rotation.set(.34*lift,-1.126*lift,.124*lift,'XZY')
    head.rotation.x=.067*nod*speaking+.044*sin(.743*t)+.099*lift
    head.rotation.y=(.223*sin(.802*t)+.137*sin(.73+t*.483))*(1-lift)+.122*lift
   }
  }
 }
}
