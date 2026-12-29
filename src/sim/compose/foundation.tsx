import {useState, type ComponentType} from 'react'
import {
  Archive, Box, Boxes, Check, CircleX, CloudDownload, CodeXml, Container, Database,
  Eye, EyeOff, FileText, Folder, Globe, HardDrive, KeyRound, Laptop, Layers, MemoryStick,
  Network, Server, Terminal, type LucideIcon,
} from 'lucide-react'
import {Act, Actions, Choose, Hint, Lab, Meter, Path, Slider, Token, percent, seq, tone, type Tone} from '../docker/ui'
import type {SceneProps} from '../types'
import {
  accessCells, accessPlan, apiModes, emptyFiles, endpoint, environmentPlan, fileCycle, imagePlan,
  policies, projectPlan, readiness, topology, type Cycle,
} from './foundationModels'

function Project() {
  const [flag, setFlag] = useState(1)
  const [env, setEnv] = useState(0)
  const [file, setFile] = useState(1)
  const {candidates, winner, project, network, volume} = projectPlan(!!flag, !!env, !!file)
  const labels = ['-p 参数', '环境变量', 'name', '目录名']
  const icons = [Terminal, FileText, CodeXml, Folder]
  const note = flag ? '命令行 -p 优先，当前项目名为 trial。切到「未传」，看看哪个名称生效。'
    : !file ? '顶层 name 已省略。选回 notes，再验证环境变量能否覆盖文件里的名称。'
    : !env ? '当前使用文件里的 notes。把项目名变量 COMPOSE_PROJECT_NAME 设为 ci17，观察网络和卷的名称。'
    : 'COMPOSE_PROJECT_NAME 优先于顶层 name。网络和卷都改用了 ci17 前缀。'
  return <Lab goal="让项目名环境变量 ci17 覆盖文件里的 notes" result={project}
    done={winner === 1 && !!file}
    controls={<>
      <Choose label="命令行 -p" items={['未传','trial']} value={flag} set={setFlag}/>
      <Choose label="项目名变量" items={['未设','ci17']} value={env} set={setEnv}/>
      <Choose label="顶层 name" items={['省略','notes']} value={file} set={setFile}/>
    </>}
    note={note}>
    <div className="cf-order" role="group" aria-label="项目名来源，由高到低">
      <i aria-hidden style={{left: percent(winner / 4)}}/>
      {candidates.map((value,i) => {
        const Icon = icons[i]
        return <div key={labels[i]} data-win={winner === i} data-off={!value}>
          <Icon size={18} aria-hidden/><span>{labels[i]}</span>
          <b key={value}>{value || '—'}</b>{winner === i && <span className="sd-sr">已选中</span>}
        </div>
      })}
    </div>
    <Hint><Token><Network size={13} aria-hidden/>{network}</Token>　<Token color="green"><Database size={13} aria-hidden/>{volume}</Token></Hint>
  </Lab>
}

