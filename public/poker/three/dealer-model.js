import * as T from './three.js'
import {studio,child,loft,cloth,seat,legs,tailoring,sleeves} from './actors.js'
import {face} from './faces.js'
import {batch} from './batch.js'

const {sin,cos,PI,abs,max,min}=Math
const skin=0xe9ae8c,gold=0xffbf53,stone=0x0dd6ad,ivory=0xffefdb,shade=0xbd9e93
const velvet=0x0d202e,satin=0x096660,ink=0x0c1629,rise=.109
const clamp=(t,a=0,b=1)=>min(b,max(a,t))
const mix=(a,b,f)=>a+(b-a)*f

function uniform(g,tools){
 const {mesh,orb,line}=tools
 const section=[
  [-.253,.229,.114,.022],[-.176,.257,.142,.018],[-.062,.229,.151,.012],
  [.05,.193,.157,.015],[.111,.199,.163,.016],[.174,.229,.188,.024],
  [.239,.252,.208,.029],[.292,.26,.204,.022],[.348,.274,.178,.013],
  [.393,.292,.153,.008],[.423,.278,.137,.005],[.449,.208,.118,.003],[.47,.126,.1,.006]
 ]
 mesh(g,cloth(section,32,[.54,.58,.76,.87,.97,1.16,1.2,1.1,.97,.91,.87,.83,.76]),velvet)
 const {surface,trim,panel}=tailoring(g,section,tools)
 mesh(g,cloth([[.412,.107,.096,.009],[.46,.1,.099,.014],[.51,.094,.098,.022],
   [.56,.092,.099,.032],[.615,.103,.11,.041],[.68,.113,.117,.05]],20,[.79,.83,.99,.9,.61,.6]),skin)
 // Pressed placket under the V-shaped velvet waistcoat, with a standing collar.
 panel(ivory,[[.110,-.007,.007],[.174,-.048,.048],[.239,-.077,.077],
  [.292,-.09,.09],[.348,-.104,.104],[.393,-.115,.115],
  [.423,-.121,.121],[.449,-.121,.121],[.47,-.11,.11]],.011,1,12,.36)
 mesh(g,cloth([[.4,.129,.127,.012],[.448,.125,.123,.017],[.48,.115,.117,.02],
  [.502,.11,.114,.021],[.511,.106,.109,.022]],22,[.82,.94,1,.95,.77]),ivory)
 trim(shade,[[-.014,.135],[-.014,.174],[-.014,.239],[-.014,.292],[-.014,.348],[-.014,.393]],.0025,false,.017)
 for(const s of [-1,1]){
  const lapel=[[-.019,.002,.006],[.05,.001,.04],[.111,.003,.075],[.174,.042,.114],
   [.239,.073,.149],[.292,.088,.166],[.348,.1,.178],[.393,.11,.181],[.423,.114,.17],
   [.449,.113,.144],[.47,.098,.115]]
  panel(satin,lapel,.016,s,10,1)
  trim(gold,lapel.slice(2).map(([y,x])=>[x*s,y]),.0049,true,.02)
  trim(ink,lapel.map(([y,x,a])=>[a*s,y]),.005,false,.018)
  trim(0x468381,lapel.slice(3,-1).map(([y,x,a])=>[(a-.009)*s,y]),.002,false,.024)
  trim(satin,[[s*.132,-.164],[s*.118,-.062],[s*.117,.05],[s*.12,.111],
   [s*.143,.174],[s*.17,.239],[s*.184,.292],[s*.195,.348],[s*.206,.393]],.0027,false,.006)
  // A herringbone inlay, cut on the bias, framing the velvet waistcoat.
  for(let k=0;k<7;k++){
   const y=.151+.032*k
   const x=.05+.324*(y-.148)
   trim(0xe5bc75,[[s*(x-.005),y+.004],[s*(x+.019),y-.009],[s*(x+.044),y+.011]],.0036,true,.034)
  }
  trim(0x24605c,[[s*.118,.105],[s*.169,.18],[s*.186,.238],[s*.201,.29],[s*.215,.349],
   [s*.22,.397],[s*.196,.428]],.005,false,.013)
  for(const x of [.033,.051]){
   trim(0xd2ac9e,[[s*x,.224],[s*x,.271],[s*x,.295],[s*x,.351]],.004,false,.023)
   trim(ivory,[[s*(x+.005),.224],[s*(x+.005),.271],[s*(x+.005),.295],[s*(x+.005),.351]],.0034,false,.026)
  }
  // Turned-back collar points and folded silk bow.
  panel(ivory,[[.334,.09,.094],[.37,.061,.109,.029],[.393,.049,.12,.036],
   [.423,.023,.127,.038],[.446,.021,.128,.037],[.462,.028,.116,.03],[.48,.074,.1,.023]],.027,s,9,.59)
  trim(shade,[[s*.091,.337],[s*.061,.37],[s*.049,.393,.194],[s*.026,.424,.184]],.003,false,.032)
  const wing=mesh(g,cloth([[.012,.018,.012],[.034,.031,.023],[.064,.047,.026],
   [.096,.056,.027],[.109,.052,.024],[.114,.038,.018],[.117,.021,.011]],16,
   [.61,.88,1.04,1.19,.98,.82,.58]),0x073039)
  wing.position.set(0,.399,.214)
  wing.rotation.z=-s*(PI/2-.083)
  for(const f of [-1,1])line(g,satin,[[s*.024,.401,.235],[s*.048,.404+f*.009,.239],
   [s*.084,.407+f*.024,.239],[s*.109,.407+f*.032,.228]],.0045)
  line(g,gold,[[s*.054,.442,.218],[s*.086,.459,.217],[s*.101,.459,.215]],.0028,true)
 }
 // Draped watch chain from the lower button to the welt pocket.
 trim(gold,[[.005,.081],[.065,.034],[.136,.039],[.181,.095],[.19,.143]],.0046,true,.046)
 trim(gold,[[.005,.081],[.053,.062],[.113,.062],[.159,.096],[.19,.143]],.0032,true,.046)
 trim(0x155b5c,[[.118,.131],[.165,.142],[.21,.158]],.014,false,.017)
 orb(g,ink,0,.4,.231,.036,.034,.025,false,14,8)
 orb(g,gold,0,.4,.245,.025,.025,.015,true,14,8)
 orb(g,stone,0,.4,.255,.018,.018,.012,false,14,8)
 orb(g,0xfff9e7,-.005,.406,.266,.005,.006,.003)
 for(const y of [.173,.24,.306,.356]){
  orb(g,ink,0,y,surface(0,y,.02),.01,.01,.008)
  orb(g,gold,0,y,surface(0,y,.026),.005,.005,.004,true,8,5)
 }
 for(const y of [.081,.003,-.075]){
  const z=surface(0,y,.021)
  orb(g,gold,0,y,z,.015,.015,.009,true)
  orb(g,ink,0,y,z+.006,.009,.009,.004)
 }
 // Curved gold pin. Engraving is raised geometry, also readable in the CPU renderer.
 const badge=child(g,.177,.264,surface(.177,.264,.035))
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
 const radii=[1.15,1.08,1.03,1.07,.98,.95,.97,.91,.88,.82,.56,.024]
 const index=[],rgb=[],skinTone=new T.Color(skin),polish=new T.Color(0xb63050)
 for(let digit=0;digit<5;digit++){
  for(let j=0;j<rings.length;j++)for(let i=0;i<sides;i++){
   const a=(digit*rings.length+j)*sides+i,b=a+(i===sides-1?1-sides:1)
   if(j>0)index.push(a-sides,b-sides,a,a,b-sides,b)
   const nail=i>=1&&i<=4&&j>=7&&j<=10
   const c=nail?polish:skinTone
   const f=nail?1:j===0?.86:j>8?.95:1
   rgb.push(c.r*f,c.g*f,c.b*f)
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
 mesh(upper,cloth([[-.117,.018,.019],[-.109,.058,.056],[-.088,.094,.091],
  [-.051,.116,.115],[.008,.119,.116],[.048,.115,.113],[.098,.106,.1],
  [.155,.093,.09],[.227,.085,.082],[.291,.081,.079],[.322,.088,.085],
  [.349,.08,.08],[.38,.084,.081],[.413,.074,.072],[.442,.05,.049],[.455,.017,.017]],
  18,[.74,.89,.99,1,.92,.86,.78,.77,.78,.7,.75,.62,.7,.67,.64,.61]),ivory)
 mesh(lower,cloth([[-.073,.028,.029],[-.048,.065,.062],[-.021,.08,.077],[.017,.088,.087],
  [.051,.092,.094],[.072,.086,.082],[.088,.089,.088],[.113,.083,.082],
  [.178,.075,.071],[.238,.068,.065],[.258,.071,.069],[.279,.063,.064],
  [.293,.056,.054]],16,[.66,.71,.77,.82,.91,.72,.88,.93,.9,.83,.77,.7,.67]),ivory)
 // Two-tone velvet sleeve garters, with an emerald at the outer edge.
 mesh(upper,cloth([[.116,.104,.1],[.132,.106,.101],[.16,.1,.095],[.193,.093,.09],[.209,.09,.089]],
  18,[.74,1,1.24,.97,.84]),satin)
 for(const [y,r] of [[.117,.106],[.158,.103],[.195,.096]])rod(upper,gold,[0,y,0],[0,y+.007,0],r,r-.001,true,16)
 orb(upper,gold,-s*.099,.157,.006,.012,.033,.022,true,9,7)
 orb(upper,stone,-s*.109,.157,.006,.006,.023,.013,false,7,6)
 rod(lower,shade,[0,.277,0],[0,.293,0],.071,.07,false,14)
 rod(lower,ivory,[0,.283,0],[0,.35,0],.072,.059,false,16)
 rod(lower,velvet,[0,.28,0],[0,.303,0],.074,.069,false,16)
 rod(lower,gold,[0,.299,0],[0,.304,0],.07,.0696,true,16)
 rod(lower,gold,[0,.338,0],[0,.344,0],.0615,.0606,true,14)
 rod(lower,skin,[0,.333,0],[0,.393,0],.046,.032,false,12)
 orb(lower,gold,-s*.064,.317,.016,.012,.018,.018,true)
 orb(lower,stone,-s*.074,.317,.018,.008,.012,.012)
 const palm=loft([[-.027,.029,.023],[-.012,.04,.032],[.032,.055,.031],
  [.063,.057,.024],[.082,.053,.018],[.093,.037,.009]],12)
 mesh(hand,palm.rotateX(PI/2),skin)
 orb(hand,skin,-s*.029,-.011,.037,.031,.025,.038)
 const flex=fingers(hand,s)
 batch(upper);batch(lower);batch(hand)
 const solve=sleeves(upper,lower,hand,s,.919,.266,.396)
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
 head.root.position.set(0,.57,.05)
 head.root.scale.setScalar(.98)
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
  const nod=.095+.146*focus+.023*sin(time*1.51)
  head.root.rotation.set(nod-pitch,turn*.441+scanning*(1-focus)-yaw,.024*sin(time*.77)-.024*turn,'YXZ')
  const close=clamp(1-abs((time%4.73)-1.52)/.138)
  head.animate({talk,blink:min(1,close*1.42),smile:.354-.144*focus+.067*sin(time*.95),
   lookX:.36*look+.221*turn+.24*sin(time*.91)*(1-focus),lookY:-.21-.51*focus+.083*breathing})
  const pause=(time+1.02)%8.3
  const tap=!working&&pause<1?sin(PI*pause)**2*sin(PI*2*pause)**2:0
  rightHand(body,right,tap);leftHand(body,left)
 }
 update()
 return {root,update}
}
