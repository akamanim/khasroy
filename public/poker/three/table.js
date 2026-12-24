import * as T from './three.js'
import {batch} from './batch.js'

// Dimensions and print layout in millimetres, measured from the centre of the felt.
const X=2064, Z=1204, TAU=2*Math.PI
function paint(width,height,draw,repeat=1) {
 const canvas=document.createElement('canvas')
 canvas.width=width; canvas.height=height
 const c=canvas.getContext('2d',{alpha:false})
 let seed=327541
 const random=()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296)
 draw(c,random)
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=4
 if(repeat>1){
  map.wrapS=T.RepeatWrapping
  map.repeat.x=repeat
 }
 return map
}

// Fine, deterministic fibres won't shimmer between frames.
function grain(ctx,random,amount) {
 const {width:w,height:h}=ctx.canvas
 const pixels=ctx.getImageData(0,0,w,h), v=pixels.data
 let k=0
 for(let y=0;y<h;y++){
  const nap=(random()-.5)*.16
  for(let x=0;x<w;x++,k+=4){
   const noise=((random()+random()-1)+nap)*amount
   v[k]+=noise*.7;v[k+1]+=noise;v[k+2]+=noise*.93
  }
 }
 ctx.save()
 ctx.resetTransform()
 ctx.putImageData(pixels,0,0)
 ctx.restore()
}

function felt(c,random,narrow=false) {
 c.setTransform(c.canvas.width/(2*X),0,0,c.canvas.height/(2*Z),c.canvas.width/2,c.canvas.height/2)
 c.save()
 c.scale(X,Z)
 const velvet=c.createRadialGradient(.03,-.07,0,0,0,1)
 for(const [position,color] of [[0,'#168576'],[.39,'#0c7667'],[.79,'#056153'],[.94,'#094a40'],[.986,'#053229'],[1,'#031d18']])velvet.addColorStop(position,color)
 c.fillStyle=velvet
 c.fillRect(-1,-1,2,2)
 c.restore()
 const gold=c.createLinearGradient(-1680,0,1460,0)
 for(const [position,color] of [[0,'#b09158'],[.18,'#fce4ab'],[.35,'#cca36c'],[.6,'#f2dba5'],[.79,'#ceac70'],[1,'#f5e4b2']])gold.addColorStop(position,color)
 c.lineJoin='round'
 c.lineCap='round'
 function ring(rx,ry,opacity,thickness) {
  c.beginPath()
  c.ellipse(0,0,rx,ry,0,0,TAU)
  c.strokeStyle=gold
  c.lineWidth=thickness
  c.globalAlpha=opacity
  c.stroke()
 }
 function lines(path,opacity,thickness) {
  c.globalAlpha=opacity
  c.lineWidth=thickness
  c.strokeStyle=gold
  c.stroke(new Path2D(path))
 }
 // Narrow outer pinstripe border and fan pattern below the rack of each player.
 ring(2010,1150,.38,3)
 ring(1995,1135,.29,2)
 for(let i=0;i<96;i++){
  const angle=TAU*i/96
  c.save()
  c.translate(Math.cos(angle)*1968,Math.sin(angle)*1108)
  c.rotate(Math.atan2(1108*Math.cos(angle),-1968*Math.sin(angle)))
  lines('M-32 0L0 23L32 0M-16 1L0 12L16 1',.22,2)
  c.restore()
 }
 ring(1463,752,.8,5)
 ring(1490,779,.57,2.8)
 c.setLineDash([1,14])
 ring(1502,791,.46,3.2)
 c.setLineDash([])
 for(let i=0;i<12;i++){
  const angle=TAU*i/12
  c.save()
  c.translate(Math.cos(angle)*1490,Math.sin(angle)*779)
  c.rotate(Math.atan2(779*Math.cos(angle),-1490*Math.sin(angle)))
  if(i%3)c.scale(.68,.68)
  lines('M-127 4L-52 -3L0 -36L52 -3L127 4 M-56 -10L0 -50L56 -10',.75,3.5)
  lines('M-25 0L0 -17L25 0L0 17Z',.92,3.2)
  c.fillStyle=gold
  c.fill(new Path2D('M-13 0L0 -9L13 0L0 9Z'))
  c.restore()
 }
 c.save()
 if(narrow){c.translate(0,163);c.scale(1.31,.55)}
 // Horizontal signature lockup. Keep the board and pot areas clear.
 c.globalAlpha=.86
 c.fillStyle=gold
 c.save()
 c.translate(-435,411)
 c.scale(3.19,3.72)
 c.translate(-32,-32)
 const emblem=new Path2D('M32 1C26 12 3 24 3 39c0 13 16 19 26 9q-1 7-7 13h20q-6-6-7-13c10 10 26 4 26-9C61 24 38 12 32 1Z')
 emblem.addPath(new Path2D('M15 42v-9h4v9h3V26h5v16h2V21h2v-7h2v7h2v21h3V29h5v13h2v-9h4v10H15Z'))
 c.fill(emblem,'evenodd')
 c.restore()
 function word(text,x,y,width,tracking,font){
  c.font=font
  const advance=Array.from(text,g=>c.measureText(g).width+tracking)
  const total=advance.reduce((a,b)=>a+b,0)-tracking
  c.save()
  c.translate(x-width/2,y)
  c.scale(width/total,1)
  let p=0
  for(let i=0;i<text.length;i++) {
   c.fillText(text[i],p,0)
   p+=advance[i]
  }
  c.restore()
 }
 word('KHASROY',119,423,826,20,'500 182px Georgia, "Times New Roman", serif')
 word('POKER',119,528,463,32,'bold 82px Arial, sans-serif')
 for(const side of [-1,1]){
  c.save()
  c.translate(570*side,414);c.scale(side,1)
  lines('M0 -4H47L77 -23L107 -4H263 M0 4H47L77 23L107 4H263 M114 -17H211M114 17H211',.63,3.5)
  c.fill(new Path2D('M61 0L77 -11L93 0L77 11Z'))
  c.restore()
 }
 c.restore()
 grain(c,random,15)
}