function ImageSource() {
  const [policy, setPolicy] = useState(0)
  const [cache, setCache] = useState(1)
  const [context, setContext] = useState(0)
  const {origin, revision} = imagePlan(policies[policy], !!cache, !!context)
  const source = {
    cache: [HardDrive, '本地镜像', '第 1 版'],
    registry: [CloudDownload, '远程仓库', '第 2 版'],
    build: [Folder, '构建上下文', 'web/site/'],
    badPath: [Folder, '构建上下文', '缺少 site/'],
  } as const
  const [Icon, title, detail] = source[origin]
  const failed = origin === 'badPath'
  const fromSource = failed || origin === 'build'
  return <Lab goal="把 web/site 里的第 3 版首页构建进镜像"
    done={origin === 'build'} warn={failed} result={failed ? 'COPY 失败' : '首页第 ' + revision + ' 版'}
    controls={<>
      <Choose label="pull_policy" items={policies} value={policy} set={setPolicy}/>
      <Choose label="本地 dev 镜像" items={['无','有']} value={cache} set={setCache}/>
      <Choose label="构建上下文" items={['仓库根','./web']} value={context} set={setContext}/>
    </>}
    note={failed ? 'Dockerfile 已找到，但 COPY 从上下文根找 site/。仓库根只有 web/site/，试试缩小上下文。' :
      fromSource ? '两种上下文都已正确定位 Dockerfile。选 ./web 后，COPY site/ 正好读到第 3 版首页。' :
      '本机若有缓存则为第 1 版，仓库固定提供第 2 版。只有执行构建才会读取本地源码。'}>
    <Path blockedAt={failed ? 2 : undefined} revision={origin}
      stops={[[Boxes, '镜像策略', policies[policy]], [Icon, title, detail, failed ? 'red' : 'blue'],
        [Box, 'notes-web:dev', failed ? '未生成' : '第 ' + revision + ' 版', failed ? 'muted' : revision === 3 ? 'green' : 'blue']]}/>
    <Hint>Dockerfile　<Token color={failed ? 'red' : fromSource ? 'green' : 'muted'}>COPY site/ /usr/share/nginx/html/</Token></Hint>
  </Lab>
}

const routeNotes = {
  probeLoopback: '127.0.0.1 指向 probe 自己。试着把目的地址换成项目 DNS 中的服务名 web。',
  wrongListener: 'web 的地址解析成功，但它只监听 80。18080 属于宿主机上的发布规则。',
  dnsMiss: '这里假设宿主机没有名为 web 的记录。项目中的服务 DNS 只供网络内的容器使用。',
  noMapping: '宿主机只有开启发布后才会在 127.0.0.1:18080 提供这个入口。',
  direct: 'probe 和 web 在同一张默认网络上，连接直达容器的 80 端口。试着切换发布设置。',
  mapped: '宿主机的 18080 通过发布规则转到 web 的 80 端口。换成容器内发起请求，路径会怎样变？',
}

function Dns() {
  const [probe, setProbe] = useState(0)
  const [web, setWeb] = useState(0)
  const [port, setPort] = useState(1)
  const [publish, setPublish] = useState(1)
  const number = port ? 18080 : 80
  const route = endpoint(!!probe, !!web, number, !!publish)
  const ok = route === 'mapped' || route === 'direct'
  const label = {probeLoopback: '回到 probe', wrongListener: '端口未监听', dnsMiss: '名称未解析',
    noMapping: '没有映射', direct: '容器直连', mapped: '经宿主机转发'}[route]
  const target = (web ? 'web:' : '127.0.0.1:') + number
  return <Lab goal="不发布端口，让 probe 直接访问 web" result={label} done={route === 'direct' && !publish} warn={!ok}
    note={routeNotes[route]}
    controls={<>
      <Choose label="请求来源" items={['宿主机','probe']} value={probe} set={setProbe}/>
      <Choose label="目的地址" items={['127.0.0.1','web']} value={web} set={setWeb}/>
      <Choose label="目的端口" items={['80','18080']} value={port} set={setPort}/>
      <Choose label="发布 18080" items={['关','开']} value={publish} set={setPublish}/>
    </>}>
    <Path blockedAt={ok ? undefined : 2} revision={route + target}
      stops={[[probe ? Container : Laptop, probe ? 'probe' : '宿主机', '发起请求'],
        [web ? Network : Globe, web ? '服务 DNS' : '回环地址', target, ok ? 'blue' : 'red'],
        [Server, 'web:80', ok ? 'HTTP 200' : '未到达', ok ? 'green' : 'muted']]}/>
    <Hint>{publish ? '宿主机 127.0.0.1:18080 → web:80' : '未发布宿主机端口'} · web 监听 0.0.0.0:80</Hint>
  </Lab>
}

