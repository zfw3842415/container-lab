import { Choice } from '@/components/Choice'
import {revealPanel,usePlayback} from '../lib/playback'
import {useEffect,useRef,useState} from 'react'
import {ArrowRight,BookOpen,Check,CheckCircle2,ChevronLeft,ChevronRight,CircleHelp,Copy,Database,FileCode2,FolderOpen,HardDrive,Layers3,Monitor,PackageOpen,Pause,Play,RotateCcw,SkipBack,SkipForward} from 'lucide-react'
import {toast} from 'sonner'
import {Tabs,TabsList,TabsTrigger,TabsContent} from '../components/ui/tabs'
import {Popup} from '../components/Shared'
import {missions,labLink} from '../labs'
import {copy} from '../store'
import {change,firstBuild,passed,runBuild,simple,split,startRuntime,valueAt,type Build,type Input,type Slot} from './engine'
import './builder.css'

const tasks=['cache','order','multi','runtime','volume'].map(id=>missions.find(m=>m.track==='docker'&&m.id===id)!)
const goal:Record<string,string>={
  cache:'改动 app.py 后重新构建。让安装依赖的 RUN 步骤命中缓存，复制源码的 COPY 步骤重新执行。',
  order:'先拆分 COPY 并构建一次，再改 app.py 并重新构建，验证这次能跳过安装依赖。',
  multi:'将 /web 复制到空白的 scratch 阶段，再构建一次。最终镜像只带一个可执行文件，并用它启动。',
  runtime:'给 A 写入一次，再分别读取 A 和 B 的 /data/visits。确认同一路径在两个容器中的读数不同。',
  volume:'向 A 写入数据，然后删除并重建 A。比较共享卷里的 /data/visits 和写层里的 /tmp/writes。',
}
type Exercise={id:string;complete:()=>void}
function Help({close}:{close:()=>void}){
  return <Popup close={close} title="工作台怎样运行？" description="在当前页面内模拟。重置或离开会丢弃这道题的草稿和模拟记录。">
    <div className="dk-notes">
      <h3>镜像构建</h3>
      <p>进入示例时已构建一次。修改 Dockerfile 或任一上下文文件，重新构建后，点选任意一行查看当时的文件与配置。也可以切换到上一次结果进行比较。</p>
      <p>每一层图形代表一条构建步骤。CMD 和 EXPOSE 等配置不增加文件系统层。比较时采用父步骤、指令参数和复制内容，假设基础镜像与外部软件源固定。只记住最近 320 个不同的步骤。</p>
      <p>支持示例内的 FROM、WORKDIR、COPY、RUN、CMD、ENV 和 EXPOSE。只识别 pip 安装和 Go 编译两种 RUN 形式。路径使用简单文件名，暂不模拟变量展开、通配符、忽略文件、权限或并行构建。</p>
      <h3>容器写层</h3>
      <p>用两个容器、一个只读镜像和可选的具名卷解释数据归属。按序写入，在普通目录中模拟写时复制。重建表示删除容器再新建一个，保留卷。它与重启现有容器的结果不同。</p>
      <p>模型不会执行命令、下载镜像或判断程序能否真正运行。</p>
      <nav><a href="https://docs.docker.com/build/cache/invalidation/" target="_blank" rel="noreferrer">缓存失效</a><a href="https://docs.docker.com/build/building/multi-stage/" target="_blank" rel="noreferrer">多阶段构建</a><a href="https://docs.docker.com/engine/storage/volumes/" target="_blank" rel="noreferrer">卷生命周期</a></nav>
    </div>
  </Popup>
}

