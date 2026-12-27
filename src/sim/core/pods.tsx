import { useReducer, useState } from 'react'
import { Box, ArrowLeftRight, File, Unplug, TriangleAlert } from 'lucide-react'
import { Lab, Pick, Slide, Actions, Act, Cells, Track, Key, Row, indices } from './shared'
import { effectiveCpu, gracePlan, probes, initialReconcile, reconcile, policies, beginRoll, limits, rollAction } from './models'

export function PodSharing() {
  const [pod,setPod] = useState(0)
  const [test,setTest] = useState(0)
  const [volume,setVolume] = useState(0)
  const [before,setBefore] = useState(1)
  const [override,setOverride] = useState(0)
  const workload = effectiveCpu(600, 1000, 250, !!before, override ? 1500 : undefined)
  const mode = <Pick label="尝试动作" list={['回环访问','读文件','同端口','算 CPU']} value={test} set={setTest}/>
  if (test === 3) return <Lab task="把 Pod 的有效请求降到 1000m" outcome={workload.effective+'m'} tone={workload.effective <= 1000 ? 'green' : 'amber'}
    controls={<>
      {mode}
      <Pick label="谁先启动" list={['普通 init','原生 sidecar']} value={before} set={setBefore}/>
      <Pick label="Pod 级 CPU 请求" list={['未填写','1500m']} value={override} set={setOverride}/>
    </>}
    why={override?'Pod 级请求 1500m 替代容器汇总的 '+workload.aggregate+'m。这里不计额外开销。':before?'先启动的 250m 辅助容器会与 1000m 的普通 init 同时运行。试着交换它们的顺序。':'普通 init 先独占运行，然后 250m 辅助容器伴随 600m 主程序。两个阶段取较大值。'}>
    <Row label="初始化" end={workload.startup+'m'}><Track parts={[[before?250:0,'blue'],[1000,'amber']]} max={1500}/></Row>
    <Row label="常驻" end={workload.running+'m'}><Track parts={[[250,'blue'],[600,'green']]} max={1500}/></Row>
    <Key entries={[['blue','辅助 250m'],['amber','初始化 1000m'],['green','主程序 600m']]}/>
  </Lab>
  const pass = test === 0 ? !!pod : test === 1 ? !!(pod && volume) : !pod
  const Icon = test === 1 ? File : pass ? ArrowLeftRight : test === 2 ? TriangleAlert : Unplug
  const diagnosis = [
    ['独立 Pod 各有自己的回环接口。B 请求本地 8080 时，访问不到 A。','两个容器共享同一个回环接口。A 在 8080 监听，B 能用 localhost 访问。'],
    ['两个 Pod 各自声明同名 emptyDir，得到的仍是两个不同目录。','同一个 Pod 里，双方显式挂载同一卷后才能共享文件。'],
    ['两个 Pod 的网络空间不同，双方都可以绑定各自的 8080。','双方尝试监听同一个地址和 TCP 端口，假设没有端口复用，后启动的一方绑定失败。']
  ]
  return <Lab task="验证网络共享和文件共享的边界" outcome={pass?'条件满足':test===2?'端口冲突':test===1?'文件不可见':'连接失败'} tone={pass?'green':'amber'}
    controls={<>
      {mode}
      <Pick label="放置方式" list={['独立 Pod','同一 Pod']} value={pod} set={setPod}/>
      {test===1 && <Pick label="挂载 emptyDir" list={['仅 A 挂载','双方挂载']} value={volume} set={setVolume}/>}
    </>}
    why={test===1 && !volume ? 'B 直接读取自己的根文件系统，那里没有 A 写入的文件。试试让双方都挂载卷。' : diagnosis[test][pod]}>
    <div className={'sc-podpair'+(pod?' sc-together':'')}>
      {[0,1].map(i => <div className="sc-podhalf" key={i}>
        <Box size={24} strokeWidth={1.7} aria-hidden="true"/>
        <b>{i?'B':'A'} · {i&&!pod?'10.0.1.7':'10.0.1.6'}</b>
        <span>{test===1?(i?'读取 /x':'写入 /x'):(i && test===0?'访问 :8080':'监听 :8080')}</span>
      </div>)}
      <div className="sc-podlink" key={String(pass)+test} style={{color:pass?'var(--green)':'var(--amber)'}}><Icon size={20}/></div>
    </div>
    <div className="sc-subtitle">{pod?'1 个 Pod · 共享 IP':'2 个 Pod · 独立 IP'}</div>
  </Lab>
}

