// No connection to YouTube until a learner chooses a YouTube exercise.
let pending
function youtubeAPI(){
  if(window.YT?.Player)return Promise.resolve(window.YT)
  if(pending)return pending
  pending=new Promise((resolve,reject)=>{
    const script=document.createElement('script')
    const previous=window.onYouTubeIframeAPIReady
    function cleanup(){
      clearTimeout(timer)
      if(window.onYouTubeIframeAPIReady===ready)window.onYouTubeIframeAPIReady=previous
    }
    function fail(){
      cleanup()
      script.remove()
      pending=null
      reject(new Error('YouTube API unavailable'))
    }
    function ready(){
      if(!window.YT?.Player){fail();return}
      cleanup()
      resolve(window.YT)
      if(typeof previous==='function')previous()
    }
    const timer=setTimeout(fail,15000)
    window.onYouTubeIframeAPIReady=ready
    script.src='https://www.youtube.com/iframe_api'
    script.async=true
    script.onerror=fail
    document.head.append(script)
  })
  return pending
}

const blocked='Браузер остановил автозапуск. Нажмите кнопку воспроизведения в ролике.'
const denied={
  2:'Проверьте ссылку на видео.',
  5:'Браузер не смог воспроизвести это видео.',
  100:'Видео удалено или закрыто для просмотра.',
  101:'Автор запретил просмотр на других сайтах.',
  150:'Автор запретил просмотр на других сайтах.',
  153:'YouTube не смог определить адрес сайта. Откройте тренажёр в обычном браузере.'
}

