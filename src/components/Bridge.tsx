import { Choice } from '@/components/Choice'
import {useReducer,useState} from 'react'
import {ArrowDownToLine,ArrowRight,CheckCircle2,ChevronLeft,ChevronRight,ExternalLink,Minus,Plus,RefreshCw,RotateCcw,Send} from 'lucide-react'
import {files,zip} from 'virtual:counter-example'
import {start,transition,type Counter,type Delivery} from '../counter'
import {lessonLink,repository} from '../catalog'
import {Code,PageTitle} from './Shared'
import '../styles/bridge.css'

const stops=[
  {title:'把进程装进镜像',file:'Dockerfile',lang:'Dockerfile',blurb:'镜像要带上 Python、依赖以及 app.py。先放依赖清单，再复制变化频繁的代码。容器启动时，Gunicorn 在 8080 端口接收连接。它只开一个工作进程，方便辨别哪部分状态能共享。',test:'先读 COPY 的顺序。如果只改 app.py，哪些步骤还可以复用？',link:'d4.4',work:'docker/cache',cta:'对照两次构建'},
  {title:'决定数据存在哪里',file:'app.py',lang:'Python',blurb:'在一个进程内，锁可以让线程依次修改 visits，却无法让另一台机器看到它。共享模式把加一交给 Redis 的 INCR。请求若在返回前断开，客户端并不知道操作是否已经提交。这里没有自动重试。',test:'查找 store.incr 和 /readyz。两个请求都会访问 Redis，只有访问首页才计数。',link:'d7.2'},
  {title:'在本机连起两个服务',file:'compose.yaml',lang:'YAML',blurb:'在 Compose 项目内，应用用服务名 redis 和内部端口 6379 找到缓存。只把应用端口发布给本机回环地址。应用中的 localhost 指向它自己的网络环境，无法借此找到另一个服务。',test:'在下载目录执行 docker compose up --build，再访问 http://127.0.0.1:8080/。本地示例只运行一个应用实例。',link:'c1.3',work:'compose/startup',cta:'跟踪启动顺序'},
  {title:'把镜像交到节点上',file:'k8s.yaml',lang:'YAML',blurb:'让练习集群能够取得 counter-lab:1.0，再提交清单。控制器创建 Pod，调度器选择节点。节点上的 kubelet 通过 CRI 请求运行时拉取镜像、准备 Pod 沙箱并启动应用。',test:'搜索 replicas 和 imagePullPolicy。对照项目说明，确认每个可能运行副本的节点都能取得镜像。',link:'d7.6',work:'kube/deploy',cta:'部署一个应用'},
  {title:'让流量找到健康的副本',file:'k8s.yaml',lang:'YAML',blurb:'counter 的 Service 通过标签关联后端。就绪探针检查 /readyz，存活探针访问 /healthz。Redis 暂时无法访问时，把实例移出可用端点就够了，反复重启应用无助于修复 Redis。',test:'切到共享模式并模拟 Redis 断连。对比第一次 503 与随后没有可用端点的现象。',link:'k7.6',work:'kube/selector',cta:'排查服务断流'},
]
function LinkLine({d,lit,dim=false,id=0,fail=false,delay=0,duration=380}:{d:string;lit:boolean;dim?:boolean;id?:number;fail?:boolean;delay?:number;duration?:number}){
  return <g className="br-link" data-lit={lit} data-dim={dim} data-fail={fail}>
    <path d={d}/>{lit&&<path key={id} d={d} pathLength="100" className="br-packet"
      style={{animationDelay:delay+'ms',animationDuration:duration+'ms'}}/>}
  </g>
}
function Cluster({state,small=false}:{state:Counter;small?:boolean}){
  const width=small?342:640,center=width/2,service=center+64,offset=width/state.pods.length
  const shared=state.mode==='redis',f=state.flow,serial=f?.id
  const selected=state.pods.findIndex(p=>p.name===f?.instance)
  return <svg className={'br-network'+(small?' compact':' wide')} viewBox={'0 0 '+width+' 284'} fill="none" aria-hidden="true">
    <LinkLine d={'M'+(center-20)+' 32H'+(center+21)} lit={!!f} id={serial} fail={f?.status===0} duration={180}/>
    {state.pods.map((p,i)=>{
      const x=(i+.5)*offset,active=i===selected
      return <g key={p.name}>
        <LinkLine d={'M'+service+' 49V61Q'+service+' 76 '+(service+Math.sign(x-service)*Math.min(15,Math.abs(x-service)))+' 76H'+x+'V113'} dim={!p.ready&&!active} lit={active} id={serial} delay={175}/>
        {shared&&<LinkLine d={'M'+x+' 173V201Q'+x+' 213 '+(x+Math.sign(center-x)*Math.min(14,Math.abs(x-center)))+' 213H'+center+'V238'} lit={active} id={serial} fail={active&&!state.connected} dim={!p.ready&&!active} delay={545}/>}
      </g>
    })}
    <g transform={'translate('+(center-105)+',14)'}>
      <rect width="85" height="36" rx="11" fill="#313740" stroke="#596571"/>
      <text x="42.5" y="22">GET /</text>
    </g>
    <g transform={'translate('+(service-47)+',14)'}>
      <rect width="94" height="36" rx="11" fill="#143763" stroke="#518dd6"/>
      <text x="47" y="22">Service</text>
    </g>
    {state.pods.map((p,i)=>{
      const x=(i+.5)*offset,active=i===selected
      return <g transform={'translate('+x+' 128)'} key={p.name} className="br-pod" opacity={p.ready||active?1:.55}>
        <g className="br-object">
          {active&&<ellipse cx="0" cy="-1" rx="39" ry="35" fill="#ff8b371e" stroke="#ffae72" strokeOpacity=".44"/>}
          <path d="m-26-10 27-12 25 11-27 12z" fill={active?'#ffc098':'#c5dbeb'}/>
          <path d="m-26-10 25 11v25l-25-11z" fill={active?'#fa792d':'#6f8cac'}/>
          <path d="M-1 1 26-11V14L-1 26Z" fill={active?'#ae4212':'#3e5473'}/>
          <path d="M-21-4v16m5-14v16m5-14v16m5-14v16M5 3v16m5-18v16M15-1v16m5-18v16" stroke="#122037" strokeOpacity=".55" strokeWidth="2.2"/>
          <path d="M-25-10-1 1l26-12M-1 1v25" stroke="white" strokeOpacity=".58" strokeWidth="1.5"/>
          <circle cx="25" cy="-14" r="5.7" stroke="#141921" strokeWidth="2" fill={p.ready?'#64dda2':'#fd9a69'}/>
        </g>
        <rect x="-36" y="31" width="72" height="24" rx="8" fill="#1a202a"/>
        <text x="0" y="47">{p.name}</text>
        {!shared&&<text x="0" y="77" className="br-big">{p.visits}</text>}
      </g>
    })}
    {shared?<g transform={'translate('+(center-94)+' 233)'}>
      <rect width="188" height="39" rx="12" fill={state.connected?'#202e2a':'#392628'} stroke={state.connected?'#46846b':'#da704f'}/>
      <text x="94" y="24">{state.connected?'Redis · '+state.redis:'Redis · 连接中断'}</text>
    </g>:<text className="br-caption" x={center} y="260">每个进程各自计数</text>}
  </svg>
}
const response=(r:Delivery)=>!r.status?'无可用端点':r.status===503?'503 · Redis 不可用':'200 · count = '+r.count
function Walkthrough(){
  const [s,send]=useReducer(transition,undefined,()=>start())
  const n=s.pods.length,shared=s.mode==='redis',ready=s.pods.filter(p=>p.ready).length
  return <section className="br-demo">
    <div className="br-nav">
      <div className="mini-pick">{(['local','redis'] as const).map(mode=><button key={mode} aria-pressed={s.mode===mode} onClick={()=>send({kind:'mode',mode})}>{mode==='local'?'进程内计数':'共享 Redis'}</button>)}</div>
      <button className="br-reset" onClick={()=>send({kind:'reset'})}><RotateCcw size={15}/>重置</button>
    </div>
    <div className="br-grid">
      <div className="br-screen">
        <header><span>counter <b>/</b> 8080</span><small>{ready} / {n} 就绪</small></header>
        <Cluster state={s}/><Cluster small state={s}/>
        <div className="br-result" aria-live="polite" aria-atomic="true">
          {s.flow?<span key={s.flow.id} data-error={s.flow.status!==200}>
            <b>#{s.flow.id} {s.flow.instance||'Service'}</b>{response(s.flow)}
          </span>:<small>{!ready?'当前没有可用端点':!s.connected?'Redis 已断连，试着发送一次请求':'等待第 '+((s.history[0]?.id??0)+1)+' 次请求'}</small>}
        </div>
        <div className="br-send">
          <button onClick={()=>send({kind:'request'})}><Send size={16}/>发送请求</button>
          <div><button aria-label="减少副本" disabled={n<=1||!s.connected} onClick={()=>send({kind:'scale',n:n-1})}><Minus size={16}/></button><span>{n} 个副本</span><button aria-label="增加副本" disabled={n>=4||!s.connected} onClick={()=>send({kind:'scale',n:n+1})}><Plus size={16}/></button></div>
        </div>
      </div>
      <div className="br-log">
        <header><h2>请求记录</h2><small>最近 8 次</small></header>
        <ol>{s.history.map(r=><li key={r.id} data-error={r.status!==200}><span>#{r.id}</span><b>{r.instance||'—'}</b><span>{r.mode}</span><em>{response(r)}</em></li>)}</ol>
        {!s.history.length&&<p className="br-placeholder">发送第一条请求后，在这里对比实例名和返回值。</p>}
        <div role="status" className="br-detail">{s.message}</div>
      </div>
    </div>
    <div className="br-admin">
      <div><h3>改变后端状态</h3>{shared&&<button className="link" onClick={()=>send({kind:'connection'})}>{s.connected?'模拟 Redis 断连':'恢复 Redis 连接'}</button>}</div>
      {s.pods.map((p,i)=><div key={p.name}><strong><i data-ok={p.ready}/>{p.name}</strong>
        <button disabled={!s.connected} aria-label={p.name+(p.ready?' 设为未就绪':' 恢复就绪')} onClick={()=>send({kind:'ready',index:i})}>{p.ready?'设为未就绪':'恢复就绪'}</button>
        <button disabled={!s.connected} aria-label={'重建 '+p.name} onClick={()=>send({kind:'replace',index:i})}><RefreshCw size={13}/>重建</button>
      </div>)}
    </div>
    <details><summary>怎么理解这个模型？</summary>
      <p>这里每次建立新连接，按固定顺序从就绪端点中选一个。真实集群的转发策略和连接复用都可能改变顺序。扩缩容、应用重建与端点更新立即结束。断连时特意保留一次旧端点，展示应用返回 503 与根本没有后端的区别。真实探针有周期和失败阈值。</p>
      <p>切换模式会滚动替换应用，这里直接展示替换结果。网络断连保留 Redis 进程内的数据，重置会清空整个模型。可下载样例未配置 Redis 持久化，重新创建 Redis 会丢失计数。若用 kubectl port-forward 访问 Service，转发会选定后端，不适合验证跨副本分流。</p>
    </details>
  </section>
}
export default function Bridge(){
  const [step,choose]=useState(0),stop=stops[step]
  const [file,pick]=useState(stop.file)
  function change(n:number){choose(n);pick(stops[n].file)}
  const languages:Record<string,string>={'app.py':'Python','Dockerfile':'Dockerfile','k8s.yaml':'YAML','compose.yaml':'YAML','requirements.txt':'text','README.md':'Markdown'}
  return <main className="wrap pad-page bridge-page">
    <PageTitle over="Docker × Compose × Kubernetes" title="一个应用，怎样走到集群里？">一台机器上的访问计数器表现正常。扩成两个副本后，为什么连续两次访问都可能得到 1？试着发送三次请求，再切到共享 Redis 对照一次。</PageTitle>
    <Walkthrough/>
    <section className="br-steps">
      <div className="kicker">从进程到服务</div>
      <header>
        <h2>沿着代码走一遍</h2>
        <a className="pill" href={zip} download="dockyard-counter.zip"><ArrowDownToLine size={17}/>下载示例项目</a>
      </header>
      <p>共 6 个文件，包含源码、镜像配方、Compose 配置、Kubernetes 清单和运行说明。请在本机或隔离的练习集群中使用。</p>
      <div className="br-notebook">
        <div className="br-index">
          <nav aria-label="发布步骤">{stops.map((t,i)=><button key={t.title} aria-pressed={i===step} onClick={()=>change(i)}>
            {i<step?<CheckCircle2 size={18}/>:<span>0{i+1}</span>}{t.title}<ChevronRight size={16}/>
          </button>)}</nav>
          <div key={step} className="br-text">
            <h3>{stop.title}</h3><p>{stop.blurb}</p>
            <p>{stop.test}</p>
            <a href={lessonLink(stop.link)} className="link">回到{stop.link.startsWith('d')?' Docker':stop.link.startsWith('c')?' Compose':' Kubernetes'} {stop.link.slice(1)} <ArrowRight size={14}/></a>
            {stop.work&&<a className="link" href={'#/workbench/'+stop.work}>{stop.cta} <ArrowRight size={14}/></a>}
          </div>
        </div>
        <div className="br-file">
          <div><label>查看项目文件<Choice label="查看项目文件" value={file} options={Object.keys(files)} onChange={pick}/></label></div>
          <Code key={file} label={file} lang={languages[file]} code={files[file].trimEnd()}/>
          <nav>
            <button disabled={step===0} onClick={()=>change(step-1)}><ChevronLeft size={15}/>上一步</button>
            <a href={repository+'/tree/main/examples/counter'} rel="noreferrer" target="_blank">GitHub <ExternalLink size={14}/></a>
            <button disabled={step===stops.length-1} onClick={()=>change(step+1)}>下一步<ChevronRight size={15}/></button>
          </nav>
        </div>
      </div>
    </section>
  </main>
}
