import {createYouTube} from './youtube-player.js'
export const $=id=>document.getElementById(id)
export function showIcon(el,name,title){
  const use=el.querySelector('use')
  if(use.getAttribute('href')!=='#i-'+name)use.setAttribute('href','#i-'+name)
  if(title){
    el.setAttribute('aria-label',title)
    if(el.hasAttribute('data-tip'))el.dataset.tip=title
    else el.title=title
  }
}

const video=$('movie'), panel=$('viewer'), scrub=$('seek'), cover=$('still')
let start=0, end=1, source='', generation=0, raf, dragging=false, resume=false
let rate=1, onUpdate=()=>{}, hasPlayed=false, ended=false
let youtube=null
const limit=(n,min,max)=>Math.max(min,Math.min(max,n))
function clock(sec){
  sec=Math.max(0,Math.floor(sec))
  return Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0')
}
function isPlaying(){return youtube?youtube.isPlaying():!video.paused && !video.ended && !ended}
function draw(value){
  const length=end-start
  const pos=typeof value==='number'?value:ended?1:limit((video.currentTime-start)/length,0,1)
  if(!dragging)scrub.value=Math.round(pos*1000)
  scrub.style.setProperty('--at',pos*100+'%')
  const elapsed=clock(pos===1?Math.max(1,length):pos*length),duration=clock(Math.max(1,length))
  if($('elapsed').textContent!==elapsed)$('elapsed').textContent=elapsed
  if($('duration').textContent!==duration)$('duration').textContent=duration
  scrub.setAttribute('aria-valuetext',elapsed+' из '+duration)
}
function paint(){
  if(youtube){youtube.update();return}
  const running=isPlaying()
  showIcon($('play'),running?'pause':'play',running?'Пауза':'Воспроизвести')
  $('surface').setAttribute('aria-label',running?'Пауза':'Смотреть сцену')
  onUpdate(running,hasPlayed)
  draw()
}
function finish(){
  if(ended)return
  ended=true
  video.pause()
  cancelAnimationFrame(raf)
  paint()
}
function tick(){
  if(youtube)return
  cancelAnimationFrame(raf)
  if(video.currentTime>=end-.01&&!video.seeking&&!dragging){finish();return}
  if(!dragging)draw()
  if(isPlaying())raf=requestAnimationFrame(tick)
}
function errorLabel(){
  if(youtube||!video.error)return
  $('media-error').hidden=false
  $('media-error').textContent=video.classList.contains('personal')?'Видео не поддерживается. Попробуйте MP4.':'Не удалось открыть ролик. Нажмите для повтора.'
  paint()
}
function setVolume(){
  showIcon($('volume'),video.muted?'mute':'volume',video.muted?'Включить звук':'Выключить звук')
}
function jump(pos){
  ended=false
  if(video.readyState>=1)video.currentTime=start+limit(pos,0,1)*Math.max(.001,end-start-.005)
  cover.hidden=true
  draw(pos)
}
function play(fromStart=false){
  if(youtube){youtube.play(fromStart);return}
  if(video.error){
    $('media-error').hidden=true
    video.load()
  }
  if(fromStart||ended||video.ended||video.currentTime>=end-.04||video.currentTime<start-.01){
    ended=false
    if(video.readyState>=1)video.currentTime=start
  }
  const tag=generation
  video.playbackRate=rate
  video.play()?.catch(err=>{
    if(generation===tag&&err.name!=='AbortError'){
      if(video.error)errorLabel()
      else paint()
    }
  })
}
function pause(){if(youtube)youtube.pause();else video.pause()}
function toggle(){
  if(isPlaying())pause()
  else play()
}
function load(clip,auto){
  generation++
  const tag=generation
  video.pause()
  cancelAnimationFrame(raf)
  dragging=resume=ended=hasPlayed=false
  if(clip.yt){
    if(!youtube){
      video.onloadedmetadata=null
      video.removeAttribute('src')
      video.load()
      source=''
      youtube=createYouTube(panel,(running,played)=>onUpdate(running,played),rate)
    }
    youtube.load(clip,auto)
    return
  }
  if(youtube){youtube.destroy();youtube=null}
  start=clip.start
  end=clip.end
  $('media-error').hidden=true
  video.classList.toggle('personal',!clip.poster)
  video.setAttribute('aria-label',clip.title)
  if(clip.poster){
    cover.src=clip.poster
    video.poster=clip.poster
    cover.hidden=false
  }else{
    cover.hidden=true
    video.removeAttribute('poster')
  }
  const init=()=>{
    if(tag!==generation)return
    if(clip.poster&&Number.isFinite(video.duration))end=video.duration
    if(!clip.poster&&Math.abs(video.currentTime-start)>.008)video.currentTime=start
    video.playbackRate=rate
    paint()
  }
  video.onloadedmetadata=init
  if(source!==clip.src){
    source=clip.src
    video.src=source
    video.load()
  }else if(video.readyState>=1){
    video.currentTime=start
    init()
  }
  paint()
  if(auto)play(true)
}
export const player={
  load,play,toggle,isPlaying,pause,
  update:paint,
  listen(fn){onUpdate=fn},
  setRate(r){rate=r;video.defaultPlaybackRate=r;video.playbackRate=r;youtube?.setRate(r);$('rate').textContent=r+'×';$('rate').setAttribute('aria-label','Скорость воспроизведения '+r+'×')},
  isWide:()=>document.fullscreenElement===panel||panel.classList.contains('wide'),
  fullscreen:async()=>{
    if(document.fullscreenElement)await document.exitFullscreen().catch(()=>{})
    else if(panel.classList.contains('wide'))panel.classList.remove('wide')
    else{
      try{await panel.requestFullscreen()}catch{panel.classList.add('wide')}
    }
    adjustFull()
  }
}
function adjustFull(){
  const wide=player.isWide()
  showIcon($('fullscreen'),wide?'shrink':'expand',wide?'Выйти из полноэкранного режима':'На весь экран')
  document.body.style.overflow=wide?'hidden':''
}
document.addEventListener('fullscreenchange',adjustFull)
video.addEventListener('play',()=>{ended=false;paint()})
video.addEventListener('playing',()=>{
  if(youtube){video.pause();return}
  hasPlayed=true
  cover.hidden=true
  paint()
  tick()
})
video.addEventListener('pause',()=>{cancelAnimationFrame(raf);paint()})
video.addEventListener('ended',finish)
video.addEventListener('error',errorLabel)
video.addEventListener('volumechange',setVolume)
video.addEventListener('timeupdate',()=>{
  if(youtube)return
  if(!video.paused&&video.currentTime>=end&&!video.seeking&&!dragging)finish()
  else if(!dragging)draw()
})
scrub.addEventListener('pointerdown',()=>{resume=isPlaying();dragging=true;video.pause()})
scrub.addEventListener('input',()=>jump(Number(scrub.value)/1000))
function release(){
  if(!dragging)return
  dragging=false
  if(resume)play()
  resume=false
  paint()
}
scrub.addEventListener('change',release)
window.addEventListener('pointerup',release)
window.addEventListener('pointercancel',release)
$('volume').onclick=()=>{video.muted=!video.muted;setVolume()}
$('surface').onclick=$('play').onclick=toggle
$('fullscreen').onclick=player.fullscreen
document.addEventListener('visibilitychange',()=>{if(document.hidden)pause()})
