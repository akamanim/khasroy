import * as T from './three.js'

// Bake static submeshes into indexed vertex-coloured buffers, retaining pivots of moving parts.
export function batch(group) {
 const sets = new Map()
 for (const m of group.children) {
  const a = m.material
  if (!m.isMesh || Array.isArray(a) || m.children.length || m.isSkinnedMesh || a.map || a.transparent || a.normalMap || a.alphaMap || !a.color || m.userData.animate || !m.visible) continue
  const key = [a.type, a.side, Math.round(5*(a.metalness||0)), Math.round(5*(a.roughness||0)), a.emissive?.getHex(), a.emissiveIntensity, a.flatShading, a.shininess, a.specular?.getHex(), a.wireframe, m.renderOrder].join(':')
  if (!sets.has(key)) sets.set(key, [])
  sets.get(key).push(m)
 }
 for (const parts of sets.values()) {
  if (parts.length < 2) continue
  let n=0, k=0
  for(const {geometry:g} of parts){
   n+=g.attributes.position.count
   k+=g.index?.count??g.attributes.position.count
  }
  const pos=new Float32Array(n*3), norm=new Float32Array(n*3), rgb=new Float32Array(n*3)
  const idx=n>65534?new Uint32Array(k):new Uint16Array(k)
  const point=new T.Vector3(), mat=new T.Matrix3()
  let start=0, head=0
  for (const part of parts){
   if(part.matrixAutoUpdate)part.updateMatrix()
   const g=part.geometry, c=part.material.color
   if(!g.attributes.normal)g.computeVertexNormals()
   const {position:p,normal:v,color:col}=g.attributes, vc=col&&part.material.vertexColors
   mat.getNormalMatrix(part.matrix)
   for(let i=0;i<p.count;i++){
    const j=(i+start)*3
    point.fromBufferAttribute(p,i).applyMatrix4(part.matrix).toArray(pos,j)
    point.fromBufferAttribute(v,i).applyMatrix3(mat).normalize().toArray(norm,j)
    rgb[j]=c.r*(vc?col.getX(i):1);rgb[j+1]=c.g*(vc?col.getY(i):1);rgb[j+2]=c.b*(vc?col.getZ(i):1)
   }
   const l=g.index?.count??p.count
   const flip=part.matrix.determinant()<0
   for(let i=0;i<l;i++){
    const j=flip?i+2-2*(i%3):i
    idx[head++]=start+(g.index?g.index.getX(j):j)
   }
   start+=p.count
   group.remove(part)
  }
  const geo=new T.BufferGeometry()
  for(const [name,items] of [['position',pos],['normal',norm],['color',rgb]])geo.setAttribute(name,new T.BufferAttribute(items,3))
  geo.setIndex(new T.BufferAttribute(idx,1))
  const material=parts[0].material.clone()
  material.color.set(0xffffff)
  material.vertexColors=true
  const merged=new T.Mesh(geo,material)
  merged.renderOrder=parts[0].renderOrder
  merged.castShadow=parts.some(p=>p.castShadow)
  merged.receiveShadow=parts.some(p=>p.receiveShadow)
  group.add(merged)
 }
 return group
}

