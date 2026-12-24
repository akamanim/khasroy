import * as T from './three.js'

// The fallback uses the same dynamic geometry, camera and texture coordinates
// as WebGL. No remote calls and no pre-rendered animation frames.
export async function software(canvas, source){
 const wasm=source || await fetch(new URL('./render.wasm',import.meta.url)).then(r=>r.arrayBuffer())
 const {instance}=await WebAssembly.instantiate(wasm)
 const {memory,begin,draw}=instance.exports
 const ctx=canvas.getContext('2d',{alpha:true})
 const view=new T.Matrix4(),mv=new T.Matrix4(),norm=new T.Matrix3()
 const eye=new T.Vector3(),half=new T.Vector3(),tmp=new T.Vector3(),frustum=new T.Frustum()
 const params=262144
 let top=params+256, scratch,capacity=0,geometries=new WeakMap(),maps=new WeakMap()
 let pixels,frame,zbuf,w=0,h=0
 function block(n){
  const out=top
  top=(top+n+15)&~15
  if(top>memory.buffer.byteLength)memory.grow(Math.ceil((top-memory.buffer.byteLength)/65536)+16)
  return out
 }
 function resize(){
  top=params+256
  w=canvas.width;h=canvas.height
  capacity=0
  pixels=ctx.createImageData(w,h)
  frame=block(w*h*4);zbuf=block(w*h*4)
  geometries=new WeakMap()
  maps=new WeakMap()
 }
 function vertexData(g){
  if(!g.attributes.normal)g.computeVertexNormals()
  const {position:p,color:c,normal:n,uv}=g.attributes
  let info=geometries.get(g)
  const size=p.count,total=g.index?.count??size
  if(!info){
   const a=block(size*44),b=block(total*4)
   const ids=new Uint32Array(memory.buffer,b,total)
   if(g.index)ids.set(g.index.array)
   else for(let i=0;i<total;i++)ids[i]=i
   info={a,b,total,size}
   geometries.set(g,info)
   if(size>capacity){capacity=Math.max(size*2,22000);scratch=block(capacity*32)}
  }
  if(info.pos!==p.version||info.norm!==n.version||info.color!==c?.version||info.uv!==uv?.version){
   const f=new Float32Array(memory.buffer,info.a,size*11)
   for(let i=0,j=0;i<size;i++,j+=11){
    f[j]=p.getX(i);f[j+1]=p.getY(i);f[j+2]=p.getZ(i)
    f[j+3]=n.getX(i);f[j+4]=n.getY(i);f[j+5]=n.getZ(i)
    if(c){f[j+6]=c.getX(i);f[j+7]=c.getY(i);f[j+8]=c.getZ(i)}
    if(uv){f[j+9]=uv.getX(i);f[j+10]=uv.getY(i)}
   }
   Object.assign(info,{pos:p.version,norm:n.version,color:c?.version,uv:uv?.version})
  }
  return info
 }
 function texture(map){
  const im=map.image
  if(!im?.width||!im.height)return
  const cached=maps.get(map)
  if(cached?.v===map.version)return cached
  const x=im.width,y=im.height
  let src=im
  if(!im.data&&!im.getContext){
   src=document.createElement('canvas');src.width=x;src.height=y
   src.getContext('2d').drawImage(im,0,0)
  }
  const data=ArrayBuffer.isView(im.data)?im.data:src.getContext('2d').getImageData(0,0,x,y).data
  const loc=cached&&cached.x===x&&cached.y===y?cached.loc:block(x*y*4)
  const dest=new Uint8Array(memory.buffer,loc,data.length)
  if(map.flipY)dest.set(data)
  else for(let i=0;i<y;i++)dest.set(data.subarray(i*x*4,(i+1)*x*4),(y-1-i)*x*4)
  const t={loc,x,y,v:map.version}
  maps.set(map,t)
  return t
 }
 const list=[]
 function render(scene,camera){
  if(w!==canvas.width||h!==canvas.height||top>98*1024*1024)resize()
  begin(w,h,frame,zbuf)
  scene.updateMatrixWorld()
  camera.updateMatrixWorld()
  view.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse)
  frustum.setFromProjectionMatrix(view)
  list.length=0
  scene.traverseVisible(m=>{
   if(!m.isMesh||!m.material.visible||!m.material.opacity||m.frustumCulled&&!frustum.intersectsObject(m))return
   m._depth=tmp.setFromMatrixPosition(m.matrixWorld).distanceToSquared(camera.position)
   list.push(m)
  })
  list.sort((a,b)=>Number(a.material.transparent)-Number(b.material.transparent)||a.renderOrder-b.renderOrder||(a.material.transparent?b._depth-a._depth:a._depth-b._depth))
  for(const m of list){
   const g=m.geometry, a=m.material
   const {a:p,b:ind,size,total}=vertexData(g)
   const tex=a.map&&texture(a.map)
   const f=new Float32Array(memory.buffer,params,48)
   mv.multiplyMatrices(view,m.matrixWorld).toArray(f)
   norm.getNormalMatrix(m.matrixWorld).toArray(f,16)
   a.color.toArray(f,25)
   f[28]=a.roughness??.7;f[29]=a.metalness||0;f[30]=a.opacity;f[31]=a.alphaTest||0
   if(a.emissive){
    f[32]=a.emissive.r*a.emissiveIntensity;f[33]=a.emissive.g*a.emissiveIntensity;f[34]=a.emissive.b*a.emissiveIntensity
   }else f[32]=f[33]=f[34]=0
   eye.setFromMatrixPosition(m.matrixWorld).sub(camera.position).normalize().negate().toArray(f,35)
   half.set(-.496,.713,.496).add(eye).normalize().toArray(f,38)
   if(tex){a.map.repeat.toArray(f,41);a.map.offset.toArray(f,43)}
   let flags=(a.isMeshBasicMaterial?1:0)|((a.side===1)!==(m.matrixWorld.determinant()<0)?2:0)|(a.side===2?4:0)|(a.vertexColors&&g.attributes.color?8:0)|(a.transparent?16:0)|(!a.depthWrite?32:0)
   if(a.map?.wrapS===T.RepeatWrapping)flags|=64
   if(a.map?.wrapT===T.RepeatWrapping)flags|=128
   draw(params,p,size,ind,total,scratch,tex?.loc||0,tex?.x||0,tex?.y||0,flags)
  }
  pixels.data.set(new Uint8Array(memory.buffer,frame,w*h*4))
  ctx.putImageData(pixels,0,0)
 }
 return {render,kind:'cpu',setSize(width,height){canvas.width=width;canvas.height=height}}
}
