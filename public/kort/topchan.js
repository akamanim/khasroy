import * as T from '../poker/three/three.js'
import {child, loft, studio} from '../poker/three/actors.js'
import {batch} from '../poker/three/batch.js'
const {PI, sin, cos}=Math
const walnut=0x693826, dark=0x301a1a, honey=0xab6841, bronze=0xb27c42, gold=0xf9c775
const {mesh,orb,rod,line}=studio()
const turned=(g,x,z,rows,c,n=12,metal=false)=>{
 const p=mesh(g,loft(rows.map(([y,r])=>[y,r,r]),n),c,metal)
 p.position.set(x,0,z)
 return p
}
function box(g,x,y,z,w,h,d,c,m=false){
 const p=mesh(g,new T.BoxGeometry(w,h,d),c,m)
 p.position.set(x,y,z)
 return p
}
function canvasMap(n,draw){
 const cv=document.createElement('canvas')
 cv.width=cv.height=n
 const c=cv.getContext('2d')
 c.scale(n/1024,n/1024)
 draw(c)
 const map=new T.CanvasTexture(cv)
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=4
 return map
}
function knot(c,x,y,s,colors,thick){
 c.save()
 c.translate(x,y)
 c.scale(s/100,s/100)
 for(let i=0;i<4;i++){
  c.lineWidth=thick
  c.strokeStyle=colors[i%colors.length]
  c.beginPath()
  c.moveTo(0,-98); c.lineTo(30,-68); c.lineTo(12,-50); c.lineTo(29,-33); c.lineTo(51,-55)
  c.lineTo(51,-25); c.lineTo(25,-25); c.lineTo(25,-51); c.lineTo(55,-51)
  c.lineTo(33,-29); c.lineTo(50,-12); c.lineTo(68,-30); c.lineTo(98,0)
  c.stroke()
  c.beginPath()
  c.moveTo(0,-72); c.lineTo(10,-62); c.lineTo(-10,-62); c.closePath()
  c.fillStyle=c.strokeStyle;c.fill()
  c.rotate(PI/2)
 }
 for(const a of [0,PI/4]){
  c.rotate(a)
  c.strokeRect(-20,-20,40,40)
 }
 c.restore()
}
function textile(carpet){
 return canvasMap(1024,c=>{
  const rect=(inset,color,line=0)=>{
   c.fillStyle=c.strokeStyle=color;c.lineWidth=line||1
   if(line)c.strokeRect(inset,inset,1024-2*inset,1024-2*inset)
   else c.fillRect(inset,inset,1024-2*inset,1024-2*inset)
  }
  const g=c.createRadialGradient(485,432,75,512,512,680)
  g.addColorStop(0,carpet?'#b43d32':'#1c665b')
  g.addColorStop(.73,carpet?'#6d1e27':'#104136')
  g.addColorStop(1,carpet?'#341423':'#09201d')
  rect(0,g)
  if(carpet){
   for(let i=0;i<7;i++)for(let j=0;j<7;j++){
    const x=134+i*126,y=134+j*126
    c.save(); c.translate(x,y); c.rotate(PI/4)
    rectDiamond(c,41,'#2d2934');rectDiamond(c,38,'#ebb471');rectDiamond(c,34,'#472330')
    c.restore()
    knot(c,x,y,47,['#e9b38a','#ed754c'],6)
    knot(c,x-63,y-63,36,['#e9a779','#60a3a2'],9)
   }
  }else{
   c.save()
   c.translate(512,512)
   c.strokeStyle='#9ecc941e';c.lineWidth=2
   for(let i=0;i<8;i++){
    c.rotate(PI/4)
    c.beginPath()
    c.moveTo(0,-301); c.bezierCurveTo(12,-253,124,-245,42,-131); c.lineTo(0,-92)
    c.lineTo(-42,-131); c.bezierCurveTo(-124,-245,-12,-253,0,-301);c.stroke()
   }
   knot(c,0,0,130,['#fbd68631'],2.3)
   knot(c,0,0,94,['#fbd68642'],3)
   c.restore()
  }
  rect(31,carpet?'#2a2936':'#12352e',61)
  for(const v of [6,57,63])rect(v,carpet?'#f9b885':'#d0a563',v===6?5:2)
  for(let j=0;j<4;j++){
   c.save();c.translate(512,512);c.rotate(j*PI/2)
   for(let i=-10;i<=10;i++){
    if(carpet || Math.abs(i)===10)knot(c,48*i,-480,22,['#ffd48a','#b8784b'],7)
    else{
     c.save();c.translate(i*48,-480)
     c.strokeStyle='#d49c53';c.lineWidth=2.5
     c.beginPath();c.moveTo(-24,0);c.lineTo(-8,16);c.lineTo(8,0);c.lineTo(0,-8)
     c.lineTo(-4,-4);c.lineTo(0,0);c.stroke()
     c.rotate(PI)
     c.beginPath();c.moveTo(-24,0);c.lineTo(-8,16);c.lineTo(8,0);c.lineTo(0,-8);c.lineTo(-4,-4);c.lineTo(0,0);c.stroke()
     c.rotate(PI/4);c.fillStyle='#ebc17a';c.fillRect(7,-11,4,4);c.restore()
    }
   }
   if(!carpet){
    c.translate(-404,-404)
    c.rotate(PI/4)
    knot(c,0,0,62,['#dbb376','#997244'],4)
   }
   c.restore()
  }
  const pool=(x,y,r,color)=>{
   const gg=c.createRadialGradient(x,y,0,x,y,r)
   gg.addColorStop(0,color+'6f'); gg.addColorStop(1,color+'00')
   rect(0,gg)
  }
  if(!carpet){
   pool(902,902,339,'#f6993d')
   pool(250,186,214,'#002229')
  }else{
   rect(0,'#16122640')
   for(const x of [86,936])for(const y of [86,936])pool(x,y,282,'#e07636')
  }
  // Fine yarn flecks. Fixed seed keeps the weave identical on every device.
  const a=c.getImageData(0,0,1024,1024), px=a.data
  let r=74
  for(let i=0;i<px.length;i+=4){
   r=Math.imul(r,1664525)+1013904223|0
   const t=(r>>27)*.56+((i&4)?1.1:-1.1)
   for(let j=0;j<3;j++)px[i+j]+=t
  }
  c.putImageData(a,0,0)
 })
}
function rectDiamond(c,d,color){c.fillStyle=color;c.fillRect(-d,-d,d*2,d*2)}
function ikat(warm){
 const map=canvasMap(512,c=>{
  c.fillStyle=warm?'#7d172b':'#11575a'
  c.fillRect(0,0,1024,1024)
  const colors=warm?['#e0875d','#fee3af','#ac4941']:['#71b3a2','#eabb76','#2e8288']
  c.globalAlpha=.63
  for(let j=0;j<=8;j++)for(let i=-1;i<=5;i++){
   const x=(i+.5*(j%2))*245,y=j*128
   c.save()
   c.translate(x,y)
   c.scale(1,.86)
   c.rotate(PI/4)
   c.strokeStyle=colors[2];c.lineWidth=8
   c.strokeRect(-62,-62,124,124)
   c.strokeStyle=colors[1];c.lineWidth=3
   c.strokeRect(-54,-54,108,108)
   c.restore()
   knot(c,x,y,57,colors,5)
  }
  for(const k of [0,1]){
   c.save()
   c.translate(k*1024,0)
   c.scale(1-2*k,1)
   for(const [x,w] of [[1,4],[12,2],[21,7],[47,3]]){
    c.fillStyle=colors[1];c.fillRect(x,0,w,1024)
   }
   c.restore()
  }
 })
 return new T.MeshStandardMaterial({map,roughness:.93})
}
function discMap(color,glare=false){
 return canvasMap(128,c=>{
  const g=c.createRadialGradient(512,512,0,512,512,512)
  for(const [t,a] of (glare?[[0,'fd'],[.11,'cf'],[.19,'65'],[.43,'29'],[1,'00']]:[[0,'c8'],[.47,'6b'],[1,'00']]))g.addColorStop(t,color+a)
  c.fillStyle=g;c.fillRect(0,0,1024,1024)
 })
}
function panel(g,x,y,z,w,d,mat){
 const o=new T.Mesh(new T.PlaneGeometry(w,d),mat)
 o.rotation.x=-PI/2
 o.position.set(x,y,z);g.add(o)
 return o
}
// The cafe surrounds the table, so the architecture, lamps and neighbouring
// games stay registered to the same floor when the camera is turned.
const bayAngle=.09, floorY=-.812, distance=4.87
// Orientations are offset to keep a clear passage and a line of sight
// between the two nearest tables down to the tea counter.
const tableYaw=[-.448,.335,.018,-.158,.638,-.21]
function parquet(){
 return canvasMap(1024,c=>{
  c.fillStyle='#301618'; c.fillRect(0,0,1024,1024)
  let seed=29
  const rand=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  c.save();c.translate(512,512);c.rotate(.43)
  for(let i=-25;i<26;i++){
   for(let j=-5;j<=4;j++){
    const x=j*211+(i%2?106:0),y=i*29
    c.fillStyle='hsl('+(14+rand()*7)+' 39% '+(22+rand()*8)+'%)'
    c.fillRect(x,y,210,28)
    c.fillStyle='#fed48e27'; c.fillRect(x,y,210,1)
    for(let k=0;k<28;k++){
     c.fillStyle=k%4?'#160e1a17':'#ffc68212'
     c.fillRect(x+rand()*92,y+rand()*27,rand()*108,.9)
    }
   }
  }
  c.restore()
  const shade=c.createRadialGradient(512,512,158,512,512,455)
  shade.addColorStop(0,'#14091575');shade.addColorStop(.38,'#27142950');shade.addColorStop(1,'#1a101bec')
  c.fillStyle=shade;c.fillRect(0,0,1024,1024)
  const pool=(x,y,r,hex)=>{
   const pool=c.createRadialGradient(x,y,0,x,y,r)
   pool.addColorStop(0,hex+'ae');pool.addColorStop(.7,hex+'49');pool.addColorStop(1,hex+'00')
   c.fillStyle=pool;c.fillRect(0,0,1024,1024)
  }
  const unit=1024/16
  for(let j=0;j<12;j++){
   const a=bayAngle+j*PI/6
   pool(512-5.91*unit*sin(a),512-5.91*unit*cos(a),104,'#eb8941')
   if(j%2===0){
    pool(512-4.49*unit*sin(a),512-4.49*unit*cos(a),155,'#f39351')
    pool(512-distance*unit*sin(a),512-distance*unit*cos(a),157,'#1d0c18')
   }
  }
  // Soft contact shadows are baked into the floor rather than using
  // extra transparent planes in front of every table and plant pot.
  const contact=(angle,r,w,d,yaw=angle)=>{
   c.save();c.translate(512-unit*r*sin(angle),512-unit*r*cos(angle))
   c.rotate(-yaw)
   c.shadowColor='#0e0711';c.shadowBlur=21
   c.fillStyle='#0e0711e4'
   c.fillRect(-w*unit,-d*unit,w*unit*2,d*unit*2)
   c.shadowBlur=8
   c.fillRect(-w*unit,-d*unit,w*unit*2,d*unit*2)
   c.restore()
  }
  contact(0,0,2.29,2.29)
  for(let j=0;j<6;j++){
   const a=bayAngle+j*PI/3
   contact(a,distance,1.49,1.49,a+tableYaw[j])
   contact(a+PI/6,6.5,1.54,.361)
  }
 })
}
// A pointed arch with star fretwork, glazed turquoise tile and carved
// walnut dado. All relief behind the columns shares a single texture.
function alcove(){
 return canvasMap(1024,c=>{
  const gradient=(x,y,r,colors)=>{
   const g=c.createRadialGradient(x,y,0,x,y,r)
   colors.forEach((s,i)=>g.addColorStop(i/(colors.length-1),s))
   return g
  }
  const field=g=>{c.fillStyle=g;c.fillRect(0,0,1024,1024)}
  field(gradient(512,520,619,['#fee299','#c5703b','#5d2823','#290f1a']))
  for(let j=0;j<14;j++)for(let i=0;i<13;i++)knot(c,i*84,j*84,42,['#f3bb6a31'],3)
  const arch=(size,fill,outline)=>{
   c.save()
   c.translate(512,733); c.scale(size,size)
   c.beginPath();c.moveTo(-380,700);c.lineTo(-380,-128)
   c.bezierCurveTo(-380,-421,-204,-434,0,-610)
   c.bezierCurveTo(204,-434,380,-421,380,-128)
   c.lineTo(380,700);c.closePath()
   if(fill){c.fillStyle=fill;c.fill()}
   if(outline){c.strokeStyle=outline;c.lineWidth=5;c.stroke()}
   c.restore()
  }
  arch(1.146,'#421e21','#e9a157')
  arch(1.114,'#814222','#240b10')
  arch(1.087,'#1f4e50','#e5aa5d')
  arch(.953,'#3e1e18','#dd9d4e')
  arch(.919,'#64321a','#e89e4b')
  arch(.875,'#160e17','#361b20')
  arch(.844,null,'#bc7045')
  c.save();c.clip()
  field(gradient(512,434,545,['#ffe092','#e68e46','#814129','#20131c']))
  for(let j=-1;j<=12;j++){
   for(let i=-1;i<=11;i++){
    const x=i*96,y=j*96
    c.save();c.translate(x,y);c.rotate(PI/4)
    c.lineWidth=8;c.strokeStyle='#31171b';c.strokeRect(-34,-34,68,68)
    c.restore()
    knot(c,x+48,y+48,42,['#42201c','#5f2c19'],10)
   }
  }
  c.fillStyle='#2a1219'
  for(const x of [344,512,680]){
   c.fillRect(x-9,0,18,816);c.fillStyle='#773420'
   c.fillRect(x+8,0,4,816);c.fillStyle='#2a1219'
  }
  field(gradient(512,382,360,['#ffab5140','#ff9f4120','#00000044','#130e18c2']))
  c.restore()
  for(const s of [-1,1]){
   for(let i=0;i<6;i++)knot(c,512+s*384,588+i*50,23,['#d49c53','#edd48a'],7)
   knot(c,512+s*336,227,42,['#e3a054'],5)
  }
  const wood=c.createLinearGradient(0,758,0,1024)
  wood.addColorStop(0,'#20111b')
  wood.addColorStop(.47,'#48221e');wood.addColorStop(1,'#231017')
  c.fillStyle=wood;c.fillRect(0,758,1024,266)
  for(let i=0;i<8;i++){
   const x=i*128+64
   c.strokeStyle='#8b4227';c.lineWidth=5;c.strokeRect(x-53,802,106,170)
   knot(c,x,887,48,['#b86634','#874528'],4)
  }
  for(const y of [760,773,780,793,982,996]){
   c.fillStyle=y%2?'#b97635':'#7c3b21';c.fillRect(0,y,1024,4)
  }
  field(gradient(512,510,690,['#ec8e3400','#240c110c','#100c16af']))
 })
}
// Tea service against the back wall. Model little details economically,
// since even the closest cups are viewed from across two tables.
function counter(bay){
 const h=.181
 box(bay,0,-.337,-6.43,2.38,.92,.692,0x44231f)
 box(bay,0,.117,-6.43,2.439,.073,.731,0x904623)
 box(bay,0,.151,-6.43,2.46,.048,.762,0x542415)
 box(bay,0,-.753,-6.43,2.513,.117,.761,0x261216)
 box(bay,0,.109,-6.05,2.437,.019,.009,0xe8a94e)
 for(let i=-1;i<=1;i++){
  const x=i*.779
  box(bay,x,-.32,-6.081,.719,.673,.027,0x803e21)
  box(bay,x,-.32,-6.063,.638,.619,.013,0x47231a)
  for(const [r,z,c] of [[.351,-6.046,0xb0763c],[.284,-6.035,0x47231b],[.144,-6.03,0xca893d]])box(bay,x,-.319,z,r,r,.021,c).rotation.z=.785
 }
 for(let i=0;i<6;i++){
  const x=.176+(i%3)*.274
  const z=i>2?-6.3:-6.534
  const color=i%2?0x195b58:0x233852
  turned(bay,x,z,[[h,.065],[h+.014,.123],[h+.039,.127]],bronze,10)
  for(let j=0;j<(i>2?1:3);j++){
   const y=h+.034+j*.059
   turned(bay,x,z,[[y,.052],[y+.022,.058],[y+.063,.084],[y+.082,.088]],color,10)
   turned(bay,x,z,[[y+.072,.089],[y+.088,.09],[y+.09,.06]],0xffe199,10)
  }
 }
 const x=-.587,z=-6.471
 // Broad twin handles on the brass samovar.
 turned(bay,x,z,[[h,.238],[.261,.222],[.291,.11],[.362,.106],[.395,.192],[.46,.246],[.664,.278],[.733,.235],[.765,.199],[.775,.253],[.813,.203],[.855,.083],[.962,.069]],0xb77130,14)
 for(const [y,r] of [[.235,.233],[.389,.201],[.471,.258],[.686,.282],[.784,.254],[.961,.116]])
  turned(bay,x,z,[[y-.012,r],[y+.013,r]],0xf9c66c,14)
 for(const s of [-1,1]){
  line(bay,bronze,[[x+s*.221,.512,z],[x+s*.372,.506,z],[x+s*.366,.665,z],[x+s*.248,.649,z]],.027,false,7,5)
  rod(bay,dark,[x+s*.377,.521,z],[x+s*.373,.65,z],.033,.033,false,6)
 }
 rod(bay,bronze,[x,.49,z+.192],[x,.49,z+.365],.031,.038,false,7)
 rod(bay,gold,[x,.451,z+.361],[x,.537,z+.361],.037,.027,false,7)
 box(bay,x,.554,z+.364,.127,.034,.046,dark)
}
function palm(bay,x){
 const z=-6.381
 turned(bay,x,z,[[-.799,.136],[-.73,.166],[-.566,.19],[-.293,.227],[-.278,.245],[-.219,.225]],0x14535b,11)
 for(const [y,r] of [[-.235,.252],[-.316,.235],[-.675,.188]])turned(bay,x,z,[[y,r],[y+.02,r]],0xd19550,11)
 const pts=[],col=[],idx=[]
 for(let j=0;j<23;j++){
  const a=j*2.399,r=.35+.25*cos(j*3.9),h=1.043-.62*r+.21*cos(j*6.02)
  const tone=new T.Color([0x4d7545,0x406346,0x39604a,0x234c43][j%4])
  for(let k=0;k<=6;k++){
   const v=k/6,b=r*v,y=h*v*(1.95-1.25*v)-.21,d=.065*sin(v*PI)
   const n=pts.length/3
   for(let i=-1;i<=1;i+=2){
    pts.push(x+sin(a)*b+d*i*cos(a),y+d*i*.68,z+cos(a)*b-d*i*sin(a))
    const f=(k+1)/7
    col.push(tone.r*f,tone.g*f,tone.b*f)
   }
   if(k)idx.push(n-2,n-1,n,n,n-1,n+1)
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pts,3))
 geo.setAttribute('color',new T.Float32BufferAttribute(col,3))
 geo.setIndex(idx)
 geo.computeVertexNormals()
 bay.add(new T.Mesh(geo,new T.MeshBasicMaterial({vertexColors:true,side:T.DoubleSide})))
}
function hall(scene,fabric){
 const wall=new T.MeshBasicMaterial({map:alcove()})
 panel(scene,0,floorY,0,16,16,new T.MeshBasicMaterial({map:parquet()}))
 panel(scene,0,3.96,0,16,16,new T.MeshBasicMaterial({color:0x180d13})).rotation.x=PI/2
 const width=2*7*Math.tan(PI/12)
 for(let j=0;j<12;j++){
  const bay=child(scene)
  bay.rotation.y=bayAngle+j*PI/6
  const tile=new T.Mesh(new T.PlaneGeometry(width+.012,4.8),wall)
  tile.position.set(0,floorY+2.4,-7)
  bay.add(tile)
  for(let k=0;k<3;k++){
   const size=.217-k*.064,z=-7+.022+k*.032
   box(bay,width*.5,1.42,z,size,4.58,.26,[dark,walnut,honey][k])
  }
  for(const [h,w,c] of [[-.39,.38,dark],[.04,.32,honey],[.11,.33,bronze],[.19,.31,walnut],[2.34,.28,bronze],[2.43,.33,walnut],[2.53,.39,honey],[2.65,.48,dark]]){
   box(bay,width*.5,h,-6.965,w,.068,w,c)
  }
  for(const [y,h,d,c] of [[.387,.073,.173,walnut],[.42,.013,.199,bronze],[3.62,.273,.32,walnut],[3.46,.03,.4,honey],[-.714,.18,.17,dark]]){
   box(bay,0,y,-6.98,width,h,d,c)
  }
  if(j%2){
   for(const x of [-1.538,1.538])palm(bay,x)
  }
  if(j%4===1)counter(bay)
  if(j%4===3){
   const rail=child(bay,0,-.21,-6.61)
   box(rail,0,-.39,0,2.82,.39,.66,walnut)
   box(rail,0,-.14,0,2.86,.125,.68,0x7b2331)
   box(rail,0,.042,-.264,2.85,.434,.116,0x6e1d29)
   for(let k=0;k<5;k++){
    const pad=orb(rail,k%2?0x205759:0xb4522f,k*.545-1.09,.107,-.1,.308,.298,.119)
    pad.material=fabric[k%2]
    pad.rotation.z=.24*sin(k*12+j)
    pad.rotation.x=-.27
   }
   batch(rail)
  }
  batch(bay)
 }
}
// A separate, low-poly silhouette rig for the other tables. All head,
// hand, jacket, lap and hand-held card details bake into one seated body.
function guest(parent,index,seat){
 const g=child(parent)
 const root=child(g,0,0,-.999)
 g.rotation.y=seat*PI/2
 const hair=[0x23141b,0x311b18,0x47332a,0x171017,0x37221c,0xb59880,0x281919][index%7]
 const coat=[0x443444,0x484231,0x802727,0x235049,0x73412f,0x2a303f,0x976343,0x603340,0x294749][index%9]
 const skin=[0x935236,0xc27a51,0xa35d38,0xaf6741][index%4]
 const iv=0xeaaf67
 const body=child(root)
 // Gathered coat and collar with edge piping.
 mesh(body,loft([[-.26,.28,.18,0],[-.12,.24,.16,0],[.25,.291,.168,.042],[.35,.302,.15,.05],[.416,.213,.139,.06],[.45,.106,.10,.059]],10),coat)
 mesh(body,loft([[.41,.147,.121,.064],[.464,.112,.102,.066]],10),iv)
 for(const s of [-1,1]){
  rod(body,iv,[.048*s,.014,.183],[.115*s,.391,.179],.008,.01,false,5)
  orb(root,0x241c27,.218*s,-.253,.147,.225,.123,.33,false,8,4).rotation.y=s*-.55
 }
 rod(body,skin,[0,.403,.076],[0,.544,.067],.079,.093,false,7)
 const head=child(body,0,.618,.086)
 head.rotation.y=.25*sin(index*1.44);head.rotation.x=.117+.087*cos(index*1.44)
 mesh(head,loft([[-.16,.053,.069,.048],[-.107,.116,.119,.024],[-.043,.137,.132,.011],[.042,.141,.148,0],[.13,.116,.122,-.01],[.174,.032,.076,0]],10),skin)
 for(const s of [-1,1]){
  orb(head,skin,.132*s,.005,0,.026,.038,.03,false,6,4)
  rod(head,hair,[.026*s,.025,.148],[.097*s,.026,.117],.012,.008,false,4)
  orb(head,0x201012,.048*s,.002,.139,.015,.009,.01,false,5,3)
 }
 orb(head,skin,0,-.031,.14,.026,.04,.026,false,6,4)
 orb(head,hair,0,-.079,.144,.041,.008,.008,false,5,3)
 mesh(head,loft([[-.057,.112,.087,-.064],[.038,.148,.127,-.035],[.101,.147,.156,-.01],[.181,.105,.125,-.01],[.198,.03,.07,0]],10),hair)
 if(index%3===0){
  turned(head,0,0,[[.107,.164],[.147,.163],[.193,.149],[.216,.103]],0x192327,9)
  turned(head,0,0,[[.124,.169],[.137,.169]],iv,9)
  for(let j=0;j<8;j++)box(head,.16*sin(j*PI/4),.16,.16*cos(j*PI/4),.024,.023,.024,iv).rotation.z=.7
 }else{
  orb(head,hair,.022,.127,.028,.149,.089+.025*(index%2),.144,false,9,5).rotation.z=-.11
 }
 if(index%3===1)mesh(head,loft([[-.188,.037,.054,.073],[-.145,.102,.112,.042],[-.094,.122,.129,.014],[-.073,.125,.115,.011]],9),hair)
 // Bake head space into the neck. Keeps all static body geometry in one call.
 for(const part of [...head.children])body.attach(part)
 head.removeFromParent()
 rod(body,coat,[.253,.329,.04],[.356,.028,.201],.102,.078,false,8)
 rod(body,coat,[.356,.028,.201],[.157,.141,.353],.075,.065,false,8)
 orb(body,skin,.153,.144,.379,.059,.057,.074,false,8,4)
 for(let i=-2;i<3;i++){
  const x=.151+i*.042
  const z=.397-.011*i
  box(body,x,.228,z,.093,.145,.009,0xc4a36d).rotation.z=-.192*i
  box(body,x,.228,z+.008,.078,.132,.009,0x123e3b).rotation.z=-.192*i
 }
 const hand=child(root,-.239,.325,.06)
 rod(hand,coat,[0,0,0],[-.067,-.286,.165],.1,.079,false,8)
 rod(hand,coat,[-.067,-.286,.165],[.078,-.245,.386],.084,.061,false,8)
 rod(hand,iv,[.061,-.251,.361],[.076,-.248,.381],.063,.063,false,8)
 orb(hand,skin,.093,-.251,.424,.066,.048,.087,false,8,4)
 batch(root);batch(body);batch(hand)
 return {body,hand}
}
function socialTable(scene,number,rug){
 const a=bayAngle+number*PI/3
 const group=child(scene,-distance*sin(a),-.049,-distance*cos(a))
 group.rotation.y=a+tableYaw[number]
 const base=child(group)
 box(base,0,-.588,0,2.98,.337,2.98,0x421d17)
 box(base,0,-.442,0,3.045,.062,3.045,0x63361d)
 panel(base,0,-.408,0,3,3,rug)
 box(base,0,-.193,0,1.119,.419,1.119,walnut)
 box(base,0,-.045,0,1.41,.087,1.41,0x6b321c)
 box(base,0,-.008,0,1.415,.025,1.415,bronze)
 box(base,0,.008,0,1.355,.011,1.355,0x235442)
 for(let j=0;j<4;j++){
  const q=j*PI/2,x=sin(q),z=cos(q)
  const velvet=j%2?0x67212f:0x164b4d
  const pad=orb(base,velvet,x*1.059,-.369,z*1.059,.596,.09,.38,false,10,5)
  pad.rotation.y=q
  rod(base,velvet,[x*1.284-z*.498,-.249,z*1.284+x*.498],[x*1.284+z*.498,-.249,z*1.284-x*.498],.14,.14,false,9)
  const cupX=.5*(x+z),cupZ=.5*(x-z)
  turned(base,cupX,cupZ,[[.012,.032],[.065,.055],[.069,.057]],0xedc488,10)
  turned(base,cupX,cupZ,[[.07,.045],[.071,.045]],0x52211c,10)
 }
 // A short stack of cards and tea in the corner.
 for(let k=0;k<4;k++){
  const pile=box(base,-.423,.022+k*.007,-.33,.12,.007,.173,k%2?0x31565d:0xebcdb7)
  pile.rotation.y=.16+k*.033
 }
 batch(base)
 const men=Array.from({length:4},(_,i)=>guest(group,number*4+i,i))
 const cards=men.map((_,i)=>{
  const card=child(group)
  box(card,0,0,0,.129,.005,.181,0xf6e6cb)
  const tone=(number+i)%2?0xb6251e:0x21191f
  for(const s of [-1,1])box(card,.034*s,.003,.06*s,.018,.003,.022,tone)
  box(card,0,.003,0,.037,.003,.037,tone).rotation.y=.786
  batch(card)
  return card
 })
 return (cam,time)=>{
  const lateral=cam.position.x*sin(a)+cam.position.z*cos(a)
  group.visible=lateral>-.61*Math.hypot(cam.position.x,cam.position.z)
  if(!group.visible)return
  const t=(time*(.56+number*.041)+number*3.77)%5.4
  for(const [j,{body,hand}] of men.entries()){
   const p=t-j,move=Math.max(0,Math.min(1,p*2.31))
   const reach=p<0||p>.79?0:sin(PI*p/.79)**2
   body.rotation.x=.038+.101*reach+.052*sin(time*.863+j*2)
   body.rotation.y=sin(time*.711+number+2.3*j)*.113
   hand.rotation.x=-.223*reach;hand.rotation.y=reach*.31
   const card=cards[j]
   card.visible=p>0&&t<4.85
   const fade=Math.max(0,(t-4.36)*2)
   const z=.518-.378*move,side=-.137*(1-move)
   const q=j*PI/2
   card.position.set(-sin(q)*z+cos(q)*side+.11*fade,.019+j*.008+.047*(1-move)+.107*sin(PI*move)+.17*fade,-cos(q)*z-sin(q)*side+fade*.29)
   card.rotation.y=q-.41+.35*move
   card.scale.setScalar(1-fade*.87)
  }
 }
}
function hanging(scene,angle,radius,height,halo,scale){
 const g=child(scene,-radius*sin(angle),height,-radius*cos(angle))
 rod(g,bronze,[0,.235,0],[0,(4-height)/scale,0],.012,.012,false,5)
 const shine=lamp(g,0,0,0,halo)
 shine.scale.setScalar(1.56)
 g.scale.setScalar(scale)
 batch(g)
 return (cam)=>{
  g.visible=cam.position.x*sin(angle)+cam.position.z*cos(angle)>-1.05
  shine.quaternion.copy(cam.quaternion)
 }
}
function lamp(g,x,y,z,halo){
 const brass=0x996135
 turned(g,x,z,[[y-.267,.028],[y-.194,.061],[y-.154,.13],[y-.138,.085],[y+.134,.081],[y+.15,.128],[y+.22,.05],[y+.25,.033]],dark,8)
 const core=turned(g,x,z,[[y-.142,.084],[y-.065,.11],[y+.08,.112],[y+.142,.082]],0xffe5ac,8)
 core.material=new T.MeshBasicMaterial({color:0xffe2a6})
 for(const s of [-1,1]){
  turned(g,x,z,[[y+.149*s-.015,.112],[y+.149*s,.136],[y+.149*s+.011,.11]],brass,8,true)
  turned(g,x,z,[[y+.08*s-.005,.117],[y+.08*s+.005,.117]],gold,8,true)
  orb(g,bronze,x,y+.257*s,z,.036,.041,.036,true)
 }
 for(let i=0;i<8;i++){
  const a=i*PI/4
  line(g,brass,[-.145,-.07,.075,.145].map(h=>[x+sin(a)*(.10+(.1-Math.abs(h))*.3),y+h,z+cos(a)*(.10+(.1-Math.abs(h))*.3)]),.006,true)
 }
 const shine=panel(g,x,y,z,1.22,1.22,halo)
 shine.renderOrder=2
 return shine
}
function tea(g,x,z){
 const blue=0x185575,cream=0xf9edd0
 turned(g,x,z,[[.001,.068],[.018,.075],[.04,.108],[.081,.129],[.135,.117],[.181,.074],[.19,.074]],blue,20)
 for(const [h,r] of [[.035,.107],[.045,.114],[.118,.122],[.138,.117],[.185,.079]]){
  turned(g,x,z,[[h-.003,r],[h+.003,r]],gold,20,true)
 }
 for(let i=0;i<16;i++){
  const a=i*PI/8
  orb(g,cream,x+.128*sin(a),.079,z+.128*cos(a),.009,.024,.009)
 }
 turned(g,x,z,[[.19,.081],[.206,.07],[.213,.02]],cream,16)
 orb(g,bronze,x,.226,z,.025,.025,.025,true)
 line(g,blue,[[x+.09,.049,z],[x+.166,.059,z],[x+.177,.153,z],[x+.08,.16,z]],.017,false,12,6)
 line(g,blue,[[x-.088,.084,z],[x-.134,.101,z],[x-.17,.17,z],[x-.206,.196,z]],.021,false,10,6)
 orb(g,gold,x-.202,.194,z,.024,.012,.024,true)
}
function bowl(g,x,z){
 for(const [c,h,r,R] of [[blueCeramic,.004,.028,.054],[gold,.041,.054,.061],[0xfce1ab,.049,.061,.06],[0x743919,.055,.051,.051]]){
  turned(g,x,z,[[h,r],[h+(h<.01?.04:.008),R]],c,14)
 }
}
const blueCeramic=0x164361
function table(g,shadow,halo){
 const wood=child(g)
 box(wood,0,-.081,0,2.14,.127,2.14,walnut)
 for(const a of [-1,1])for(const b of [-1,1]){
  turned(wood,.902*a,.902*b,[[-.438,.089],[-.40,.089],[-.354,.054],[-.3,.06],[-.205,.09],[-.184,.067],[-.154,.084],[-.104,.084]],honey)
 }
 for(const [w,y,h,c] of [[2.14,-.026,.034,honey],[2.131,-.012,.008,bronze],[2.101,-.007,.009,dark],[2.065,-.005,.009,bronze],[2.16,-.092,.011,honey],[2.144,-.106,.012,dark]]){
  box(wood,0,y,0,w,h,w,c)
 }
 // Glazed tea service in the two far corners.
 tea(wood,.814,-.811)
 for(const [x,z] of [[-.848,.721],[-.709,.847]]){
  bowl(wood,x,z);panel(wood,x,.002,z,.19,.19,shadow)
 }
 panel(wood,.74,.002,-.78,.48,.44,shadow)
 turned(wood,-.765,-.751,[[.004,.117],[.019,.17],[.026,.156]],blueCeramic,24)
 orb(wood,0xd8873c,-.765,.05,-.751,.145,.036,.145,false,22)
 const bread=mesh(wood,new T.TorusGeometry(.106,.034,6,24),0xe8a356)
 bread.rotation.x=PI/2;bread.position.set(-.765,.076,-.751)
 panel(wood,-.77,.002,-.752,.51,.51,shadow)
 const light=child(g,.801,.2,.8)
 light.scale.setScalar(.61)
 const lantern=lamp(light,0,0,0,halo)
 turned(light,0,0,[[-.327,.127],[-.273,.145],[-.25,.101],[-.237,.061]],bronze,12,true)
 turned(light,0,0,[[.195,.089],[.233,.091],[.26,.044]],bronze,8,true)
 panel(wood,.8,.002,.8,.31,.31,shadow)
 batch(light)
 batch(wood)
 panel(g,0,0,0,2.04,2.04,new T.MeshBasicMaterial({map:textile(false)}))
 return lantern
}
export function topchan(scene){
 scene.background=new T.Color(0x1c1018)
 scene.fog=new T.Fog(0x24131a,6.36,17.8)

 const shadow=new T.MeshBasicMaterial({map:discMap('#130b12'),transparent:true,depthWrite:false})
 const halo=new T.MeshBasicMaterial({map:discMap('#ff8f27',true),transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide})
 const rug=new T.MeshBasicMaterial({map:textile(true)})
 const groups=Array.from({length:6},(_,j)=>socialTable(scene,j,rug))
 const fixtures=[]
 for(let j=0;j<12;j++){
  const a=bayAngle+j*PI/6
  if(j%2===0)fixtures.push(hanging(scene,a+.086,distance,1.376,halo,1.38))
  else for(const k of [-1,0,1])fixtures.push(hanging(scene,a+.057*k,6.24,1.138+.287*Math.abs(k),halo,k===0?1.17:.91))
 }
 const fabric=[ikat(false),ikat(true)]
 hall(scene,fabric)
 box(scene,0,-.531,0,4.68,.169,4.68,walnut)
 panel(scene,0,-.445,0,4.5,4.5,rug)
 for(const y of [-.49,-.586,-.765])box(scene,0,y,0,4.69,.019,4.69,y===-.49?honey:dark)
 box(scene,0,-.707,0,4.58,.217,4.58,dark)
 panel(scene,0,-.441,0,4.28,4.28,shadow)
 for(let i=0;i<4;i++){
  const side=child(scene)
  side.rotation.y=i*PI/2
  const velvet=i%2?0x901d2e:0x086564
  panel(side,0,-.438,-1.493,1.96,1.57,shadow)
  orb(side,velvet,0,-.393,-1.46,.751,.094,.59,false,24,12).material=fabric[i%2]
  panel(side,0,-.294,-1.484,1.21,.813,shadow)
  panel(side,0,-.434,-1.948,2.037,.787,shadow)
  // Embroidered cylindrical bolsters.
  rod(side,velvet,[-.696,-.247,-1.927],[.696,-.247,-1.927],.187,.187,false,20).material=fabric[i%2]
  for(const s of [-1,1]){
   for(const a of [.46,.50,.598,.64,.683])rod(side,gold,[s*a,-.247,-1.927],[s*(a+.012),-.247,-1.927],.192,.192,false,20)
   orb(side,honey,s*.697,-.247,-1.927,.015,.16,.16)
   orb(side,velvet,s*.702,-.247,-1.927,.027,.123,.123)
   orb(side,gold,s*.73,-.247,-1.927,.034,.034,.034,true)
  }
  batch(side)
 }
 const lantern=table(scene,shadow,halo)
 const key=new T.DirectionalLight(0xffe5cc,1.51),rim=new T.DirectionalLight(0xffdcb2,1.65)
 key.position.set(-2,4,2.1)
 rim.position.set(2,2,-3.15)
 scene.add(key,rim,new T.HemisphereLight(0xffefe7,0xb9959e,1.59))
 const fire=new T.PointLight(0xffb35d,.9,2.87)
 fire.position.set(1.02,.53,.997)
 const fill=new T.PointLight(0xffcc8b,1.33,3.24)
 fill.position.set(-.333,1.23,.064)
 scene.add(fire,fill)
 return {shadow,update(cam,time){
  for(const play of groups)play(cam,time)
  for(const light of fixtures)light(cam)
  lantern.quaternion.copy(cam.quaternion)
  fire.intensity=.915+.035*sin(time*5)+.045*sin(time*8)
  halo.opacity=.87+.07*sin(time*7)
 },dispose(){scene.fog=null}}
}
