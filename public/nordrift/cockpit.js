import * as T from '../poker/three/three.js'
import {canvasTexture,group,random,tau} from './art.js'
import {clamp} from './physics.js'

const ivory='#ffcb8e'

// All instrument coordinates are in millimetre-like units on the dashboard
// plane. Bake the graduations once, then redraw only the needles and readouts.
function instruments(){
  const panel=canvasTexture(1024,344,c=>{
    c.scale(2,2)
    for(const [x,count,label] of [[148,8,'x1000 r/min'],[364,10,'km/h']]){
      const y=86
      c.save();c.translate(x,y)
      const gradient=c.createRadialGradient(0,0,5,0,0,84)
      gradient.addColorStop(0,'#08090b');gradient.addColorStop(.87,'#15171d');gradient.addColorStop(1,'#020203')
      c.fillStyle=gradient;c.beginPath();c.arc(0,0,84,0,tau);c.fill()
      c.strokeStyle='#705c4b';c.lineWidth=1.2;c.stroke()
      c.textAlign='center';c.textBaseline='middle';c.shadowBlur=6;c.shadowColor='#bd5a18'
      for(let i=0;i<=count*5;i++){
        const a=tau*(.385+.73*i/(count*5)),co=Math.cos(a),si=Math.sin(a)
        const major=i%5===0
        c.strokeStyle=c.fillStyle=x<200&&i>31?'#ff391e':ivory
        c.lineWidth=major?2.4:1
        const l=major?64:70
        c.beginPath();c.moveTo(co*l,si*l);c.lineTo(co*77,si*77);c.stroke()
        if(major){
          c.font='bold '+(count===8?14:12)+'px Arial'
          c.fillText(i/5*(count===8?1:20),52*co,52*si)
        }
      }
      c.fillStyle=ivory;c.font='9px Arial';c.fillText(label,0,28)
      c.restore()
    }
    c.fillStyle=ivory;c.textAlign='center';c.font='bold 10px Arial';c.fillText('KM/H',256,102)
    for(let i of [38,474]){
      c.lineWidth=2
      for(let j=0;j<7;j++){
        c.strokeStyle=j===6?'#ff5024':ivory
        c.beginPath();c.moveTo(i-5,86+j*8);c.lineTo(i+5,86+j*8);c.stroke()
      }
      c.fillText(i<100?'TEMP':'FUEL',i,149)
    }
  })
  const tex=canvasTexture(1024,344,()=>{})
  tex.generateMipmaps=false;tex.minFilter=T.LinearFilter
  const c=tex.image.getContext('2d')
  c.scale(2,2)
  let previous=''
  function update(car){
    const speed=Math.round(car.speed*3.6),rev=Math.round(car.rpm/30),key=[speed,rev,car.gear].join('/')
    if(key===previous)return
    previous=key
    c.clearRect(0,0,512,172);c.drawImage(panel.image,0,0,512,172)
    c.save()
    for(let [x,t] of [[148,rev*30/8000],[364,speed/200]]){
      c.save();c.translate(x,86);c.rotate(tau*(.385+.73*t))
      c.shadowColor='#ff2300';c.shadowBlur=12;c.fillStyle='#ff441c'
      c.beginPath();c.moveTo(-13,-3);c.lineTo(72,-.7);c.lineTo(72,.7);c.lineTo(-13,3);c.fill()
      c.fillStyle='#241617';c.beginPath();c.arc(0,0,8,0,tau);c.fill();c.restore()
    }
    c.textAlign='center';c.shadowColor='#ff6517';c.shadowBlur=9;c.fillStyle=ivory
    c.font='bold 33px monospace';c.fillText(speed,256,88)
    c.font='bold 23px monospace';c.fillText(car.gear<0?'R':car.gear,256,136)
    c.fillStyle='#ff481c';c.fillRect(26,109,24,3);c.fillRect(462,96,24,3)
    c.restore();tex.needsUpdate=true
  }
  return {tex,update}
}

