import * as T from './three.js'
import {studio,child,loft,seat,legs,tailoring,sleeves} from './actors.js'
import {face} from './faces.js'
import {batch} from './batch.js'

const {sin,cos,PI,abs,max,min}=Math
const skin=0xe9ae8c,gold=0xedb657,stone=0x0a967f,ivory=0xfff6e7,shade=0xcfc8c0
const velvet=0x192034,satin=0x2e3953,ink=0x121425,rise=.109
const clamp=(t,a=0,b=1)=>min(b,max(a,t))
const mix=(a,b,f)=>a+(b-a)*f

function uniform(g,tools){
 const {mesh,orb,line}=tools
 const section=[
  [-.253,.229,.114,.022],[-.176,.257,.142,.018],[-.062,.229,.151,.012],
  [.05,.202,.157,.015],[.111,.209,.163,.016],[.174,.232,.188,.024],
  [.239,.254,.208,.029],[.292,.262,.2,.022],[.348,.267,.177,.013],
  [.393,.279,.151,.008],[.423,.263,.129,.005],[.446,.207,.108,.003],[.462,.123,.095,.006]
 ]
 mesh(g,loft(section,32),velvet)
 const {surface,trim,panel}=tailoring(g,section,tools)
 mesh(g,loft([[.412,.105,.093,.009],[.46,.093,.099,.014],[.51,.086,.092,.022],
   [.561,.088,.095,.036],[.626,.108,.099,.057]],18),skin)
 // Pressed placket under the V-shaped velvet waistcoat, with a standing collar.
 panel(ivory,[[.110,-.007,.007],[.174,-.048,.048],[.239,-.077,.077],
  [.292,-.09,.09],[.348,-.104,.104],[.393,-.115,.115],
  [.423,-.121,.121],[.446,-.121,.121],[.462,-.11,.11]],.009,1,12)
 mesh(g,loft([[.406,.124,.127,.012],[.448,.122,.119,.017],[.48,.111,.115,.02],
  [.494,.103,.113,.02]],20),ivory)
 trim(shade,[[-.013,.135],[-.013,.174],[-.013,.239],[-.013,.292],[-.013,.348],[-.013,.393]],.0025,false,.011)
 for(const s of [-1,1]){
  const lapel=[[-.019,.002,.006],[.05,.001,.042],[.111,.003,.077],[.174,.042,.109],
   [.239,.073,.136],[.292,.088,.154],[.348,.1,.168],[.393,.11,.168],[.423,.114,.156],
   [.446,.113,.141],[.462,.098,.115]]
  panel(satin,lapel,.014,s)
  trim(gold,lapel.slice(2).map(([y,x])=>[x*s,y]),.0034,true,.016)
  trim(ink,lapel.map(([y,x,a])=>[a*s,y]),.003,false,.016)
  trim(satin,[[s*.132,-.164],[s*.118,-.062],[s*.117,.05],[s*.12,.111],
   [s*.143,.174],[s*.171,.239],[s*.192,.292],[s*.225,.348],[s*.256,.393]],.0027,false,.006)
  // Turned-back collar points and folded silk bow.
  panel(ivory,[[.334,.09,.094],[.37,.061,.109,.029],[.393,.049,.12,.036],
   [.423,.023,.127,.038],[.446,.021,.128,.037],[.462,.028,.116,.03],[.48,.074,.1,.023]],.027,s)
  trim(shade,[[s*.091,.337],[s*.061,.37],[s*.049,.393,.194],[s*.026,.424,.184]],.003,false,.032)
  const wing=mesh(g,loft([[.014,.018,.013],[.046,.035,.018],[.077,.044,.022],
   [.087,.042,.018],[.092,.032,.013]],12),ink)
  wing.position.set(0,.407,.188)
  wing.rotation.z=-s*(PI/2-.062)
  for(const f of [-1,1])line(g,satin,[[s*.019,.408,.201],[s*.041,.409+f*.007,.204],
   [s*.072,.413+f*.022,.205],[s*.086,.412+f*.023,.201]],.003)
 }
 orb(g,ink,0,.407,.2,.027,.026,.021)
 orb(g,gold,0,.407,.216,.013,.013,.008,true,12)
 orb(g,stone,0,.407,.222,.009,.009,.006)
 for(const y of [.178,.242,.303,.356]){
  orb(g,ink,0,y,surface(0,y,.013),.0075,.0075,.005)
 }
 for(const y of [.081,.003,-.075]){
  const z=surface(0,y,.021)
  orb(g,gold,0,y,z,.015,.015,.009,true)
  orb(g,ink,0,y,z+.006,.009,.009,.004)
 }
 // Curved gold pin. Engraving is raised geometry, also readable in the CPU renderer.
 const badge=child(g,.179,.28,surface(.179,.28,.020))
 badge.rotation.set(.18,.61,.035,'YXZ')
 orb(badge,gold,0,0,0,.059,.023,.011,true,20,9)
 orb(badge,ink,0,0,.004,.053,.018,.008,false,20,8)
 const letter=pts=>line(badge,0xffda82,pts.map(([x,y])=>[x*.001,y*.001,.013]),.0019,false,pts.length===2?1:4,4)
 for(const ends of [[[-23,9],[-23,-9]],[[-23,-9],[-11,-9]],[[-3,9],[-3,-9]],
  [[6,-9],[14,9]],[[14,9],[22,-9]],[[10,-3],[19,-3]]])letter(ends)
 for(const s of [-1,1])orb(badge,gold,s*.037,0,.009,.004,.004,.003,true,8,4)
 batch(badge)
 batch(g)
}

