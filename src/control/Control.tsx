import { Choice } from '@/components/Choice'
import {revealPanel,usePlayback} from '../lib/playback'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight, BookOpen, CheckCircle2, ChevronLeft, CircleHelp, ExternalLink, History,
  Monitor, Pause, Play, RotateCcw, SkipBack, SkipForward, X,
} from 'lucide-react'
import Editor from './Editor'
import Topology from './Topology'
import { advance, requiresRebuild } from './engine'
import { editDraft, parseManifest, type DraftEdit } from './manifest'
import { createSession, current, exampleFor, examples, rolloutImage, transition, type Action, type Session } from './workbench'
import './control.css'
import './editor.css'
import './topology.css'

const docLinks = [
  ['v1.38 API 参考', 'reference/generated/kubernetes-api/v1.38/'],
  ['Deployment 滚动更新', 'concepts/workloads/controllers/deployment/'],
  ['CPU 请求', 'concepts/configuration/manage-resources-containers/'],
  ['调度器', 'concepts/scheduling-eviction/kube-scheduler/'],
  ['Pod 就绪条件', 'concepts/workloads/pods/pod-lifecycle/'],
  ['容器探针', 'concepts/workloads/pods/probes/'],
  ['Service 与端口', 'concepts/services-networking/service/'],
  ['EndpointSlice 条件', 'concepts/services-networking/endpoint-slices/'],
  ['特性状态', 'reference/command-line-tools-reference/feature-gates/'],
]

function Guide() {
  const dialog = useRef<HTMLDialogElement>(null)
  return <>
    <button className="ctrl-btn ctrl-guide" onClick={() => dialog.current?.showModal()} aria-haspopup="dialog">
      <CircleHelp size={16} />模型说明
    </button>
    <dialog ref={dialog} className="ctrl-dialog" aria-labelledby="ctrl-guide-title">
      <header>
        <h2 id="ctrl-guide-title">如何使用工作台</h2>
        <button className="ctrl-btn ctrl-icon" aria-label="关闭模型说明" onClick={() => dialog.current?.close()}><X size={18} /></button>
      </header>
      <div>
        <p>在清单中编辑 YAML，或使用上方控件调整草稿。点击“应用 YAML”让配置生效。用“单步”观察每次变化，也可以自动运行至稳定或受阻。</p>
        <h3>Kubernetes v1.38.0 · 稳定 API</h3>
        <p>清单使用 apps/v1 的 Deployment 和 v1 的 Service。控制器根据 Service 的选择器维护 discovery.k8s.io/v1 的 EndpointSlice。排查后端时优先查看 EndpointSlice，旧版 Endpoints API 已弃用。</p>
        <h3>如何对照真实集群</h3>
        <ul>
          <li><strong>调度。</strong>每个节点可分配 1000m CPU。条形图统计请求量，缺省按 0 处理。真实调度器会过滤节点、综合评分再绑定。练习只看 CPU，优先选择剩余量大的节点，同分时依次比较 Pod 数和节点名，便于重放。</li>
          <li><strong>就绪。</strong>Running 表示运行阶段，Ready 是独立条件。此处用一次操作代表 TCP 就绪探针达到成功或失败阈值。探针检查 Pod IP 对应的端口。失败会停止常规新流量，不会直接重启容器。未配置探针时，模型假设容器运行后立即就绪。</li>
          <li><strong>流量。</strong>“可用”显示就绪且目标端口可解析的端点数与记录总数。这里按顺序轮流转发，实际分配取决于代理实现和流量策略。练习假设进程监听 containerPort，真实监听由应用决定。未声明时假设数字端口可达。</li>
          <li><strong>更新。</strong>模板变化会触发滚动更新。默认 maxSurge 按副本数的 25% 向上取整，maxUnavailable 按 25% 向下取整。练习立即删除旧 Pod。真实集群中，终止期间仍可能占用资源，EndpointSlice 也会记录 terminating 与 serving 状态。</li>
        </ul>
        <h3>本地模拟范围</h3>
        <ul>
          <li>仅支持同一命名空间内的一个 Deployment 和一个 ClusterIP Service、0–12 个副本、单容器、一个 TCP 服务端口和等值选择器。未模拟额外就绪条件、publishNotReadyAddresses、内存、亲和性或抢占。这里的字段限制仅适用于工作台。</li>
          <li>一步可合并多次控制器操作。工作台不连接集群、不拉取镜像、不执行命令。离开后草稿和快照会清除，完成标记单独保留。</li>
          <li>“重启”从空集群重放已应用清单。“回退”撤销上一次模拟操作，最多保留 128 个快照。“重置示例”恢复该题的初始清单与进度。</li>
        </ul>
        <h3><BookOpen size={16} /> Kubernetes 官方文档</h3>
        <nav aria-label="参考文档">
          {docLinks.map(([name, path]) =>
            <a key={path} href={'https://kubernetes.io/docs/' + path} target="_blank" rel="noopener noreferrer">{name}<ExternalLink size={13} /></a>,
          )}
        </nav>
      </div>
    </dialog>
  </>
}

