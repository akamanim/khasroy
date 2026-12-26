import * as T from '../poker/three/three.js'
import {Batch,col,tau,random,canvasTexture,group,box,halo} from './art.js'
import {road,end,width,mix} from './physics.js'
import {makeSky} from './sky.js'

const rnd=random(12345)
// Re-use one texture atlas. Only the lower trunk is sunk into the terrain.
function pine(i,map){
  let g=new T.PlaneGeometry(.5,1)
  g.translate(0,.5,0)
  const uv=g.attributes.uv
  for(let j=0;j<uv.count;j++)uv.setX(j,(i+.008+.984*uv.getX(j))/3)
  const mat=new T.MeshBasicMaterial({map,alphaTest:.42,side:T.DoubleSide})
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
      vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0.,0.,0.,1.);
      mvPosition.xyz+=vec3(position.x*length(instanceMatrix[0].xyz),0.,0.);
      mvPosition.xyz+=mat3(modelViewMatrix)*vec3(0.,position.y*length(instanceMatrix[1].xyz),0.);
      gl_Position=projectionMatrix*mvPosition;
    `)
  }
  return {g,mat}
}

// Pools from the dipped headlights are evaluated on the road and snowbanks.
// World-space coordinates keep them attached to the car even during a slide.
function snowLight(mesh,pose,bank=false){
  mesh.material.customProgramCacheKey=()=>bank?'bank':'road'
  mesh.material.onBeforeCompile=s=>{
    s.uniforms.carPose={value:pose}
    s.vertexShader='varying vec2 surface;\n'+s.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\n surface=position.xz;')
    s.fragmentShader='varying vec2 surface;uniform vec4 carPose;\n'+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec2 p=surface-carPose.xy;
      float ahead=dot(p,carPose.zw);
      float across=abs(dot(p,vec2(-carPose.w,carPose.z)));
      float cone=smoothstep(1.,5.,ahead)*(1.-smoothstep(10.,37.,ahead));
      cone*=1.-smoothstep(0.,1.,abs(across-.94)/(1.4+.45*max(0.,ahead)));
      float shadows=sin(surface.y*.87+surface.x*.32+sin(surface.x*.66)*.6);
      float shade=.96+.08*shadows+.115*cos(surface.y*.27+surface.x*.21);
      // A cold sheen on the worn surfaces towards the setting sun.
      float sheen=pow(max(0.,dot(normalize(p+vec2(.0001)),vec2(.12,-.993))),48.);
      float frost=smoothstep(.06,.61,diffuseColor.r);
      diffuseColor.rgb+=vec3(.46,.18,.048)*sheen*frost;
      ${bank?'diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.88,.91,.95),.68);':''}
      diffuseColor.rgb*=vec3(.33,.42,.63)*shade + cone*vec3(.98,.87,.68);
    `)
  }
}
function arrowTexture(){
  return canvasTexture(128,160,(c,w,h)=>{
    c.fillStyle='#272739';c.fillRect(0,0,w,h)
    c.fillStyle='#ffbb29';c.fillRect(3,3,w-6,h-6)
    c.fillStyle='#191829';c.beginPath()
    for(let [x,y] of [[73,3],[121,3],[62,80],[121,157],[73,157],[13,80]])c.lineTo(x,y)
    c.closePath();c.fill()
  })
}
function flagTexture(){
  return canvasTexture(1024,128,(c,w,h)=>{
    c.fillStyle='#172237';c.fillRect(0,0,w,h)
    c.fillStyle='white';c.font='900 italic 92px sans-serif';c.textAlign='center';c.fillText('ФИНИШ',512,99)
    for(let i=0;i<7;i++)for(let j=0;j<4;j++)if((i+j)%2===0)for(let x of [0,800])c.fillRect(x+32*i,j*32,32,32)
  })
}

