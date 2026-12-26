import * as T from '../poker/three/three.js'
export const tau=Math.PI*2
export function random(seed){
  return ()=>((seed=Math.imul(1664525,seed)+1013904223>>>0)/4294967296)
}
export function canvasTexture(w,h,draw){
  let canvas=document.createElement('canvas')
  canvas.width=w;canvas.height=h
  draw(canvas.getContext('2d'),w,h)
  let tex=new T.CanvasTexture(canvas)
  tex.colorSpace=T.SRGBColorSpace
  return tex
}
export function halo(rgb='255,255,255',strength=.7){
  return canvasTexture(128,128,c=>{
    let g=c.createRadialGradient(64,64,0,64,64,64)
    for(let [r,k] of [[0,1],[.15,.71],[.4,.3],[.72,.07],[1,0]])g.addColorStop(r,'rgba('+rgb+','+k*strength+')')
    c.fillStyle=g;c.fillRect(0,0,128,128)
  })
}
export function sprite(parent,map,x,y,z,w,h,add=false){
  let s=new T.Sprite(new T.SpriteMaterial({map,transparent:true,depthWrite:false,blending:add?T.AdditiveBlending:T.NormalBlending}))
  s.scale.set(w,h,1);s.position.set(x,y,z);parent.add(s);return s
}
export function group(parent,x=0,y=0,z=0){
  let g=new T.Group()
  g.position.set(x,y,z);parent.add(g);return g
}
const unit=new T.BoxGeometry()
export function box(parent,x,y,z,w,h,d,mat,rot=0){
  let b=new T.Mesh(unit,typeof mat==='number'?new T.MeshLambertMaterial({color:mat}):mat)
  b.position.set(x,y,z);b.scale.set(w,h,d);b.rotation.x=rot;parent.add(b);return b
}
export const col=c=>new T.Color(c)
export class Batch{
  p=[];c=[];uv=[];idx=[]
  face(verts,color,uv){
    let i=this.p.length/3
    const clr=typeof color==='number'?col(color):color
    verts.forEach((v,j)=>{
      this.p.push(...v)
      let c=Array.isArray(clr)?clr[j]:clr
      this.c.push(c.r,c.g,c.b)
    })
    this.idx.push(i,i+1,i+2)
    if(verts.length===4)this.idx.push(i,i+2,i+3)
    if(uv)this.uv.push(...uv)
  }
  solid(x,y,z,w,h,d,c,rot=0){
    let co=Math.cos(rot),si=Math.sin(rot)
    let v=(i,j,k)=>[x+i*w*co-k*d*si,y+j*h,z+i*w*si+k*d*co]
    for(let i of [-.5,.5]){
      this.face([v(i,-.5,-.5),v(i,.5,-.5),v(i,.5,.5),v(i,-.5,.5)],col(c).multiplyScalar(.76))
      this.face([v(-.5,-.5,i),v(-.5,.5,i),v(.5,.5,i),v(.5,-.5,i)],c)
    }
    this.face([v(-.5,.5,-.5),v(.5,.5,-.5),v(.5,.5,.5),v(-.5,.5,.5)],col(c).multiplyScalar(1.4))
  }
  geometry(){
    let g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(this.p,3))
    g.setAttribute('color',new T.Float32BufferAttribute(this.c,3))
    if(this.uv.length)g.setAttribute('uv',new T.Float32BufferAttribute(this.uv,2))
    g.setIndex(this.idx)
    return g
  }
  mesh(parent,options={}){
    const mesh=new T.Mesh(this.geometry(),new T.MeshBasicMaterial({side:T.DoubleSide,vertexColors:true,...options}))
    parent.add(mesh);return mesh
  }
}

export async function loadTextures(){
  const loader=new T.TextureLoader()
  const entries=await Promise.all(['pass','ice','spruce','dashboard'].map(async name=>{
    const tex=await loader.loadAsync('/nordrift/textures/'+name+'.webp')
    tex.colorSpace=T.SRGBColorSpace
    return [name,tex]
  }))
  return Object.fromEntries(entries)
}
