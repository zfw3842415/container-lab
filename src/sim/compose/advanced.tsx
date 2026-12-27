import { useState, type ComponentType, type ReactNode } from 'react'
import {
  Box, CircleX, Container, Copy, Database, FileCode2,
  Globe2, HardDrive, Layers, Monitor, Network,
  Play, Radio, Server, Terminal, Workflow, type LucideIcon,
} from 'lucide-react'
import type {SceneProps} from '../types'
import {Act, Actions, Choose, Device, Hint, Lab, Path, Slider, Token, tone, type Tone} from '../docker/ui'
import {
  activeServices, cases, diagnose, evidence, firstRecorder, hostPorts, importedModel, lifecycleActions,
  mergeRules, mergedPortList, migration, publishKinds, remedies, replicas, reuseKinds, targetCommands,
  updateRecorder, watchActions, watchChange, watchFiles, type Color,
} from './advancedModels'

function Pill({icon:Icon,children,color='blue'}:{icon:LucideIcon;children:ReactNode;color?:Tone}) {
  return <span className="ca-pill" style={tone(color)}><Icon size={15} aria-hidden/>{children}</span>
}

function PortMerge() {
  const [port,setPort] = useState(1)
  const [rule,setRule] = useState(0)
  const target = hostPorts[port]
  const ports = mergedPortList(rule,target)
  const done = ports.length === 1 && ports[0] === 9090
  const detail = rule===1 ? '清空列表，不再发布。' : rule===2 ? '替换整个 ports 列表，只看覆盖文件。'
    : target===8080 ? '四个字段完全相同，合并后只有一个端口条目。' : '发布端口不同，普通合并会追加第二条映射。'
  return <Lab goal="只保留 9090 → 80" result={`${ports.length} 条映射`} done={done}
    note={detail+' 本例的主机 IP、目标端口和传输协议固定。'}
    controls={<>
      <Choose label="覆盖文件里的发布端口" items={hostPorts.map(String)} value={port} set={setPort}/>
      <Choose label="覆盖规则" items={mergeRules} value={rule} set={setRule}/>
    </>}>
    <div className="ca-merge">
      <div><Pill icon={FileCode2}>compose.yaml</Pill><b>8080 → 80</b></div>
      <div><Pill icon={FileCode2} color="orange">dev.yaml</Pill><b>{rule===1?'!reset []':target+' → 80'}</b></div>
      <svg aria-hidden viewBox="0 0 300 40" preserveAspectRatio="none">
        <path d="M75 0 Q75 19 111 19 H123 Q150 19 150 40 M225 0 Q225 19 189 19 H177 Q150 19 150 40"/>
        <path key={rule+'-'+port} className="ca-traverse" pathLength={100} d="M225 0 Q225 19 189 19 H177 Q150 19 150 40"/>
      </svg>
      <div className="ca-output" key={ports.join(',')}>
        {ports.length ? ports.map(p=><Pill key={p} icon={Network} color={p===9090?'green':'blue'}>{p} → 80</Pill>) :
          <Pill icon={CircleX} color="muted">无主机映射</Pill>}
      </div>
    </div>
  </Lab>
}

function Profiles() {
  const [cmd,setCmd] = useState(1)
  const [skip,setSkip] = useState(false)
  const m = activeServices(cmd,skip)
  const done = m.oneShot&&!m.failed
  const action = ['up','--profile tools up','up probe','run --rm probe'][cmd]
  const label = m.failed ? '请求失败' : done ? '检查后清理' : `保留 ${m.kept} 个容器`
  return <Lab goal="只运行一次检查并清理临时容器" done={done} warn={m.failed} result={label}
    note={m.failed?'项目从空状态开始。跳过依赖后，probe 找不到 site。':m.oneShot?
      '检查成功后移除 probe，site 继续运行，console 没有启动。':m.console?
      '开启整个 tools 组，两项工具都会启动。普通 up 留下已退出的 probe 容器。':m.probe?
      '点名 probe 会带上 site。普通 up 不会在检查完成后清理 probe。':'普通 up 只启动未分组的 site。每次调整均从新项目推演。'}
    controls={<>
      <Choose label="目标选择" items={targetCommands} value={cmd} set={n=>{setCmd(n);setSkip(false)}}/>
      {cmd>=2&&<Choose label="启动依赖" items={['按声明','--no-deps']} value={Number(skip)} set={n=>setSkip(!!n)}/>}
    </>}>
    <div className="ca-command"><Terminal size={14} aria-hidden/><code>docker compose {skip?action.replace('probe','--no-deps probe'):action}</code></div>
    <div className="ca-columns">
      <Device data={[Server,'site',m.site?'健康':'未启动',m.site?'green':'muted']}/>
      <Device data={[Radio,'probe',!m.probe?'未选中':m.failed?'退出 1':m.oneShot?'完成并移除':'退出 0',!m.probe?'muted':m.failed?'red':'blue']}/>
      <Device data={[Terminal,'console',m.console?'运行中':'未选中',m.console?'orange':'muted']}/>
    </div>
    <Hint>site 默认启用 · probe 与 console 同属 tools</Hint>
  </Lab>
}