export function world(scene,textures){
  scene.fog=new T.FogExp2(0x76869b,.0051)
  const sky=makeSky(scene,textures.pass)
  const pose=new T.Vector4()
  const snow=textures.ice
  snow.wrapS=snow.wrapT=T.MirroredRepeatWrapping
  snow.anisotropy=8
  const arrow=arrowTexture(),shadow=halo('51,64,99',.75)
  const pines=Array.from({length:3},(_,i)=>pine(i,textures.spruce))

  const chunks=[]
  const plane=new T.PlaneGeometry(1,1)
  const signMat=new T.MeshBasicMaterial({map:arrow})
  const dummy=new T.Object3D()
  let prevPole=null
  // Route geometry and instancing are grouped into short sections for culling.
  for(let start=-160;start<end+160;start+=80){
    const section=group(scene)
    chunks.push({section,start})
    const lane=new Batch(),bank=new Batch(),things=new Batch(),shade=new Batch()
    const trees=pines.map(()=>[])
    let last=[],baseColor=col(0xf8fbff)
    for(let s=start;s<=start+80;s+=2){
      let tint=.92+.062*Math.sin(s*.097)+.023*Math.sin(s*.92)
      let points=[]
      for(let sign of [-1,1]){
        let r=[]
        for(let dist of [width,width+.65,width+1.4,8.6,10.5,14,19,26,36,51,68,94]){
          let offset=dist
          const q=road(s,sign*Math.min(8.6,dist))
          q.x+=sign*Math.max(0,dist-8.6)
          let y=0
          if(dist>width){
            let rough=(rnd()-.5)
            if(dist<9)y=(dist<7?.15:dist<8?.39:.28)+.08*Math.sin(s*.29)+rough*.12
            else y=.25+rough*dist*.027+Math.min(30,Math.max(0,offset-10))*(.14+.15*Math.sin(s*.042+sign*2)+.072*Math.sin(s*.092))
          }
          let pt=[q.x,q.y+y,-q.d]
          let k=r.length;r.push(pt)
          let j=sign<0?0:1
          if(k&&s>start){
            let a=last[j][k-1],b=last[j][k],c=r[k-1]
            let light=(dist>10?.78:dist>7?.98:.86)+(rnd()-.5)*.13
            const uv=points=>points.flatMap(([x,,z])=>[x*.074,z*.079])
            bank.face([a,b,c],baseColor.clone().multiplyScalar(light),uv([a,b,c]))
            bank.face([b,c,pt],baseColor.clone().multiplyScalar(light+.065),uv([b,c,pt]))
          }
        }
        points.push(r)
      }
      if(s>start){
        const v=s/16,u=(s-2)/16
        lane.face([last[0][0],last[1][0],points[1][0],points[0][0]],new T.Color(tint,tint,tint),[-.5,u,1,u,1,v,-.5,v])
      }
      last=points
      if(s===start+80)continue
      for(let sign of [-1,1]){
        if(s%12===0){
          let q=road(s,sign*7.13)
          const pole=(h,H,w,c)=>things.solid(q.x,q.y+h,-q.d,w,H,w,c,q.a)
          pole(.82,1.31,.126,0xb0bfd2);pole(1.22,.36,.13,0x161e28);pole(1.26,.105,.136,0xff5527)
        }
        const bend=angleAt(s)
        if(sign*bend<-.155&&s%12===6){
          let q=road(s,sign*7.85)
          things.solid(q.x,q.y+1.22,-q.d,.105,2.16,.105,0x505163)
          let face=new T.Mesh(plane,signMat)
          face.position.set(q.x,q.y+2,-q.d);face.scale.set(.95,1.18,1)
          face.rotation.y=-q.a-sign*.44
          face.rotation.z=sign>0?0:Math.PI
          section.add(face)
        }
        // Breaks in the forest frame the distant peaks.
        let clearing=(sign===-1&&s>=-10&&s<36)||Math.sin(s*.022+sign)>.82
        for(let k=0;k<5;k++){
          let dist=10+k*8+rnd()*8
          if(clearing&&dist<34||rnd()<.22||dist>24&&sign*bend>.25)continue
          const q=road(s+rnd()*2,sign*8.6);q.x+=sign*(dist-8.6)
          let h=(6+10*rnd())*(sign>0&&s<115&&s>0?.56:1)*(dist>25?1.27:1)
          dummy.position.set(q.x,q.y-.65+Math.min(30,Math.max(0,dist-10))*(.14+.15*Math.sin(q.s*.042+sign*2)+.072*Math.sin(q.s*.092)),-q.d)
          dummy.rotation.y=rnd()*tau
          dummy.scale.set(h*(.83+Math.sin(s)*.22),h*(.75+rnd()*.51),h)
          dummy.updateMatrix()
          trees[Math.floor(rnd()*trees.length)].push(dummy.matrix.clone())
          if(dist<19){
            let corners=[[-4,-5],[4,-5],[4,5],[-4,5]].map(([x,z])=>[q.x+x,q.y+.36,-q.d+z])
            shade.face(corners,0xffffff,[0,0,1,0,1,1,0,1])
          }
        }
        if(sign===-1&&(s-12)%38===0){
          let q=road(s,-9.5)
          things.solid(q.x,q.y+4.4,-q.d,.19,9,.21,0x413a49)
          things.solid(q.x,q.y+8.28,-q.d,2.48,.135,.17,0x332f41,q.a)
          things.solid(q.x,q.y+8.36,-q.d,2.48,.043,.17,0xd8e1f4,q.a)
          for(let l of [-.94,.94]){
            let pt=road(s,-9.5+l)
            things.solid(pt.x,pt.y+8.46,-pt.d,.112,.34,.112,0x292539)
            if(prevPole!==null){
              let last=road(prevPole,-9.5+l)
              for(let k=0;k<14;k++){
                let wire=t=>[mix(last.x,pt.x,t),mix(last.y,pt.y,t)+8.58-4*t*(1-t)*1.24,-mix(last.d,pt.d,t)]
                let a=wire(k/14),b=wire((k+1)/14)
                things.face([a,b,[b[0],b[1]+.035,b[2]],[a[0],a[1]+.035,a[2]]],0x2a2c42)
              }
            }
          }
          prevPole=s
        }
      }
    }
    function angleAt(s){return road(s+10).a-road(s-10).a}
    snowLight(lane.mesh(section,{map:snow}),pose)
    snowLight(bank.mesh(section,{map:snow}),pose,true);things.mesh(section)
    shade.mesh(section,{map:shadow,transparent:true,depthWrite:false})
    trees.forEach((arr,k)=>{
      if(!arr.length)return
      let inst=new T.InstancedMesh(pines[k].g,pines[k].mat,arr.length)
      arr.forEach((m,i)=>inst.setMatrixAt(i,m))
      section.add(inst)
    })
  }
  let finish=road(end)
  let gate=group(scene,finish.x,finish.y,-finish.d)
  for(let side of [-1,1])box(gate,side*6.6,3,0,.5,6,.5,0x202033)
  let banner=new T.Mesh(plane,new T.MeshBasicMaterial({map:flagTexture()}))
  banner.position.y=5.7;banner.scale.set(13.8,1.75,1);gate.add(banner)
  let floor=new T.Mesh(plane,new T.MeshBasicMaterial({color:0xe2dfef}))
  floor.rotation.x=-Math.PI/2;floor.scale.set(2000,2000,1);scene.add(floor)
  return (camera,car)=>{
    const s=car.s
    pose.set(car.x,-car.d,Math.sin(car.heading),-Math.cos(car.heading))
    sky.position.copy(camera.position)
    floor.position.set(camera.position.x,-22,camera.position.z)
    for(let item of chunks)item.section.visible=Math.abs(item.start+40-s)<385
  }
}
