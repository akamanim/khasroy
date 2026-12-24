import * as T from './three.js'

// A single exterior in room coordinates. The middle panes follow the mullions
// and the two return panes meet the library and piano room at their jambs.
// Only the inner face is visible, so a camera outside can see back inside.
export function skyline(){
 const positions=[],uv=[],indices=[]
 const radius=4.60,edge=radius*Math.SQRT1_2,steps=96
 const rows=[]
 for(let j=0;j<=16;j++)rows.push([-2.28+j*3.64/16,j/16])
 // Continue the same night sky above the windows for low angle portraits.
 for(let j=1;j<=10;j++)rows.push([1.36+j*.86,1])
 for(let col=0;col<=steps;col++){
  const u=col/steps,a=(u-.5)*Math.PI
  const corner=Math.max(0,Math.abs(a)*4/Math.PI-1)
  const x=corner?Math.sign(a)*(edge+(6.56-edge)*corner):radius*Math.sin(a)
  const z=corner?-edge+(edge-2.68)*corner:-radius*Math.cos(a)
  for(const [y,v] of rows){
   positions.push(x,y,z);uv.push(u,v)
  }
 }
 for(let i=0;i<steps;i++)for(let j=0;j<rows.length-1;j++){
  const left=i*rows.length+j,right=left+rows.length
  indices.push(left,right,left+1,left+1,right,right+1)
 }
 const geometry=new T.BufferGeometry()
 geometry.setAttribute('position',new T.Float32BufferAttribute(positions,3))
 geometry.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
 geometry.setIndex(indices);geometry.computeVertexNormals()
 const glass=new T.MeshBasicMaterial({color:0x101c36})
 const mesh=new T.Mesh(geometry,glass)
 mesh.name='Manhattan'
 mesh.matrixAutoUpdate=false
 if(typeof Image!=='undefined'){
  const city=new Image()
  city.onload=()=>{
   const map=new T.Texture(city)
   map.colorSpace=T.SRGBColorSpace;map.anisotropy=4;map.needsUpdate=true
   glass.color.setHex(0xd5ddf0)
   glass.map=map;glass.needsUpdate=true
  }
  city.src=new URL('./manhattan.webp',import.meta.url).href
 }
 return mesh
}