function leather(c,random){
 const {width:w,height:h}=c.canvas
 c.fillStyle='#302321'
 c.fillRect(0,0,w,h)
 for(let i=0;i<6300;i++){
  c.fillStyle=random()<.48?'#ffe4c011':'#0b030433'
  c.fillRect(random()*w,random()*h,random()*3.3+1,random()*2.5+1)
 }
 grain(c,random,12)
 // Sewn bolsters. The vertical UV follows the actual arc length of the padding.
 for(const fy of [.25,.598]){
  const y=Math.round(h*fy)
  c.fillStyle='#201613';c.fillRect(0,y-3,w,5)
  c.fillStyle='#543729';c.fillRect(0,y+2,w,1)
  for(let x=0;x<w;x+=w/40){
   c.fillStyle='#947054';c.fillRect(x+2,y-1.7,w/40-5,2.5)
   c.fillStyle='#d2ac79';c.fillRect(x+3,y-1.7,w/40-7,1)
  }
 }
 c.fillStyle='#160e0cc4'; c.fillRect(0,0,3,h)
 c.fillStyle='#dcb18e40'; c.fillRect(4,0,1,h)
}

function walnut(c,random){
 c.fillStyle='#54261b';c.fillRect(0,0,512,96)
 for(let i=0;i<175;i++){
  const y=random()*112-8, offset=(random()-.5)*20
  c.strokeStyle=random()<.48?'#29100c4c':'#ce7a3a26'
  c.lineWidth=1+random()*2
  c.beginPath();c.moveTo(0,y)
  c.bezierCurveTo(200,y+offset,312,y-offset,512,y)
  c.stroke()
 }
 grain(c,random,5)
}

// Sweep a profile about an ellipse. Use distance in both UV axes for even
// stitch lengths and grain spacing. Analytic normals avoid a lighting seam.
function sweep(profile,material,segments=128,flutes=0){
 const points=profile.map(([x,y,z=x-860])=>[x,y,z])
 const u=[0],v=[0],pos=[],normals=[],uv=[],tri=[]
 const [rx,,rz]=points[0]
 for(let j=1;j<=segments;j++){
  const angle=TAU*(j-.5)/segments
  u.push(u[j-1]+Math.hypot(Math.sin(angle)*rx,Math.cos(angle)*rz))
 }
 for(let i=1;i<points.length;i++){
  const [ax,ay,az]=points[i-1],[bx,by,bz]=points[i]
  v.push(v[i-1]+Math.hypot((bx-ax+bz-az)*.5,by-ay))
 }
 for(let i=0;i<points.length;i++){
  const [x,y,z]=points[i]
  const [ax,ay,az]=points[Math.max(0,i-1)], [bx,by,bz]=points[Math.min(points.length-1,i+1)]
  for(let j=0;j<=segments;j++){
   const a=j*TAU/segments, C=Math.cos(a), S=Math.sin(a)
   const depth=i===0||i===points.length-1?0:flutes
   const rib=depth*(Math.cos(a*24)-1), slope=-24*depth*Math.sin(a*24)
   pos.push(C*(x+rib)/1000,y/1000,S*(z+rib)/1000)
   const tx=-S*(x+rib)+C*slope,tz=C*(z+rib)+S*slope
   const nx=-tz*(by-ay),ny=tz*C*(bx-ax)-tx*S*(bz-az),nz=tx*(by-ay)
   const len=Math.hypot(nx,ny,nz)||1
   normals.push(nx/len,ny/len,nz/len)
   uv.push(u[j]/u[segments],1-v[i]/v[v.length-1])
   if(i+1<points.length&&j<segments){
    const k=i*(segments+1)+j,l=k+segments+1
    tri.push(k,k+1,l,l,k+1,l+1)
   }
  }
 }
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute(pos,3))
 geo.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geo.setIndex(tri)
 return new T.Mesh(geo,material)
}