export function Shutdown() {
  const [budget,setBudget] = useState(20)
  const [hook,setHook] = useState(8)
  const drain = 15
  const p = gracePlan(budget,hook,drain)
  return <Lab task="给主进程留足 15 秒清空请求" outcome={p.over?'超出预算 '+p.over+' 秒':'剩余 '+(budget-p.need)+' 秒'} tone={p.over?'amber':'green'}
    controls={<>
      <Slide label="终止宽限期" lo={10} hi={40} unit=" 秒" value={budget} set={setBudget}/>
      <Slide label="PreStop 用时" lo={0} hi={20} unit=" 秒" value={hook} set={setHook}/>
    </>}
    why={'常规终止在 PreStop 前已经计时。计划留给进程退出的时间为 '+p.remaining+' 秒。'+(hook>budget?'钩子超时，kubelet 会请求一次 2 秒延长。不能靠它保证排空。':'此处假设默认停止信号为 SIGTERM，进程收到后开始排空。')}>
    <Row label="宽限期" end={budget+' s'}><Track parts={[[budget,'green']]} max={40}/></Row>
    <Row label="所需" end={p.need+' s'}><Track max={40} parts={[[hook,'blue',hook+' s'],[drain,'amber','15 s']]}/></Row>
    <Key entries={[['green','宽限期'],['blue','PreStop'],['amber','排空请求']]}/>
  </Lab>
}

export function ProbeTest() {
  const [live,setLive] = useState(0)
  const [count,setCount] = useState(3)
  const [limit,setLimit] = useState(3)
  const startup = live === 2
  const p = probes(count,limit,live===1,startup)
  const outcome = p.restart ? '触发重启' : p.remove ? '暂停流量' : startup ? '启动中' : '距阈值 '+p.until+' 次'
  const checks = Math.min(count,limit)
  return <Lab task="模拟下游故障，比较三种探针的动作" outcome={outcome} tone={!p.hit?'blue':p.restart?'red':'amber'}
    controls={<>
      <Pick label="检查下游的探针" list={['就绪','存活','启动']} value={live} set={setLive}/>
      <Slide label="连续失败阈值" hi={6} value={limit} set={setLimit}/>
      <Slide label="故障持续的检查次数" lo={0} hi={6} value={count} set={setCount}/>
    </>}
    why={startup?(p.restart?'启动探针始终没有通过。达到失败阈值后，kubelet 终止容器，本例按 Always 重启。':'启动检查尚未通过，存活和就绪检查暂不运行。增加失败次数观察阈值。'):p.restart?'这里采用 Always。存活失败触发终止与重启，但外部依赖不会因此恢复。图中停在首次动作。':p.remove?'普通 Service 在端点状态更新后暂停向该副本转发新连接，进程保留。图中停在首次动作。':'假设应用最初可用，每隔 5 秒检查一次，未达到失败阈值时维持前一状态。'}>
    <div className="sc-pulses" role="img" aria-label={checks+' 次检查失败，阈值为 '+limit}>
      {indices(6).map(i=><div key={i} className={i+1===limit?'sc-threshold':''}>
        <div key={String(i<checks)} className={i<checks?'sc-checkfail':'sc-checknone'}>{i<checks?'×':'·'}</div>
        <span>{(i+1)*5}s</span>
      </div>)}
    </div>
    <Key entries={[['red','失败'],['blue','阈值 '+limit+' 次'],['muted','未推演']]}/>
  </Lab>
}