// The plates and their text labels share a baseline, including on narrow displays.
function Tower({build,cursor,seek}:{build:Build;cursor:number;seek:(index:number)=>void}){
  const items=build.steps
  const current=useRef<HTMLButtonElement>(null)
  useEffect(()=>{
    const item=current.current,list=item?.parentElement
    if(!item||!list||items.length<8)return
    if(item.offsetTop<list.scrollTop||item.offsetTop+item.offsetHeight>list.scrollTop+list.clientHeight)
      list.scrollTop=Math.max(0,item.offsetTop-list.clientHeight/2)
  },[cursor,items])
  return <div className="dk-steps" aria-label="构建步骤" role="group">
    {items.map((s,i)=><button key={i} ref={cursor===i?current:null} aria-pressed={cursor===i}
      data-hue={s.hit?'reused':s.op==='FROM'?'base':'fresh'} data-reached={cursor>=i} title={s.op+' '+s.args}
      onClick={()=>seek(i)} style={{zIndex:items.length-i}}>
      <svg viewBox="0 0 116 62" fill="none" aria-hidden="true">
        <path d="M4 24.5 59 1 112 23 58 47.5Z" fill="currentColor"/>
        <path d="M4 24.5 59 1 112 23 58 47.5Z" fill="white" opacity=".15"/>
        <path d="M4 24.5 58 47.5 112 23V36L58 61 4 37Z" fill="currentColor"/>
        <path d="M4 24.5 58 47.5V61L4 37Z" fill="#0e253c" opacity=".22"/>
        <path d="M58 47.5 112 23V36L58 61Z" fill="#0e192d" opacity=".44"/>
        <path d="M5 25 58 48 111 24 M58 48V60" stroke="#fff" strokeOpacity=".47" strokeWidth="1.5"/>
        <path d="M14 24.5 59 5 102 23 58 43Z" stroke="#fff" strokeOpacity=".54"/>
        <path d="m12 32 4 1.6m3 1.4 4 1.7m3 1.2 4 1.7m3 1.3 4 1.7" stroke="#000" strokeOpacity=".3" strokeWidth="3"/>
        <path d="m98 36 7-3.4" stroke="white" strokeLinecap="round" strokeWidth="2"/>
      </svg>
      <span className="dk-row"><small>{String(s.row).padStart(2,'0')}</small><code><b>{s.op}</b> {s.args}</code>
        <em>{s.hit?'已复用':s.op==='FROM'?'起点':build.number===1?'创建':'新建'}</em>
      </span>
    </button>)}
  </div>
}
function BuildPanel({id,complete}:Exercise){
  const [last,save]=useState(()=>firstBuild(id))
  const [prev,remember]=useState<Build>()
  const [old,toggle]=useState(false)
  const [draft,edit]=useState<Input>(last.input)
  const [file,pick]=useState('Dockerfile')
  const [cursor,move]=useState(last.steps.length-1)
  const [running,play]=useState(false)
  const [failure,setFailure]=useState<{message:string;row:number}>()
  const [detail,open]=useState('')
  const editor=useRef<HTMLTextAreaElement>(null)
  const review=useRef<HTMLElement>(null)
  const build=old&&prev?prev:last
  const tip=build.steps.length-1,current=build.steps[cursor],files=Object.keys(draft.files)
  const dirty=last.input.source!==draft.source||files.some(f=>draft.files[f]!==last.input.files[f])
  const input=file==='Dockerfile'?draft.source:draft.files[file]
  const source=id==='multi'?'main.go':'app.py'
  const hits=build.steps.filter(s=>s.hit).length
  const line=usePlayback({frame:current,playing:running,atEnd:cursor>=tip,duration:1450,
    advance:()=>move(cursor+1),pause:()=>play(false)})
  function seek(i:number){
    play(false);move(i);open('')
  }
  function update(which:string,content:string){
    play(false)
    setFailure(undefined)
    edit(which==='Dockerfile'?{...draft,source:content}:{...draft,files:{...draft.files,[which]:content}})
  }
  function rebuild(){
    const r=runBuild(draft,last)
    if(!r.ok){
      play(false);pick('Dockerfile');setFailure(r)
      requestAnimationFrame(()=>{
        const el=editor.current
        if(!el)return
        const lines=el.value.split('\n'),start=lines.slice(0,r.row-1).reduce((x,l)=>x+l.length+1,0)
        el.focus({preventScroll:true});el.setSelectionRange(start,start+(lines[r.row-1]?.length||0))
        el.scrollTop=Math.max(0,(r.row-3)*24)
      })
      return
    }
    const next=r.build
    save(next);remember(last);toggle(false);setFailure(undefined)
    const pivot=next.steps.findIndex(s=>!s.hit)
    seek(pivot===-1?next.steps.length-1:pivot)
    revealPanel(review.current)
    if(passed(id,next,last))complete()
    else toast.success('第 '+next.number+' 次构建完成，复用 '+next.steps.filter(s=>s.hit).length+' 步')
  }
  function changeFile(name:string){
    pick(name)
    const v=draft.files[name],number=last.number+1
    const version=v.match(/Dockyard v(\d+)/)
    const changed=name==='requirements.txt'?(v.includes('redis==')?v.split('\n').filter(x=>!x.startsWith('redis==')).join('\n'):v+'\nredis==5.2.1'):
      version?v.replace(version[0],'Dockyard v'+(Number(version[1])+1)):v+'\n'+(name==='main.go'?'//':'#')+' edit '+number
    update(name,changed.slice(0,4000))
  }
  return <div className="dk-panels">
    <section className="dk-input dk-card">
      <h2><FileCode2 size={18}/> 构建目录 <span>{dirty?'待构建':'与当前构建一致'}</span></h2>
      <Tabs value={file} onValueChange={pick} className="dk-tabs">
        <TabsList aria-label="编辑文件">{['Dockerfile',...files].map(f=>
          <TabsTrigger key={f} value={f}>{f}</TabsTrigger>)}</TabsList>
        <TabsContent key={file} value={file} className="dk-source" tabIndex={-1}>
          <div><span>{file}</span><button onClick={()=>copy(input)} aria-label="复制当前文件"><Copy size={15}/></button></div>
          <textarea ref={editor} aria-label={'编辑 '+file} key={file} spellCheck={false} autoComplete="off" autoCapitalize="off"
            value={input} maxLength={file==='Dockerfile'?6000:4000}
            onChange={e=>update(file,e.currentTarget.value)} onKeyDown={e=>{if((e.metaKey||e.ctrlKey)&&e.key==='Enter'){e.preventDefault();rebuild()}}}/>
        </TabsContent>
      </Tabs>
      {failure&&<p role="alert" className="dk-error">第 {failure.row} 行 · {failure.message}</p>}
      <div className="dk-actions">
        {id==='order'&&<button onClick={()=>{pick('Dockerfile');update('Dockerfile',simple)}}>拆分 COPY</button>}
        {id==='multi'&&<button onClick={()=>{pick('Dockerfile');update('Dockerfile',split)}}>添加最终阶段</button>}
        <button onClick={()=>changeFile(source)}>修改 {source}</button>
        {id==='cache'&&<button onClick={()=>changeFile('requirements.txt')}>改变依赖</button>}
      </div>
      <div className="dk-submit">
        <button className="dk-btn" disabled={!dirty&&!failure} onClick={()=>{edit(last.input);setFailure(undefined)}}>撤销编辑</button>
        <button className="dk-btn dk-build" onClick={rebuild}><Layers3 size={15}/>重新构建</button>
      </div>
    </section>
    <section className="dk-card dk-review" ref={review} tabIndex={-1} aria-label="构建历史">
      <h2><Layers3 size={18}/> 构建历史 <span>复用 {hits} / {build.steps.length} 步</span></h2>
      <div className="dk-history">
        <div className="dk-pick">{prev&&<button aria-pressed={old} onClick={()=>{toggle(true);seek(prev.steps.length-1)}}>第 {prev.number} 次</button>}
          <button aria-pressed={!old} onClick={()=>{toggle(false);seek(last.steps.length-1)}}>第 {last.number} 次</button>
        </div>
        <div className="dk-transport">
          <button title="上一步" aria-label="上一步" disabled={cursor===0} onClick={()=>seek(cursor-1)}><SkipBack size={15}/></button>
          <button className="step-clock" title={running?'暂停':'回放构建'} aria-label={running?'暂停':'回放构建'} disabled={tip===0} onClick={()=>{if(cursor===tip)move(0);play(v=>!v);open('')}}>
            {running?<Pause size={15} fill="currentColor"/>:<Play size={15} fill="currentColor"/>}
            <span className="step-time" aria-hidden ref={line}/>
          </button>
          <button title="下一步" aria-label="下一步" disabled={cursor===tip} onClick={()=>seek(cursor+1)}><SkipForward size={15}/></button>
        </div>
      </div>
      <Tower build={build} cursor={cursor} seek={seek}/>
      <div className="dk-inspect" aria-live="polite">
        <h3>阶段 {current.name} <span>·</span> 第 {current.row} 行</h3>
        <code key={cursor}>{current.op} {current.args}</code>
        <p><strong>{current.reason}</strong>{current.description}</p>
      </div>
    </section>
    <section className="dk-fs dk-card">
      <h2><FolderOpen size={18}/> 所选步骤的镜像内容 <span>第 {build.number} 次 · 第 {current.row} 行</span></h2>
      <div className="dk-files">
        <dl>{[['基础镜像',current.base],['工作目录',current.dir],['本阶段 CMD',current.cmd||'尚未指定']].map(([key,value])=>
          <div key={key}><dt>{key}</dt><dd>{value}</dd></div>)}</dl>
        <div className="dk-tree">
          {!current.snapshot.length&&<p>这个阶段尚未添加文件。</p>}
          {current.snapshot.map(f=><div key={f.path}>
            <button aria-expanded={detail===f.path} onClick={()=>{play(false);open(detail===f.path?'':f.path)}}>
              <ChevronRight size={15}/><code>{f.path}</code><small>{current.outputs.includes(f.path)?'本步写入':f.kind==='binary'?'产物':'保留'}</small>
            </button>
            {detail===f.path&&<pre>{f.kind==='binary'?'Go 可执行文件（模拟）':f.content||'空文件'}</pre>}
          </div>)}
        </div>
      </div>
    </section>
  </div>
}