function WatchLab() {
  const [file,setFile] = useState(1)
  const [action,setAction] = useState(0)
  const w=watchChange(file,action)
  const paths=['public/index.html','start.sh','Dockerfile','public/drafts/a.html']
  const desc=[
    '首页每次请求都从磁盘读取，直接同步即可。',
    '脚本只在进程启动时读取。同步后需要重启，普通同步只改变磁盘内容。',
    '这里改的是镜像构建指令，文件复制与进程重启都不会改变镜像。',
    'drafts/ 匹配排除规则，本次保存不触发操作。',
  ][file]
  return <Lab goal="选择能生效且开销最低的动作" done={w.efficient} result={w.ignored?'已忽略':!w.effective?'尚未生效':w.efficient?'已生效':'可以更轻'}
    note={desc+(w.ignored?' 选择另一种文件再试。':w.rebuilt?' 本例假设构建输入变化且新镜像已替换实例。':'')}
    controls={<>
      <Choose label="保存的文件" items={watchFiles} value={file} set={setFile}/>
      <Choose label="尝试的规则" items={watchActions} value={action} set={setAction}/>
    </>}>
    <div className="ca-command"><FileCode2 size={15} aria-hidden/><code>{paths[file]}</code></div>
    <Path revision={file+'-'+action} blockedAt={w.ignored?1:Infinity} stops={[
      [Copy,'文件',w.ignored?'忽略':'已改动',w.ignored?'muted':'blue'],
      [Layers,'镜像',w.rebuilt?'镜像 B':'镜像 A',w.rebuilt?'orange':'muted'],
      [Container,'容器',w.rebuilt?'实例 2':'实例 1',w.rebuilt?'orange':'muted'],
      [Play,'进程',w.restarted?'已换新':'未重启',w.restarted?'green':'muted'],
    ]}/>
    <Hint>每次模拟一次保存 · 初始为镜像 A、容器 1</Hint>
  </Lab>
}

function Replicas() {
  const [count,setCount]=useState(3)
  const [fixed,setFixed]=useState(false)
  const [kind,setKind]=useState(1)
  const m=replicas(count,fixed,kind)
  const valid=m.feasible===count
  const done=valid&&count>=3&&kind===2
  return <Lab goal="让至少 3 个副本各有调试端口" done={done} warn={!valid}
    result={m.nameClash?'名称冲突':m.portClash?'端口占用':`${m.feasible} 个可并行`}
    note={m.nameClash?'固定 container_name 不能用于多副本服务，Compose 会拒绝扩容。':m.portClash?
      '同一主机地址的 TCP 9080 至多给一个副本。图示可同时绑定的上限，实际启动顺序不固定。':
      kind===0?'内部 8080 属于各自的网络空间，未发布时没有主机调试入口。':
      kind===2?'动态主机端口仅作示意，实际号码可用 docker compose port --index 1 worker 8080 查询。':
      '一个实例可以使用空闲的固定端口，继续增加副本再观察。'}
    controls={<>
      <Slider label="目标副本数" value={count} max={4} set={setCount}/>
      <Choose label="容器命名" value={Number(fixed)} items={['自动','固定']} set={n=>setFixed(!!n)}/>
      <Choose label="端口发布" value={kind} items={publishKinds} set={setKind}/>
    </>}>
    <div className="ca-fleet">
      {Array.from({length:4},(_,i)=>{
        const idle=i>=count,blocked=!idle&&i>=m.feasible
        const color=idle?'muted':blocked?'red':'green'
        return <div className="ca-slot" key={i} data-idle={idle} style={tone(color)}>
          <b>{idle?'—':m.nameClash?'同名':kind===0?'内部':m.ports[i]??'占用'}</b>
          <i key={kind+'-'+color} aria-hidden data-off={idle||blocked||kind===0}/>
          <Device data={[blocked?CircleX:Box,idle?'空位':fixed?'worker':`副本 ${i+1}`,idle?'—':blocked?'受阻':':8080',color]}/>
        </div>
      })}
    </div>
  </Lab>
}