export function FeedbackLoop() {
  const [s,dispatch] = useReducer(reconcile,initialReconcile)
  const gap = s.target - s.observed
  const waiting = s.sent !== 0
  const stale = s.active !== s.observed
  const success = !gap && !waiting && !stale
  return <Lab task="逐次协调，让目标和观测重新一致" outcome={success?'已收敛':waiting?'等待确认':stale?'缓存滞后':'差额 '+gap}
    tone={success?'green':waiting||stale?'amber':'blue'}
    controls={<>
      <Slide label="副本目标" hi={6} value={s.target} set={target=>dispatch({target})}/>
      <Actions label="每轮最多写一次">
        <Act onClick={()=>dispatch('lose')} disabled={s.active===0}>故障 −1</Act>
        <Act primary={!waiting&&!!gap} disabled={waiting||!gap} onClick={()=>dispatch('work')}>{gap<0?'缩 1':gap>0?'补 1':'协调'}</Act>
        <Act primary={waiting || stale} onClick={()=>dispatch('sync')} disabled={!waiting&&!stale}>同步</Act>
      </Actions>
    </>}
    why={waiting?'请求已生效，但缓存还没确认。先同步再决定是否需要下一次写入。':stale?'故障改变了实际数量，缓存尚未更新。同步后重新计算差额。':success?'试着制造一次故障，观察控制器为何需要重新获取实际状态。':'控制器根据目标和缓存计算差额。执行一次修改后，比较真实状态与本地缓存。'}>
    {([['目标',s.target,'blue'],['实际',s.active,'green'],['缓存',s.observed,'amber']] as const).map(([label,n,t])=>
      <Row key={label} label={label} end={n+' 个'}><Cells limit={6} list={[[n,t,'●']]}/></Row>)}
  </Lab>
}

export function Rolling() {
  const [n,setN] = useState(3)
  const [policy,setPolicy] = useState(0)
  const [ok,setOk] = useState(1)
  const [s,setState] = useState(()=>beginRoll(3))
  const b = limits(n,policy)
  const action = rollAction(s,n,policy,!!ok)
  const blocked = !action.done && action.state === s
  const available = s.old+s.ready
  return <Lab task="在更新预算内把旧副本换成新版" outcome={action.done?'已发布 '+n+' 个':blocked?'等待新版就绪':'可用 '+available+' / '+n}
    tone={action.done?'green':blocked?'amber':'blue'}
    controls={<>
      <Slide label="目标数，改变后重算" hi={8} value={n} set={v=>{setN(v);setState(beginRoll(v))}}/>
      <Pick label="滚动策略" list={policies.map(p=>p.name)} value={policy} set={v=>{setPolicy(v);setState(beginRoll(n))}}/>
      <Actions label="只影响尚未就绪的新版">
        <Act onClick={()=>setOk(ok?0:1)}>{ok?'使探针失败':'修复探针'}</Act>
        <Act primary disabled={blocked} onClick={()=>setState(action.done?beginRoll(n):action.state)}>{action.label}</Act>
      </Actions>
    </>}
    why={blocked?(s.old?'可用数已到下限，无法再撤旧。修复探针后继续。':'旧副本已撤下，新版尚未通过探针。修复后才能完成发布。'):'最大额外 '+b.surge+' 个，允许不可用 '+b.down+' 个。假定 minReadySeconds 为 0，忽略独立故障、终止延迟和资源不足。'}>
    <div className="sc-axis"><span>可用下限 {b.min}</span><span>非终止 {s.old+s.next} / {b.max}</span></div>
    <Cells limit={b.max} list={[[s.old,'muted','旧'],[s.ready,'green','新'],[s.next-s.ready,ok?'blue':'amber','…']]}/>
    <Key entries={[['muted','旧版 '+s.old],['green','新版可用 '+s.ready],[ok?'blue':'amber','等待 '+(s.next-s.ready)]]}/>
  </Lab>
}
