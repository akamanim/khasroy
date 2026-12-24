import * as T from './three.js'

// Landmarks are measured in a 400-unit colour study, from the top left.
// The two corners and apex of each lid, nose, lip seam and chin provide
// different UV charts for the performers, independent of the joint rig.
// page,cell,axis, outerL,innerL,innerR,outerR, innerY,outerY,top,bottom,
// noseX,tip,base, lipL,centreX,lipR,lipY,leftY,rightY,chin,temple
export const charts=[
 [4,0,205,106,171,241,302,159,150,144,159,209,245,262,144,207,267,296,288,287,392,142],
 [2,0,206,102,172,243,311,168,149,144,164,207,242,262,151,209,267,302,296,293,390,145],
 [0,0,204,98,172,239,313,154,144,137,153,210,234,254,145,212,275,296,290,289,400,146],
 [0,1,204,97,170,244,318,153,144,136,152,209,220,242,137,211,281,289,285,283,399,150],
 [2,1,202,95,175,240,312,166,153,145,165,203,241,261,145,206,267,303,298,294,391,143],
 [0,2,209,100,174,246,318,151,141,134,149,213,238,257,145,212,279,298,291,291,399,144],
 [1,0,204,100,171,240,302,159,144,142,156,205,242,259,154,206,259,301,299,298,389,145],
 [0,3,205,97,173,244,314,151,141,133,149,211,239,262,145,212,278,298,290,290,399,148],
 [4,1,201,101,168,239,304,178,166,159,178,202,250,269,149,203,257,304,299,296,385,141],
 [1,1,204,99,170,241,310,151,141,133,148,207,229,248,145,209,278,290,286,278,388,142],
 [2,2,209,93,172,245,319,170,156,149,168,208,240,262,145,211,275,307,299,297,399,149],
 [1,2,205,98,172,241,311,148,141,132,148,207,229,248,142,208,271,290,287,286,399,149],
 [2,3,202,94,168,240,313,170,157,149,168,203,246,270,142,206,267,313,304,302,398,143],
 [1,3,204,95,170,241,312,152,143,135,151,207,237,258,146,208,270,298,295,293,394,145],
 [3,0,203,94,168,239,313,175,159,152,172,204,251,271,145,206,266,311,302,299,398,143],
 [3,1,201,93,175,238,310,169,157,149,169,202,249,270,142,203,264,309,299,298,397,142],
 [3,2,202,94,168,240,311,174,160,154,175,204,249,273,144,205,265,309,303,299,395,142]
]
const planes=[]
export function loadPigments(image,...sheets){
 const paper=document.createElement('canvas')
 const c=paper.getContext('2d',{willReadFrequently:true})
 for(const [j,img] of [sheets[0],sheets[1],sheets[2],sheets[3],image].entries()){
  if(!img||planes[j])continue
  const size=j===4?2:1.5
  const width=paper.width=800*size,height=paper.height=(j===4?400:800)*size
  c.drawImage(img,0,0,width,height)
  const src=c.getImageData(0,0,width,height).data,data=new Uint8Array(src.length)
  for(let row=0;row<height;row++){
   const from=row*width*4
   data.set(src.subarray(from,from+width*4),(height-1-row)*width*4)
  }
  planes[j]={data,width,height}
 }
}
let preparing
export async function preparePigments(){
 if(typeof Image==='undefined')return
 if(!preparing)preparing=Promise.all(['pigment','oil0','oil1','oil2','oil3'].map(async key=>{
  const image=new Image()
  image.src=new URL('./'+key+'.webp',import.meta.url).href
  try{await image.decode();return image}catch{return null}
 })).then(images=>loadPigments(...images)).catch(()=>{}) // Vertex colours work without texture decoding.
 return preparing
}
export function pigment(i){
 const p=planes[charts[i][0]]
 if(!p)return null
 const texture=new T.DataTexture(p.data,p.width,p.height)
 texture.magFilter=T.LinearFilter;texture.minFilter=T.LinearMipmapLinearFilter
 texture.generateMipmaps=true;texture.colorSpace=T.SRGBColorSpace;texture.needsUpdate=true
 return texture
}