function Diagnose() {
  const [id,setId]=useState(0)
  const [view,setView]=useState(0)
  const [answer,setAnswer]=useState<number|null>(null)
  const d=diagnose(id,view,answer)
  const cmd=['docker compose ps -a','docker compose logs','docker compose events','docker inspect · 摘要'][view]
  return <Lab goal="查阅模拟记录，选出处理方式" done={d.correct}
    result={d.correct?'判断正确':answer===null?'待判断':'再查一条证据'} warn={answer!==null&&!d.correct}
    note={d.feedback??(answer===null?'依赖方 reader 的任务是成功读取一次网页。切换视图，比对监听端口、健康状况和退出记录。':
      '当前判断不能解释所有现象。先看哪个进程退出，再对照探针地址和退出码。')}
    controls={<>
      <Choose label="独立案例" items={cases.map(c=>c.title)} value={id} set={n=>{setId(n);setAnswer(null);setView(0)}}/>
      <Choose label="我的判断" items={remedies} value={answer??-1} set={setAnswer}/>
    </>}>
    <div className="ca-diagnostics">
      <Choose label="查看证据" items={evidence} value={view} set={setView}/>
      <div className="ca-screen" aria-live="polite">
        <span><Terminal size={14} aria-hidden/>{cmd}</span>
        <div key={view+'-'+id}>{d.rows.map(row=><code key={row}>{row}</code>)}</div>
      </div>
    </div>
  </Lab>
}

function Recorder() {
  const [state,setState]=useState(firstRecorder)
  const [desired,setDesired]=useState<Color>('green')
  const [last,setLast]=useState('首次 up')
  const {sequence,records,configuration,running,layerWrites}=state
  const done=running&&configuration==='green'&&state.originalVolume
  const status=configuration?`实例 ${sequence} · ${running?'运行':'停止'}`:'容器已移除'
  const note=!state.originalVolume?'已模拟删除原卷。新写入的 blue 也无法恢复那条原始记录。用实验区的重置按钮重新练习。':
    last==='restart'?'restart 沿用原配置，每次启动都会追加一条记录。':
    last==='down'?'普通 down 移除容器。用同一项目名 up 可以再接上原来的具名卷。':
    last==='stop'?'stop 保留可写层和卷，up 会应用当前目标配置。':
    desired!==configuration?'清单与当前容器环境不同。先尝试 restart，再用 up 观察实例身份与卷内容。':
    'up 只在需要时创建或替换容器。当前实例配置未变化且正在运行时，再次 up 不追加记录。'
  return <Lab goal="启用 green，并保留原来的 blue 记录" done={done} result={status}
    note={note}
    controls={<>
      <Choose label="清单里的 COLOR" value={Number(desired==='green')} items={['blue','green']}
        set={n=>{setDesired(n?'green':'blue');setLast('编辑')}}/>
      <Actions label="仅模拟本地项目">{lifecycleActions.map(action=>
        <Act key={action} disabled={(action!=='up'&&!configuration)||(action==='stop'&&!running)}
          onClick={()=>{setState(s=>updateRecorder(s,desired,action));setLast(action)}}>{action}</Act>
      )}</Actions>
    </>}>
    <div className="ca-ledger">
      <div>
        <span><Container size={16} aria-hidden/>容器环境</span>
        <div key={sequence+'-'+configuration}><Token color={configuration??'muted'}>{configuration??'无实例'}</Token></div>
      </div>
      <div>
        <span><HardDrive size={16} aria-hidden/>可写层</span>
        <div key={layerWrites+'-'+sequence}>{configuration?`/tmp/current · ${configuration}`:'已移除'}</div>
      </div>
      <div>
        <span><Database size={16} aria-hidden/>具名卷</span>
        <div aria-label={`${records.length} 条记录`}>
          {records.length>4&&<span>…</span>}
          {records.slice(-4).map((v,i)=><Token key={records.length+i+'-'+v} color={v}>{v}</Token>)}
          <b>{records.length} 行</b>
        </div>
      </div>
    </div>
  </Lab>
}

