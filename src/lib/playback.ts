import { useLayoutEffect, useRef } from 'react'

export function timeLeft(duration:number, spent:number, rate:number) {
  const remaining=Math.max(0,duration-spent)
  return { fraction:1-remaining/duration, delay:remaining/rate }
}

type Player = {
  frame:number|string|object
  duration:number
  rate?:number
  playing:boolean
  atEnd:boolean
  advance:()=>void
  pause:()=>void
}

// Time is measured in model milliseconds. A change of speed or a pause
// preserves the part already played, while a new snapshot starts at zero.
export function usePlayback({frame,duration,rate=1,playing,atEnd,advance,pause}:Player){
  const line=useRef<HTMLSpanElement>(null)
  const clock=useRef({frame,spent:0})
  const actions=useRef({advance,pause})
  useLayoutEffect(()=>{actions.current={advance,pause}})
  useLayoutEffect(()=>{
    if(!Object.is(frame,clock.current.frame))clock.current={frame,spent:0}
    const state=clock.current,bar=line.current
    const {fraction,delay}=timeLeft(duration,state.spent,rate)
    if(bar)bar.style.transform='scaleX('+(atEnd?0:fraction)+')'
    if(!playing)return
    if(atEnd||document.hidden){actions.current.pause();return}

    const start=performance.now()
    const sweep=!motionReduced()&&bar?.animate?.([
      {transform:'scaleX('+fraction+')'},{transform:'scaleX(1)'}
    ],{duration:delay,fill:'forwards',easing:'linear'})
    const timer=window.setTimeout(()=>actions.current.advance(),delay)
    const suspend=()=>{if(document.hidden)actions.current.pause()}
    const overlay=(e:FocusEvent)=>{
      if(e.target instanceof Element&&e.target.closest('[role=dialog],dialog:modal'))actions.current.pause()
    }
    document.addEventListener('visibilitychange',suspend)
    document.addEventListener('focusin',overlay)
    return ()=>{
      window.clearTimeout(timer)
      if(sweep)sweep.cancel()
      document.removeEventListener('visibilitychange',suspend)
      document.removeEventListener('focusin',overlay)
      state.spent=Math.min(duration,state.spent+(performance.now()-start)*rate)
    }
  },[frame,playing,atEnd,duration,rate])
  return line
}

export function motionReduced(){
  return document.documentElement.classList.contains('reduce')||matchMedia('(prefers-reduced-motion: reduce)').matches
}

// After applying a file on a stacked layout the result can be an entire
// viewport away. Reveal the result only when its controls would be offscreen.
export function revealPanel(panel:HTMLElement|null) {
  if(!panel)return
  requestAnimationFrame(()=>{
    if(!panel.isConnected||!panel.offsetHeight)return
    const y=panel.getBoundingClientRect().top
    if(y>=64&&y+Math.min(360,panel.offsetHeight)<=innerHeight)return
    panel.focus({preventScroll:true})
    panel.scrollIntoView({block:'start',behavior:motionReduced()?'instant':'smooth'})
  })
}
