import * as T from './three.js'

// Use the same painted albedo for both renderers. Only the fixed cranial
// surface uses these coordinates. Animated lids, gaze, teeth, lips, brows
// and hairstyle each have independent geometry and materials.
const profiles=[]
const fade=n=>Math.min(1,Math.max(0,n))
const square=n=>n*n
export function loadPigments(image){
 const paper=document.createElement('canvas')
 paper.width=1536;paper.height=768
 const c=paper.getContext('2d',{willReadFrequently:true})
 c.drawImage(image,0,0,paper.width,paper.height)
 const source=c.getImageData(0,0,paper.width,paper.height).data
 for(let k=0;k<3;k++){
  const female=k===2,shaved=k===1
  const width=640,height=768
  const data=new Uint8Array(width*height*4)
  const base=female?[221,146,103]:[193,118,77]
  const center=female?771:263
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
   const x=(i-width/2)/1.5,y=j/1.5,u=Math.abs(x)
   const ix=Math.round(1.5*center)+i-width/2
   const at=(ix+j*paper.width)*4
   const target=(i+(height-j-1)*width)*4
   // Isolate the malar and nasal planes from the movable features. The
   // cheek paint tapers at the hairline, jaw and temples before UV seams.
   let region=fade((176-u)/23)*fade((y-39)/28)
   region*=fade(((female?492:504)-y-.37*u-.0011*u*u)/19)
   const orbit=u-(female?88:90)
   const eyes=(female?215:193)-.10*orbit
   const eyebrow=(female?181:165)-.23*orbit
   const socket=fade((u-22)/13)*fade((172-u)/19)*fade((y-eyebrow+32)/12)*fade((eyes+34-y)/12)
   const mouth=fade(((female?98:124)-u)/25)*fade((y-(female?344:329))/10)*fade(((female?432:412)-y)/11)
   const cheek=fade((u-57)/92)*fade((y-225)/45)*fade((340-y)/63)
   const beard=shaved?fade((y-290+.245*(u-108))/46)*fade((u-30)/50+(y-355)/56):0
   const shade=1-socket*(.09+.34*fade(1-square(orbit/82)-square((y-eyes+11)/50)))-mouth*.047+.1*cheek
   const alpha=region*(1-Math.max(socket,mouth,beard))*(1-.24*cheek)
   for(let l=0;l<3;l++){
    const ink=source[at+l],natural=base[l]*shade
    data[target+l]=Math.max(0,Math.min(255,Math.round(natural+(ink-natural)*alpha)))
   }
   data[target+3]=255
  }
  profiles[k]={data,width,height}
 }
}
export async function preparePigments(){
 if(profiles.length||typeof Image==='undefined')return
 const image=new Image()
 image.src=new URL('./pigment.webp',import.meta.url).href
 try{await image.decode();loadPigments(image)}
 catch{ /* The vertex paint remains usable offline or on a decoder error. */ }
}
export function pigment(woman,stubble){
 const profile=profiles[woman?2:stubble?0:1]
 if(!profile)return null
 const {data,width,height}=profile
 const tex=new T.DataTexture(data,width,height)
 tex.magFilter=T.LinearFilter;tex.minFilter=T.LinearMipmapLinearFilter
 tex.generateMipmaps=true;tex.colorSpace=T.SRGBColorSpace;tex.needsUpdate=true
 return tex
}