// Five tapered fingers share one dynamic mesh per hand. The first ring is
// embedded in the palm, the final ring follows a contact point on the paper.
function fingers(hand,s){
 const geo=new T.BufferGeometry(),sides=10
 const rings=[0,.21,.38,.48,.57,.66,.74,.82,.89,.945,.985,1]
 const radii=[1.14,1.04,1.01,1.05,.94,.91,.95,.88,.85,.79,.52,.024]
 const index=[],rgb=[],skinTone=new T.Color(skin),polish=new T.Color(0x9e3042)
 for(let digit=0;digit<5;digit++){
  for(let j=0;j<rings.length;j++)for(let i=0;i<sides;i++){
   const a=(digit*rings.length+j)*sides+i,b=a+(i===sides-1?1-sides:1)
   if(j>0)index.push(a-sides,b-sides,a,a,b-sides,b)
   const nail=i>=1&&i<=4&&j>=7&&j<=10
   const c=nail?polish:skinTone
   rgb.push(c.r,c.g,c.b)
  }
 }
 const p=new T.BufferAttribute(new Float32Array(rgb.length),3).setUsage(T.DynamicDrawUsage)
 geo.setIndex(index)
 geo.setAttribute('position',p)
 geo.setAttribute('color',new T.Float32BufferAttribute(rgb,3))
 const model=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,roughness:.59}))
 model.name='Fingers';model.userData.animate=true
 model.frustumCulled=false
 hand.add(model)
 const v=()=>new T.Vector3()
 const start=v(),end=v(),a=v(),b=v(),mid=v(),tangent=v(),across=v(),back=v(),axis=v().set(1,0,0)
 const inv=new T.Quaternion()
 const cs=Array.from({length:sides},(_,i)=>cos(2*PI*i/sides))
 const sn=Array.from({length:sides},(_,i)=>sin(2*PI*i/sides))
 function curve(id,r){
  let k=id*sides*rings.length
  for(let j=0;j<rings.length;j++){
   const t=rings[j],u=1-t
   mid.copy(start).multiplyScalar(u*u*u).addScaledVector(a,3*t*u*u).addScaledVector(b,3*t*t*u).addScaledVector(end,t*t*t)
   tangent.copy(start).multiplyScalar(-u*u).addScaledVector(a,u*(u-2*t)).addScaledVector(b,t*(2*u-t)).addScaledVector(end,t*t)
   back.crossVectors(tangent,axis).normalize()
   across.crossVectors(back,tangent).normalize()
   const size=r*radii[j]
   for(let i=0;i<sides;i++){
    const x=cs[i]*size,y=sn[i]*size
    p.setXYZ(k++,mid.x+x*across.x+y*back.x,mid.y+x*across.y+y*back.y,mid.z+x*across.z+y*back.z)
   }
  }
 }
 const target=v()
 const pitchCurl=[.035,.022,.015,.009]
 return (goal,contact,edge,lift,grip,tap)=>{
  const {x,y,z,height=.052,pose}=goal
  inv.copy(hand.quaternion).invert()
  const packet=pose==='packet'?contact:0
  const pitch=pose==='pitch'?contact:0
  const sweep=pose==='sweep'?contact:0
  const bottom=y-height*.5
  for(let i=0;i<4;i++){
   const dx=s*(i-1.5)*.026
   const reach=[.086,.096,.088,.072][i]
   const spread=(1-grip)*.17+sweep*.095
   start.set(dx,0,.076-(i===3?.007:0))
   const curl=.015+pitch*pitchCurl[i]*grip+sweep*.018*grip+grip*.007-tap*(i===0?.022:i===1?.009:0)
   end.set(dx*(1+spread),-curl,start.z+reach)
   if(packet){
    // Catch the outer edges during a riffle. As the squared deck rises,
    // the hand rotates underneath and the fingertips support the bottom.
    target.set(x+s*(edge+mix(.006,-.027-.023*i,lift)),
     mix(max(.014,y+(.026-i*.014)),bottom-.012-i*.002,lift),
     z+.066-.015*i)
    target.sub(hand.position).applyQuaternion(inv)
    end.lerp(target,packet)
   }
   a.copy(start);a.z+=reach*.42;a.y+=.003
   b.copy(end);b.z-=reach*.29;b.y+=.011+.009*packet
   curve(i,i===3?.011:.0126)
  }
  start.set(-s*.032,-.005,.021)
  end.set(-s*(.087-.01*grip),-.036-.016*grip-.021*pitch*grip,.086+.011*pitch)
  if(packet){
   target.set(x+s*(edge-.022-.012*grip),y+height*.5+.009,z-.016)
   target.sub(hand.position).applyQuaternion(inv)
   end.lerp(target,packet)
  }
  a.copy(start);a.x-=s*.043;a.y-=.009;a.z+=.012
  b.copy(end);b.x-=s*.012;b.y+=.012;b.z-=.035
  curve(4,.0165)
  p.needsUpdate=true
  geo.computeVertexNormals()
 }
}

