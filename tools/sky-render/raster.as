// CPU backend for hosts without a GPU. AssemblyScript 0.28.8, see build.sh.
// Linear memory is laid out by the JS host. Positions, normals and colours are
// transformed once per vertex. Rasterize clipped spans with reciprocal depth.
let w:i32=1,h:i32=1,frame:i32=0,depth:i32=0
export function begin(width:i32,height:i32,fb:i32,z:i32):void {
 w=width; h=height; frame=fb; depth=z
 memory.fill(frame,0,w*h*4)
 memory.fill(depth,0,w*h*4)
}
@inline function f(p:i32):f32{return load<f32>(p)}
@inline function sat(v:f32):f32{return Mathf.min(1,Mathf.max(0,v))}
@inline function high(v:f32):f32{return Mathf.max(0,v)}
@inline function spec(a:f32):f32{let b=a*a;b*=b;b*=b;return b*b}
@inline function to8(a:f32):i32{return <i32>Mathf.min(255,Mathf.max(0,a*255.0+0.5))}
@inline function gamma(a:f32):f32{return Mathf.max(0,Mathf.sqrt(Mathf.sqrt(a))*0.24+Mathf.sqrt(a)*0.8-0.04)}
@inline function blendColor(a:u32,b:u32,t:u32):u32{
 const mask:u32=0x00ff00ff
 let l=(((a&mask)*(256-t)+(b&mask)*t)>>8)&mask
 let r=((((a>>8)&mask)*(256-t)+((b>>8)&mask)*t)>>8)&mask
 return l|(r<<8)
}
export function draw(params:i32,points:i32,count:i32,ids:i32,num:i32,verts:i32,map:i32,mw:i32,mh:i32,flags:i32):void{
 const m=params,n=m+64,cr=f(m+100),cg=f(m+104),cb=f(m+108)
 const basic=flags&1,back=flags&2,doubleSide=flags&4,colors=flags&8,trans=flags&16,keepZ=flags&32
 const rough=f(m+112), metal=f(m+116),opacity=f(m+120),cut=f(m+124)
 const er=f(m+128),eg=f(m+132),eb=f(m+136)
 const ex=f(m+140),ey=f(m+144),ez=f(m+148)
 const blend=(1.0-rough)*.24+metal*.58
 const halfX=f(m+152),halfY=f(m+156),halfZ=f(m+160)
 const sx=f(m+164),sy=f(m+168),ox=f(m+172),oy=f(m+176)
 for(let k=0;k<count;++k){
  const p=points+k*44,s=verts+k*32
  const x=f(p),y=f(p+4),z=f(p+8)
  const q=f(m+12)*x+f(m+28)*y+f(m+44)*z+f(m+60)
  if(q<=0.025){store<f32>(s+8,-1);continue}
  const inv:f32=1/q
  store<f32>(s,((f(m)*x+f(m+16)*y+f(m+32)*z+f(m+48))*inv+1)*<f32>w*.5)
  store<f32>(s+4,(1-(f(m+4)*x+f(m+20)*y+f(m+36)*z+f(m+52))*inv)*<f32>h*.5)
  store<f32>(s+8,inv)
  let r=cr,g=cg,b=cb
  if(colors){r*=f(p+24);g*=f(p+28);b*=f(p+32)}
  if(!basic){
   const nx=f(p+12),ny=f(p+16),nz=f(p+20)
   let a=f(n)*nx+f(n+12)*ny+f(n+24)*nz
   let u=f(n+4)*nx+f(n+16)*ny+f(n+28)*nz
   let l=f(n+8)*nx+f(n+20)*ny+f(n+32)*nz
   const s2:f32=1/Mathf.sqrt(a*a+u*u+l*l+.000001)
   a*=s2;u*=s2;l*=s2
   const key=high(-.496*a+.713*u+.496*l)
   const cool=high(.841*a+.46*u-.289*l)
   const edge=high(-.21*a+.36*u-.91*l)
   const face=high(a*ex+u*ey+l*ez)
   const rim=1.0-sat(face),edgeLight=edge*(.31+.84*rim*rim)
   const hot=high(a*halfX+u*halfY+l*halfZ)
   const shine=spec(hot)*<f32>blend
   let ambient:f32=.34+.13*u
   let glow=shine+rim*rim*edge*.128
   r=<f32>(r*(ambient+.91*key+.22*cool+.82*edgeLight)+glow*1.1)
   g=<f32>(g*(ambient*.96+.765*key+.33*cool+.47*edgeLight)+glow*.94)
   b=<f32>(b*(ambient*1.1+.655*key+.65*cool+.28*edgeLight)+glow*.8)
  }
  store<f32>(s+12,gamma(r+er))
  store<f32>(s+16,gamma(g+eg))
  store<f32>(s+20,gamma(b+eb))
  if(map){
   store<f32>(s+24,(f(p+36)*sx+ox)*inv)
   store<f32>(s+28,(f(p+40)*sy+oy)*inv)
  }
 }
 for(let k=0;k<num;k+=3){
  const p0=verts+load<i32>(ids+4*k)*32,p1=verts+load<i32>(ids+4*k+4)*32,p2=verts+load<i32>(ids+4*k+8)*32
  const z0=f(p0+8),z1=f(p1+8),z2=f(p2+8)
  if(z0<0||z1<0||z2<0)continue
  const x=f(p0),y=f(p0+4),x1=f(p1),y1=f(p1+4),x2=f(p2),y2=f(p2+4)
  const ax=x1-x,ay=y1-y,bx=x2-x,by=y2-y
  const det=ax*by-ay*bx
  if(!doubleSide && (back?det<=0:det>=0))continue
  if(Mathf.abs(det)<.001)continue
  const x0=max<i32>(0,<i32>Mathf.ceil(Mathf.min(x,Mathf.min(x1,x2))-.5))
  const xn=min<i32>(w-1,<i32>Mathf.floor(Mathf.max(x,Mathf.max(x1,x2))-.5))
  if(xn<x0)continue
  const y0=max<i32>(0,<i32>Mathf.ceil(Mathf.min(y,Mathf.min(y1,y2))-.5))
  const yn=min<i32>(h-1,<i32>Mathf.floor(Mathf.max(y,Mathf.max(y1,y2))-.5))
  const r=f(p0+12),g=f(p0+16),b=f(p0+20)
  const dr=f(p1+12)-r,dg=f(p1+16)-g,db=f(p1+20)-b
  const fr=f(p2+12)-r,fg=f(p2+16)-g,fb=f(p2+20)-b
  const ux=by/det,uy=-bx/det,vx=-ay/det,vy=ax/det
  const tx=f(p0+24),ty=f(p0+28)
  const tx1=f(p1+24)-tx,ty1=f(p1+28)-ty,tx2=f(p2+24)-tx,ty2=f(p2+28)-ty
  const trim=(xn-x0)*(yn-y0)>2048
  for(let j=y0;j<=yn;++j){
   let u=(<f32>x0+.5-x)*ux+(<f32>j+.5-y)*uy
   let v=(<f32>x0+.5-x)*vx+(<f32>j+.5-y)*vy
   let beginX=x0,endX=xn
   if(trim){
    // Intersect the three edge half-planes with this scanline. Long, narrow
    // floor and tabletop wedges otherwise shade enormous empty bounding boxes.
    let lo:f32=0,hi=<f32>(xn-x0)
    if(ux>.0000001)lo=Mathf.max(lo,-u/ux)
    else if(ux<-.0000001)hi=Mathf.min(hi,-u/ux)
    if(vx>.0000001)lo=Mathf.max(lo,-v/vx)
    else if(vx<-.0000001)hi=Mathf.min(hi,-v/vx)
    if(ux+vx>.0000001)hi=Mathf.min(hi,(1.0-u-v)/(ux+vx))
    else if(ux+vx<-.0000001)lo=Mathf.max(lo,(1.0-u-v)/(ux+vx))
    if(hi<lo-.01)continue
    beginX=x0+<i32>Mathf.floor(lo)
    endX=x0+<i32>Mathf.ceil(hi)
    u+=<f32>(beginX-x0)*ux;v+=<f32>(beginX-x0)*vx
   }
   let off=(j*w+beginX)<<2
   for(let i=beginX;i<=endX;++i,u+=ux,v+=vx,off+=4){
    if(u<-.00008||v<-.00008||u+v>1.00008)continue
    const iz=z0+u*(z1-z0)+v*(z2-z0)
    if(f(depth+off)>iz)continue
    let rr=r+u*dr+v*fr,gg=g+u*dg+v*fg,bb=b+u*db+v*fb,alpha=opacity
    if(map){
     let a=(tx+u*tx1+v*tx2)/iz,c=(ty+u*ty1+v*ty2)/iz
     a=(flags&64)?a-Mathf.floor(a):sat(a)
     c=(flags&128)?c-Mathf.floor(c):sat(c)
     let pu=a*<f32>(mw-1),pv=(1.0-c)*<f32>(mh-1)
     let ia=<i32>pu,ic=<i32>pv
     let src=map+((ic*mw+ia)<<2)
     let col=load<u32>(src)
     if(ia<mw-1&&ic<mh-1){
      let dx=<u32>((pu-<f32>ia)*256),dy=<u32>((pv-<f32>ic)*256)
      let top=blendColor(col,load<u32>(src+4),dx)
      src+=mw<<2
      col=blendColor(top,blendColor(load<u32>(src),load<u32>(src+4),dx),dy)
     }
     alpha*=<f32>(col>>24)/255
     if(alpha<cut||alpha<.003)continue
     rr*=<f32>(col&255)/255;gg*=<f32>((col>>8)&255)/255;bb*=<f32>((col>>16)&255)/255
    }
    let value:u32=0xff000000|to8(rr)|(to8(gg)<<8)|(to8(bb)<<16)
    if(trans&&alpha<.998)value=blendColor(load<u32>(frame+off),value,<u32>(alpha*256))
    store<u32>(frame+off,value)
    if(!keepZ)store<f32>(depth+off,iz)
   }
  }
 }
}