function steeringWheel(scene){
  const wheel=group(scene)
  const grain=canvasTexture(512,128,(c,w,h)=>{
    const rng=random(237)
    for(let x=0;x<w;x++)for(let y=0;y<h;y++){
      let n=Math.floor(17+rng()*19)
      c.fillStyle='rgb('+[n-2,n,n+4]+')';c.fillRect(x,y,1,1)
    }
  })
  grain.wrapS=grain.wrapT=T.RepeatWrapping;grain.repeat.set(8,1)
  const leather=new T.MeshPhongMaterial({map:grain,bumpMap:grain,bumpScale:.92,specular:0x414147,shininess:19})
  const metal=new T.MeshPhongMaterial({color:0x202129,specular:0x4a4d54,shininess:11})
  const gold=new T.MeshPhongMaterial({color:0xf4a334,specular:0x624511})
  const chrome=new T.MeshPhongMaterial({color:0x68656a,specular:0xcccccc})
  function mesh(g,m,x=0,y=0,z=0){
    const o=new T.Mesh(g,m)
    o.position.set(x,y,z);wheel.add(o);return o
  }
  mesh(new T.TorusGeometry(308,33,28,140),leather)
  // Woven center marker, inner piping and separate stitches.
  for(const [a,w,m] of [[0,.066,gold],[.045,.009,metal],[-.045,.009,metal]]){
    const strip=mesh(new T.TorusGeometry(308,33.6,28,10,w),m)
    strip.rotation.z=Math.PI/2-w/2+a
  }
  mesh(new T.TorusGeometry(282,2.6,6,150),metal,0,0,20)
  const count=226
  const thread=new T.InstancedMesh(new T.CylinderGeometry(1.12,1.12,6.8,5),new T.MeshPhongMaterial({color:0x953824}),count)
  const d=new T.Object3D()
  for(let i=0;i<count;i++){
    const a=tau*i/count
    d.position.set(Math.cos(a)*285,Math.sin(a)*285,24.3);d.rotation.z=a+(i%2?.52:-.52)
    d.updateMatrix();thread.setMatrixAt(i,d.matrix)
  }
  wheel.add(thread)
  for(let r of [.14,Math.PI-.14,Math.PI/2]){
    const side=new T.Shape()
    side.moveTo(42,57);side.quadraticCurveTo(142,6,258,44)
    side.lineTo(298,53);side.lineTo(298,-52);side.quadraticCurveTo(142,-18,42,-56)
    const hole=new T.Path()
    hole.absellipse(179,0,54,11,0,tau,true)
    side.holes.push(hole)
    mesh(new T.ExtrudeGeometry(side,{depth:13,bevelSize:3,bevelThickness:3,bevelSegments:3}),metal,0,0,-15).rotation.z=-r
  }
  function disk(x,y,r,z,mat){
    mesh(new T.CylinderGeometry(r,r,8,48),mat,x,y,z).rotation.x=Math.PI/2
  }
  disk(0,0,92,4,metal);disk(0,0,57,14,chrome);disk(0,0,54,19,leather)
  for(let i=0;i<6;i++){
    const a=tau*i/6
    disk(72*Math.cos(a),72*Math.sin(a),6,12,chrome)
    disk(72*Math.cos(a),72*Math.sin(a),3.6,14,metal)
  }
  for(let i=-1;i<2;i++)mesh(new T.BoxGeometry(8,29,2),gold,i*14,0,25).rotation.z=-.34
  return wheel
}

export function cockpit(dash){
  const scene=new T.Scene(),cam=new T.OrthographicCamera(-1,1,1,-1,1,2400)
  cam.position.z=1200
  const base=group(scene)
  // Split the glazing and dashboard at the bottom of the windshield.
  // This keeps the instrument proportions intact on wide phones.
  const material=new T.ShaderMaterial({
    uniforms:{photo:{value:dash}},transparent:true,depthWrite:false,
    vertexShader:`varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec2 v;uniform sampler2D photo;
      void main(){
        vec3 c=texture2D(photo,v).rgb;
        float key=c.g-max(c.r,c.b);
        float alpha=1.-smoothstep(.008,.52,key);
        c.g=min(c.g,max(c.r,c.b)*1.075);
        gl_FragColor=vec4(c,alpha);
        #include <colorspace_fragment>
      }`
  })
  function strip(start,end){
    const g=new T.PlaneGeometry(1881,1)
    const uv=g.attributes.uv
    for(let j=0;j<4;j++)uv.setY(j,1-(uv.getY(j)?start:end)/836)
    const o=new T.Mesh(g,material)
    o.renderOrder=-4
    base.add(o);return o
  }
  const upper=strip(0,420),lower=strip(420,836)
  const gauges=instruments()
  const panel=new T.Mesh(new T.PlaneGeometry(512,172),new T.MeshBasicMaterial({map:gauges.tex,transparent:true,depthWrite:false}))
  panel.position.set(-131,-123,2);panel.renderOrder=-2;base.add(panel)
  const wheel=steeringWheel(base)
  wheel.position.set(-131,-292,132)
  const pivot=group(base,-131,-292,132)
  pivot.attach(wheel)
  pivot.rotation.x=-.23
  const lamp=new T.DirectionalLight(0xffcf9b,3.35)
  lamp.position.set(4,7,-2)
  const fill=new T.DirectionalLight(0x8eadd8,2.05)
  fill.position.set(-4,8,3)
  scene.add(lamp,fill,new T.HemisphereLight(0xeaf3ff,0x56545b,1.04))
  function resize(w,h){
    cam.left=-w/2;cam.right=w/2;cam.top=h/2;cam.bottom=-h/2;cam.updateProjectionMatrix()
    const k=Math.max(w/1850,h/1050)
    const portrait=w<h
    const dashY=h*(portrait?.665:.62)
    base.scale.set(k,Math.min(k,h/695),1)
    base.position.x=Math.min(131*k,(1850*k-w)*.49)
    base.position.y=h*.5-dashY
    const full=dashY/base.scale.y+6
    upper.scale.y=full;upper.position.y=full/2
    lower.scale.y=416;lower.position.y=-208
    pivot.scale.x=clamp(base.scale.y/k,.83,1)
  }
  const rest=new T.Vector3()
  return {resize(w,h){resize(w,h);rest.copy(base.position)},draw(renderer,car){
    // Small change of eye position as the driver loads up in a corner.
    base.position.x=rest.x+clamp(car.ay*1.2,-5,5)*base.scale.x
    base.position.y=rest.y+clamp(-car.ax*.7,-4,4)*base.scale.y
    wheel.rotation.z=-car.steer*6.4
    gauges.update(car)
    renderer.autoClear=false
    renderer.clearDepth()
    renderer.render(scene,cam)
    renderer.autoClear=true
  }}
}
