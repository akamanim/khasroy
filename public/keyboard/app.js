import {$,showIcon,player} from './player.js'
import {chapters,course,read,store,canType,normalized} from './lessons.js'
import {setupFilm,setupJump,clock,remember,resizeFilm} from './film.js'

const text=$('sentence'), field=$('typing'), actions=$('listen'), touch=matchMedia('(pointer: coarse)')
const rates=[.5,.75,1,1.25]
const prefs={speed:1,auto:true,speak:true,dictate:false,...read('settings',{})}
const builtIn={clips:course,done:new Set(read('done',[])),index:Math.min(course.length-1,Math.max(0,read('current',0)))}
let active=builtIn, imported, clip, letters=[], visible=[], count=0, complete=false, showText=true
let lastError, nextTimer, localView=0
const current=()=>active.index
const list=()=>active.clips
const modal=()=>document.querySelector('dialog[open]')
const icon=name=>{
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg')
  const use=document.createElementNS(svg.namespaceURI,'use')
  use.setAttribute('href','#i-'+name)
  svg.setAttribute('class','ico')
  svg.setAttribute('aria-hidden','true')
  svg.append(use)
  return svg
}
function button(className,fn){
  const b=document.createElement('button')
  b.type='button'
  b.className=className
  b.onclick=fn
  return b
}
function hint(message,kind=''){
  $('hint').textContent=message
  $('feedback').className=kind
  showIcon($('feedback'),kind==='correct'?'check':'keyboard')
}
function guidance(){
  if(clip.free)return hint('На слух · Нажмите ✓ или Enter, чтобы продолжить')
  if(complete)return hint('Всё верно!','correct')
  if(count)return hint(count+' из '+letters.length+' букв')
  if(!showText)return hint('Послушайте и наберите фразу')
  const onPhone=touch.matches && document.activeElement!==field
  hint(onPhone?'Нажмите на фразу, чтобы начать':'Начните печатать фразу')
}
function listenLabel(playing,played){
  const done=complete && !player.isWide()
  const last=current()===list().length-1
  showIcon(actions,done?'check':playing?'pause':played?'repeat':'sound')
  actions.querySelector('span').textContent=done?(last?'Итоги':'Дальше'):playing?'Пауза':played?'Повторить':'Слушать'
}
player.listen(listenLabel)
function go(index,autoplay=prefs.speak){
  if(index<0 || index>=list().length)return
  clearTimeout(nextTimer)
  clearTimeout(lastError)
  active.index=index
  if(active===builtIn)store('current',index)
  clip=list()[index]
  count=0
  complete=false
  field.value=''
  const free=!!clip.free
  $('heard').value=active.notes?.get(index)||''
  $('entry').hidden=free
  $('notebook').hidden=!free
  $('visibility').hidden=free
  $('translate').hidden=!clip.ru
  $('freeNext').hidden=!free
  refreshProgress()
  if(active!==builtIn)remember(active)
  $('translation').textContent=clip.ru||''
  $('translate').disabled=!clip.ru
  translation(false)
  $('translate').dataset.tip=clip.ru?'Показать перевод':'Нет перевода'
  buildSentence()
  hideLetters(prefs.dictate)
  player.load(clip,autoplay)
  guidance()
  if(document.activeElement===field)fitKeyboard()
}
function refreshProgress(){
  const index=current()
  const personal=active!==builtIn
  const waiting=!!active.step&&!active.duration
  $('app').classList.toggle('personal',personal)
  $('movieBar').hidden=!personal
  if(personal){
    $('titleMovie').textContent=active.name
    $('jump').textContent=clock(clip.start)+' / '+(active.duration?clock(active.duration):active.step?'…':clock(list().at(-1).end))
    $('jump').disabled=waiting
    $('freeNext').disabled=waiting
  }
  $('track').setAttribute('aria-valuemax',list().length)
  $('track').setAttribute('aria-valuenow',index+1)
  $('track').firstElementChild.style.width=(index+1)*100/list().length+'%'
  $('counter').firstElementChild.textContent=index+1
  $('total').textContent=list().length
  $('counter').setAttribute('aria-label','Фраза '+(index+1)+' из '+list().length+'. Выбрать фразу')
  $('previous').disabled=index===0
  $('next').disabled=index===list().length-1
  if(waiting){
    $('total').textContent='…'
    $('track').firstElementChild.style.width='0'
  }
}
function buildSentence(){
  text.replaceChildren()
  letters=[]
  visible=[]
  text.classList.toggle('long',clip.en.length>44)
  for(const part of clip.en.split(/(\s+)/)){
    if(!part)continue
    if(/^\s+$/.test(part)){text.append(' ');continue}
    const word=document.createElement('span')
    word.className='word'
    for(const c of part){
      const span=document.createElement('span')
      span.textContent=c
      const isKey=canType(c)
      if(isKey){
        span.className='letter'
        letters.push({value:normalized(c),node:span})
      }
      visible.push({span,step:letters.length-(isKey?1:0),isKey})
      word.append(span)
    }
    text.append(word)
  }
  paintLetters()
}
function paintLetters(){
  for(const {span,step,isKey} of visible){
    span.classList.toggle('typed',step<count||!isKey&&step===count&&count>0)
    span.classList.toggle('here',isKey&&step===count)
    span.classList.remove('miss')
  }
}
function hideLetters(hidden){
  showText=!hidden
  text.classList.toggle('masked',hidden)
  text.setAttribute('aria-hidden',String(hidden))
  $('visibility').setAttribute('aria-pressed',String(hidden))
  showIcon($('visibility'),hidden?'blind':'eye',hidden?'Показать текст':'Скрыть текст')
  guidance()
}
function translation(open){
  $('translation').hidden=!open
  $('translate').setAttribute('aria-pressed',String(open))
  const tip=open?'Скрыть перевод':'Показать перевод'
  $('translate').setAttribute('aria-label',tip)
  $('translate').dataset.tip=tip
}
function type(value){
  if(modal()||complete||!clip||clip.free||!value||!letters.length)return
  clearTimeout(lastError)
  for(const c of value){
    if(!canType(c) && !/\p{L}/u.test(c))continue
    if(normalized(c)!==letters[count].value){
      paintLetters()
      letters[count].node.classList.add('miss')
      hint(/\p{Script=Cyrillic}/u.test(c)?'Переключите клавиатуру на английский':'Попробуйте ещё раз','incorrect')
      lastError=setTimeout(()=>{paintLetters();guidance()},850)
      return
    }
    count++
    if(count===letters.length){correct();return}
  }
  paintLetters()
  guidance()
}
function undo(){
  if(!count)return
  clearTimeout(nextTimer)
  clearTimeout(lastError)
  if(complete){complete=false;player.update()}
  count--
  paintLetters()
  guidance()
}
function correct(){
  complete=true
  active.done.add(current())
  if(active===builtIn)store('done',[...active.done])
  else remember(active)
  paintLetters()
  guidance()
  player.update()
  if(prefs.auto){
    const advanceWhenReady=()=>{
      if(modal()||document.hidden||!complete)return
      if(player.isPlaying())nextTimer=setTimeout(advanceWhenReady,250)
      else advance()
    }
    nextTimer=setTimeout(advanceWhenReady,1050)
  }
}
function advance(){
  clearTimeout(nextTimer)
  if(current()<list().length-1)go(current()+1)
  else results()
}
function action(){
  if(complete && !player.isWide())advance()
  else if(player.isPlaying())player.pause()
  else player.play(true)
}
$('listen').onclick=action
$('next').onclick=()=>go(current()+1)
$('previous').onclick=()=>go(current()-1)
$('visibility').onclick=()=>hideLetters(showText)
$('translate').onclick=()=>translation($('translation').hidden)
function readField(){
  const input=field.value
  field.value=''
  type(input)
}
field.addEventListener('input',e=>{
  if(e.isComposing)return
  readField()
})
field.addEventListener('beforeinput',e=>{
  if(e.isComposing)return
  if(e.inputType?.startsWith('delete')){e.preventDefault();undo()}
  if(e.inputType==='insertLineBreak'){e.preventDefault();action()}
})
field.addEventListener('compositionend',()=>queueMicrotask(readField))
document.addEventListener('keydown',e=>{
  if(modal()||e.altKey||e.metaKey||e.ctrlKey||e.isComposing)return
  const key=e.key
  if(player.isWide()){
    if(key==='Escape'&&!document.fullscreenElement)player.fullscreen()
    if(key===' '||key==='Enter'){e.preventDefault();player.toggle()}
    return
  }
  if(clip.free){
    if(e.target===$('heard')){
      if(key==='Enter'){e.preventDefault();if(!e.repeat)nextNote()}
      return
    }
    if(key.length===1 && key!==' '){
      $('heard').focus()
      return
    }
  }
  if(e.target===$('seek')&&key.startsWith('Arrow'))return
  if((key===' '||key==='Enter') && e.target instanceof HTMLButtonElement && e.target.matches(':focus-visible'))return
  if(key==='ArrowLeft'||key==='ArrowRight'){
    e.preventDefault()
    go(current()+(key==='ArrowLeft'?-1:1))
  }else if(key==='Enter'){
    e.preventDefault()
    if(!e.repeat)action()
  }else if(key==='Backspace'){
    e.preventDefault()
    undo()
  }else if(key===' ' && count===0){
    e.preventDefault()
    if(!e.repeat)player.toggle()
  }else if(key.length===1 && e.target!==field){
    e.preventDefault()
    if(e.target instanceof HTMLElement)e.target.blur()
    type(key)
  }
})
function fitKeyboard(){
  if(!touch.matches)return
  const target=clip.free?$('notebook'):$('entry')
  const writing=document.activeElement===field||document.activeElement===$('heard')
  const height=window.visualViewport?.height||innerHeight
  $('app').style.setProperty('--visible',height+'px')
  $('app').classList.toggle('writing',writing)
  if(writing)requestAnimationFrame(()=>{
    const bounds=target.getBoundingClientRect()
    if(bounds.bottom>height-40 || bounds.top<0)target.scrollIntoView({block:'center'})
  })
}
field.onfocus=field.onblur=()=>{fitKeyboard();guidance()}
window.visualViewport?.addEventListener('resize',fitKeyboard)
for(const b of document.querySelectorAll('.actions button,.progress button,.controls button,#surface')){
  b.addEventListener('pointerdown',e=>{
    if((document.activeElement===field||document.activeElement===$('heard')) && e.pointerType==='mouse')e.preventDefault()
  })
}

