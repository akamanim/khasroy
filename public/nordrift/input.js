// Read the whole set of live touches on every change. A secondary touch
// can arrive after a browser cancelled pointer capture for the first one.
export function bindDriving(keys,active){
  const buttons=[...document.querySelectorAll('[data-key]')]
  const holds=new Map()
  function refresh(){
    for(const k in keys)keys[k]=0
    for(const k of holds.values())keys[k]=1
    for(const b of buttons)b.classList.toggle('active',!!keys[b.dataset.key])
  }
  function set(id,action){
    if(action)holds.set(id,action)
    else holds.delete(id)
    refresh()
  }
  function clear(){holds.clear();refresh()}
  const options={passive:false,capture:true}
  function sync(e){
    if(!active())return
    let consumed=false
    for(const t of e.changedTouches){
      const start=t.target.closest?.('[data-key]')
      if(!start)continue
      consumed=true
      const id=t.identifier
      if(e.type==='touchstart')holds.set(id,start.dataset.key)
      if(e.type==='touchmove'){
        const hover=document.elementFromPoint(t.clientX,t.clientY)?.closest('[data-key]')
        if(hover)holds.set(id,hover.dataset.key)
      }
    }
    const live=new Set(Array.from(e.touches,t=>t.identifier))
    for(const id of holds.keys()){
      if(typeof id==='number'&&!live.has(id))holds.delete(id)
    }
    if(e.cancelable&&(consumed||e.touches.length>1||e.type==='touchmove'))e.preventDefault()
    refresh()
  }
  for(const event of ['touchstart','touchmove','touchend','touchcancel'])document.addEventListener(event,sync,options)
  for(const b of buttons){
    b.onpointerdown=e=>{
      if(!active()||e.pointerType==='touch')return
      e.preventDefault()
      b.setPointerCapture(e.pointerId)
      set('pointer'+e.pointerId,b.dataset.key)
    }
    b.onpointerup=b.onpointercancel=b.onlostpointercapture=e=>{
      if(e.pointerType!=='touch')set('pointer'+e.pointerId)
    }
  }
  for(const event of ['gesturestart','gesturechange','gestureend','dblclick']){
    document.addEventListener(event,e=>{if(active()&&e.cancelable)e.preventDefault()},options)
  }
  return {set,clear}
}

// iOS can zoom even with maximum-scale. Keep the canvas and every control
// inside the visible part of the page, including after device rotation.
export function fitDisplay(resize){
  const viewport=window.visualViewport
  let pending=false
  const frame=document.querySelector('#display')
  function fit(){
    pending=false
    const scale=viewport?.scale||1
    const width=Math.round(viewport?viewport.width*scale:innerWidth)
    const height=Math.round(viewport?viewport.height*scale:innerHeight)
    if(!width||!height)return
    frame.style.width=width+'px'
    frame.style.height=height+'px'
    frame.style.transform='translate('+ (viewport?.offsetLeft||0)+'px,'+(viewport?.offsetTop||0)+'px) scale('+(1/scale)+')'
    resize(width,height)
  }
  function queue(){
    if(!pending){pending=true;requestAnimationFrame(fit)}
  }
  for(let event of ['resize','pageshow','orientationchange'])window.addEventListener(event,queue)
  viewport?.addEventListener('resize',queue)
  viewport?.addEventListener('scroll',queue)
  fit()
  return fit
}
