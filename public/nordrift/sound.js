// Engine firing pulses, filtered road noise and tyre scrub.
export function sound(){
  let ctx,master,engine,filter,noise,skid,rumble,crash,lastHit=0
  function node(parent,volume){
    let g=ctx.createGain();g.gain.value=volume;g.connect(parent);return g
  }
  function band(parent,type,freq){
    let b=ctx.createBiquadFilter();b.type=type;b.frequency.value=freq;b.connect(parent);return b
  }
  function init(){
    ctx=new AudioContext()
    master=node(ctx.destination,0)
    engine=node(master,.2)
    filter=band(engine,'lowpass',580)
    let wave=ctx.createPeriodicWave(new Float32Array(11),Float32Array.from([0,.27,.8,.25,.38,.07,.12,.15,.06,.055,.04]))
    rumble=[1,.993,2.016].map((k,i)=>{
      let o=ctx.createOscillator()
      o.setPeriodicWave(wave);o.connect(node(filter,[.58,.33,.19][i]));o.start()
      return {o,k}
    })
    let buffer=ctx.createBuffer(1,ctx.sampleRate*2,ctx.sampleRate)
    let data=buffer.getChannelData(0)
    for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1
    let source=ctx.createBufferSource()
    source.buffer=buffer;source.loop=true
    skid=node(master,0);noise=node(master,0);crash=node(master,0)
    source.connect(band(noise,'lowpass',630))
    source.connect(band(skid,'bandpass',1600))
    source.connect(band(crash,'lowpass',190))
    source.start()
  }
  function ramp(param,v,t=.04){param.setTargetAtTime(v,ctx.currentTime,t)}
  return {
    activate(){if(!ctx)init();ctx.resume()},
    update(car,enabled){
      if(!ctx)return
      ramp(master.gain,enabled?.61:0)
      ramp(filter.frequency,270+car.rpm*.12+300*car.gas)
      ramp(engine.gain,.128+car.gas*.205)
      for(let {o,k} of rumble)ramp(o.frequency,car.rpm/60*k,.027)
      ramp(noise.gain,Math.min(.46,car.speed*.012))
      ramp(skid.gain,car.slip*.35+car.brake*.16*Math.min(1,car.speed/10))
      if(car.impact>lastHit+.15)crash.gain.value=car.impact*1.8
      ramp(crash.gain,0,.084);lastHit=car.impact
    }
  }
}
