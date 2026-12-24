import * as T from './three.js'

const TAU=Math.PI*2
const cards=new Map(), chips=new Map(), stacks=new Map()
function material(w,h,paint,roughness) {
 const canvas=document.createElement('canvas')
 canvas.width=w;canvas.height=h
 paint(canvas.getContext('2d',{alpha:false}))
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 map.anisotropy=4
 return new T.MeshStandardMaterial({map,roughness,metalness:0})
}

const icons={
 s:'M0 -52 C-9 -33 -46 -16 -46 8 C-46 32 -19 42 -5 22 Q-6 37 -19 49 H19 Q6 37 5 22 C19 42 46 32 46 8 C46 -16 9 -33 0 -52Z',
 h:'M0 50 C-9 34 -48 1 -48 -21 C-48 -51 -15 -59 0 -34 C15 -59 48 -51 48 -21 C48 1 9 34 0 50Z',
 d:'M0 -52L40 0L0 52L-40 0Z',
 c:'M-12 -8 C-43 -42 0 -65 17 -44 C28 -33 22 -17 13 -8 C46 -22 63 16 35 29 Q18 36 5 20 Q6 37 19 49 H-19 Q-6 37 -5 20 Q-18 36 -35 29 C-63 16 -46 -22 -12 -8Z'
}
function symbol(ctx,s,x,y,w) {
 ctx.save()
 ctx.translate(x,y)
 ctx.scale(w/100,w/100)
 ctx.fill(new Path2D(icons[s]))
 ctx.restore()
}

function reverse(c) {
 c.fillStyle='#ffefd1';c.fillRect(0,0,256,358)
 const ink=c.createLinearGradient(0,0,256,358)
 ink.addColorStop(0,'#112653');ink.addColorStop(.5,'#274c91');ink.addColorStop(1,'#112653')
 c.fillStyle=ink;c.fillRect(9,9,238,340)
 c.strokeStyle='#d7b87d';c.lineWidth=3
 c.strokeRect(16,16,224,326)
 c.save()
 c.beginPath();c.rect(22,22,212,314);c.clip()
 c.lineWidth=1.7;c.strokeStyle='#adc3ee85'
 for(let i=-300;i<=300;i+=25) {
  c.beginPath()
  c.moveTo(128+i,-15);c.lineTo(128+i+195,179);c.lineTo(128+i,373)
  c.lineTo(128+i-195,179);c.closePath();c.stroke()
 }
 c.restore()
 c.translate(128,179)
 for(let i=0;i<2;i++){
  c.fillStyle='#122a55'
  c.strokeStyle='#ebcb86';c.lineWidth=3.8
  const diamond=new Path2D('M0 -122L92 0L0 122L-92 0Z')
  c.fill(diamond);c.stroke(diamond)
  c.scale(.88,.88)
 }
 c.fillStyle='#ffdc96'
 symbol(c,'s',0,0,108)
 for(let i=0;i<2;i++) {
  c.fill(new Path2D('M0 -102L10 -85L0 -67L-10 -85Z'))
  c.rotate(Math.PI)
 }
}

function face(c,code){
 if(!code)return reverse(c)
 const rank=code[0]==='T'?'10':code.slice(0,-1), suit=code.slice(-1)
 const paper=c.createLinearGradient(0,0,256,358)
 paper.addColorStop(0,'#fffefa');paper.addColorStop(1,'#fff6e8')
 c.fillStyle=paper;c.fillRect(0,0,256,358)
 c.fillStyle='hd'.includes(suit)?'#c10d28':'#0d1524'
 c.translate(128,179)
 symbol(c,suit,0,0,111)
 // Oversized indices retain their silhouettes at a shallow camera angle.
 for(let i=0;i<2;i++){
  c.font='bold 138px Arial, sans-serif'
  c.textAlign='center'
  c.fillText(rank,-55,-65,124)
  symbol(c,suit,70,-113,87)
  c.rotate(Math.PI)
 }
}

function geometry(p,uv,idx,normals) {
 const g=new T.BufferGeometry()
 g.setAttribute('position',new T.Float32BufferAttribute(p,3))
 g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 g.setIndex(idx)
 if(normals)g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
 else g.computeVertexNormals()
 return g
}
function cardGeometry(){
 const h=1/.715,r=.059
 const p=[0,1,0],uv=[.5,.5],idx=[]
 for(let i=0;i<4;i++)for(let j=0;j<=4;j++){
  const a=(i+j/4)*TAU/4
  const x=(i===0||i===3?1:-1)*(.5-r)+r*Math.cos(a)
  const z=(i<2?1:-1)*(h/2-r)+r*Math.sin(a)
  p.push(x,1,z)
  uv.push(.5+x,.5-z/h)
 }
 for(let i=0;i<20;i++)idx.push(0,1+(i+1)%20,i+1)
 // Give the card a thin physical edge with its own normals.
 const b=p.length/3
 for(let i=1;i<=20;i++){
  const x=p[i*3],z=p[i*3+2]
  p.push(x,1,z,x,0,z)
  // Sample a narrow strip of the ivory border. Constant UVs yield
  // undefined anisotropic gradients on the thick sides of the deck.
  const t=.12+(i-1)*.036
  uv.push(.006,t,.022,t)
  const j=b+(i-1)*2,k=b+(i%20)*2
  idx.push(j,k,j+1,j+1,k,k+1)
 }
 return geometry(p,uv,idx)
}
let blank
export function card(code='',w=.18){
 const key=code||''
 if(!cards.has(key))cards.set(key,material(256,358,c=>face(c,key),.66))
 const mesh=new T.Mesh(blank??=cardGeometry(),cards.get(key))
 mesh.scale.set(w,.002,w)
 mesh.name=key?'Card '+key:'Card back'
 return mesh
}

