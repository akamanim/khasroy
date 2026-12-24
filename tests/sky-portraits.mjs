import assert from 'node:assert/strict'
import {DynamicDrawUsage} from '../public/poker/three/three.js'
import {loadPigments,charts} from '../public/poker/three/pigments.js'
import {face} from '../public/poker/three/faces.js'

const surface = head => head.root.getObjectByName('Facial planes')
assert.equal(surface(face(0,0xc68964)).material.map,null)
const canvas = {
 drawImage(){},
 getImageData(x,y,w,h){return {data:new Uint8ClampedArray(w*h*4).fill(148)}}
}
globalThis.document={createElement:()=>({getContext:()=>canvas})}
try{loadPigments({},{},{},{},{})}finally{delete globalThis.document}

const paint=new Set(),layouts=new Set()
for(let i=0;i<=16;i++){
 const head=face(i,0xc68964)
 const base=surface(head),tex=base.material.map
 assert.equal(tex.image.data.length,tex.image.width*tex.image.height*4)
 paint.add(tex.image.data)
 const {uv,position}=base.geometry.attributes
 assert.equal(uv.count,position.count)
 assert.equal(position.usage,DynamicDrawUsage)
 const [page,cell]=charts[i]
 layouts.add([page,cell].join(':'))
 for(let j=0;j<uv.count;j++){
  assert.equal(Math.floor(uv.getX(j)*2),cell%2)
  assert.equal(Math.floor((1-uv.getY(j))*(page===4?1:2)),cell>>1)
 }
 const gaze=head.root.getObjectByName('Corneas').geometry.attributes
 const lips=head.root.getObjectByName('Oral cavity').geometry.attributes
 const aperture=(p,n,end=p.count)=>Math.abs(p.getY((end-n)+(n>>1))-p.getY(n>>1))
 const rest=position.array.slice(),pupils=gaze.uv.array.slice()
 const margin=aperture(gaze.position,13,78)
 assert(margin>10)
 assert(aperture(lips.position,21)<.01)
 head.animate({lookX:.9})
 assert.deepEqual(position.array,rest,'gaze should not move the skin')
 for(let j=0;j<gaze.uv.count;j++){
  assert(gaze.uv.getX(j)<pupils[2*j],'pupils should track in the same direction')
 }
 head.animate({blink:1})
 assert(aperture(gaze.position,13,78)<.01,'lids should meet during blink')
 head.animate({surprise:.9,smile:.1,talk:.82})
 assert(aperture(gaze.position,13,78)>margin)
 assert(aperture(lips.position,21)>18,'lips should move while speaking')
 for(const expression of [{smile:1},{frown:1},{talk:1},{smile:1,blink:1,surprise:1,talk:1}]){
  head.animate(expression)
  for(const a of [position,gaze.position,lips.position])assert(a.array.every(Number.isFinite))
 }
 head.animate()
 assert.deepEqual(position.array,rest)
}
assert.equal(paint.size,5)
assert.equal(layouts.size,17)
console.log('PASS 17 unique UV regions, coordinated gaze, blink closure, smiles, speech, surprise, neutral reset and offline fallback')