function Startup() {
  const [wait, setWait] = useState(0)
  const [ready, setReady] = useState(7)
  const [period, setPeriod] = useState(3)
  const {probes, healthyAt, clientAt, delay} = readiness(ready, period, !!wait)
  const done = delay !== null && delay >= 0 && delay <= 1
  const result = clientAt === null ? '依赖失败' : '第 ' + clientAt + ' 秒启动'
  return <Lab goal="在缓存可用后 1 秒内启动客户端" result={result} done={done} warn={delay === null || delay < 0}
    controls={<>
      <Choose label="depends_on 条件" items={['已启动','已健康']} value={wait} set={setWait}/>
      <Slider label="缓存准备耗时" unit=" 秒" min={3} max={10} value={ready} set={setReady}/>
      <Slider label="探针间隔" unit=" 秒" min={1} max={4} value={period} set={setPeriod}/>
    </>}
    note={!wait ? 'service_started 在第 0 秒就放行。选择 service_healthy，试着缩短缓存就绪与客户端启动的时间差。' :
      healthyAt === null ? '连续 6 次失败，Compose 观察到 unhealthy 后停止等待。本图截到首次失败判定，实际容器仍可继续被检查。' :
      '第 ' + ready + ' 秒可用，第 ' + healthyAt + ' 秒被探针确认。等待差值为 ' + delay + ' 秒。模型忽略探针耗时和调度延迟。'}>
    <div className="cf-clock">
      <Meter label="缓存进程 · 0 至 12 秒" tip={'第 ' + ready + ' 秒可用'} total={12} marker={clientAt ?? undefined} ticks={12}
        parts={[[ready,'amber','预热'], [12-ready,'green','可用']]}/>
      <div className="cf-checks" aria-label="健康探针结果" role="group" key={ready + '-' + period}>
        {seq(13).map(second => {
          const probe = probes.find(p => p.at === second)
          const Glyph = probe?.ok ? Check : CircleX
          return <div key={second} style={{...tone(!probe ? 'muted' : probe.ok ? 'green' : 'red'), animationDelay: second*40 + 'ms'}}>
            {probe ? <Glyph size={16} aria-hidden/> : <i aria-hidden/>}
            <span>{second}</span>{probe && <span className="sd-sr">秒，检查{probe.ok ? '成功' : '失败'}</span>}
          </div>
        })}
      </div>
    </div>
    <Hint>竖线为客户端启动时刻 · 无预热宽限 · 连续 6 次失败判为异常</Hint>
  </Lab>
}

function Variables() {
  const [shell, setShell] = useState(2)
  const [assign, setAssign] = useState(1)
  const [override, setOverride] = useState(1)
  const source = [undefined, '', 'lime'][shell]
  const {tint, interpolated, mode, winner, value} = environmentPlan(source, 'teal', !!assign, override ? 'gold' : undefined)
  return <Lab goal="让显式空值触发默认色，最终输出 gray" result={'MODE=' + value} done={value === 'gray'}
    controls={<>
      <Choose label="Shell 中的 TINT" items={['未设','空值','lime']} value={shell} set={setShell}/>
      <Choose label="environment" items={['省略','使用插值']} value={assign} set={setAssign}/>
      <Choose label="临时 run" items={['默认','-e MODE=gold']} value={override} set={setOverride}/>
    </>}
    note={winner === 'run' ? '临时运行传入 -e MODE=gold，只覆盖这次进程。撤下它再比较服务配置。' :
      winner === 'env_file' ? '移除 environment 后，服务只从 runtime.env 获取 MODE。插值示意仍显示表达式的预期值。' :
      'Shell 的空值会盖过 .env 的 teal。表达式中的冒号让空值和缺失值都选 gray，再由 environment 覆盖 blue。'}>
    <div className="cf-values">
      <div><span>插值输入</span><b>.env · teal</b><b>Shell · {['未设','空','lime'][shell]}</b>
        <strong key={String(tint)}>TINT={tint || '空'}</strong></div>
      <div><span>服务配置</span><b>env_file · blue</b><b>插值 · {assign ? interpolated : '未用'}</b>
        <strong key={mode}>MODE={mode}</strong></div>
      <div><span>临时进程</span><b>服务 · {mode}</b><b>-e · {override ? 'gold' : '未传'}</b>
        <strong key={value}>MODE={value}</strong></div>
    </div>
    <Hint><Token>{'${TINT:-gray}'}</Token>　计算结果为 {interpolated} · {winner} 决定进程中的 MODE</Hint>
  </Lab>
}

