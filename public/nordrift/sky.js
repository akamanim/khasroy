import * as T from '../poker/three/three.js'

// Render at infinity. Use a separate range for elevation so the horizon
// stays level as the suspension and camera pitch follow the road.
export function makeSky(scene,map){
  map.wrapS=T.MirroredRepeatWrapping
  const sky=new T.Mesh(new T.SphereGeometry(920,48,24),new T.ShaderMaterial({
    side:T.BackSide,depthWrite:false,uniforms:{panorama:{value:map}},
    vertexShader:`varying vec3 pos;
      void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader:`varying vec3 pos;
      uniform sampler2D panorama;
      void main(){
        vec3 n=normalize(pos);
        float a=atan(n.x,-n.z);
        float t=asin(clamp(n.y,-1.,1.));
        float u=.573+a/3.14159265;
        // Close the seam behind the car in the clouds.
        float v=.206+t*.83;
        vec3 c=texture2D(panorama,vec2(u,v)).rgb;
        c=mix(c,vec3(.02,.05,.11),smoothstep(.83,1.16,v));
        c=mix(c,vec3(.2,.275,.39),smoothstep(2.70,3.14,abs(a)));
        gl_FragColor=vec4(c,1.);
        #include <colorspace_fragment>
      }`
  }))
  sky.renderOrder=-10
  scene.add(sky)
  return sky
}