function Journal({ session, onJump }: { session: Session; onJump: (index: number) => void }) {
  const [expanded, setExpanded] = useState(false)
  const { cluster } = current(session)
  const { event } = cluster
  return <div className="ctrl-journal">
    <div className="ctrl-event">
      <div role="status" aria-live="polite" aria-atomic="true">
        <div className="ctrl-event-heading" data-warn={event.warn}>
          <span>{event.actor}</span><strong>{event.title}</strong>
        </div>
        <p>{event.detail}</p>
      </div>
      <button className="ctrl-btn" aria-expanded={expanded} aria-controls="ctrl-history" onClick={() => setExpanded(open => !open)}>
        <History size={15} />记录
      </button>
    </div>
    <ol hidden={!expanded} id="ctrl-history" className="ctrl-history" aria-label="历史快照，点击回退到对应步骤">
      {expanded && session.history.map(({ cluster: snap }, index) =>
        <li key={index}>
          <button disabled={index === session.history.length - 1} onClick={() => onJump(index)}
            title={index === session.history.length - 1 ? '当前快照' : '回到这个快照，清除其后的步骤'}>
            <span>#{snap.step}</span><span>{snap.event.actor}</span><span>{snap.event.title}</span>
          </button>
        </li>,
      ).reverse()}
    </ol>
  </div>
}

type Saved = { session: Session; draft: string | null }
type View = 'editor' | 'scene'
type Props = { preset?: string; onComplete?: (preset: string) => void }