// Dialogs and lesson navigation
function open(d){
  clearTimeout(nextTimer)
  player.pause()
  field.blur()
  $('heard').blur()
  d.showModal()
}
document.querySelectorAll('dialog').forEach(d=>{
  d.querySelector('.close').onclick=()=>d.close()
  d.addEventListener('click',e=>{
    if(e.target!==d)return
    const r=d.getBoundingClientRect()
    if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)d.close()
  })
})
function pick(set,i){
  $('scenes').close()
  active=set
  go(i)
}
function option(set,i){
  const row=button('line',()=>pick(set,i))
  const n=document.createElement('b')
  n.textContent=i+1
  const label=document.createElement('span')
  label.lang='en'
  const c=set.clips[i]
  label.textContent=set===builtIn?c.en:clock(c.start)+(c.free?' — '+clock(c.end)+(set.notes.has(i)?' · '+set.notes.get(i):''):' · '+c.en)
  row.append(n,label)
  if(set.done.has(i))row.append(icon('check'))
  if(set===active&&current()===i)row.setAttribute('aria-current','true')
  return row
}
function courseMenu(){
  const root=$('lessons')
  root.replaceChildren()
  chapters.forEach((name,j)=>{
    const group=document.createElement('div'), rows=document.createElement('div')
    const toggle=button('summary',()=>{
      const wasOpen=!rows.hidden
      root.querySelectorAll('.rows').forEach(r=>r.hidden=true)
      root.querySelectorAll('.summary').forEach(b=>b.setAttribute('aria-expanded','false'))
      rows.hidden=wasOpen
      toggle.setAttribute('aria-expanded',String(!wasOpen))
      if(!wasOpen)group.scrollIntoView({block:'nearest'})
    })
    group.className='chapter'
    const img=document.createElement('img')
    img.src=course[j*4].poster
    img.alt=''
    const caption=document.createElement('span'), info=document.createElement('small')
    caption.textContent=name
    let finished=0
    for(let i=j*4;i<j*4+4;i++){
      rows.append(option(builtIn,i))
      if(builtIn.done.has(i))finished++
    }
    info.textContent=finished?'Готово '+finished+' из 4':'Фразы '+(j*4+1)+'–'+(j*4+4)
    rows.className='rows'
    rows.hidden=j!==Math.floor(builtIn.index/4)
    toggle.setAttribute('aria-expanded',String(!rows.hidden))
    caption.append(info)
    toggle.append(img,caption,icon('right'))
    group.append(toggle,rows)
    root.append(group)
  })
}
function showTab(local){
  $('importTab').setAttribute('aria-pressed',String(local))
  $('courseTab').setAttribute('aria-pressed',String(!local))
  $('course').hidden=local
  $('local').hidden=!local
  $('scenes').scrollTop=0
}
function openMenu(){
  courseMenu()
  localView=imported?Math.floor(imported.index/30):0
  renderLocal()
  showTab(active!==builtIn)
  open($('scenes'))
}
$('library').onclick=$('counter').onclick=openMenu
$('courseTab').onclick=()=>showTab(false)
$('importTab').onclick=()=>showTab(true)
function renderLocal(){
  const box=$('loaded')
  box.hidden=!imported
  if(!imported)return
  box.replaceChildren()
  const title=document.createElement('h3')
  title.textContent=imported.name
  const section=document.createElement('div')
  section.id='localList'
  const first=localView*30, end=Math.min(imported.clips.length,first+30)
  for(let i=first;i<end;i++)section.append(option(imported,i))
  box.append(title,section)
  if(imported.clips.length>30){
    const pages=document.createElement('div')
    pages.className='tabs'
    for(const change of [-1,1]){
      const b=button('',()=>{localView+=change;renderLocal()})
      b.textContent=change<0?'Предыдущие':'Следующие'
      b.disabled=change<0?!first:end===imported.clips.length
      pages.append(b)
    }
    box.append(pages)
  }
  requestAnimationFrame(()=>{const selected=section.querySelector('[aria-current=true]');if(selected)section.scrollTop=selected.offsetTop-section.offsetTop-20})
}
function results(){
  const pending=list().length-active.done.size
  $('finishHeading').textContent=pending?'Итоги тренировки':clip.free?'Все отрывки пройдены!':'Все фразы набраны!'
  $('result').textContent='Готово '+active.done.size+' из '+list().length
  $('restart').textContent=pending?'Продолжить тренировку':'Пройти ещё раз'
  $('restart').onclick=()=>{
    $('finish').close()
    if(pending)go(list().findIndex((_,i)=>!active.done.has(i)))
    else{
      active.done.clear()
      active.notes?.clear()
      if(active===builtIn)store('done',[])
      go(0)
    }
  }
  open($('finish'))
}
$('choose').onclick=()=>{$('finish').close();openMenu()}

