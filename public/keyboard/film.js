import {$} from './player.js'
import {canType,read,store} from './lessons.js'
import {readSubtitleFile} from './subtitles.js'
import {parseSource,parseTime,parseTranscript} from './sources.js'

export function clock(n){
  const pad=x=>String(x).padStart(2,'0')
  n=Math.floor(n)
  return (n>=3600?Math.floor(n/3600)+':'+pad(Math.floor(n/60)%60):Math.floor(n/60))+':'+pad(n%60)
}

// Do not persist URLs, filenames, subtitle text, audio or personal notes.
async function progressKey(identity,description){
  if(!globalThis.crypto?.subtle)return null
  const data=new TextEncoder().encode(JSON.stringify([identity,description]))
  const digest=await crypto.subtle.digest('SHA-256',data)
  return 'film.'+Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,'0')).join('')
}
export function remember(movie){
  if(movie.key)store(movie.key,{index:movie.index,done:[...movie.done],duration:movie.duration})
}
function durationOf(url){
  return new Promise((resolve,reject)=>{
    const probe=document.createElement('video')
    function finish(){
      clearTimeout(timer)
      const len=probe.duration
      probe.onloadedmetadata=probe.onerror=null
      probe.removeAttribute('src')
      probe.load()
      if(Number.isFinite(len)&&len>0)resolve(len)
      else reject(new Error('Видео не открылось. Проверьте, доступен ли файл для воспроизведения. Попробуйте выбрать MP4 на устройстве.'))
    }
    const timer=setTimeout(finish,20000)
    probe.preload='metadata'
    probe.onloadedmetadata=probe.onerror=finish
    probe.src=url
  })
}
function intervals(movie,duration){
  const step=movie.step
  const length=Math.ceil(duration/step)
  if(length>100000)throw new Error('Выберите более короткое видео.')
  return Array.from({length},(_,i)=>({
    en:'',free:true,start:i*step,end:Math.min((i+1)*step,duration),...movie.media
  }))
}
function clampProgress(movie){
  const valid=i=>Number.isInteger(i)&&i>=0&&i<movie.clips.length
  if(!valid(movie.index))movie.index=0
  movie.done=new Set([...movie.done].filter(valid))
}
// YouTube reports the actual length only after its embedded player is ready.
export function resizeFilm(movie,duration){
  if(!movie||!Number.isFinite(duration)||duration<=0||movie.duration===duration)return false
  if(movie.step){
    if(duration/movie.step>100000)return false
    movie.clips=intervals(movie,duration)
  }else{
    const remaining=movie.clips.filter(c=>c.start<duration)
    if(!remaining.length)return false
    movie.clips=remaining
    for(const c of remaining)if(c.end>duration)c.end=duration
  }
  movie.duration=duration
  clampProgress(movie)
  return true
}

