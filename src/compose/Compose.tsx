import { Choice } from '@/components/Choice'
import {revealPanel,usePlayback} from '../lib/playback'
import {useEffect,useRef,useState} from 'react'
import {Activity,ArrowRight,BookOpen,CheckCircle2,ChevronDown,ChevronLeft,CircleHelp,Copy,Database,FileCode2,Lightbulb,Monitor,Network,Pause,Play,RotateCcw,StepForward,Terminal,Undo2} from 'lucide-react'
import {toast} from 'sonner'
import {labLink,missions} from '../labs'
import {copy} from '../store'
import {Popup} from '../components/Shared'
import {parse,preset,topicIds,type Draft,type Topic,type Validation} from './config'
import {address,facts,hints,init,objectives,transition,type Action,type State} from './simulation'
import '../builder/builder.css'
import './compose.css'

const tasks=topicIds.map(id=>missions.find(m=>m.track==='compose'&&m.id===id)!)
function Guide({close}:{close:()=>void}){
  return <Popup title="Compose 实验说明" description="按 Docker Compose 5.8.1 的常用配置编写，页面不运行任何外部命令。" close={close}>
    <div className="dk-notes">
      <h3>启动和检查</h3>
      <p>在 compose.yaml、.env 或 tools 开关中改动草稿。点“应用并启动”后，模型重新创建这组练习实例。可暂停、单步推进或回退。现实中的 up 通常只重建配置或镜像有变的容器。</p>
      <p>四步对应资源准备、进程启动、依赖就绪和剩余服务启动。这里用固定步数代表 Redis 的准备时间，不计算真实探针的重试时刻。健康条件只控制启动顺序，不保证依赖一直可用。</p>
      <h3>文件和变量</h3>
      <p>模拟 counter、redis 和可选的 inspect。只识别示例中的镜像、命令、短端口映射、列表网络、具名卷和指定健康检查。使用不含引号的简单 .env 值，支持花括号变量和两种默认值。外部 shell 环境、别名、长端口语法、额外文件和其他扩展不参与计算。</p>
      <p>选择“解析结果”可以看变量替换和配置组筛选后的草稿。模拟器会显示自身支持的字段，完整语法请使用官方的 docker compose config 核对。不要填入真实凭据。</p>
      <h3>存储边界</h3>
      <p>此处为 Redis 开启 AOF，并假定每次成功写入已落盘。具名卷按项目名和卷名识别。模拟 down -v 只清空本练习挂载的虚拟卷。真实使用时该选项还会删除其他已声明的非外部卷和容器所附的匿名卷。离开页面不会保存模拟环境。</p>
      <nav><a href="https://docs.docker.com/compose/how-tos/startup-order/" target="_blank" rel="noreferrer">启动顺序</a><a href="https://docs.docker.com/compose/how-tos/networking/" target="_blank" rel="noreferrer">服务网络</a><a href="https://docs.docker.com/reference/cli/docker/compose/down/" target="_blank" rel="noreferrer">卷生命周期</a></nav>
    </div>
  </Popup>
}
function Flow({s}:{s:State}){
  const f=facts(s),c=s.config
  const status=s.entries[0]
  return <div className="cm-flow" data-down={!s.phase}>
    <header><Network size={15}/>{c.project}<span>步骤 {s.phase} / 4</span></header>
    <div className="cm-art">
      <div className="cm-host"><Monitor size={16}/>{address(c)}</div>
      <div className="cm-spine" data-open={f.tunnel}>
        {status.label.startsWith('HTTP')&&<i key={s.entries.length+'-'+s.visits} aria-hidden/>}
        <small>:{c.target}</small>
      </div>
      <div className="cm-row">
        <div className="cm-box" data-active={f.canRun} data-ok={f.appReady}>
          <svg viewBox="0 0 72 62" aria-hidden="true">
            <path d="m5 16 32-14 30 14-32 15Z" fill="#ffbd91"/>
            <path d="m5 16 30 15v28L5 44Z" fill="#f37232"/>
            <path d="M35 31 67 16v28L35 59Z" fill="#b34416"/>
            <path d="m10 24 20 10m-20-4 20 10m-20-4 13 7" stroke="#ffe2cb" strokeWidth="2"/>
            <path d="M42 34v16m6-19v16m6-19v16m6-19v16" stroke="#732912" strokeWidth="3"/>
          </svg>
          <b>counter</b><em>{f.web}</em>
        </div>
        <div className="cm-path" data-open={f.route&&f.appReady}>
          <small>{c.webHost||'∅'}:{c.webPort}</small>
          <div>{status.label==='HTTP 200'&&f.reachable&&<i key={s.visits}/>}</div>
          <strong>{f.network||'网络不通'}</strong>
        </div>
        <div className="cm-box" data-active={f.redisUp} data-ok={f.accepts}>
          <svg viewBox="0 0 72 62" aria-hidden="true">
            {[2,1,0].map((j)=><g key={j} transform={'translate(0 '+j*10+')'}>
              <path d="M5 16 36 2 67 16v8L36 39 5 24Z" fill="#147261"/>
              <path d="m5 16 31-14 31 14-31 15Z" fill={j?'#279583':'#79ddc5'}/>
              <path d="m5 16 31 15v8L5 24Z" fill="#2ca68e"/>
              <path d="m13 23 5 2" stroke="#b4fbe1" strokeWidth="2"/>
            </g>)}
          </svg>
          <b>redis</b><em>{f.redis}</em>
        </div>
      </div>
      <footer>
        <span><Database size={14}/>{f.disk||'匿名卷'}</span>
        <strong>计数 <b>{s.phase?s.value:f.disk?(s.disks[f.disk]??0):'—'}</b></strong>
      </footer>
      {s.topic==='profile'&&<div className="cm-inspect"><Terminal size={14}/>inspect <b>{!c.tool?'未启用':!s.phase?'已移除':f.toolReady?'PONG · 已退出 (0)':'等待 Redis'}</b></div>}
    </div>
  </div>
}

