// Exercise all camera quadrants with the actual room and both seating layouts.
import assert from 'node:assert/strict'
import * as T from '../public/poker/three/three.js'
import {loft,seats,point} from '../public/poker/three/loft.js'
const gradient={addColorStop(){}}
const ctx=new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]||(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const scene=new T.Scene(),shade=loft(scene),cam=new T.PerspectiveCamera(35,1,.025,42)
const tau=Math.PI*2
const list=[]
let triangles=0
scene.traverse(o=>{
 if(o.name==='Lounge guest')list.push(o)
 if(!o.isMesh)return
 const g=o.geometry
 for(const a of Object.values(g.attributes))assert(a.array.every(Number.isFinite))
 if(g.index)assert(g.index.array.every(i=>i<g.attributes.position.count))
 triangles+=(g.index?.count??g.attributes.position.count)/3
})
assert.equal(list.length,6)
const names=['Library','Wine sofa','Bar','Jade sofa','Grand piano']
const rooms=names.map(n=>scene.getObjectByName(n))
assert(rooms.every(Boolean))
function orbit(angle,incline,mobile,time=1){
 const r=mobile?10.7:7.05,y=mobile?.06:.075,a=incline*tau/360
 cam.position.set(r*Math.sin(angle)*Math.cos(a),y+r*Math.sin(a),r*Math.cos(angle)*Math.cos(a))
 cam.lookAt(0,y,0)
 cam.updateMatrixWorld()
 shade(cam,time)
 scene.updateMatrixWorld()
}
orbit(0,28,false)
assert(!rooms[2].visible)
assert(!rooms[1].visible&&!rooms[3].visible)
orbit(tau*.5,17,false,0)
assert(rooms.every(g=>g.visible))
const poses=()=>list.map(guest=>guest.getObjectByName('Conversation').matrixWorld.elements.slice())
const still=poses()
orbit(tau*.5,17,false,1)
const moving=poses()
for(let i=0;i<list.length;i++)assert.notDeepEqual(still[i],moving[i])
orbit(tau*.5,17,false,0)
assert.deepEqual(still,poses())
const ray=new T.Raycaster()
for(const mobile of [true,false]){
 const players=seats(mobile)
 const targets=[point(0,.03,0),point(0,.84,mobile?-2.92:-1.81),
  ...players.flatMap(s=>[s.point(0,.85,.08),s.point(0,.04,.77)])]
 for(const incline of [17,mobile?46:28,72]){
  for(let i=0;i<40;i++){
   const angle=tau*i/40
   orbit(angle,incline,mobile)
   const solids=[]
   scene.traverseVisible(o=>{
    assert(o.matrixWorld.elements.every(Number.isFinite))
    if(o.isMesh&&!o.material.transparent)solids.push(o)
   })
   for(const t of targets){
    ray.set(cam.position,t.clone().sub(cam.position).normalize())
    ray.far=cam.position.distanceTo(t)-.001
    assert.equal(ray.intersectObjects(solids,false).length,0,
     'Room blocked line of sight at '+JSON.stringify({mobile,angle,incline,t}))
   }
  }
 }
}
console.log('Penthouse OK, '+triangles+' triangles, six guests, 240 camera positions')