function Grants() {
  const [permissions, setPermissions] = useState([true, true, false, false])
  const {missing, leaked, valid} = accessPlan(permissions)
  const count = missing.length + Number(leaked)
  return <Lab goal="两项服务都要主题，只给 worker 令牌" result={valid ? '授权正确' : '需修正 ' + count + ' 处'} done={valid} warn={leaked}
    controls={<Actions label="批量设置">
      <Act onClick={() => setPermissions([true,true,false,false])}>只给 web</Act>
      <Act onClick={() => setPermissions([true,true,true,true])}>全部授予</Act>
      <Act onClick={() => setPermissions([false,false,false,false])}>全部撤销</Act>
    </Actions>}
    note={leaked ? 'web 得到了不需要的令牌。点击表格单元格，单独授予或撤销文件。' :
      missing.length ? '还缺少 ' + missing.map(([service,item]) => service + ' 的 ' + item).join('、') + '。点击单元格调整。' :
      'web 只能读到 /theme。worker 还可以从 /run/secrets/trial 读取令牌。模拟只核对授权，不显示值。'}>
    <div className="cf-grants" role="group" aria-label="点击切换授予服务的文件">
      <span>服务</span><span><FileText size={15} aria-hidden/>theme</span><span><KeyRound size={15} aria-hidden/>trial</span>
      {['web','worker'].map((service,i) => <div key={service}>
        <b>{service}</b>
        {permissions.slice(2*i, 2*i+2).map((granted,j) => {
          const position = i*2 + j
          const EyeIcon = granted ? Eye : EyeOff
          return <button key={position} type="button" aria-label={service + ' 读取 ' + accessCells[position][1]}
            aria-pressed={granted} style={tone(granted ? position === 1 ? 'red' : 'blue' : 'muted')}
            onClick={() => setPermissions(old => old.map((v,k) => k === position ? !v : v))}>
            <EyeIcon key={String(granted)} aria-hidden size={16}/>{granted ? '可读' : '未授予'}
          </button>
        })}
      </div>)}
    </div>
  </Lab>
}

const locations: [keyof Pick<typeof emptyFiles,'bind'|'volume'|'external'|'layer'|'tmpfs'>, string, LucideIcon][] = [
  ['bind','主机目录',Folder], ['volume','项目卷',Database], ['external','外部卷',Archive],
  ['layer','可写层',Layers], ['tmpfs','tmpfs',MemoryStick],
]

function Storage() {
  const [files, setFiles] = useState(emptyFiles)
  const cycle = (action: Cycle) => setFiles(old => fileCycle(old,action))
  const done = !!files.volume && !files.layer && !files.tmpfs
  return <Lab goal="写入后换新容器，保住项目卷里的文件" result={'容器 #' + files.container} done={done}
    controls={<Actions label="模拟操作 · down 后自动执行 up">
      <Act primary onClick={() => cycle('write')}>写入一批</Act>
      <Act onClick={() => cycle('restart')}>restart</Act>
      <Act onClick={() => cycle('down')}>down</Act>
      <Act onClick={() => cycle('downVolumes')}>down -v</Act>
    </Actions>}
    note={!files.batch ? '先在五个可写位置记录相同批次号。这里的主机目录可写，外部卷已经存在。所有操作只在图中模拟。' :
      !files.volume ? 'down -v 清除了项目卷，主机目录和外部卷里的文件还在。重新写入一批，再试普通 down。' :
      done ? '普通 down 移除了容器可写层。新容器重新使用原项目卷，主机目录和外部卷也保留了同一批记录。' :
      files.tmpfs ? '五处都已写入。对比重启原容器和移除后重新创建，留意可写层以及 tmpfs。' :
      'restart 停止并启动同一个容器。tmpfs 已空，可写层仍保留。'}>
    <div className="cf-files">
      {locations.map(([key, name, Icon]) => <div key={key} style={tone(files[key] ? 'blue' : 'muted')}>
        <Icon size={24} strokeWidth={1.7} aria-hidden/><b>{name}</b>
        <span key={files[key]}>{files[key] ? '批 ' + files[key] : '空'}</span>
      </div>)}
    </div>
    <Hint>本批次　<Token>{files.batch || '待写入'}</Token>　有记录的位置　{locations.filter(([k]) => !!files[k]).length} / 5</Hint>
  </Lab>
}