export function createYouTube(panel,notify,initialRate){
  const notice=document.createElement('p')
  notice.className='yt-notice'
  notice.setAttribute('role','status')
  notice.hidden=true
  document.querySelector('.exercise').prepend(notice)
  panel.classList.add('youtube')
  const loading=document.createElement('div')
  loading.className='yt-loading'
  loading.textContent='Открываем YouTube…'
  panel.append(loading)
  let api,frame,clip,tick,timeout,attempt=0,disposed=false,ready=false,failed=false
  let metadataTimer,stallTimer,durationSent=0
  let played=false,playing=false,wantPlay=false,ended=false,rate=initialRate,seekUntil=0
  const args=()=>({videoId:clip.yt,startSeconds:clip.start,endSeconds:clip.end})
  function announceDuration(){
    if(!ready||disposed||failed)return
    clearTimeout(metadataTimer)
    const duration=api.getDuration()
    if(!Number.isFinite(duration)||duration<=0){
      metadataTimer=setTimeout(announceDuration,500)
    }else if(duration!==durationSent){
      durationSent=duration
      const detail={id:clip.yt,duration}
      document.dispatchEvent(new CustomEvent('repli-duration',{detail}))
    }
  }
  function message(value='',link=false){
    notice.textContent=value
    notice.hidden=!value
    if(link){
      const a=document.createElement('a')
      a.href='https://www.youtube.com/watch?v='+clip.yt+'&t='+Math.floor(clip.start)+'s'
      a.target='_blank'
      a.rel='noopener noreferrer'
      a.textContent='Открыть на YouTube'
      notice.append(' ',a)
    }
  }
  function watchStart(){
    if(stallTimer||disposed||failed)return
    stallTimer=setTimeout(()=>{
      stallTimer=null
      if(!disposed&&!failed&&ready&&api.getPlayerState()!==1&&!document.hidden){
        message('Видео долго загружается. Нажмите «Слушать» ещё раз или откройте отрывок на YouTube.',true)
      }
    },9500)
  }
  function cancelWatch(){
    clearTimeout(stallTimer)
    stallTimer=null
  }
  function setPlaying(state){
    playing=state
    clearInterval(tick)
    if(state)tick=setInterval(checkBoundary,50)
    notify(playing,played)
  }
  function stop(){
    cancelWatch()
    wantPlay=false
    if(ready)api.pauseVideo()
    setPlaying(false)
  }
  function fail(reason){
    cancelWatch()
    clearTimeout(timeout)
    clearTimeout(metadataTimer)
    failed=true
    wantPlay=false
    setPlaying(false)
    loading.textContent='YouTube недоступен'
    message(reason,true)
  }
  // A seek cancels YouTube's endSeconds. The timer also covers native manual seeks.
  function checkBoundary(){
    if(!ready||!playing)return
    const t=api.getCurrentTime()
    if(t>=clip.start-.25&&t<clip.end)seekUntil=0
    else if(performance.now()<seekUntil)return
    if(t>=clip.end-.02){
      ended=true
      stop()
    }
  }
  function applyRate(){
    if(!ready)return
    const rates=api.getAvailablePlaybackRates?.()||[]
    if(!rates.length)return
    const best=rates.reduce((a,b)=>Math.abs(rate-a)<=Math.abs(rate-b)?a:b)
    if(api.getPlaybackRate()!==best)api.setPlaybackRate(best)
  }
  function onState(state){
    if(!ready||failed)return
    if(state===3){
      watchStart()
      announceDuration()
    }else if(state===1){
      cancelWatch()
      if(document.hidden||document.querySelector('dialog[open]')){stop();return}
      message()
      // Replaying through YouTube's controls can restart the whole video.
      if(ended&&Math.abs(api.getCurrentTime()-clip.start)>.1)seekStart()
      ended=false
      wantPlay=false
      played=true
      applyRate()
      setPlaying(true)
      checkBoundary()
      announceDuration()
    }else if(state===0||state===2){
      if(state===0||played)cancelWatch()
      if(state===0)ended=true
      setPlaying(false)
    }else if(state===5){
      applyRate()
      setPlaying(false)
      announceDuration()
    }
  }
  function seekStart(){
    // Ignore the stale position while the iframe responds to a backwards seek.
    seekUntil=performance.now()+1400
    api.seekTo(clip.start,true)
  }
  function cue(){
    if(!ready)return
    if(api.getDuration()>0 && clip.start>=api.getDuration()){
      stop()
      message('Эта реплика за пределами видео. Проверьте время субтитров.')
      return
    }
    if(wantPlay && !document.hidden && !document.querySelector('dialog[open]')){
      watchStart()
      api.loadVideoById(args())
    }else{
      api.cueVideoById(args())
    }
  }
  function connect(){
    cancelWatch()
    const tag=++attempt
    const current=()=>!disposed&&attempt===tag
    clearTimeout(timeout)
    clearTimeout(metadataTimer)
    durationSent=0
    ready=failed=false
    api?.destroy()
    frame?.remove()
    api=frame=null
    loading.textContent='Открываем YouTube…'
    loading.hidden=false
    message()
    youtubeAPI().then(YT=>{
      if(!current())return
      frame=document.createElement('iframe')
      frame.title='YouTube · '+(clip.title||'Английский по видео')
      frame.allow='autoplay; encrypted-media; picture-in-picture; fullscreen'
      frame.allowFullscreen=true
      frame.referrerPolicy='strict-origin-when-cross-origin'
      const initial=clip
      const params=new URLSearchParams({enablejsapi:1,origin:location.origin,playsinline:1,controls:1,hl:'ru',start:Math.floor(clip.start),end:Math.ceil(clip.end)})
      frame.src='https://www.youtube-nocookie.com/embed/'+clip.yt+'?'+params
      loading.hidden=true
      panel.append(frame)
      timeout=setTimeout(()=>{
        if(current()&&!ready)fail('YouTube не ответил. Проверьте соединение и повторите попытку.')
      },18000)
      api=new YT.Player(frame,{host:'https://www.youtube-nocookie.com',events:{
        onReady:e=>{
          if(!current()||failed)return
          clearTimeout(timeout)
          api=e.target
          ready=true
          // When the URL already points to the exact cue, reloading the same
          // video at startup can discard the iframe's preloaded media.
          if(initial===clip&&Number.isInteger(clip.start)&&Number.isInteger(clip.end)){
            if(wantPlay&&!document.hidden&&!document.querySelector('dialog[open]')){
              watchStart()
              api.playVideo()
            }else message('Нажмите «Слушать», чтобы запустить отрывок.')
          }else cue()
          announceDuration()
        },
        onStateChange:e=>{if(current())onState(e.data)},
        onAutoplayBlocked:()=>{
          if(!current()||failed)return
          cancelWatch()
          wantPlay=false
          setPlaying(false)
          message(blocked)
        },
        onError:e=>{if(current())fail(denied[e.data]||'Не удалось воспроизвести видео. Проверьте ссылку.')}
      }})
    }).catch(()=>{if(current())fail('Не удалось подключиться к YouTube. Проверьте соединение и повторите попытку.')})
  }
  function load(next,auto){
    if(!/^[A-Za-z0-9_-]{11}$/.test(next.yt))throw new TypeError('Некорректная ссылка YouTube')
    cancelWatch()
    const changed=next.yt!==clip?.yt
    const reuse=!changed&&ready&&!failed&&played&&api.getDuration()>next.start
    clip=next
    played=ended=false
    seekUntil=0
    setPlaying(false)
    wantPlay=Boolean(auto)
    if(changed||failed)connect()
    else if(ready&&!failed){
      // A new exercise can reuse the same video with a different interval.
      durationSent=0
      announceDuration()
      message()
      // Skip a full reload for each line of a long video. seekTo cancels
      // endSeconds, so checkBoundary also stops the reused player.
      if(reuse&&wantPlay&&!document.hidden&&!document.querySelector('dialog[open]')){
        watchStart()
        seekStart()
        api.playVideo()
        if(api.getPlayerState()===1)onState(1)
      }else cue()
    }
  }
  function play(fromStart=false){
    if(failed){wantPlay=true;connect();return}
    if(!ready){wantPlay=true;return}
    message()
    if(api.getDuration()>0&&clip.start>=api.getDuration()){cue();return}
    watchStart()
    if(ended||fromStart||api.getCurrentTime()>=clip.end||api.getCurrentTime()<clip.start-.1){
      ended=false
      if(api.getPlayerState()===5)api.playVideo()
      else{seekStart();api.playVideo()}
    }else api.playVideo()
  }
  function destroy(){
    cancelWatch()
    disposed=true
    clearTimeout(timeout)
    clearInterval(tick)
    clearTimeout(metadataTimer)
    api?.destroy()
    frame?.remove()
    notice.remove()
    loading.remove()
    panel.classList.remove('youtube')
  }
  return {load,play,pause:stop,destroy,isPlaying:()=>playing,update:()=>notify(playing,played),
    setRate(r){rate=r;applyRate()}}
}
