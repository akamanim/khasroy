import * as T from './three.js'
import {batch} from './batch.js'

// Stable catalog IDs also identify items in accounts. The server sets the price.
const catalog=[
 ['Лаунж', ['Эспрессо','Кола со льдом','Матча','Лимонад','Чайник','Сигара'],[500,750,1000,1250,1500,2000]],
 ['Талисманы', ['Пара костей','Подкова','Лотос','Семёрка','Кот удачи','Золотой кои'],[750,1000,1250,1500,2000,3000]],
 ['Коллекция', ['Фотоаппарат','Часы','Граммофон','Ретро-ТВ','Болид','Ракета'],[1000,1500,2000,2500,3000,4000]],
 ['Престиж', ['Изумруд','Слитки','Корона','Король','Кубок','Золотой лев'],[2000,2500,3500,5000,7500,10000]]
]
export const items=catalog.flatMap(([group,names,prices],row)=>names.map((name,col)=>({
 id:1+row*6+col,name,group,price:prices[col],position:col*20+'% '+row*100/3+'%'
})))

const cache=new Map()
const PI=Math.PI, tau=2*PI, {cos,sin}=Math
const gold=0xffbb34,shine=0xffe58e,bronze=0xad5620,ice=0xd1ebff,steel=0x778faf
const ink=0x16182a,slate=0x303856,cream=0xfff5dd,red=0xe32245,wine=0x800d39
const blue=0x105999,jade=0x008776,sea=0x36e9c6
const vector=([x,y,z])=>new T.Vector3(x,y,z)
const metals=new Set([gold,shine,bronze,ice,steel])
const upright=new T.Vector3(0,1,0)
const materials=new Map()
function mat(color){
 if(!materials.has(color)){
  const polished=metals.has(color)
  materials.set(color,new T.MeshStandardMaterial({
   color,roughness:polished?.25:.52,metalness:polished?.4:.02
  }))
 }
 return materials.get(color)
}

export function accessory(id){
 if(!Number.isInteger(id)||!items[id-1])return new T.Group()
 if(!cache.has(id))cache.set(id,build(id))
 return cache.get(id).clone()
}

