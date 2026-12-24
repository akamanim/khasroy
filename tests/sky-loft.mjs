// Exercise all camera quadrants with the actual room and both seating layouts.
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import * as T from '../public/poker/three/three.js'
import {loft,seats,point} from '../public/poker/three/loft.js'
import {software} from '../public/poker/three/soft.js'
const asset=name=>new URL('../public/poker/three/'+name,import.meta.url)
for(const file of ['stage.js','cinema.css'])assert.doesNotMatch(readFileSync(asset(file),'utf8'),/--pan\b/,'No screen-space city panning')
// Mark the three towers in the panorama with distinct RGB samples so the
// headless renderer can check the real texture mapping without a WebP decoder.
const towers=[[567,282],[1025,310],[1455,254]]
globalThis.Image=class {
 set src(url){
  assert.equal(url,asset('manhattan.webp').href)
  assert.equal(readFileSync(new URL(url)).toString('ascii',8,12),'WEBP')
  this.width=2172;this.height=724
  this.data=new Uint8Array(this.width*this.height*4)
  towers.forEach(([x,y],channel)=>{
   for(let j=y-12;j<=y+12;j++)for(let i=x-12;i<=x+12;i++){
    const at=(j*this.width+i)*4
    this.data[at+channel]=this.data[at+3]=255
   }
  })
  this.onload()
 }
}
const gradient={addColorStop(){}}
const ctx=new Proxy({createLinearGradient:()=>gradient,createRadialGradient:()=>gradient},{get:(o,k)=>o[k]||(()=>{})})
globalThis.document={createElement:()=>({getContext:()=>ctx})}
const scene=new T.Scene(),shade=loft(scene),cam=new T.PerspectiveCamera(35,1,.025,42)
delete globalThis.Image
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
const city=scene.getObjectByName('Manhattan')
assert(city?.isMesh&&city.material.map&&city.material.isMeshBasicMaterial)
assert.equal(city.material.map.colorSpace,T.SRGBColorSpace)
const cityMatrix=city.matrixWorld.clone(),map=city.material.map
const {position,uv}=city.geometry.attributes
const points=position.array.slice(),coords=uv.array.slice()
function fixed(){
 assert(city.visible&&city.matrixWorld.equals(cityMatrix))
 assert.deepEqual(city.geometry.attributes.position.array,points)
 assert.deepEqual(city.geometry.attributes.uv.array,coords)
 assert.equal(city.material.map,map)
 map.updateMatrix()
 assert(map.matrix.equals(new T.Matrix3()),'Texture must not follow the camera')
}
// Find the exact world-space footprint of each landmark in its triangle.
const landmarks=towers.map(([x,y])=>{
 const index=city.geometry.index,weights=point(),goal=point(x/map.image.width,1-y/map.image.height,0)
 for(let i=0;i<index.count;i+=3){
  const ids=[i,i+1,i+2].map(k=>index.getX(k))
  const tri=ids.map(k=>point(uv.getX(k),uv.getY(k),0))
  if(!T.Triangle.getBarycoord(goal,...tri,weights)||Math.min(...weights.toArray())<0)continue
  return ids.reduce((v,k,j)=>v.addScaledVector(point().fromBufferAttribute(position,k),weights.getComponent(j)),point()).applyMatrix4(cityMatrix)
 }
 assert.fail('Missing landmark '+x)
})
assert(landmarks[0].x<landmarks[1].x&&landmarks[1].x<landmarks[2].x,'Panorama is mirrored')
const canvas={width:640,height:360,getContext(){return {
 createImageData(w,h){return {data:new Uint8ClampedArray(w*h*4)}},
 putImageData({data}){canvas.data=data}
}}}
const render=await software(canvas,readFileSync(asset('render.wasm')))
const first=[]
for(const [a,zoom] of [[0,1],[-.18,.86],[.17,1.08]]){
 cam.aspect=canvas.width/canvas.height
 cam.fov=360/Math.PI*Math.atan(3.64/(2*7.05*zoom))
 cam.updateProjectionMatrix()
 orbit(a,28,false)
 fixed()
 render.render(city,cam)
 landmarks.forEach((p,i)=>{
  const screen=p.clone().project(cam)
  assert(Math.abs(screen.x)<1&&Math.abs(screen.y)<1)
  if(!a)first.push(screen.x)
  else assert(Math.abs(screen.x-first[i])>.04,'Landmark stuck to viewport')
  ray.setFromCamera(screen,cam)
  const hit=ray.intersectObject(city)[0]
  assert(hit&&hit.point.distanceTo(p)<1e-5)
  assert(Math.abs(hit.uv.x*map.image.width-towers[i][0])<.01)
  assert(Math.abs((1-hit.uv.y)*map.image.height-towers[i][1])<.01)
  const x=Math.floor((1+screen.x)*canvas.width/2),y=Math.floor((1-screen.y)*canvas.height/2)
  assert(canvas.data[(y*canvas.width+x)*4+i]>150,'Tower not rendered at '+JSON.stringify({a,zoom,i,x,y}))
 })
}
ray.set(point(0,0,-9),point(0,0,1))
assert.equal(ray.intersectObject(city).length,0,'Back of window masks the room')
for(const mobile of [true,false]){
 const players=seats(mobile)
 const targets=[point(0,.03,0),point(0,.84,mobile?-2.92:-1.81),
  ...players.flatMap(s=>[s.point(0,.85,.08),s.point(0,.04,.77)])]
 for(const incline of [17,mobile?46:28,72]){
  for(let i=0;i<40;i++){
   const angle=tau*i/40
   orbit(angle,incline,mobile)
   fixed()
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