function Reuse() {
  const [method,setMethod]=useState(1)
  const [cache,setCache]=useState(false)
  const m=importedModel(method,cache)
  const done=m.inheritsMount&&!m.missing
  const note=m.conflict?'根项目与子项目都声明 cache，且实际卷名不同。include 不处理同名合并，需显式消除冲突。':
    m.missing?'extends 引用了外部 worker 的挂载，根项目还没有声明名为 cache 的卷。':
    m.addsWorker?'include 引入 worker 和 cache。根项目现在有两个服务，web 本身没有继承挂载。':
    m.inheritsMount?'web 复用外部 worker 的配置，根项目补齐了 cache。最终只定义一个服务。':
    '同文件的环境映射锚点只带入 LANG。单独声明卷也不会把它挂载给 web。'
  return <Lab goal="只启动 web，并继承 worker 的缓存挂载" done={done} warn={m.missing||m.conflict}
    result={m.conflict?'同名冲突':m.missing?'缺少卷声明':`${m.services} 服务 · ${Number(m.volume)} 卷`}
    note={note}
    controls={<>
      <Choose label="复用方式" items={reuseKinds} value={method} set={setMethod}/>
      <Choose label="根项目声明 cache" items={['不声明','声明']} value={Number(cache)} set={n=>setCache(!!n)}/>
    </>}>
    <Hint>根项目定义 web · 外部项目定义 worker 并挂载 cache</Hint>
    <div className="ca-columns">
      <Device data={[Monitor,'web',m.inheritsMount?'/cache':'无挂载',m.missing?'red':'blue']}/>
      <Device data={[Workflow,'worker',m.addsWorker?'一同引入':'不创建',m.addsWorker?'orange':'muted']}/>
      <Device data={[Database,'cache',m.conflict?'定义冲突':m.missing?'待声明':cache?'来自根项目':m.addsWorker?'来自子项目':'未声明',
        m.conflict||m.missing?'red':m.volume?'green':'muted']}/>
    </div>
    <div className="ca-command"><FileCode2 size={15} aria-hidden/><code>
      {['environment: {<<: *env}','extends: {file: kit.yaml, service: worker}','include: [kit.yaml]'][method]}
    </code></div>
  </Lab>
}

function Migration() {
  const [spread,setSpread]=useState(false)
  const [gateway,setGateway]=useState(true)
  const [failed,setFailed]=useState(false)
  const m=migration(spread,gateway,failed)
  const done=failed&&m.external
  return <Lab goal="让节点 A 离线后，外部请求仍能到达" done={done} warn={!m.external}
    result={m.external?`可达 · ${m.endpoints} 个端点`:!gateway?'缺少外部入口':'无就绪端点'}
    note={!gateway?'ClusterIP 只提供内部入口。此例的外部客户端没有集群网络路由。':
      !m.internal?'两个副本都在 A 上，入口仍在，Service 已经没有就绪地址。':
      '假设网关独立可用、转发状态已同步，且尚未补建副本。分散放置可减少单节点故障同时影响的实例数。'}
    controls={<>
      <Choose label="两个副本的位置" items={['都在 A','分散到 A / B']} value={Number(spread)} set={n=>setSpread(!!n)}/>
      <Choose label="入口" items={['仅 ClusterIP','加网关']} value={Number(gateway)} set={n=>setGateway(!!n)}/>
      <Choose label="节点 A" items={['在线','离线']} value={Number(failed)} set={n=>setFailed(!!n)}/>
    </>}>
    <div className="ca-topology">
      <Device data={[Globe2,'外部访问',gateway?'Gateway':'无入口',gateway?'blue':'red']}/>
      <Device data={[Network,'Service',`${m.endpoints} / 2 就绪`,m.internal?'green':'red']}/>
      <div className="ca-pods">{m.hosts.map((host,i)=>
        <Pill key={i+host+m.ready[i]} icon={m.ready[i]?Server:CircleX} color={m.ready[i]?'green':'red'}>
          {host} · {m.ready[i]?'就绪':'离线'}
        </Pill>)}</div>
      <svg viewBox="0 0 300 120" preserveAspectRatio="none" aria-hidden>
        {(['M45 43H150','M150 43Q196 43 199 27T260 19','M150 43Q192 43 199 74T260 101']).map((d,i)=>{
          const active=[m.external,m.ready[0],m.ready[1]][i]
          return <g key={i+String(active)} data-on={active}><path d={d}/>{active&&<path d={d} pathLength={100} className="ca-traverse"/>}</g>
        })}
      </svg>
    </div>
  </Lab>
}

export const advancedScenes:Record<string,ComponentType>={
  'c3.1':PortMerge,'c3.2':Profiles,'c3.3':WatchLab,'c3.4':Replicas,
  'c4.1':Diagnose,'c4.2':Recorder,'c4.3':Reuse,'c4.4':Migration,
}

export default function AdvancedCompose({lesson}:SceneProps) {
  const Scene=advancedScenes[lesson.id]
  return Scene?<section key={lesson.id} className="sd-lab ca-lab" data-compose-scene={lesson.id} aria-label={lesson.title}>
    <Scene/>
  </section>:null
}