export default function Control({ preset, onComplete }: Props = {}) {
  const [session, setSession] = useState(() => createSession(preset))
  const [draft, setDraft] = useState<string | null>(null)
  const [running, setRunning] = useState(false)
  const scene=useRef<HTMLElement>(null)
  const [view, setView] = useState<View>('scene')
  const [selected, setSelected] = useState<number | null>(null)
  const [focusLine, setFocusLine] = useState<{ line: number }>()
  const saved = useRef(new Map<string, Saved>())
  const credited = useRef(new Set<string>())
  const snapshot = current(session)
  const state = snapshot.cluster
  const source = draft ?? snapshot.source
  const dirty = source !== snapshot.source
  const parsed = useMemo(() => parseManifest(source), [source])
  const rebuild = parsed.ok && requiresRebuild(state.manifest, parsed.value)
  const movable = advance(state) !== state
  const playing = running && movable
  const index = examples.findIndex(ex => ex.id === session.example.id)
  const finalExample = index === examples.length - 1
  const complete = snapshot.completed
  const example = session.example

  useEffect(() => {
    if (complete && onComplete && !credited.current.has(example.id)) {
      credited.current.add(example.id)
      onComplete(example.id)
    }
  }, [complete, example.id, onComplete])

  const line=usePlayback({frame:session,playing:running,atEnd:!movable,duration:1350,
    advance:()=>setSession(prev=>transition(prev,{type:'step'})),pause:()=>setRunning(false)})

  function perform(action: Action) {
    setRunning(false)
    if (action.type === 'apply') {
      setDraft(null)
      setView('scene')
      revealPanel(scene.current)
    }
    if (action.type !== 'step' && action.type !== 'readiness') setSelected(null)
    setSession(prev => transition(prev, action))
  }

  function loadExample(id: string, reset = false) {
    if (reset) saved.current.delete(id)
    else saved.current.set(session.example.id, { session, draft })
    const data = reset ? undefined : saved.current.get(id)
    setSession(data?.session ?? createSession(id))
    setDraft(data?.draft ?? null)
    setView('scene')
    setFocusLine(undefined)
    setSelected(null)
    setRunning(false)
  }

  // Route both the picker and the browser's Back/Forward through the same
  // session cache. Draft YAML stays local and never enters a shareable link.
  useLayoutEffect(() => {
    const id = exampleFor(preset).id
    if (id !== example.id) loadExample(id)
  }, [preset, example.id])

  function chooseExample(id: string) {
    setRunning(false)
    location.hash = '#/workbench/kube/' + id
  }

  function edit(change: DraftEdit) {
    if (!parsed.ok) return
    const text = editDraft(parsed, change)
    const updated = parseManifest(text)
    setDraft(text)
    setRunning(false)
    setView('editor')
    setFocusLine({ line: updated.ok ? updated.lines[change.field] : updated.line })
  }

  return <main className="ctrl-root">
    <div className="ctrl-title">
      <a href="#/labs" aria-label="返回实验室"><ChevronLeft size={16} />实验室</a>
      <h1>Kubernetes 工作台</h1>
      <span className="ctrl-local"><Monitor size={14} />v1.38.0 · 本地模拟</span>
      <Guide />
    </div>
    <div className="ctrl-task">
      <div className="ctrl-task-label">
        <span className="ctrl-select">
          <Choice label="选择练习示例" value={example.id}
            options={examples.map((item, index) => ({
              value: item.id,
              label: '示例 '+(index+1)+' · '+item.name,
            }))}
            onChange={chooseExample}/>
        </span>
        <button className="ctrl-btn ctrl-icon" aria-label="重置示例" title="恢复示例初始清单和进度"
          onClick={() => loadExample(example.id, true)}><RotateCcw size={15} /></button>
      </div>
      <div className="ctrl-task-text" role="status">
        {complete && <span><CheckCircle2 size={16} />已完成</span>}
        <p>{example.task}</p>
      </div>
      {complete && !finalExample && <button className="ctrl-btn ctrl-link" onClick={() => chooseExample(examples[index + 1].id)}>
        下一题<ArrowRight size={15} />
      </button>}
      {!complete && example.id === 'rollout' && parsed.ok && parsed.value.template.image !== rolloutImage &&
        <button className="ctrl-btn ctrl-link" onClick={() => edit({ field: 'image', value: rolloutImage })}>修改镜像<ArrowRight size={15} /></button>}
    </div>
    <div className="ctrl-switch" role="group" aria-label="工作区">
      <button aria-pressed={view === 'scene'} onClick={() => setView('scene')}>集群视图</button>
      <button aria-pressed={view === 'editor'} onClick={() => {setRunning(false);setView('editor')}}>YAML 清单{dirty && ' · 待应用'}</button>
    </div>
    <div className="ctrl-shell" data-view={view}>
      <Editor key={example.id} source={source} result={parsed} dirty={dirty} rebuild={rebuild} focusLine={focusLine}
        onChange={text => {
          setDraft(text === snapshot.source ? null : text)
          setRunning(false)
        }}
        onEdit={edit}
        onApply={() => { if (parsed.ok) perform({ type: 'apply', parsed }) }}
        onRestore={() => setDraft(null)} />
      <section className="ctrl-playground" aria-label="模拟集群" ref={scene} tabIndex={-1}>
        <div className="ctrl-toolbar">
          <h2>集群视图 <small>第 {state.step} 步</small></h2>
          <div className="ctrl-buttons">
            <button className="ctrl-btn" onClick={() => perform({ type: 'back' })} disabled={session.history.length <= 1}>
              <SkipBack size={14} />回退
            </button>
            <button className="ctrl-btn ctrl-outline" onClick={() => perform({ type: 'step' })} disabled={!movable}>
              <SkipForward size={14} />单步
            </button>
            <button className="ctrl-btn ctrl-run step-clock" onClick={() => setRunning(!playing)} disabled={!movable}
              title={movable ? '自动运行，直到稳定或受阻' : '没有可继续的操作。可修改清单、模拟故障或重启。'}>
              {playing ? <Pause size={14} /> : <Play size={14} />}{playing ? '暂停' : '自动运行'}
              <span className="step-time" aria-hidden ref={line}/>
            </button>
            <button className="ctrl-btn" title="从空集群重放已应用的清单" onClick={() => perform({ type: 'restart' })}>
              <RotateCcw size={14} />重启
            </button>
          </div>
        </div>
        <Topology state={state} selected={selected} onSelect={setSelected} onAction={perform} onEdit={edit} canEdit={parsed.ok && !dirty} />
        <Journal key={example.id} session={session} onJump={i => {
          setRunning(false)
          setSelected(null)
          setSession({ ...session, history: session.history.slice(0, i + 1) })
        }} />
      </section>
    </div>
  </main>
}
