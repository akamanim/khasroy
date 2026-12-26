import * as T from '../poker/three/three.js'
import {Batch,random,tau,col} from './art.js'
export function makeSky(scene){
  const sky=new T.Group()
  scene.add(sky)
  let dome=new T.Mesh(new T.SphereGeometry(920,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,
    vertexShader:`varying vec3 pos;
    void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 pos;
    float hash(vec2 p){ vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));a+=dot(a,a.yzx+33.33);return fract((a.x+a.y)*a.z);}
    float noise(vec2 p){
      vec2 i=floor(p),f=fract(p); f=f*f*(3.-2.*f);
      return mix(mix(hash(i),hash(i+vec2(1.,0.)),f.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),f.x),f.y);
    }
    void main(){
      vec3 n=normalize(pos);
      vec3 sun=normalize(vec3(.012,.171,-1.));
      float d=length(sun-n);
      float y=n.y;
      vec3 sky=mix(vec3(1.,.78,.66),vec3(.96,.61,.63),smoothstep(.04,.22,y));
      sky=mix(sky,vec3(.26,.46,.73),smoothstep(.12,.47,y));
      sky=mix(sky,vec3(.09,.21,.46),smoothstep(.4,.93,y));
      vec2 p=n.xz/(max(.012,y)+.025)*vec2(1.8,3.7);
      float a=noise(p)*.49+noise(p*2.3)*.26+noise(p*4.9)*.145+noise(p*9.9)*.07+noise(p*20.)*.035;
      sky=mix(sky,mix(vec3(1.,.77,.7),vec3(.61,.58,.76),smoothstep(.45,.82,a)),smoothstep(.44,.72,a)*.68*smoothstep(.03,.14,y));
      sky+=vec3(.18,.145,.055)*exp(-d*3.)+vec3(.4,.34,.19)*exp(-d*13.);
      sky=mix(sky,vec3(1.,1.,.91),1.-smoothstep(.033,.035,d));
      gl_FragColor=vec4(sky,1.);
    }`
  }))
  dome.renderOrder=-99;sky.add(dome)
  // Broken ridgelines, with light and shade baked into the triangular facets.
  const rnd=random(232)
  for(let layer=0;layer<3;layer++){
    const mesh=new Batch(),n=410,r=740-layer*145
    let last
    for(let i=0;i<=n;i++){
      const t=i/n*tau-Math.PI,k=t*1.25+layer*3.6
      let peak=.104-layer*.04+.041*Math.sin(k*5)+.02*Math.sin(k*22)+.009*Math.sin(k*52)+rnd()*.011
      peak+=(.078*Math.exp(-((t+.56)**2)/.034)+.087*Math.exp(-((t-.38)**2)/.02))*(1-layer*.28)
      if(layer===0)peak-=.045*Math.exp(-(t*t)/.02)
      let row=[]
      for(let j=0;j<=6;j++){
        let a=t+(rnd()-.5)*.012+j*.013*Math.sin(k*17)
        let u=r*(1-j*.043)
        let y=(peak*(1-j/8)-j*.024+(rnd()-.5)*.017)*r
        row.push([u*Math.sin(a),y,-u*Math.cos(a)])
        if(last&&j){
          let a=last[j-1],b=last[j],c=row[j],e=row[j-1]
          let amount=Math.min(1,j*.21+layer*.29)
          const tint=(v,w)=>{
            let lit=(w[1]-v[1])*(t>0?1:-1)>0
            return col(lit?0xffeadb:0xb9c5e3).lerp(col([0x998eaf,0x777ca1,0x555f81][layer]),amount).multiplyScalar(.87+rnd()*.23)
          }
          mesh.face([a,b,e],tint(a,e));mesh.face([b,c,e],tint(b,c))
        }
      }
      last=row
    }
    mesh.mesh(sky,{fog:false})
  }
  return sky
}