function build(id){
 const group=new T.Group()
 group.name=items[id-1].name
 // Positions are in millimetres. Bake pivots and scales into the meshes once.
 let basis=new T.Matrix4()
 function pivot(p,angles,make){
  const old=basis
  basis=old.clone().multiply(new T.Matrix4().makeRotationFromEuler(new T.Euler(...angles)).setPosition(...p))
  make()
  basis=old
 }
 function piece(c,geo,p,size,rot){
  const m=new T.Mesh(geo,mat(c))
  m.position.set(...p)
  if(size)m.scale.set(...size)
  if(rot?.isQuaternion)m.quaternion.copy(rot)
  else if(rot)m.rotation.set(...rot)
  m.applyMatrix4(basis)
  m.castShadow=m.receiveShadow=true
  group.add(m)
  return m
 }
 const box=(c,p,size,rot)=>piece(c,new T.BoxGeometry(),p,size,rot)
 const oval=(c,p,size,rot,n=10)=>piece(c,new T.SphereGeometry(1,n,Math.max(4,n>>1)),p,size,rot)
 const cyl=(c,p,r,h,top=r,n=16,rot)=>piece(c,new T.CylinderGeometry(top,r,h,n),p,null,rot)
 const ring=(c,p,r,w,rot=[PI/2,0,0],n=16)=>piece(c,new T.TorusGeometry(r,w,5,n),p,null,rot)
 function rod(c,a,b,r,top=r,n=8){
  const v=vector(b).sub(vector(a))
  const mid=vector(a).add(vector(b)).multiplyScalar(.5)
  return cyl(c,mid.toArray(),r,v.length(),top,n,new T.Quaternion().setFromUnitVectors(upright,v.normalize()))
 }
 function curve(c,points,r,n=12){
  const line=new T.CatmullRomCurve3(points.map(vector))
  return piece(c,new T.TubeGeometry(line,n,r,6),[0,0,0])
 }
 function profile(c,points,n=16){
  return piece(c,new T.LatheGeometry(points.map(([r,y])=>new T.Vector2(r,y)),n),[0,0,0])
 }
 function plaque(c,xy,d,b=2){
  const s=new T.Shape(xy.map(([x,y])=>new T.Vector2(x,y)))
  return piece(c,new T.ExtrudeGeometry(s,{depth:d,bevelSegments:1,bevelSize:b,bevelThickness:b}),[0,0,-d*.5])
 }
 const radial=(n,f,offset=0)=>{for(let i=0;i<n;i++)f(i*tau/n+offset,i)}
 function base(r=84,c=ink,n=16){
  cyl(bronze,[0,4,0],r-5,8,r,n)
  cyl(c,[0,16,0],r,16,r-3,n)
  cyl(gold,[0,25,0],r-3,4,r-7,n)
  cyl(c,[0,29,0],r-7,4,r-10,n)
 }
 function crest(p,r,c=gold,points=5){
  pivot(p,[0,0,0],()=>{
   const coords=[]
   radial(points*2,(a,i)=>{const h=i%2?r*.46:r;coords.push([sin(a)*h,cos(a)*h])})
   plaque(c,coords,4,.9)
  })
 }

 if(id===1){
  // Porcelain saucer, a fine gilt lip and a heart in the crema.
  profile(cream,[[0,0],[80,0],[120,14],[121,20],[112,22],[82,13],[0,13]],24)
  ring(gold,[0,21,0],116,3)
  curve(cream,[[56,99,0],[103,111,0],[109,72,0],[83,54,0],[48,56,0]],10)
  profile(cream,[[0,13],[44,13],[46,23],[65,42],[76,78],[76,115],[67,114],[56,70],[0,50]],24)
  ring(gold,[0,114,0],72,4)
  ring(gold,[0,26,0],47,2.4)
  cyl(0x58200f,[0,101,0],68,9)
  ring(0xd59045,[0,105,0],59,5)
  pivot([0,106,0],[-PI/2,0,0],()=>{
   for(const s of [-1,1])oval(0xffda8c,[13*s,1,0],[17,29,1.5],[0,0,-s*.8],14)
  })
 }else if(id===2||id===4){
  const cola=id===2
  const dark=cola?0x5b1620:0xf07f14,light=cola?0xa93611:0xffc827
  cyl(ice,[0,6,0],60,12,65)
  cyl(dark,[0,62,0],64,101,76)
  cyl(light,[0,149,0],76,73,84)
  ring(ice,[0,188,0],84,5)
  ring(cream,[0,181,0],78,3)
  rod(ice,[-32,17,57],[-43,178,72],2,4)
  rod(ice,[53,17,35],[69,177,46],1.5,3)
  for(const [x,z,a] of [[-40,-18,.3],[10,-30,.6],[27,32,-.1],[-12,28,.3]]){
   box(ice,[x,187,z],[35,26,33],[a,.7+a,.4])
  }
  rod(cola?red:jade,[32,175,-3],[57,257,-20],7)
  rod(cola?red:jade,[55,254,-20],[108,278,-27],7)
  for(let j=0;j<4;j++)rod(cream,[36+5*j,188+16*j,-6-3*j],[38+5*j,194+16*j,-7-3*j],7.6)
  if(cola){
   cyl(red,[0,103,0],73,76,81)
   for(const y of [64,142])ring(cream,[0,y,0],y>100?81:71,2)
   crest([0,103,78],27,cream)
  }else{
   pivot([-71,195,15],[.14,-.32,.34],()=>{
    const disc=(c,r,d)=>cyl(c,[0,0,0],r,d,r,16,[PI/2,0,0])
    disc(0x9ab321,49,13);disc(cream,44,14);disc(0xffcb19,40,15)
    radial(8,a=>rod(cream,[0,0,8],[39*sin(a),39*cos(a),8],1.8,1.6,5))
   })
   for(const s of [-1,1])oval(0x56a83d,[10+20*s,224,-36],[17,35,7],[.2,.3,-s*.75])
  }
 }else if(id===3){
  profile(0x275063,[[0,0],[61,0],[61,17],[82,28],[104,72],[112,119],[103,121],[90,70],[0,40]],20)
  ring(gold,[0,119,0],107,4)
  ring(gold,[0,16,0],60,3)
  cyl(0x81bf37,[0,107,0],100,8)
  ring(0xc0e86d,[0,112,0],87,7)
  for(let j=0;j<3;j++)for(const s of [-1,1]){
   oval(cream,[s*(15+j*3),111,29-26*j],[12+j*2,2,21+j*4],[0,-s*.88,0])
  }
  rod(cream,[0,112,65],[0,112,-61],3)
  radial(12,a=>pivot([0,0,0],[0,a,0],()=>{
   piece(gold,new T.OctahedronGeometry(1),[0,73,102],[16,28,5],[.32,0,0])
  }))
 }else if(id===5){
  curve(ink,[[-74,97,0],[-101,178,0],[-79,247,0],[0,271,0],[79,247,0],[101,178,0],[74,97,0]],12,18)
  curve(gold,[[-51,262,0],[0,271,0],[51,262,0]],14)
  profile(jade,[[0,0],[63,0],[89,24],[101,67],[99,95],[75,136],[54,143],[0,143]],20)
  ring(gold,[0,15,0],80,4)
  ring(gold,[0,134,0],75,5)
  oval(jade,[0,146,0],[74,19,74],null,14)
  oval(gold,[0,171,0],[23,17,23])
  rod(jade,[60,52,0],[121,91,0],47,26,12)
  rod(jade,[117,85,0],[149,143,0],28,19,12)
  rod(gold,[145,135,0],[151,146,0],19,23,12)
  rod(ink,[151,146,0],[152,148,0],17,17)
  radial(16,a=>pivot([0,0,0],[0,a,0],()=>{
   oval(sea,[0,78,99],[7,33,5],null,6)
  }))
 }else if(id===6){
  // The band, crest and end cap are modelled, so they remain visible at any angle.
  profile(ink,[[0,0],[101,0],[119,16],[125,43],[106,43],[84,19],[0,19]],12)
  ring(shine,[0,42,0],116,6,undefined,12)
  ring(gold,[0,8,0],107,4,undefined,12)
  pivot([0,72,0],[0,.49,.015],()=>{
   const cigar=(c,x,r,w)=>cyl(c,[x,0,0],r,w,r,16,[0,0,PI/2])
   cigar(0x834224,0,28,275)
   oval(0x834224,[137,0,0],[15,28,28])
   for(let j=0;j<6;j++)cigar(0x6d341c,-104+24*j,28.4,2)
   cigar(gold,75,30,54);cigar(wine,75,30.5,43)
   for(const s of [-1,1])cigar(shine,75+s*17,31,2)
   oval(gold,[75,17,23],[20,17,11],[-.63,0,0])
   oval(red,[75,21,28],[10,12,10],[-.63,0,0])
   cigar(0x39222a,-137,29,15)
   cigar(0xff5412,-144,27,5)
   cigar(steel,-151,25,12)
   cigar(0xff7c18,-157,21,3)
  })
 }else if(id===7){
  for(const s of [-1,1])pivot([s*68,57,-s*23],[0,-s*.23,0],()=>{
   const c=s===-1?red:cream,pip=s===-1?cream:ink
   plaque(c,[[-47,-51],[47,-51],[51,-47],[51,47],[47,51],[-47,51],[-51,47],[-51,-47]],102,6)
   const dots=(angles,num)=>pivot([0,0,0],angles,()=>{
    for(let i=0;i<9;i++){
     if([[4],[0,8],[0,4,8],[0,2,6,8],[0,2,4,6,8],[0,2,3,5,6,8]][num-1].includes(i)){
      cyl(pip,[(i%3-1)*30,(Math.floor(i/3)-1)*30,57],num===1?16:9,2,undefined,8,[PI/2,0,0])
     }
    }
   })
   dots([0,0,0],s<0?5:2);dots([-PI/2,0,0],s<0?3:6)
   dots([0,s*PI/2,0],s<0?1:4)
   dots([0,PI,0],s<0?2:5);dots([0,-s*PI/2,0],s<0?6:3)
  })
 }else if(id===8){
  base(83,jade)
  const coords=[[-96,201],[-105,130],[-85,79],[-51,47],[0,30],[51,47],[85,79],[105,130],[96,201],[57,201],[65,130],[48,94],[0,73],[-48,94],[-65,130],[-57,201]]
  plaque(gold,coords,36,5)
  curve(shine,[[-95,200,24],[-98,126,24],[-75,82,24],[-33,49,24],[0,41,24],[33,49,24],[75,82,24],[98,126,24],[95,200,24]],3)
  for(const s of [-1,1]){
   box(shine,[77*s,200,0],[57,22,53])
   for(const [x,y] of [[83,165],[84,125],[66,88],[39,65]])cyl(bronze,[s*x,y,0],10,48,10,8,[PI/2,0,0])
  }
  crest([0,51,27],16,shine)
 }else if(id===9){
  base(85,jade)
  function petals(n,c,offset,w,h,rise,tilt){
   radial(n,(a,i)=>pivot([sin(a)*w,rise,cos(a)*w],[0,a,0],()=>{
    const leaf=piece(c,new T.SphereGeometry(1,8,5),[0,0,0],[32,h,19],[tilt,0,0])
    const p=leaf.geometry.attributes.position
    for(let j=0;j<p.count;j++){
     const k=1-p.getY(j)*.69
     p.setXYZ(j,p.getX(j)*k,p.getY(j),p.getZ(j)*k)
    }
    leaf.geometry.computeVertexNormals()
   }),offset)
  }
  petals(8,0xd52267,0,68,75,72,1.1)
  petals(7,0xff6490,.4,48,81,93,.66)
  petals(5,0xffbec7,0,28,82,107,.36)
  oval(gold,[0,160,0],[29,24,29])
 }else if(id===10){
  base(96,ink,8)
  const seven=[[-78,214],[83,214],[83,178],[47,123],[25,72],[19,32],[-38,32],[-32,76],[-10,125],[21,173],[-78,173]]
  plaque(gold,seven,32,10)
  plaque(red,seven,55,1)
  for(const [x,y] of [[-57,194],[-19,194],[19,194],[56,194],[42,159],[20,125],[3,92],[-7,58]]){
   cyl(shine,[x,y,0],7,60,7,8,[PI/2,0,0])
  }
 }else if(id===11){
  base(95,wine)
  oval(cream,[0,107,0],[72,86,64],null,12)
  oval(cream,[0,193,0],[85,69,69],null,14)
  for(const s of [-1,1]){
   const x=s*43
   cyl(cream,[x,248,0],36,73,5,6,[0,0,-s*.26])
   cyl(0xff8671,[x+s*3,247,15],24,57,2,5,[0,0,-s*.26])
   curve(ink,[[x-14,191,57],[x,200,60],[x+14,191,57]],4,5)
   oval(0xff9f9d,[s*52,177,53],[13,7,5])
   curve(wine,[[0,181,71],[s*8,174,70],[s*16,179,69]],2.5,5)
   oval(cream,[s*41,52,43],[25,22,30])
  }
  oval(red,[0,184,69],[7,4,4])
  ring(red,[0,146,0],58,11)
  oval(gold,[0,139,63],[17,18,14])
  oval(gold,[-16,90,64],[42,49,15],[0,0,-.35])
  crest([-16,90,80],24,bronze)
  oval(cream,[-62,100,49],[22,40,23],[.12,.24,-.54])
  oval(cream,[73,122,38],[25,60,27],[.24,.12,-.46])
  oval(cream,[88,164,60],[25,25,23])
  oval(red,[88,164,81],[12,11,5])
 }else if(id===12){
  base(87,blue)
  pivot([0,126,0],[0,0,.73],()=>{
   oval(gold,[0,0,0],[103,59,44],null,14)
   oval(0xff7c11,[61,0,0],[56,51,42])
   for(const s of [-1,1]){
    oval(0xff7c11,[-120,s*27,0],[57,23,11],[0,0,-s*.61])
    oval(cream,[81,8,s*35],[17,17,9])
    oval(ink,[85,8,s*43],[10,10,6])
    oval(cream,[89,10,s*49],[3,3,3],null,6)
    oval(0xff7c11,[0,-24,s*41],[50,16,20],[0,0,.51])
    for(let j=0;j<3;j++)curve(shine,[[-48+j*26,30,32*s],[-36+j*26,12,43*s],[-46+j*26,-4,43*s]],2,5)
   }
   oval(0xff7c11,[-12,54,0],[58,20,10],[0,0,-.29])
   ring(wine,[113,3,0],12,5,[0,PI/2,0],10)
  })
  for(const s of [-1,1]){
   curve(sea,[[20*s,33,0],[-15*s,71,52*s],[-51*s,96,48*s],[-75*s,73,28*s]],12,8)
   oval(ice,[-79*s,78,25*s],[16,20,14])
   oval(sea,[96*s,113,18*s],[9,12,9],null,7)
  }
 }else if(id===13){
  plaque(ink,[[-113,13],[113,13],[113,136],[-113,136]],68,11)
  for(const y of [10,135])box(steel,[0,y,0],[235,20,81])
  for(const s of [-1,1])cyl(ice,[89*s,154,0],20,18,20,12)
  plaque(steel,[[-56,140],[56,140],[33,176],[-33,176]],68,4)
  box(ink,[0,159,38],[45,26,6])
  box(ice,[0,159,42],[32,16,3])
  box(gold,[-82,105,46],[37,15,6])
  oval(red,[82,108,46],[9,9,5])
  pivot([0,73,43],[PI/2,0,0],()=>{
   cyl(steel,[0,4,0],71,10,67)
   cyl(ink,[0,32,0],65,48)
   for(const y of [14,28,51])ring(gold,[0,y,0],65,3)
   cyl(blue,[0,58,0],51,6)
   cyl(ink,[0,63,0],36,7)
   oval(0x3a8fe2,[-11,67,-15],[13,4,9])
  })
 }else if(id===14){
  base(85,ink)
  pivot([0,136,0],[-.19,0,0],()=>{
   ring(gold,[0,122,0],23,6,[0,0,0])
   cyl(gold,[0,101,0],17,22)
   cyl(gold,[0,0,0],103,49,103,24,[PI/2,0,0])
   cyl(ink,[0,0,25],94,5,94,24,[PI/2,0,0])
   ring(shine,[0,0,25],96,4,[0,0,0],24)
   radial(12,(a,i)=>box(i%3?cream:gold,[80*sin(a),80*cos(a),28],[i%3?4:8,i%3?11:18,3],[0,0,-a]))
   rod(shine,[0,0,33],[-46,29,33],5,3)
   rod(shine,[0,0,35],[55,39,35],4,2)
   rod(red,[7,13,37],[-28,-61,37],2)
   oval(gold,[0,0,39],[9,9,4])
   crest([0,50,30],11)
  })
 }else if(id===15){
  for(const x of [-84,84])for(const z of [-66,66])oval(gold,[x,10,z],[14,10,14],null,7)
  box(0x773826,[0,44,0],[200,55,164])
  for(const y of [19,72])box(gold,[0,y,0],[210,10,171])
  box(ink,[0,44,83],[92,28,4])
  crest([0,45,86],11)
  cyl(ink,[0,83,0],81,12,81,22)
  cyl(red,[0,90,0],29,3)
  cyl(gold,[0,95,0],6,10)
  curve(gold,[[-50,57,-64],[-104,102,-84],[-91,168,-91],[-33,173,-46]],15)
  curve(ice,[[-84,86,-55],[-75,117,-32],[-53,100,10]],5)
  pivot([-51,170,-58],[.99,.47,0],()=>{
   profile(gold,[[14,0],[20,39],[37,72],[67,107],[110,123],[110,129],[60,112],[30,76],[14,40],[10,0]],12)
   ring(shine,[0,127,0],110,5,undefined,12)
   radial(12,(a,i)=>pivot([0,0,0],[0,a,0],()=>{
    rod(i%2?bronze:shine,[0,76,29],[0,112,59],2.4)
    rod(i%2?bronze:shine,[0,112,59],[0,129,110],2.4)
   }))
   cyl(ink,[0,32,0],17,6)
  })
 }else if(id===16){
  for(const s of [-1,1]){
   rod(ink,[83*s,0,0],[67*s,49,0],10,17)
   rod(steel,[0,165,0],[72*s,245,0],3,2)
   oval(ice,[72*s,245,0],[8,8,8],null,8)
  }
  oval(ink,[0,169,0],[31,17,26])
  plaque(0xdb5331,[[-101,39],[101,39],[101,157],[-101,157]],88,16)
  box(ink,[-19,99,62],[161,117,7])
  box(blue,[-19,99,67],[146,103,6])
  for(const [i,c] of [ice,0xffde67,sea,jade,0xe657a6,red,0x3566de].entries()){
   box(c,[-79+i*20,107,71],[20,77,4])
  }
  box(ink,[-19,60,71],[140,16,4])
  for(const y of [139,101])cyl(cream,[88,y,66],15,20,15,14,[PI/2,0,0])
  for(let i=0;i<3;i++)box(ink,[88,53+8*i,61],[31,3,3])
 }else if(id===17){
  for(const s of [-1,1]){
   for(const x of [-92,85])pivot([x,37,77*s],[PI/2,0,0],()=>{
    cyl(ink,[0,0,0],37,43)
    cyl(red,[0,23*s,0],27,4)
    cyl(steel,[0,26*s,0],19,4)
    cyl(ink,[0,29*s,0],11,4)
    cyl(gold,[0,32*s,0],6,4)
   })
   rod(ink,[-93,38,0],[-92,37,69*s],8)
   rod(ink,[85,38,0],[85,37,69*s],8)
   box(red,[-130,79,66*s],[51,34,6])
   box(cream,[145,21,76*s],[31,23,5])
  }
  box(ink,[0,18,0],[220,13,97])
  box(red,[-13,44,0],[123,44,112])
  box(cream,[-11,56,0],[95,8,114])
  box(ink,[-123,54,0],[17,58,35])
  box(red,[-130,81,0],[45,13,132])
  oval(red,[-45,65,0],[73,37,37],[0,0,.32])
  oval(ink,[11,66,0],[40,9,37])
  oval(gold,[11,80,0],[23,25,24])
  oval(ink,[20,84,0],[20,9,24])
  box(cream,[145,20,0],[28,9,150])
  box(red,[91,40,0],[124,34,40],[0,0,-.23])
  box(cream,[91,57,0],[123,2,14],[0,0,-.23])
 }else if(id===18){
  base(87,slate)
  cyl(gold,[0,43,0],39,25,20)
  profile(cream,[[29,51],[47,104],[55,166],[47,221],[0,226]])
  profile(red,[[47,217],[34,253],[5,292],[0,294]])
  ring(gold,[0,219,0],47,4)
  ring(blue,[0,93,0],44,7)
  radial(3,a=>pivot([0,0,0],[0,a,0],()=>{
   plaque(red,[[20,83],[44,135],[82,84],[91,36],[78,36]],12,3)
  }),PI/2)
  for(const s of [-1,1]){
   cyl(blue,[0,168,54*s],28,6,28,16,[PI/2,0,0])
   ring(gold,[0,168,56*s],30,5,[0,0,0])
   oval(ice,[-7,177,59*s],[9,7,3])
  }
 }else if(id===19){
  base(95,ink,10)
  cyl(gold,[0,44,0],67,27,38,10)
  ring(shine,[0,44,0],57,4)
  // Alternating facets give the gem its sparkle even in the software renderer.
  const surface=(r,y,a)=>[sin(a)*r,y,cos(a)*r]
  const colors=[0x00725d,0x16d99e,0x17a98c,0xaffff4,0x008f6b,0x53efbf]
  const facet=(a,b,c,k)=>{
   const g=new T.BufferGeometry()
   g.setAttribute('position',new T.Float32BufferAttribute([...a,...b,...c],3))
   g.computeVertexNormals()
   piece(colors[k%colors.length],g,[0,0,0])
  }
  radial(10,(a,i)=>{
   const b=a+tau/10
   const p=surface(116,151,a),q=surface(116,151,b)
   const u=surface(63,212,a-PI/10),v=surface(63,212,b-PI/10)
   facet([0,20,0],q,p,i*5)
   facet(p,q,v,i+1);facet(p,v,u,i*5+2)
   facet([0,212,0],u,v,i+5)
   if(i%2===0)rod(shine,surface(41,56,a),surface(79,101,a),7,5)
  })
 }else if(id===20){
  for(let j=0;j<3;j++)for(let k=0;k<3-j;k++)pivot([0,60*j,(k-1+j/2)*83],[0,0,0],()=>{
   const block=new T.BoxGeometry(188,56,75)
   const p=block.attributes.position
   for(let i=0;i<p.count;i++)if(p.getY(i)>0)p.setXYZ(i,p.getX(i)*.88,p.getY(i),p.getZ(i)*.81)
   block.computeVertexNormals()
   piece(gold,block,[0,29,0])
   box(shine,[0,57,0],[161,2,58])
   box(bronze,[0,59,0],[47,2,34])
   for(const s of [-1,1])box(shine,[0,7,s*37],[183,6,3])
   pivot([0,60,0],[-PI/2,0,0],()=>crest([0,0,0],15,shine))
   for(const s of [-1,1])for(let i=0;i<3;i++)box(bronze,[s*(44+11*i),58,0],[4,3,24])
  })
 }else if(id===21){
  profile(wine,[[0,0],[86,0],[91,26],[97,113],[60,154],[0,158]],20)
  profile(gold,[[80,0],[101,5],[101,28],[93,59],[102,65],[102,76],[90,77],[90,7]],20)
  for(const y of [13,69])ring(shine,[0,y,0],101,5)
  radial(8,(a,i)=>pivot([0,0,0],[0,a,0],()=>{
   const h=i%2?147:193
   pivot([0,69,97],[.18,0,0],()=>plaque(gold,[[-42,0],[0,h-69],[42,0]],9,3))
   oval(shine,[0,h,97+(h-69)*.18],[11,11,11],null,6)
   piece(i%2?red:blue,new T.OctahedronGeometry(1),[0,43,97],[15,20,13])
   piece(i%2?blue:red,new T.OctahedronGeometry(1),[0,103,110],[13,21,10])
  }))
 }else if(id===22){
  base(85,ink)
  profile(ink,[[65,30],[70,41],[64,58],[42,78],[28,127],[28,144],[53,164],[48,177],[38,186],[60,229],[47,242],[0,242]],20)
  for(const [r,y,w] of [[69,44,5],[46,81,4],[53,166,6],[57,230,5]])ring(gold,[0,y,0],r,w)
  cyl(gold,[0,193,0],43,14,48)
  box(shine,[0,265,0],[16,63,16]);box(gold,[0,274,0],[47,14,15])
  radial(8,a=>piece(red,new T.OctahedronGeometry(1),[sin(a)*51,211,cos(a)*51],[8,12,8]))
 }else if(id===23){
  base(83,ink)
  box(gold,[0,16,81],[72,16,6])
  profile(gold,[[0,31],[56,31],[50,42],[25,50],[14,106],[43,116],[87,163],[97,242],[88,242],[77,169],[36,128],[0,123]],20)
  for(const [r,y,w] of [[96,241,6],[26,103,6],[87,165,4]])ring(shine,[0,y,0],r,w)
  radial(16,a=>rod(shine,[36*sin(a),117,36*cos(a)],[81*sin(a),159,81*cos(a)],2,4,5))
  for(const s of [-1,1])curve(gold,[[88*s,215,0],[131*s,221,0],[130*s,175,0],[65*s,134,0]],10)
  for(const s of [-1,1])pivot([0,0,0],[0,s===1?0:PI,0],()=>{
   cyl(bronze,[0,199,92],28,8,28,16,[PI/2,0,0])
   crest([0,199,98],24,shine)
  })
 }else if(id===24){
  base(101,ink,12)
  oval(bronze,[0,139,-22],[97,106,71],null,12)
  radial(12,(a,i)=>{
   const x=86*sin(a),y=144+94*cos(a)
   piece(i%2?gold:bronze,new T.OctahedronGeometry(1),[x,y,4],[38,61,43],[.08,0,-a])
  })
  for(const s of [-1,1]){
   oval(gold,[s*68,208,25],[26,28,21])
   oval(bronze,[s*68,208,41],[16,17,9])
  }
  oval(gold,[0,152,42],[81,91,65],null,12)
  oval(shine,[0,100,74],[36,36,31])
  oval(bronze,[0,110,90],[31,16,19])
  for(const s of [-1,1]){
   oval(shine,[s*24,123,95],[32,26,26])
   oval(ink,[s*34,163,99],[14,9,8],[0,0,.29*s])
   oval(sea,[s*34,162,105],[6,5,5])
   piece(shine,new T.OctahedronGeometry(1),[s*37,179,99],[32,10,9],[0,0,.33*s])
   for(let i=0;i<3;i++)oval(bronze,[s*(24+8*i),119+5*(i%2),120-i],[2,2,2],null,5)
  }
  piece(ink,new T.OctahedronGeometry(1),[0,136,119],[21,15,15])
  piece(red,new T.OctahedronGeometry(1),[0,209,93],[13,21,11])
  curve(shine,[[-61,222,57],[0,215,90],[61,222,57]],5)
 }
 batch(group)
 const box3=new T.Box3().setFromObject(group,true)
 const size=box3.getSize(new T.Vector3())
 const center=box3.getCenter(new T.Vector3())
 const scale=Math.min(.285/size.x,.295/size.y,.28/size.z,.00112)
 for(const m of group.children){
  if(m.material.metalness>.3)polish(m.geometry)
  m.position.sub(new T.Vector3(center.x,box3.min.y,center.z)).multiplyScalar(scale)
  m.scale.multiplyScalar(scale)
 }
 return group
}

// Brushed highlights pick up alternating dark window columns and warm lights.
// Baked in vertex colours so both renderers can use the same two draw calls.
function polish(g){
 const {normal:n,color:c}=g.attributes
 for(let i=0;i<n.count;i++){
  const x=n.getX(i),y=n.getY(i),z=n.getZ(i)
  const angle=Math.atan2(x,z)+.24*y
  const k=cos(angle*5+.59)
  const glint=Math.pow(Math.max(0,k),4)*(1-y*y)
  const v=.78+.11*k+.14*y+.25*glint
  c.setXYZ(i,c.getX(i)*v+.49*glint,c.getY(i)*v+.39*glint,c.getZ(i)*v+.17*glint)
 }
}