function dealerArm(root,s,tools){
 const {mesh,orb,rod}=tools
 const upper=child(root),lower=child(root),hand=child(root)
 hand.name=s<0?'Right hand':'Left hand'
 // Tapered shirt sleeves with the fabric gathered at the elbow.
 mesh(upper,loft([[-.088,.013,.016],[-.076,.053,.049],[-.049,.085,.083],
  [-.004,.106,.102],[.052,.11,.104],[.136,.097,.093],[.231,.087,.082],
  [.291,.081,.079],[.322,.086,.086],[.349,.079,.079],[.38,.084,.081],
  [.408,.073,.066],[.434,.046,.045],[.446,.01,.01]],16),ivory)
 mesh(lower,loft([[-.06,.041,.034],[-.021,.075,.074],[.017,.083,.082],
  [.051,.087,.088],[.072,.081,.077],[.088,.085,.083],[.113,.081,.078],
  [.178,.075,.071],[.238,.068,.065],[.258,.071,.069],[.279,.063,.064],
  [.293,.056,.054]],14),ivory)
 rod(lower,shade,[0,.277,0],[0,.293,0],.068,.068,false,14)
 rod(lower,ivory,[0,.283,0],[0,.35,0],.07,.059,false,14)
 rod(lower,gold,[0,.338,0],[0,.344,0],.0615,.0606,true,14)
 rod(lower,skin,[0,.333,0],[0,.393,0],.046,.032,false,12)
 orb(lower,gold,-s*.062,.313,.016,.009,.015,.015,true)
 orb(lower,stone,-s*.069,.313,.018,.006,.01,.01)
 const palm=loft([[-.027,.029,.023],[-.012,.04,.032],[.032,.055,.031],
  [.063,.057,.024],[.082,.053,.018],[.093,.037,.009]],12)
 mesh(hand,palm.rotateX(PI/2),skin)
 orb(hand,skin,-s*.029,-.011,.037,.031,.025,.038)
 const flex=fingers(hand,s)
 batch(upper);batch(lower);batch(hand)
 const solve=sleeves(upper,lower,hand,s,.919,.255,.396)
 let previous
 return (body,goal,tap=0)=>{
  // During idle only shoulders and sleeves move. Avoid rebuilding vertices.
  const {pose,x,y,z,engagement=1,width=.18,height=.052,yaw=0}=goal
  const grip=mix(.13,goal.grip??.3,engagement)
  if(previous&&previous.x===x&&previous.y===y&&previous.z===z&&previous.pose===pose&&
    previous.yaw===yaw&&previous.width===width&&previous.height===height&&previous.grip===grip&&
    previous.engagement===engagement&&previous.tap===tap){
   solve(body);return
  }
  previous={x,y,z,pose,yaw,width,height,grip,engagement,tap}
  const hold=pose==='packet'?engagement:0
  const sweep=pose==='sweep'?engagement:0
  const pitch=pose==='pitch'?engagement:0
  const edge=min(.5*width/max(.001,abs(cos(yaw))),.5*width/.715/max(.001,abs(sin(yaw))))
  const lift=clamp((y-height/2-.052)/.071)
  const gripY=max(.066,y+.015-lift*(height/2+.045))
  const reach=.118+.051*pitch-.027*sweep
  hand.position.set(x+s*mix(reach,edge+.068-.023*lift,hold),
   mix(y+.055+.012*grip,gripY,hold),z-mix(.115-.046*pitch,.089,hold))
  const flick=pitch*clamp((.86-(goal.grip??.86))/.62)
  hand.rotation.set(mix(.125-.153*flick,.045,hold),-s*mix(.599+.435*pitch-.162*sweep-.237*flick,.26+.37*lift,hold),
   -s*mix(.135+.15*pitch-.112*flick,.998+1.668*lift,hold),'YXZ')
  solve(body)
  flex(goal,engagement,edge,lift,grip,tap)
 }
}