export function setupFilm(open,accept){
  let source='link', kind='ear', request=0
  const dialog=$('addFilm'), submit=$('openFile'), warning=$('fileWarning')
  function idle(){
    submit.disabled=false
    submit.textContent='Начать тренировку'
  }
  function cancel(){
    request++
    idle()
    warning.hidden=true
  }
  $('newVideo').onclick=$('another').onclick=()=>{
    if($('scenes').open)$('scenes').close()
    cancel()
    open(dialog)
    dialog.scrollTop=0
  }
  dialog.addEventListener('close',cancel)
  $('files').addEventListener('input',cancel)
  for(const b of $('sourceTabs').children)b.onclick=()=>{
    cancel()
    source=b.dataset.source
    for(const item of $('sourceTabs').children)item.setAttribute('aria-pressed',String(item===b))
    $('sourceFile').hidden=source!=='file'
    $('sourceLink').hidden=source!=='link'
  }
  for(const b of $('textTabs').children)b.onclick=()=>{
    cancel()
    kind=b.dataset.kind
    for(const item of $('textTabs').children)item.setAttribute('aria-pressed',String(item===b))
    $('subsEar').hidden=kind!=='ear'
    $('subsPaste').hidden=kind!=='paste'
    $('subsFile').hidden=kind!=='file'
  }
  for(const [id,label] of [['videoFile','fileName'],['subFile','subtitleName']]){
    const initial=$(label).textContent
    $(id).onchange=()=>{
      cancel()
      $(label).textContent=$(id).files[0]?.name||initial
    }
  }
  $('files').onsubmit=async e=>{
    e.preventDefault()
    if(submit.disabled)return
    const id=++request
    submit.disabled=true
    submit.textContent='Открываем…'
    warning.hidden=true
    let local
    try{
      const file=$('videoFile').files[0], sub=$('subFile').files[0]
      let name, identity, src='', yt
      if(source==='file'){
        if(!file)throw new Error('Выберите видео на устройстве.')
        local=URL.createObjectURL(file)
        name=file.name
        src=local
        identity=[name,file.size,file.lastModified]
      }else{
        const link=parseSource($('videoURL').value)
        if(link.type==='youtube'){
          yt=link.id
          identity=yt
          name='YouTube · '+yt
        }else{
          src=link.url
          const url=new URL(src)
          identity=url.origin+url.pathname
          name=url.pathname.split('/').pop()||url.hostname
          try{name=decodeURIComponent(name)}catch{}
        }
      }
      const step=kind==='ear'?Number($('seconds').value):0
      let raw=''
      if(kind==='file'){
        if(!sub)throw new Error('Выберите английские субтитры SRT или VTT.')
        if(sub.size>12*1024*1024)throw new Error('Выберите файл субтитров до 12 МБ.')
        raw=await readSubtitleFile(sub)
      }else if(kind==='paste')raw=$('transcript').value
      if(id!==request)return
      if(!step&&!raw.trim())throw new Error('Добавьте текст с таймкодами или выберите режим «На слух».')
      const [duration,key]=await Promise.all([yt?null:durationOf(src),progressKey(identity,step||raw)])
      if(id!==request||!dialog.open)return
      const saved=key?read(key,{}):{}
      const movie={name,key,step,local,media:{yt,src,title:name},duration,
        index:saved.index??0,done:new Set(Array.isArray(saved.done)?saved.done:[]),notes:new Map()}
      if(step){
        const previous=saved.duration
        if(!duration&&Number.isFinite(previous)&&previous>0&&previous<=step*100000)movie.duration=previous
        movie.clips=intervals(movie,movie.duration||step)
      }else{
        movie.clips=parseTranscript(raw,duration||Infinity).filter(c=>[...c.en].some(canType))
          .map(c=>({...c,...movie.media}))
        if(!movie.clips.length)throw new Error('Английских фраз с подходящим временем не нашлось. Проверьте язык и таймкоды.')
      }
      clampProgress(movie)
      dialog.close()
      accept(movie)
      local=null
    }catch(error){
      if(id===request){
        warning.textContent=error.message||'Не удалось открыть видео.'
        warning.hidden=false
        warning.scrollIntoView({block:'nearest'})
      }
    }finally{
      if(local)URL.revokeObjectURL(local)
      if(id===request)idle()
    }
  }
}

export function setupJump(open,active,go){
  const dialog=$('timeDialog'), input=$('goTime'), warning=$('timeWarning')
  $('jump').onclick=()=>{
    const movie=active()
    input.value=''
    warning.hidden=true
    $('rangeHelp').textContent='Фразы с 1 по '+movie.clips.length+' · '+clock(movie.duration||movie.clips.at(-1).end)
    open(dialog)
    input.focus()
  }
  $('timeForm').onsubmit=e=>{
    e.preventDefault()
    const value=input.value.trim(), movie=active()
    const {clips}=movie
    let target=-1
    if(/^\d+$/.test(value))target=Number(value)-1
    else{
      const sec=parseTime(value)
      if(sec>=0&&sec<(movie.duration||clips.at(-1).end)){
        target=clips.findIndex(c=>c.end>sec)
        if(target<0)target=clips.length-1
      }
    }
    if(target<0||target>=clips.length){
      warning.hidden=false
      warning.textContent='Укажите время в пределах видео или номер фразы от 1 до '+clips.length+'.'
      return
    }
    dialog.close()
    go(target)
  }
}