function Workspace({topic,onComplete}:{topic:Topic;onComplete?:(topic:string)=>void}){
  const index=topicIds.indexOf(topic),task=tasks[index],next=tasks[index+1]
  const [history,setHistory]=useState(()=>[init(topic)])
  const state=history.at(-1)!
  const [draft,edit]=useState(state.applied)
  const [mode,pick]=useState<'source'|'vars'|'result'>(topic==='env'?'vars':'source')
  const [playing,play]=useState(false),[guide,show]=useState(false),[hint,explain]=useState(false)
  const [error,fail]=useState<Extract<Validation,{ok:false}>>()
  const credited=useRef(false)
  const analysis=mode==='result'?parse(draft):undefined
  const text=mode==='result'?(analysis?.ok?analysis.config.preview:(analysis?.reason||'')):draft[mode]
  const dirty=draft.source!==state.applied.source||draft.vars!==state.applied.vars||draft.tools!==state.applied.tools
  const ready=state.phase===4,off=state.phase===0
  const [revision,refresh]=useState(0)
  const input=useRef<HTMLTextAreaElement>(null)
  const live=useRef<HTMLElement>(null)
  function step(action:Action){
    setHistory(values=>{
      const current=values.at(-1)!,result=transition(current,action)
      return result===current?values:[...values.slice(-59),result]
    })
  }
  useEffect(()=>{
    if(!state.completed||credited.current)return
    credited.current=true;onComplete?.(topic);toast.success('完成练习 · '+task.label)
  },[state.completed,onComplete,topic,task])
  const line=usePlayback({frame:state,playing,atEnd:off||ready,duration:1600,
    advance:()=>step({kind:'step'}),pause:()=>play(false)})
  function start(){
    const result=parse(draft)
    if(!result.ok){
      play(false);pick(result.where);fail(result)
      if(result.line)requestAnimationFrame(()=>{
        const el=input.current
        if(!el)return
        const lines=el.value.split('\n'),pos=lines.slice(0,result.line!-1).reduce((a,b)=>a+b.length+1,0)
        el.focus({preventScroll:true});el.setSelectionRange(pos,pos+(lines[result.line!-1]?.length||0));el.scrollTop=Math.max(0,(result.line!-3)*22)
      })
      return
    }
    fail(undefined);step({kind:'apply',draft,config:result.config});play(true)
    revealPanel(live.current)
  }
  function set(d:Draft){edit(d);fail(undefined);play(false)}
  function suggest(){
    const solution=preset(topic,true)
    set(solution);refresh(v=>v+1)
    pick(topic==='env'?'vars':'source')
    toast('已填入参考配置，请应用并验证')
  }
  function manually(kind:'request'|'down'|'purge'|'step'|'up'){
    play(kind==='up');step({kind})
  }
  return <main className="dk-root cm-root">
    <header className="dk-heading">
      <a href="#/labs"><ChevronLeft size={16}/>实验室</a>
      <h1>Compose 工作台</h1><span><Monitor size={15}/> v5.8.1 · 本地模拟</span>
      <button className="dk-btn" onClick={()=>show(true)}><CircleHelp size={16}/>模型说明</button>
    </header>
    <div className="dk-task">
      <div>
        <label>
          <Choice label="选择练习示例" value={task.id}
            options={tasks.map((item, index) => ({
              value: item.id,
              label: '示例 '+(index+1)+' · '+item.label,
            }))}
            onChange={id => { location.hash = '#/workbench/compose/'+id }}/>
        </label>
        <button className="dk-btn" title="重置示例" aria-label="重置示例" onClick={()=>{
          const value=init(topic);setHistory([value]);set(value.applied);explain(false);credited.current=false
          refresh(v=>v+1);pick(topic==='env'?'vars':'source')
        }}><RotateCcw size={15}/></button>
      </div>
      <p role="status">{state.completed&&<span><CheckCircle2 size={16}/>已完成</span>}{objectives[topic]}</p>
      {state.completed?<a className="dk-btn" href={next?labLink(next):'#/labs'}>{next?'下一题':'实验室'}<ArrowRight size={15}/></a>:
        <button className="dk-btn" aria-expanded={hint} onClick={()=>explain(!hint)}><Lightbulb size={15}/>{hint?'收起提示':'给我提示'}</button>}
    </div>
    {hint&&!state.completed&&<div className="cm-hint"><p>{hints[topic]}</p><button className="link" onClick={suggest}>填入参考配置<ArrowRight size={15}/></button></div>}
    <div className="dk-panels">
      <section className="dk-card dk-input">
        <h2><FileCode2 size={18}/>项目配置<span>{dirty?'有待应用的改动':'当前配置'}</span></h2>
        <div className="mini-pick cm-tabs">{(['source','vars','result'] as const).map((item,i)=><button key={item} onClick={()=>pick(item)} aria-pressed={mode===item}>{['compose.yaml','.env','解析结果'][i]}</button>)}</div>
        <div className="dk-source cm-source">
          <div><span>{mode==='source'?'compose.yaml':mode==='vars'?'.env':'模拟展开 · 只读'}</span><button onClick={()=>copy(text)} aria-label="复制当前文件"><Copy size={15}/></button></div>
          <textarea ref={input} key={mode+revision} aria-label={mode==='source'?'编辑 compose.yaml':mode==='vars'?'编辑 .env':'解析后的配置'} spellCheck={false}
            readOnly={mode==='result'} value={text} maxLength={mode==='vars'?1800:9000} autoComplete="off" autoCapitalize="off"
            onChange={e=>set({...draft,[mode]:e.currentTarget.value})} onKeyDown={e=>{if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();start()}}}/>
        </div>
        {topic==='profile'&&<label className="cm-tool"><input type="checkbox" checked={draft.tools} onChange={e=>set({...draft,tools:e.currentTarget.checked})}/>启用 tools <code>--profile tools</code></label>}
        {error&&<p className="dk-error" role="alert">{error.where==='vars'?'.env':'compose.yaml'} {error.line?'第 '+error.line+' 行':''} · {error.reason}</p>}
        <div className="dk-submit"><button className="dk-btn" disabled={!dirty&&!error} onClick={()=>set(state.applied)}>撤销编辑</button>
          <button className="dk-btn dk-build" onClick={start}><Play size={14} fill="currentColor"/>应用并启动</button></div>
      </section>
      <section className="dk-card cm-live" ref={live} tabIndex={-1} aria-label="运行状态">
        <h2><Activity size={18}/>运行状态<span>{dirty?'仍为已应用配置':off?'项目已停止':ready?'启动完成':(playing?'正在启动':'已暂停')+' · '+state.phase+' / 4'}</span></h2>
        <Flow s={state}/>
        <div className="dk-actions">
          <button className="cm-visit" disabled={off} onClick={()=>manually('request')}>发送请求</button>
          <button className="step-clock" onClick={()=>play(!playing)} disabled={off||ready}>
            {playing?<Pause size={14}/>:<Play size={14}/>}{playing?'暂停':'自动'}
            <span className="step-time" aria-hidden ref={line}/>
          </button>
          <button disabled={off||ready} onClick={()=>manually('step')}><StepForward size={14}/>单步</button>
          <button disabled={history.length<=1} onClick={()=>{play(false);setHistory(history.slice(0,-1))}}><Undo2 size={14}/>回退</button>
        </div>
        <div className="cm-status" data-kind={state.entries[0].kind} role="status">
          <strong key={state.entries[0].label}>{state.entries[0].label}</strong>
          <p>{state.entries[0].message}</p>
        </div>
        <div className="cm-power">
          <span>docker compose</span>
          <button title="模拟启动已应用的项目" disabled={!off} onClick={()=>manually('up')}>up</button>
          <button title="模拟移除容器与网络" disabled={off} onClick={()=>manually('down')}>down</button>
          <button title="在模拟中一并移除练习数据卷" disabled={off} onClick={()=>manually('purge')}>down -v</button>
        </div>
      </section>
    </div>
    <details className="cm-record dk-card"><summary><Terminal size={16}/>事件记录<span>{state.entries.length} 条</span><ChevronDown size={15}/></summary>
      <ol>{state.entries.map((e,i)=><li key={i}><code>{e.label}</code><span>{e.message}</span></li>)}</ol>
    </details>
    <nav className="dk-related">
      <a href={'#/lesson/'+task.lesson}><BookOpen size={16}/>Compose {task.lesson.slice(1)}</a>
      <a href="#/bridge">下载配套项目 <ArrowRight size={16}/></a>
    </nav>
    {guide&&<Guide close={()=>show(false)}/>}
  </main>
}
export default function Compose({preset:which,onComplete}:{preset?:string;onComplete?:(id:string)=>void}){
  const topic=topicIds.find(t=>t===which)??'startup'
  return <Workspace key={topic} topic={topic} onComplete={onComplete}/>
}