function speed(r){
  prefs.speed=r
  player.setRate(r)
  store('settings',prefs)
  for(const b of $('speeds').children)b.setAttribute('aria-pressed',String(Number(b.value)===r))
}
for(const r of rates){
  const b=button('',()=>speed(r))
  b.textContent=r+'×'
  b.value=r
  $('speeds').append(b)
}
$('rate').onclick=()=>speed(rates[(rates.indexOf(prefs.speed)+1)%rates.length])
for(const prop of ['auto','speak','dictate']){
  $(prop).checked=prefs[prop]
  $(prop).onchange=e=>{
    prefs[prop]=e.target.checked
    if(prop==='dictate')hideLetters(prefs.dictate)
    store('settings',prefs)
  }
}
$('settings').onclick=()=>open($('options'))

// Keep a learner's free-form notes in memory while the film is open.
function nextNote(){
  if(!clip.free||$('freeNext').disabled)return
  active.done.add(current())
  remember(active)
  advance()
}
$('heard').oninput=e=>{
  if(!clip.free)return
  const note=e.target.value.trim()
  if(note)active.notes.set(current(),note)
  else active.notes.delete(current())
}
$('heard').onfocus=$('heard').onblur=fitKeyboard
$('heard').addEventListener('beforeinput',e=>{
  if(e.inputType==='insertLineBreak'&&!e.isComposing){e.preventDefault();nextNote()}
})
$('freeNext').onclick=nextNote
$('titleMovie').onclick=openMenu
setupFilm(open,movie=>{
  const previous=imported
  imported=movie
  pick(movie,movie.index)
  if(previous?.local)URL.revokeObjectURL(previous.local)
})
setupJump(open,()=>active,go)
document.addEventListener('repli-duration',({detail})=>{
  if(!imported||active!==imported||!clip.yt||detail.id!==clip.yt)return
  const old=clip
  if(!active.step && detail.duration>0 && list()[0].start>=detail.duration){
    if(!modal()){
      $('newVideo').onclick()
      $('fileWarning').textContent='Все реплики начинаются после конца видео. Проверьте таймкоды или выберите режим «На слух».'
      $('fileWarning').hidden=false
      $('fileWarning').scrollIntoView({block:'nearest'})
    }
    return
  }
  if(!resizeFilm(active,detail.duration))return
  clip=list()[current()]
  if(old.start!==clip.start){go(current(),false);return}
  refreshProgress()
  remember(active)
  if($('scenes').open)renderLocal()
  if($('timeDialog').open)$('rangeHelp').textContent='Фразы с 1 по '+list().length+' · '+clock(active.duration)
})
speed(rates.includes(prefs.speed)?prefs.speed:1)
go(builtIn.index,false)