function Networks() {
  const [api, setApi] = useState(0)
  const [db, setDb] = useState(1)
  const [existing, setExisting] = useState(1)
  const {rows, frontToApi, apiToDb, frontToDb} = topology(apiModes[api], !!db, !!existing)
  const done = frontToApi && apiToDb && !frontToDb
  const result = !existing ? '缺少外部网络' : frontToDb ? '前端可直连 db' : done ? '路径符合目标' : '缺少一段连接'
  return <Lab goal="让 front 经 api 访问 db，并隔开 front 和 db" done={done} result={result} warn={!existing || frontToDb}
    controls={<>
      <Choose label="api 加入" items={['edge','private','两张网']} value={api} set={setApi}/>
      <Choose label="db 加入" items={['private','两张网']} value={db} set={setDb}/>
      <Choose label="外部 edge" items={['缺失','存在']} value={existing} set={setExisting}/>
    </>}
    note={!existing ? 'edge 标为 external，缺失时无法部署。图中只展示拟接入的位置。' :
      frontToDb ? 'db 也接入了前端网络，front 可以绕过 api 直接找到 db。试着移除 db 在 edge 上的端点。' :
      !frontToApi ? 'front 只接入了 edge，api 也需要加入这张网络。' :
      !apiToDb ? 'db 只在 private 上，api 还需要后端网络端点。' :
      '每行表示一张网络，实心点代表接入。两段连接分别由应用发起，双网卡本身不会自动转发流量。'}>
    <div className="cf-topology" role="group" aria-label="按网络显示服务端点">
      <div className="cf-services"><span>网络</span><b>front</b><b>api</b><b>db</b></div>
      {rows.map(({network, members},i) => {
        const color: Tone = !existing ? 'muted' : i === 0 ? 'blue' : 'green'
        const first = members.indexOf(true)
        const last = members.lastIndexOf(true)
        return <div key={network} className="cf-rail" style={tone(color)}>
          <b>{network}</b>
          <div>
            <i aria-hidden style={{left:percent((first+.5)/3), width:percent((last-first)/3)}}/>
            {members.map((linked,j) => <span key={j} data-linked={linked} data-alert={!!existing && !i && j===2 && linked}>
              <em key={String(linked)} aria-hidden/>
              <span className="sd-sr">{['front','api','db'][j]}{linked ? '已选择' : '未选择'}</span>
            </span>)}
          </div>
        </div>
      })}
    </div>
    <Hint><Token color={frontToApi ? 'green' : 'muted'}>front → api {frontToApi ? '可达' : '未通'}</Token>　<Token color={apiToDb ? 'green' : 'muted'}>api → db {apiToDb ? '可达' : '未通'}</Token></Hint>
  </Lab>
}

const scenes: Record<string, ComponentType> = {
  'c1.1': Project, 'c1.2': ImageSource, 'c1.3': Dns, 'c1.4': Startup,
  'c2.1': Variables, 'c2.2': Grants, 'c2.3': Storage, 'c2.4': Networks,
}

export default function ComposeFoundation({lesson}: SceneProps) {
  const Scene = scenes[lesson.id]
  return Scene ? <section key={lesson.id} className="sd-lab cf-foundation" aria-label={lesson.title} data-compose-scene={lesson.id}>
    <Scene/>
  </section> : null
}
