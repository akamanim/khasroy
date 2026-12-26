import * as T from '../poker/three/three.js'
import {height,road} from './physics.js'
import {halo,random} from './art.js'
export function effects(scene){
  const rnd=random(991)
  const material=new T.PointsMaterial({color:0xffffff,transparent:true,map:halo(),opacity:.97,size:.135,depthWrite:false})
  const snowCount=1800
  const points=new Float32Array(snowCount*3)
  for(let j=0;j<points.length;j+=3){
    points[j]=rnd()*56-28;points[j+1]=rnd()*19-5;points[j+2]=rnd()*56-28
  }
  const geometry=new T.BufferGeometry()
  geometry.setAttribute('position',new T.BufferAttribute(points,3))
  const flakes=new T.Points(geometry,material)
  flakes.frustumCulled=false;scene.add(flakes)
  const cloud=halo('255,250,250',.78)
  const particles=Array.from({length:90},()=>{
    const mesh=new T.Sprite(new T.SpriteMaterial({map:cloud,transparent:true,depthWrite:false}))
    mesh.visible=false;scene.add(mesh)
    return {mesh,t:0,v:new T.Vector3()}
  })
  let pi=0,next=0
  // Two continuous strips following the rear contact patches.
  const capacity=1080,trail=new T.BufferGeometry()
  let verts=new Float32Array(capacity*36)
  trail.setAttribute('position',new T.BufferAttribute(verts,3).setUsage(T.DynamicDrawUsage))
  const tracks=new T.Mesh(trail,new T.MeshBasicMaterial({color:0x485877,transparent:true,opacity:.24,side:T.DoubleSide,depthWrite:false}))
  tracks.frustumCulled=false;scene.add(tracks)
  let prev,index=0
  function add(x,d,y,h,a){
    if(prev&&Math.hypot(x-prev.x,d-prev.d)<.26)return
    const cs=Math.cos(h),sn=Math.sin(h),left=[]
    const slope=(height(a.s+1)-height(a.s-1))*.5
    for(let side of [-1,1])for(let edge of [-.125,.125]){
      let l=.867*side+edge,dx=l*cs-1.39*sn,dd=-l*sn-1.39*cs
      left.push([x+dx,y+.026+slope*(dd*Math.cos(a.a)+dx*Math.sin(a.a)),-d-dd])
    }
    if(prev)for(let j of [0,2]){
      const v=prev.left
      verts.set([...v[j],...v[j+1],...left[j],...left[j],...left[j+1],...v[j+1]],index*36+j*9)
    }
    index=(index+1)%capacity;prev={left,x,d}
    trail.attributes.position.needsUpdate=true
  }
  function reset(car){
    prev=null;verts.fill(0)
    trail.attributes.position.needsUpdate=true
    for(let p of particles)p.t=0
    if(car.s===0)for(let s=-22;s<=0;s+=.5)add(0,s,height(s),0,road(s))
  }
  const wrap=(v,k)=>v-Math.floor(v/k)*k
  function update(dt,car){
    let {x,y,d,heading:h,speed,slip}=car
    add(x,d,y,h,car)
    for(let j=0;j<points.length;j+=3){
      points[j]=wrap(points[j]-dt*.48-x+28,56)-28+x
      points[j+1]=wrap(points[j+1]-dt*(1+j%5*.16)-y+5,19)-5+y
      points[j+2]=wrap(points[j+2]+d+28,56)-28-d
    }
    geometry.attributes.position.needsUpdate=true
    const cs=Math.cos(h),sn=Math.sin(h)
    next-=dt
    if(next<=0){
      let slow=speed<3
      next=slow?.102:.027
      for(let i=0;i<(slow?1:slip>.25?6:2);i++){
        let p=particles[pi++%particles.length]
        let l=slow?-.698:(i%2?1:-1)*.866,z=slow?2.31:1.62
        p.mesh.position.set(x+l*cs-z*sn,y+(slow?.24:.14),-d+l*sn+z*cs)
        p.v.set((rnd()-.5)*(slow?.4:2.6)-sn,rnd()*.74+.25,cs*(slow?1.07:3)+rnd())
        p.t=p.life=slow?1.1:.35+rnd()*.49
        p.density=slow?.18:.11+.69*slip+Math.min(.17,speed/140)
        p.size=slow?.93:1.12+slip*1.68
      }
    }
    for(let p of particles){
      p.t-=dt;p.mesh.visible=p.t>0
      if(p.t<=0)continue
      let t=p.t/p.life
      p.mesh.position.addScaledVector(p.v,dt)
      p.mesh.material.opacity=p.density*t
      p.mesh.scale.setScalar(.19+(1-t)*p.size)
    }
  }
  return {reset,update}
}
