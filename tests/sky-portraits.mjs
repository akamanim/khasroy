import assert from 'node:assert/strict'
import {DynamicDrawUsage} from '../public/poker/three/three.js'
import {loadPigments} from '../public/poker/three/pigments.js'
import {face} from '../public/poker/three/faces.js'

const surface = head => head.root.getObjectByName('Facial planes')
assert.equal(surface(face(0,0xc68964)).material.map,null)
const canvas = {
 drawImage(){},
 getImageData(x,y,w,h){return {data:new Uint8ClampedArray(w*h*4).fill(148)}}
}
globalThis.document={createElement:()=>({getContext:()=>canvas})}
try{loadPigments({})}finally{delete globalThis.document}

const paint=new Set()
for(let i=0;i<=16;i++){
 const head=face(i,0xc68964)
 const base=surface(head), tex=base.material.map
 assert.equal(tex.image.data.length,tex.image.width*tex.image.height*4)
 paint.add(tex.image.data)
 const {uv,position}=base.geometry.attributes
 assert.equal(uv.count,position.count)
 assert(uv.array.every(u=>u>=0 && u<=1), 'texture outside atlas on '+i)
 const still=position.array.slice()
 const features=[]
 head.root.traverse(o=>{
  if(!o.isMesh)return
  const p=o.geometry.attributes.position
  if(p.usage===DynamicDrawUsage)features.push([p,p.array.slice()])
 })
 head.animate({blink:.85,smile:.7,talk:.8,lookX:.5})
 assert(features.some(([p,before])=>p.array.some((x,j)=>x!==before[j])), 'no expression on '+i)
 for(const [p] of features)assert(p.array.every(Number.isFinite))
 assert.deepEqual(position.array,still)
}
assert.equal(paint.size,3)
console.log('PASS 16 players and dealer, painted UVs, independent animated features, offline fallback')
