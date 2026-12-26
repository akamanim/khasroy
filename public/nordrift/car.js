import * as T from '../poker/three/three.js'
import {box,group,canvasTexture,sprite,halo,tau} from './art.js'
import {height,mix} from './physics.js'

function loft(parent,mat,rings){
  let p=[],indices=[]
  for(let i=0;i<rings.length;i++){
    let row=rings[i],n=row.length
    for(let j=0;j<n;j++){
      p.push(...row[j])
      if(i){
        let a=(i-1)*n+j,b=(i-1)*n+(j+1)%n
        indices.push(a,b,b+n,a,b+n,a+n)
      }
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(p,3));g.setIndex(indices)
  const flat=g.toNonIndexed();flat.computeVertexNormals()
  const o=new T.Mesh(flat,mat)
  parent.add(o);return o
}
function shape(parent,mat,bands){
  return loft(parent,mat,bands.map(([y,x,z0,z1,b])=>[
    [-x+b,y,z1],[x-b,y,z1],[x,y,z1-b],[x,y,z0+b],[x-b,y,z0],[-x+b,y,z0],[-x,y,z0+b],[-x,y,z1-b]
  ]))
}
export function vehicle(scene){
  const mount=group(scene),frame=group(mount),body=group(frame)
  const paint=new T.MeshPhongMaterial({color:0xe8190e,specular:0x734441,shininess:22,side:T.DoubleSide})
  const dark=new T.MeshPhongMaterial({color:0x11121b,specular:0x282637,side:T.DoubleSide})
  const red=new T.MeshLambertMaterial({color:0x950d08,side:T.DoubleSide})
  const steel=new T.MeshPhongMaterial({color:0xaeb2bd,specular:0xf6f3df,shininess:18,side:T.DoubleSide})
  const glass=new T.MeshPhongMaterial({color:0x232f41,specular:0x966777,shininess:5,side:T.DoubleSide})
  const trim=new T.MeshLambertMaterial({color:0x282836,side:T.DoubleSide})
  const black=new T.MeshBasicMaterial({color:0x090916,side:T.DoubleSide})
  const white=new T.MeshBasicMaterial({color:0xffefde})
  const label=(parent,x,y,z,w,h,draw)=>{
    let o=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshBasicMaterial({map:canvasTexture(512,128,draw),transparent:true,depthWrite:false}))
    o.position.set(x,y,z);parent.add(o);return o
  }
  function rod(parent,from,to,r,m,edges=12,r2=r){
    let a=new T.Vector3(...from),b=new T.Vector3(...to)
    const o=new T.Mesh(new T.CylinderGeometry(r2,r,a.distanceTo(b),edges),m)
    o.position.copy(a).lerp(b,.5)
    o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),b.sub(a).normalize())
    parent.add(o);return o
  }
  box(body,0,.49,0,1.63,.47,4.16,dark)
  shape(body,paint,[[.59,.946,-2.17,2.13,.13],[.8,.978,-2.17,2.14,.1],[.87,.956,-2.14,2.115,.09],[.937,.894,-2.07,2.04,.09]])
  box(body,0,.93,-.12,1.77,.025,4.17,paint)
  box(body,0,.956,1.72,1.77,.055,.7,paint)
  box(body,0,.975,1.57,1.738,.016,.025,red)
  box(body,0,.951,-1.61,1.71,.038,1.04,paint,-.024)
  // Greenhouse, pillar trim, and rear defroster wires.
  shape(body,dark,[[.925,.895,-1.13,1.51,.055],[1.417,.724,-.42,.815,.088]])
  shape(body,glass,[[.955,.891,-1.103,1.474,.057],[1.39,.741,-.473,.867,.085]])
  shape(body,paint,[[1.39,.751,-.485,.873,.069],[1.441,.723,-.437,.806,.096],[1.45,.686,-.4,.771,.092]])
  box(body,0,1.45,.185,1.376,.008,1.18,paint)
  for(let j=0;j<10;j++)box(body,0,1.012+.034*j,1.402-.0475*j,1.49-.026*j,.004,.004,trim)
  for(let side of [-1,1]){
    const B=(x,y,z,w,h,d,m,r)=>box(body,side*x,y,z,w,h,d,m,r)
    rod(body,[side*.823,.954,-1.093],[side*.673,1.414,-.449],.032,paint,6)
    rod(body,[side*.83,.945,1.455],[side*.676,1.41,.83],.056,paint,6,.045)
    rod(body,[side*.883,.945,.359],[side*.746,1.408,.322],.04,dark,6)
    rod(body,[side*.895,.973,1.27],[side*.735,1.42,.737],.055,paint,6)
    B(.891,.947,.15,.026,.027,2.52,dark)
    B(.936,.823,.237,.056,.041,.18,dark)
    B(.964,.835,.24,.008,.007,.133,steel)
    B(.98,.712,0,.014,.02,4.04,white)
    B(.965,.602,0,.038,.085,4.08,dark)
    B(.953,.43,0,.05,.31,1.79,paint)
    B(.966,.306,0,.055,.078,1.8,red)
    B(.966,.265,0,.062,.028,1.81,dark)
    for(let z of [-.83,.53])B(.979,.603,z,.006,.555,.009,red)
    B(.911,1.014,-.848,.149,.062,.118,dark)
    B(1.045,1.041,-.865,.21,.127,.14,paint)
    B(1.05,1.043,-.787,.193,.11,.025,dark)
    B(1.05,1.047,-.772,.154,.084,.011,steel)
    // Rear wing and brackets.
    B(.633,1.036,1.943,.073,.12,.183,dark,.12)
    B(.908,1.113,1.96,.038,.095,.259,paint,-.05)
    B(.939,.451,1.955,.075,.32,.382,paint)
    B(.939,.451,-1.962,.075,.32,.43,paint)
    B(.845,.225,1.757,.298,.281,.021,dark,-.085)
    for(let z of [-1.25,1.38]){
      let bands=[]
      for(let j=0;j<=16;j++){
        let a=-.2+j*(Math.PI+.4)/16
        let v=(x,r)=>[side*x,.344+Math.sin(a)*r,z+Math.cos(a)*r]
        bands.push([v(.932,.469),v(1.013,.422),v(1.013,.407),v(.905,.407)])
      }
      loft(body,paint,bands)
    }
  }
  box(body,0,1.108,1.949,1.82,.059,.226,paint,-.042)
  box(body,0,1.081,1.986,1.814,.015,.159,dark)
  // Recessed rear panel and bumper.
  box(body,0,.786,2.134,1.812,.258,.078,dark)
  box(body,0,.787,2.177,1.751,.224,.016,black)
  box(body,0,.6,2.148,1.933,.103,.133,dark)
  box(body,0,.473,2.129,1.903,.169,.163,paint)
  box(body,0,.377,2.111,1.88,.055,.14,red)
  box(body,0,.303,2.136,1.881,.102,.115,dark)
  for(let j=-4;j<=4;j++)box(body,j*.151,.286,2.168,.019,.113,.097,black)
  box(body,0,.478,2.217,.535,.155,.018,black)
  label(body,0,.48,2.229,.499,.127,c=>{
    c.fillStyle='#ece8df';c.fillRect(0,0,512,128)
    c.fillStyle='#141522';c.textAlign='center';c.font='bold 100px sans-serif';c.fillText('NORD 01',256,101)
  })
  label(body,0,.788,2.194,.441,.104,c=>{
    c.fillStyle='#eae4de';c.font='bold italic 76px sans-serif';c.textAlign='center';c.fillText('V E L A',256,94)
  })
  label(body,.701,.464,2.215,.226,.056,c=>{
    c.fillStyle='#ffe8d3';c.font='900 italic 98px sans-serif';c.fillText('2.0 Turbo',2,97)
  })
  const lamp=new T.MeshBasicMaterial({color:0xff2814}),core=new T.MeshBasicMaterial({color:0xff8563})
  let glow=[],flares=halo('255,31,8',.85),headlamp=halo('255,220,155',.76)
  for(let side of [-1,1]){
    box(body,side*.569,.79,2.191,.592,.19,.019,0x620610)
    for(let j=0;j<3;j++){
      let x=side*(.366+j*.201)
      box(body,x,.792,2.205,.18,.139,.016,lamp)
      for(let k of [-1,0,1])box(body,x,.79+k*.038,2.216,.155,.013,.009,core)
      for(let k of [-1,0,1])box(body,x+.05*k,.79,2.222,.006,.128,.002,lamp)
    }
    glow.push(sprite(body,flares,side*.574,.797,2.273,1.16,.59,true))
    box(body,side*.722,.599,2.218,.203,.031,.009,red)
    box(body,side*.603,.437,-2.164,.62,.264,.107,paint)
    box(body,side*.595,.783,-2.168,.614,.182,.065,white)
    sprite(body,headlamp,side*.595,.78,-2.23,1.45,.67,true)
    box(body,side*.716,.44,-2.223,.21,.082,.028,white)
  }
  box(body,0,.633,-2.156,1.913,.103,.106,dark)
  box(body,0,.8,-2.167,.561,.193,.042,black)
  box(body,0,.4,-2.11,1.918,.225,.122,red)
  box(body,0,.262,-2.14,1.943,.083,.182,dark)
  for(let x of [-.757,-.62]){
    rod(body,[x,.251,2.026],[x,.251,2.262],.064,steel,20)
    rod(body,[x,.251,2.262],[x,.251,2.266],.053,black,20)
  }
  let wheels=[]
  for(let z of [-1.25,1.38])for(let side of [-1,1]){
    let axle=group(frame,side*.881,.349,z),o=group(axle)
    wheels.push({o,axle,z})
    const disc=(x,r,w,m)=>rod(o,[side*(x-w/2),0,0],[side*(x+w/2),0,0],r,m,32)
    disc(0,.353,.241,black);disc(.119,.31,.012,dark)
    disc(.124,.246,.016,steel);disc(.13,.219,.021,trim);disc(.15,.078,.023,steel)
    for(let j=0;j<10;j++){
      let a=tau*j/10
      box(o,side*.149,.123*Math.cos(a),.123*Math.sin(a),.025,.192,.037,steel,a)
    }
    disc(.167,.047,.014,black)
  }
  let sh=new T.Mesh(new T.PlaneGeometry(3.59,6.32),new T.MeshBasicMaterial({map:canvasTexture(256,512,(c)=>{
    c.filter='blur(18px)';c.fillStyle='#141626';c.fillRect(52,79,152,354)
  }),transparent:true,opacity:.84,depthWrite:false}))
  sh.rotation.x=-Math.PI/2;sh.position.y=.039;mount.add(sh)
  let pitch=0,roll=0
  const reflection=new T.Mesh(new T.PlaneGeometry(2.86,2.34),new T.MeshBasicMaterial({map:halo('255,50,18',.33),transparent:true,blending:T.AdditiveBlending,depthWrite:false}))
  reflection.rotation.x=-Math.PI/2;reflection.position.set(0,.05,2.1);mount.add(reflection)
  return {mount,frame,body,update(car,dt){
    mount.position.set(car.x,car.y,-car.d)
    let slope=(height(car.s+1)-height(car.s-1))*.5
    mount.rotation.set(slope*Math.cos(car.a),0,slope*Math.sin(car.a))
    frame.rotation.y=-car.heading
    sh.rotation.z=-car.heading
    reflection.position.set(-Math.sin(car.heading)*2.1,.05,Math.cos(car.heading)*2.1)
    reflection.rotation.z=-car.heading
    pitch=mix(pitch,car.ax*.005,1-Math.exp(-dt*7));roll=mix(roll,car.ay*.007,1-Math.exp(-dt*9))
    body.rotation.set(pitch,0,roll);body.position.y=Math.sin(car.s*2.93)*.004+Math.sin(car.s*.8)*.007
    for(let w of wheels){
      w.axle.rotation.y=w.z<0?-car.steer:0
      w.o.rotation.x-=car.u*dt/.353*(w.z>0?1-car.lock:1)
    }
    let brake=Math.max(car.brake,car.lock)
    core.color.set(brake>.32?0xffefd5:0xff7152)
    for(let g of glow)g.material.opacity=.59+brake*.41
    reflection.material.opacity=.39+brake*.61
  }}
}