export function dealerModel(){
 const root=new T.Group(),base=child(root,0,rise,0),body=child(root)
 root.name='Lia'
 const tools=studio()
 seat(base,1,tools,rise)
 legs(base,1,velvet,tools,rise)
 batch(base)
 uniform(body,tools)
 const head=face(16,skin)
 body.add(head.root)
 head.root.position.set(0,.553,.054)
 head.root.scale.setScalar(.978)
 const rightHand=dealerArm(root,-1,tools),leftHand=dealerArm(root,1,tools)
 const rest={pose:'rest',x:-.18,y:.012,z:.65,grip:.13}
 const holding={pose:'packet',x:.12,y:.154,z:.702,yaw:-.18,grip:.82}
 let first=true,lean=0,turn=0,focus=0
 function update({time=0,dt=.016,mode='idle',look=0,talk=0,right=rest,left=holding}={}){
  const a=first?1:1-Math.exp(-clamp(dt,0,.12)*9)
  first=false
  const scanning=sin(time*.571)*.13
  const breathing=sin(time*1.78)
  const working=mode!=='idle'
  const down=mode==='gather'||mode==='shuffle'
  turn=mix(turn,clamp(look,-1,1),a)
  focus=mix(focus,down?1:working?.48:0,a)
  lean=mix(lean,.086+focus*.138+.032*(right.z-.65)/.12,a)
  const pitch=lean+breathing*.009,yaw=.14*turn+.017*sin(time*.73)
  const tilt=-.035*turn+.009*sin(time*.86)
  body.rotation.set(pitch,yaw,tilt,'YXZ')
  body.position.set(-.17*sin(tilt),rise+.162*(cos(pitch)*cos(tilt)-1)+.004*breathing,.018+.162*sin(pitch))
  body.updateMatrix()
  const nod=.121+.15*focus+.023*sin(time*1.51)
  head.root.rotation.set(nod-pitch,turn*.441+scanning*(1-focus)-yaw,.024*sin(time*.77)-.024*turn,'YXZ')
  const close=clamp(1-abs((time%4.73)-1.52)/.138)
  head.animate({talk,blink:min(1,close*1.42),smile:.386-.21*focus+.074*sin(time*.95),
   lookX:.36*look+.221*turn+.24*sin(time*.91)*(1-focus),lookY:-.21-.51*focus+.083*breathing})
  const pause=(time+1.02)%8.3
  const tap=!working&&pause<1?sin(PI*pause)**2*sin(PI*2*pause)**2:0
  rightHand(body,right,tap);leftHand(body,left)
 }
 update()
 return {root,update}
}