function Storage({id,complete}:Exercise){
  const [state,set]=useState(()=>startRuntime(id==='volume'))
  const [event,record]=useState({slot:'A',times:0})
  function act(slot:Slot,op:Parameters<typeof change>[2]){
    const next=change(state,slot,op)
    set(next);record({slot,times:event.times+1})
    if(next.solved&&!state.solved)complete()
  }
  return <section className="dk-storage dk-card">
    <h2><HardDrive size={19}/>{state.mounted?'两个实例，共用一个卷':'同一镜像，两份写层'}<span>{state.mounted?'volume':'copy-on-write'}</span></h2>
    <div className="dk-instances">
      {(['A','B'] as const).map(slot=><article key={slot} data-active={event.slot===slot&&event.times>0}>
        <header><PackageOpen size={19}/>容器 {slot}<span>实例 {slot}-{state.cycles[slot]}</span></header>
        <div className="dk-meter">
          <span>/data/visits <small>{state.mounted?'具名卷':state.local[slot]===null?'只读镜像':'写层'}</small><b key={valueAt(state,slot)}>{valueAt(state,slot)}</b></span>
          <span>/tmp/writes <small>写层</small><b key={state.temp[slot]}>{state.temp[slot]}</b></span>
        </div>
        <div className="dk-actions">
          <button onClick={()=>act(slot,'write')}>写入 {slot}</button>
          <button onClick={()=>act(slot,'read')}>读取 {slot}{state.readings.includes(slot)&&<Check size={14}/>}</button>
          <button onClick={()=>act(slot,'recreate')}>重建 {slot}</button>
        </div>
      </article>)}
      <div className="dk-medium"><Layers3 size={20}/><span>只读镜像</span><code>/data/visits = 0</code>
        {state.mounted&&<div><Database size={17}/>visits <em>{state.volume}</em></div>}</div>
    </div>
    <div className="dk-inspect" role="status"><h3>第 {event.times} 次操作</h3><p>{state.message}</p></div>
    <p className="dk-limit">每次写入都会更新 /data/visits 和 /tmp/writes。前者{state.mounted?'在具名卷中，两个容器都能读写':'最初位于镜像中，改动只会出现在当前容器的写层'}，后者始终由各自的写层记录。重建包含删除旧容器。</p>
  </section>
}