const colours={
 red:['#bd1934','#ff7283','#ffdf89'],
 gold:['#ef9b16','#ffcd67','#6d3515'],
 black:['#181d27','#444b60','#efbe6d'],
 blue:['#124799','#4c94f8','#9fceff'],
 green:['#05815f','#43cba7','#d6e98a']
}
const W=768,H=320
function chipPrint(c,type) {
 const [base,bright,accent]=colours[type]
 const ivory='#fff5dd'
 c.fillStyle=base;c.fillRect(0,0,W,H)
 c.save()
 c.translate(158,160)
 function ring(r,ink,w){
  c.beginPath();c.arc(0,0,r,0,TAU)
  c.strokeStyle=ink;c.lineWidth=w;c.stroke()
 }
 ring(141,bright,9)
 for(let i=0;i<8;i++) {
  c.fillStyle=ivory;c.fillRect(-27,-153,54,47)
  c.fillStyle=accent;c.fillRect(-7,-152,14,40)
  c.rotate(TAU/8)
 }
 ring(101,ivory,5)
 c.setLineDash([6,7]);ring(91,ivory,4);c.setLineDash([])
 c.fillStyle=ivory;c.beginPath();c.arc(0,0,80,0,TAU);c.fill()
 ring(73,accent,4)
 c.fillStyle=base;symbol(c,'s',0,0,98)
 c.restore()

 // A single atlas stores the top and twelve differently clocked chip edges.
 // The vertical shading and fine straight knurling model the recessed join.
 for(let i=0;i<12;i++) {
  c.save()
  c.translate(328,16+i*24)
  c.beginPath();c.rect(0,0,432,24);c.clip()
  c.fillStyle=base;c.fillRect(0,0,432,24)
  const shift=(i*19+7*i*i)%54
  for(let j=-1;j<8;j++){
   const x=54*j+shift+14
   c.fillStyle=ivory;c.fillRect(x,0,26,24)
   c.fillStyle=accent;c.fillRect(x+10,0,6,24)
  }
  c.fillStyle='#140f1c30'
  for(let x=0;x<432;x+=3)c.fillRect(x,0,1,24)
  const bevel=c.createLinearGradient(0,0,0,24)
  for(const [v,tone] of [[0,'#080515a6'],[.08,'#ffffff50'],[.38,'#ffffff0c'],[.8,'#05051a28'],[1,'#03040bba']])bevel.addColorStop(v,tone)
  c.fillStyle=bevel;c.fillRect(0,0,432,24)
  c.restore()
 }
}

function stackGeometry(n) {
 const p=[],uv=[],idx=[],normals=[]
 const h=n*.016,sides=36
 // Faceted bevels, stitched into one indexed mesh and one material.
 for(const [j,[radius,y,dy,f]] of [
  [.050,h,1,0],[.053,h-.0023,.47,.0023/h],[.053,.0023,-.47,1-.0023/h],[.050,0,-1,1]
 ].entries()){
  for(let i=0;i<=sides;i++){
   const a=TAU*i/sides,x=Math.cos(a),z=Math.sin(a)
   const radial=Math.sqrt(1-dy*dy)
   p.push(radius*x,y,radius*z)
   normals.push(radial*x,dy,radial*z)
   uv.push((328+432*i/sides)/W,1-(16+f*n*24)/H)
   if(j<3&&i<sides){
    const s=j*(sides+1)+i,t=s+sides+1
    idx.push(s,s+1,t,t,s+1,t+1)
   }
  }
 }
 for(const sign of [1,-1]){
  const start=p.length/3,y=sign===1?h:0
  p.push(0,y,0);uv.push(158/W,.5);normals.push(0,sign,0)
  for(let i=0;i<sides;i++){
   const a=TAU*i/sides,x=Math.cos(a),z=Math.sin(a)
   p.push(.050*x,y,.050*z)
   normals.push(0,sign,0)
   uv.push((158+x*146)/W,1-(160+z*146)/H)
   const b=start+1+i,d=start+1+(i+1)%sides
   if(sign>0)idx.push(start,d,b)
   else idx.push(start,b,d)
  }
 }
 return geometry(p,uv,idx,normals)
}

export function stack(type='red',n=1) {
 n=Math.min(12,Math.max(1,n|0))
 if(!stacks.has(n))stacks.set(n,stackGeometry(n))
 if(!chips.has(type))chips.set(type,material(W,H,c=>chipPrint(c,type),.48))
 const mesh=new T.Mesh(stacks.get(n),chips.get(type))
 mesh.name=type+' × '+n
 return mesh
}
