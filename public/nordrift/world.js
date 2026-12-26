import * as T from '../poker/three/three.js'
import {Batch,col,tau,random,canvasTexture,group,box,halo} from './art.js'
import {road,end,width,mix,clamp} from './physics.js'
import {makeSky} from './sky.js'

const rnd=random(12345)
function snowTexture(){
  const tex=canvasTexture(1024,2048,(ctx,w,h)=>{
    let pixels=ctx.createImageData(w,h),data=pixels.data
    let variation=[]
    for(let x=0;x<w;x++)variation.push((rnd()-.5)*10+5*Math.sin(x*.36)+3*Math.sin(x*.165))
    for(let y=0;y<h;y++){
      for(let x=0;x<w;x++){
        let u=x/w,edge=Math.abs(u-.5)*2
        let a=0
        for(let track of [.245,.5,.755]){
          let dist=Math.abs(Math.abs(u-track+.005*Math.sin(y*.003068+track*7))-.065)
          a+=Math.max(0,1-dist*22)*.63+Math.max(0,1-dist*55)*.36
        }
        let n=rnd()*26-11
        let light=clamp(1.08-edge**7*.61,0,1)
        let tone=(a*33+variation[x]+n+Math.sin(x*.056)*6)*light
        let offset=(y*w+x)*4
        data[offset]=211-tone+edge**7*16;data[offset+1]=214-tone*.9+edge**7*17;data[offset+2]=230-tone*.7+edge**7*11;data[offset+3]=255
      }
    }
    ctx.putImageData(pixels,0,0)
    for(let i=0;i<38000;i++){
      ctx.fillStyle=rnd()<.5?'#ffffff41':'#49568421'
      let x=rnd()*w,y=rnd()*h
      ctx.fillRect(x,y,rnd()**5*4+.4,rnd()**4*8+.5)
    }
    for(let i=0;i<1200;i++){
      ctx.fillStyle=rnd()<.5?'#fff9ef25':'#7183aa17'
      ctx.fillRect(rnd()*w,rnd()*h,rnd()*2+.4,rnd()*152+12)
    }
  })
  tex.wrapS=tex.wrapT=T.RepeatWrapping;tex.anisotropy=8;return tex
}
function pine(seed){
  const R=random(seed*1211+431),snowy=seed%3!==0
  const map=canvasTexture(400,1024,(c,w,h)=>{
    const palette=['#101927','#1b293b','#273f55','#476079','#718ba8','#9db3cf','#cbd9eb','#f5f0f1']
    function line(x,y,x1,y1,width,color){
      c.strokeStyle=palette[color];c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(x1,y1);c.stroke()
    }
    line(200,h,200,150,15,1);line(198,h,198,150,6,2)
    line(200,420,200,4,5,2)
    for(let i=0;i<118;i++){
      let f=1-i/119,dx=(i%2===0?1:-1),radius=16+f**.8*(155+22*R()),k=R()
      let len=radius*(.22+.78*k),x=200+(R()-.5)*9,y=8+f*780
      let angle=(.26+R()*.83)*(1.7-k*.7)
      let curve=R()*.34
      const pt=t=>[x+dx*len*t,y+t*radius*(angle-curve*t)]
      let size=3+f*10
      let snowyBranch=R()<(snowy?.83:.39)
      for(let j=0;j<16;j++){
        const [x0,y0]=pt(j/16),[x1,y1]=pt((j+1)/16)
        line(x0,y0,x1,y1,size+3,1)
      }
      for(let layer=0;layer<(snowyBranch?3:2);layer++){
        for(let j=0;j<44;j++){
          let t=R(),[a,b]=pt(t),intensity=R()
          let fall=size*(.4+1.7*R())*(1-t*.61)
          let extent=size*(.2+1.68*R())
          let light=layer===2? (intensity<.68?(dx===-1?6:5):(dx===-1?7:6)) : (layer===1?2+Math.round(R()*1.55):Math.round(R()))
          b+=size*(.69-layer*.75)
          line(a,b,a+dx*extent,b+fall,size*(.35+R()*.48),light)
          if(layer<2)line(a,b,a-dx*extent*.4,b+fall*1.65,2,light)
        }
      }
    }
  })
  const g=new T.PlaneGeometry(.41,1)
  g.translate(0,.5,0)
  const mat=new T.MeshBasicMaterial({map,alphaTest:.41,side:T.DoubleSide})
  mat.onBeforeCompile=shader=>{
    shader.vertexShader=shader.vertexShader.replace('#include <project_vertex>',`
      vec4 mvPosition = modelViewMatrix * instanceMatrix * vec4(0.,0.,0.,1.);
      mvPosition.xy+=vec2(position.x*length(instanceMatrix[0].xyz),position.y*length(instanceMatrix[1].xyz));
      gl_Position=projectionMatrix*mvPosition;
    `)
  }
  return {g,mat}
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

export function world(scene){
  scene.fog=new T.FogExp2(0xe9cbd2,.0069)
  const sky=makeSky(scene)
  const snow=snowTexture(),arrow=arrowTexture(),shadow=halo('51,64,99',.75)
  const pines=Array.from({length:6},(_,i)=>pine(i))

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
    let last=[],baseColor=col(0xe6ebfa)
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
            let light=(dist>8?.91:dist>7?.98:.86)+(rnd()-.5)*.13
            bank.face([a,b,c],baseColor.clone().multiplyScalar(light))
            bank.face([b,c,pt],baseColor.clone().multiplyScalar(light+.065))
          }
        }
        points.push(r)
      }
      if(s>start){
        const v=s/28,u=(s-2)/28
        lane.face([last[0][0],last[1][0],points[1][0],points[0][0]],new T.Color(tint,tint,tint),[0,u,1,u,1,v,0,v])
      }
      last=points
      if(s===start+80)continue
      for(let sign of [-1,1]){
        if(s%12===0){
          let q=road(s,sign*7.13)
          const pole=(h,H,w,c)=>things.solid(q.x,q.y+h,-q.d,w,H,w,c,q.a)
          pole(.82,1.31,.126,0xf3f3ff);pole(1.22,.36,.13,0x21253b);pole(1.26,.125,.136,0xff4325)
        }
        const bend=angleAt(s)
        if(sign*bend<-.135&&s%12===6){
          let q=road(s,sign*7.85)
          things.solid(q.x,q.y+1.22,-q.d,.105,2.16,.105,0x505163)
          let face=new T.Mesh(plane,signMat)
          face.position.set(q.x,q.y+2,-q.d);face.scale.set(1.26,1.54,1)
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
          let h=(7+10*rnd())*(sign>0&&s<115&&s>0?.66:1)*(dist>25?1.27:1)
          dummy.position.set(q.x,q.y-.65+Math.min(30,Math.max(0,dist-10))*(.14+.15*Math.sin(q.s*.042+sign*2)+.072*Math.sin(q.s*.092)),-q.d)
          dummy.rotation.y=rnd()*tau
          dummy.scale.set(h*(.83+Math.sin(s)*.22),h*(.75+rnd()*.51),h)
          dummy.updateMatrix()
          trees[Math.floor(rnd()*trees.length)].push(dummy.matrix.clone())
          if(dist<19){
            let corners=[[-4,-5],[4,-5],[4,5],[-4,5]].map(([x,z])=>[q.x+x,q.y+.49,-q.d+z])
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
    lane.mesh(section,{map:snow})
    bank.mesh(section);things.mesh(section)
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
  return (camera,s)=>{
    sky.position.copy(camera.position)
    floor.position.set(camera.position.x,-22,camera.position.z)
    for(let item of chunks)item.section.visible=Math.abs(item.start+40-s)<385
  }
}