export default function Builder({preset,onComplete}:{preset?:string;onComplete?:(id:string)=>void}){
  const [help,show]=useState(false),[seed,reset]=useState(0),[done,mark]=useState(false)
  const idx=Math.max(0,tasks.findIndex(m=>m.id===preset)),task=tasks[idx],next=tasks[idx+1]
  const Panel=idx<3?BuildPanel:Storage
  function complete(){
    if(!done){mark(true);onComplete?.(task.id);toast.success('完成练习 · '+task.label)}
  }
  return <main className="dk-root">
    <header className="dk-heading">
      <a href="#/labs"><ChevronLeft size={16}/>实验室</a><h1>Docker 工作台</h1>
      <span><Monitor size={15}/> Engine 29.10.2 · 本地模拟</span><button className="dk-btn" onClick={()=>show(true)}><CircleHelp size={16}/>模型说明</button>
    </header>
    <div className="dk-task">
      <div>
        <label>
          <Choice label="选择练习示例" value={task.id}
            options={tasks.map((item, index) => ({
              value: item.id,
              label: '示例 '+(index+1)+' · '+item.label,
            }))}
            onChange={id => { location.hash = '#/workbench/docker/'+id }}/>
        </label>
        <button className="dk-btn" title="重置示例" aria-label="重置示例" onClick={()=>{reset(seed+1);mark(false)}}><RotateCcw size={15}/></button>
      </div>
      <p role="status">{done&&<span><CheckCircle2 size={16}/>已完成</span>}{goal[task.id]}</p>
      {done&&<a className="dk-btn" href={next?labLink(next):'#/labs'}>{next?'下一题':'实验室'}<ArrowRight size={15}/></a>}
    </div>
    <Panel key={task.id+seed} id={task.id} complete={complete}/>
    <nav className="dk-related"><a href={'#/lesson/'+task.lesson}><BookOpen size={16}/>相关课程 · {task.lesson.slice(1)}</a>
      <a href="#/bridge">应用发布实战 <ArrowRight size={15}/></a></nav>
    {help&&<Help close={()=>show(false)}/>}
  </main>
}
