import {useEffect,useRef,useState} from 'react'
import {AnimatePresence,motion,useReducedMotion} from 'motion/react'
import {ArrowRight,Check,ChevronRight,Pause,Play,RotateCcw,StepBack,StepForward} from 'lucide-react'
import type {Lesson} from '../model'
import {Inline} from './Shared'
// Pick an alternate state from this example without making the order of the
// correct choices line up with the order of the original frames.
function prediction(l:Lesson,i:number) {
  const next=l.trace[i+1]?.[1]
  if(!next)return []
  const pool=[...new Set(l.trace.map(x=>x[1]))].filter(s=>s!==next&&s!==l.trace[i][1])
  const seed=l.id.split('').reduce((n,c)=>n+c.charCodeAt(0),0)+i*7
  const options=pool.slice(0,2)
  options.splice(seed%(options.length+1),0,next)
  return options.length>=2?options:[]
}
export function Trace({lesson}:{lesson:Lesson}){
  const [i,set]=useState(0),[play,run]=useState(false),[rate,speed]=useState(1)
  const [asked,ask]=useState(false),[guess,answer]=useState('')
  const track=useRef<HTMLDivElement>(null)
  const frames=lesson.trace,end=frames.length-1
  const [k,v,why]=frames[i]
  const options=prediction(lesson,i)
  const noAnim=useReducedMotion()||typeof document!=='undefined'&&document.documentElement.classList.contains('reduce')
  useEffect(()=>{
    if(!play)return
    if(i===end){run(false);return}
    const t=setTimeout(()=>set(i+1),3500/rate)
    return ()=>clearTimeout(t)
  },[play,i,rate,end])
  useEffect(()=>{
    const box=track.current,point=box?.children[i] as HTMLElement
    if(!box||!point)return
    const offset=point.offsetLeft+point.offsetWidth/2-box.clientWidth/2
    box.scrollTo({left:offset,behavior:noAnim?'instant':'smooth'})
  },[i,noAnim])
  useEffect(()=>{
    const stop=()=>{if(document.hidden)run(false)}
    document.addEventListener('visibilitychange',stop)
    const watch=new IntersectionObserver(list=>{if(!list[0].isIntersecting)run(false)})
    if(track.current)watch.observe(track.current)
    return ()=>{watch.disconnect();document.removeEventListener('visibilitychange',stop)}
  },[])
  function jump(n:number){
    set(Math.min(end,Math.max(0,n)));run(false);ask(false);answer('')
  }
  const toggle=()=>{if(i===end)set(0);ask(false);answer('');run(!play)}
  return <div className="trace">
    <div className="trace-strip" ref={track}>
      {frames.map(([node],j)=><button className={'trace-stop'+(i===j?' there':'')+(j<i?' past':'')} key={j} onClick={()=>jump(j)} aria-pressed={i===j} aria-label={'第 '+(j+1)+' 步，'+node}>
        <span className="trace-node">{j<i?<Check size={16}/>:j+1}</span>
        <span>{node}</span>{j<end&&<i/>}
      </button>)}
    </div>
    <div className="trace-still">
      <div className="trace-metric"><small>{k}</small>
        <AnimatePresence initial={false} mode="popLayout">
          <motion.strong key={i} initial={{opacity:0,y:noAnim?0:7}} animate={{opacity:1,y:0}} exit={{opacity:0,y:noAnim?0:-6}} transition={{duration:noAnim?0:.21}}>{v}</motion.strong>
        </AnimatePresence>
      </div>
      <p aria-live="polite"><Inline s={why}/></p>
    </div>
    <div className="trace-console">
      <button className="small-tool" aria-label="上一步" title="上一步" disabled={!i} onClick={()=>jump(i-1)}><StepBack size={17}/></button>
      <button className="trace-play" aria-label={play?'暂停':i===end?'重新播放':'播放推演'} onClick={toggle}>{play?<Pause size={15} fill="currentColor"/>:i===end?<RotateCcw size={18}/>:<Play size={14} fill="currentColor"/>}</button>
      <button className="small-tool" aria-label="下一步" title="下一步" disabled={i===end} onClick={()=>jump(i+1)}><StepForward size={17}/></button>
      <input aria-label="推演步骤" type="range" min={1} max={frames.length} value={i+1} onChange={e=>jump(+e.currentTarget.value-1)}/>
      <output>{i+1} / {frames.length}</output>
      <select aria-label="播放速度" value={rate} onChange={e=>speed(+e.currentTarget.value)}>{[.5,1,1.5,2].map(x=><option key={x} value={x}>{x}×</option>)}</select>
    </div>
    {i<end&&!!options.length?asked?<section className="prediction">
      <strong>下一步「{frames[i+1][0]}」的状态会是什么？</strong>
      <div>{options.map((o,j)=><button className={guess===o?'mine':''} key={j} onClick={()=>answer(o)} aria-pressed={guess===o}>{o}</button>)}</div>
      {guess&&<p role="status">{guess===frames[i+1][1]?'预测正确。':'下一步的读数是 '+frames[i+1][1]+'。'} <Inline s={frames[i+1][2]}/></p>}
      <button className="link" onClick={()=>jump(i+1)}>推进到下一步 <ArrowRight size={16}/></button>
    </section>:<button className="trace-ask" onClick={()=>{run(false);ask(true)}}>猜猜下一步 <ChevronRight size={16}/></button>:<button className="trace-ask" onClick={()=>jump(0)}>回到起点 <RotateCcw size={15}/></button>}
  </div>
}