export function table(){
 const root=new T.Group()
 root.name='Khasroy Poker • grand oval'
 const mat=(color,roughness,metalness=0,map=null)=>new T.MeshStandardMaterial({color,roughness,metalness,map})
 const brass=mat(0xecbd73,.32,.68), onyx=mat(0x211b1b,.34,.14)
 const ebony=mat(0x423232,.32,.22), veneer=mat(0xffffff,.29,.08,paint(512,96,walnut,16))
 const cushion=mat(0xffffff,.53,.02,paint(512,180,leather,16))
 const cloth=mat(0xffffff,.94,0,paint(2048,1200,felt))
 // Concentric rings keep the near plane from clipping the entire felt
 // in the software renderer during Lia's portrait close-up.
 const top=new T.RingGeometry(0,1,128,12)
 top.rotateX(-Math.PI/2)
 top.scale(X/1000,1,Z/1000)
 const baize=new T.Mesh(top,cloth)
 baize.name='Emerald baize • Khasroy Poker inlay'
 root.add(baize)
 const wide=cloth.map
 let tall
 root.switchFelt=narrow=>{
  if(narrow&&!tall)tall=paint(1280,1280,(c,rand)=>felt(c,rand,true))
  cloth.map=narrow?tall:wide
 }

 // Polished rim, bookmatched veneer and rolled leather elbow rest.
 root.add(
  sweep([[2064,0],[2067,5],[2072,7],[2076,5]],brass),
  sweep([[2076,5],[2106,5]],veneer),
  sweep([[2106,5],[2110,8],[2115,9],[2119,5]],brass),
  sweep([[2119,5],[2120,16],[2125,27],[2132,34],[2145,40],[2160,43],[2178,44],
         [2198,43],[2216,39],[2228,33],[2236,23],[2240,8],[2240,-23],[2236,-39],[2225,-50],[2212,-53]],cushion),
  sweep([[2212,-53],[2219,-55],[2220,-63],[2217,-67],[2206,-68]],brass),
  sweep([[2206,-68],[2206,-73],[2209,-78],[2209,-112],[2206,-118]],veneer),
  sweep([[2206,-118],[2210,-120],[2210,-130],[2207,-134],[2196,-134]],brass),
  sweep([[2196,-134],[2187,-145],[2140,-161],[2114,-164],[960,-164,505]],onyx)
 )

 // Tapered, fluted pedestal with solid metal collars and recessed plinth.
 root.add(
  sweep([[960,-164,505],[891,-229,470],[774,-249,413],[741,-256,395]],ebony,72),
  sweep([[741,-256,395],[747,-261,401],[747,-286,401],[728,-291,391],[645,-291,357]],brass,72),
  sweep([[645,-291,357],[583,-385,313],[565,-488,304],[588,-623,320],[656,-724,363]],ebony,120,12),
  sweep([[656,-724,363],[734,-724,411],[751,-733,419],[751,-758,419],[741,-764,414]],brass,72),
  sweep([[741,-764,414],[787,-778,435],[1048,-808,532],[1114,-820,559],[1127,-832,568]],onyx,72),
  sweep([[1127,-832,568],[1132,-837,573],[1132,-857,573],[1124,-864,565]],brass,72),
  sweep([[1124,-864,565],[1102,-870,554],[1102,-899,554]],onyx,72)
 )
 batch(root)
 root.children.forEach(mesh=>{mesh.receiveShadow=true})
 return root
}
