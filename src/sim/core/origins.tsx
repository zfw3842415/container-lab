import { useState } from 'react'
import { Boxes, Box, HardDrive, Monitor, Package, Network, Server, FileType2, FileCheck2, FileWarning, Binary, Terminal, Cpu, FolderOpen, SquareTerminal } from 'lucide-react'
import { Key, Lab, Pick, Slide, Row, Track, Chain, Cells, Status, round, ink } from './shared'
import { pack, quotaTime } from './models'

export function Buildpack() {
  const [kind, setKind] = useState(0)
  const [fonts, setFonts] = useState(0)
  const passes = Boolean(kind || fonts)
  return <Lab task="让三个环境都能显示票据上的汉字" outcome={passes ? '通过 3 / 3' : '通过 1 / 3'} tone={passes ? 'green' : 'amber'}
    controls={<>
      <Pick label="交付物" list={['仅源码', '镜像含字体']} value={kind} set={setKind}/>
      <Pick label="两台目标机的构建环境" list={['缺字体', '提供字体']} value={fonts} set={setFonts}/>
    </>}
    why={kind ? '字体已经进入镜像的用户空间。即使另一边的构建环境缺少字体，这次交付也能复用已测试的内容。'
      : fonts ? '构建环境补齐了字体。若下一台构建机漏装，依赖仍会再次缺失。' : '本地有字体，测试、验收环境却没有。试着把字体放进交付物，或明确声明构建依赖。'}>
    <Chain title={kind ? '应用 + 字体 → 同一份镜像' : '应用源码 → 各环境分别构建'} stops={[
      [Monitor, '本地', '发票', 'green'],
      [passes ? FileCheck2 : FileWarning, '测试', passes ? '发票' : '□□', passes ? 'green' : 'amber'],
      [passes ? FileType2 : FileWarning, '验收', passes ? '发票' : '□□', passes ? 'green' : 'amber']
    ]}/>
  </Lab>
}

export function LayerReuse() {
  const [changed, setChanged] = useState(0)
  const [cache, setCache] = useState(0)
  const sizes = [4, 36, 60]
  const reused = sizes.map((_, i) => Boolean(cache && i > changed))
  const sent = sizes.reduce((a, b, i) => a + (reused[i] ? 0 : b), 0)
  return <Lab task="只改业务层，让镜像少传 96 MB" outcome={sent + ' MB · ' + round(sent / 10) + ' 秒'} tone={sent === 4 ? 'green' : 'blue'}
    controls={<>
      <Pick label="内容变化" list={['业务层', '再改依赖', '全部层']} value={changed} set={setChanged}/>
      <Pick label="接收端" list={['空仓库', '已有上版']} value={cache} set={setCache}/>
    </>}
    why={(cache ? '按摘要复用 ' + (100-sent) + ' MB，只传缺少的层。' : '空仓库需要接收全部层。切到「已有上版」，观察哪些层可以复用。') + '按压缩后总量 100 MB、恒定 10 MB/s 估算，忽略连接和清单开销。'}>
    <div className="sc-layers">
      {sizes.map((n, i) => <Row key={n} label={['业务层', '依赖层', '基础层'][i]} end={(reused[i] ? '复用 ' : '传输 ')+n+' MB'}>
        <Track parts={[[n, reused[i] ? 'green' : 'blue']]} max={60}/>
      </Row>)}
    </div>
    <Key entries={[['blue','传输'],['green','摘要命中，复用']]}/>
  </Lab>
}

export function Placement() {
  const [size, setSize] = useState(3)
  const [count, setCount] = useState(2)
  const { free, placed, missing } = pack(size, count)
  const spare = free[0] + free[1]
  return <Lab task="让两个工作进程都能找到机器" outcome={placed+' / '+count+' 已放置'} tone={missing ? 'amber' : 'green'}
    controls={<>
      <Slide label="每个任务" hi={4} value={size} unit=" 核" set={setSize}/>
      <Slide label="独立任务" hi={4} value={count} unit=" 个" set={setCount}/>
    </>}
    why={missing ? '逐个尝试 A 和 B。还剩 '+spare+' 核，'+(spare >= size ? '总量足够，但没有单台机器容得下下一个任务。' : '剩余总量也不够再启动一份。') : '每个任务整体落在一台节点。试试把每个任务调到 4 核，即使总共还有 5 核也放不下。'}>
    {[3,2].map((n,i) => <Row key={n} label={'节点 '+(i ? 'B' : 'A')} end={'余 '+free[i]+' 核'}>
      <Cells list={[[n-free[i],'blue','占'],[free[i],'muted','空']]} limit={3}/>
    </Row>)}
    <Row label="任务" end={'等 '+missing+' 个'}><Cells limit={4} list={[[placed,'green','✓'],[missing,'amber','…']]}/></Row>
    <Key entries={[['blue','已分配'],['muted','空闲核'],['amber','等待']]}/>
  </Lab>
}

export function RuntimePath() {
  const [arch, setArch] = useState(0)
  const [runtime, setRuntime] = useState(0)
  const pass = runtime === 0 && arch > 0
  return <Lab task="在 ARM 节点启动 Linux 镜像" outcome={pass ? '容器已启动' : runtime ? 'CRI 不可用' : '缺少 arm64'} tone={pass ? 'green':'amber'}
    controls={<>
      <Pick label="镜像索引" list={['仅 amd64','双架构']} value={arch} set={setArch}/>
      <Pick label="节点接口" list={['CRI v1','仅 Engine','旧 CRI']} value={runtime} set={setRuntime}/>
    </>}
    why={runtime === 2 ? '只支持 v1alpha2 的旧端点无法满足 kubelet 的 CRI v1 要求。应升级运行时并核查 CRI 插件。' : runtime ? 'Docker Engine 自身不提供 CRI。可用 cri-dockerd 适配，也可选择提供 CRI v1 的 containerd。' : pass ? '运行时从索引中选择 arm64 清单。构建工具不必与运行节点上的容器引擎相同。' : '假设没有指令模拟。节点接口可用，但索引里只有 amd64，运行时找不到本机平台。'}>
    <Chain stops={[[Server,'节点','arm64'],[Network,'运行接口',runtime===2?'v1alpha2':runtime?'无 CRI':'CRI v1',runtime?'red':'green'],[Package,'仓库清单',runtime?'未请求':arch?'arm64':'amd64',runtime?'muted':arch?'green':'amber'],[Binary,'进程',pass?'运行中':'未启动',pass?'green':'muted']]}/>
  </Lab>
}

export function ProcessIds() {
  const [scope, setScope] = useState(1)
  const [exit, setExit] = useState(0)
  const rows = [['worker','4103','1','A'],['helper','4110','8','A'],['proxy','5120','1','B']]
  const visible = rows.filter(([, , ,ns]) => (!exit || ns !== 'A') && (scope === 0 || (scope === 1 ? 'A' : 'B') === ns))
  return <Lab task="找出两个容器中编号都为 1 的进程" outcome={visible.length+' 个可见进程'} tone={visible.length ? 'blue':'amber'}
    controls={<>
      <Pick label="观察位置" list={['宿主机','容器 A','容器 B']} value={scope} set={setScope}/>
      <Pick label="A 的一号进程" list={['运行','退出']} value={exit} set={setExit}/>
    </>}
    why={exit ? 'A 的 PID 1 退出后，其 PID 空间内的 helper 也会被内核终止。独立空间 B 不受影响。' : '只列出三个示例任务。容器各有独立编号。切到宿主机观察，同一个 worker 的外层编号为 4103。'}>
    <div className="sc-grid">
      <div><span>进程</span><span>归属</span><span>当前 PID</span><span>视图</span></div>
      {rows.map(r=>{const show=visible.includes(r);return <div key={r[0]} className={!show?'sc-faint':''}>
        <b>{r[0]}</b><span>{r[3]}</span>
        <b className="sc-animate" key={String(show)+scope}>{show ? r[scope===0?1:2] : '—'}</b>
        <Status tone={show?'blue':'muted'}>{show?'可见':exit && r[3]==='A'?'退出':'隐藏'}</Status>
      </div>})}
    </div>
  </Lab>
}

export function Quota() {
  const [budget,setBudget] = useState(50)
  const [threads,setThreads] = useState(1)
  const q = quotaTime(budget,threads)
  const x = q.run * 5
  const y = 94 - q.used * .39
  return <Lab task="把线程加倍，观察何时开始限流" outcome={'可运行 '+round(q.run)+' ms'} tone={q.idle ? 'amber' : 'green'}
    controls={<>
      <Slide label="每 100 ms 的 CPU 时间" lo={10} hi={200} step={10} unit=" ms" value={budget} set={setBudget}/>
      <Pick label="并发线程，每线程可用一核" list={['1','2','4']} value={[1,2,4].indexOf(threads)} set={i=>setThreads([1,2,4][i])}/>
    </>}
    why={'满负荷下合计用掉 '+round(q.used)+' ms CPU 时间，等效 '+round(q.cores)+' 核。'+(q.idle ? '本周期剩下 '+round(q.idle)+' ms 受到配额限制。' : '本周期没有提前耗尽配额。')}>
    <div className="sc-axis"><span>累计 CPU 时间</span><span>{budget} ms 额度</span></div>
    <svg className="sc-plot" viewBox="0 0 500 100" preserveAspectRatio="none" role="img" aria-label={'可运行 '+round(q.run)+' 毫秒，之后限流 '+round(q.idle)+' 毫秒'}>
      <rect x={x} y="4" width={500-x} height="90" fill={ink('amber')} opacity=".10"/>
      <path d={'M0 '+(94-budget*.39)+'H500'} stroke={ink('amber')} strokeWidth="1.5" strokeDasharray="4 5" fill="none"/>
      <path d="M0 94H500" stroke="var(--line)"/>
      <path d={'M0 94L'+x+' '+y+'H500V94Z'} fill={ink('blue')} opacity=".09"/>
      <path key={budget+'-'+threads} className="sc-draw" d={'M0 94L'+x+' '+y+'H500'} stroke={ink('blue')} strokeWidth="2.7" fill="none"/>
    </svg>
    <div className="sc-axis"><span>0 ms</span><span>50 ms</span><span>100 ms</span></div>
  </Lab>
}

export function Overlay() {
  const [op,setOp] = useState(0)
  const [size,setSize] = useState(32)
  const copy = op === 1
  const deleted = op === 2
  return <Lab task="只改一个字节，估算文件级复制成本" outcome={copy ? '复制 '+size+' MiB' : deleted?'新增遮挡标记':'复制 0 MiB'} tone={copy?'amber':'blue'}
    controls={<>
      <Pick label="甲对原文件执行一次操作" list={['读取','改写','删除']} value={op} set={setOp}/>
      <Slide label="下层文件大小" lo={4} hi={64} step={4} unit=" MiB" value={size} set={setSize}/>
    </>}
    why={copy?'这个模型按完整普通文件 copy-up 计算。甲修改上层副本，乙仍从镜像读取最初内容。':deleted?'从初始视图直接删除时，甲用 whiteout 遮住原路径。乙仍可读取下层。忽略元数据占用。':'读取命中只读层。切到改写，查看首次写入时的复制量。每次操作都从同一原始镜像开始。'}>
    <div className="sc-files">
      <div className="sc-filegroup"><span>甲的视图</span><Status tone={deleted?'amber':copy?'blue':'green'}>{['原文','新内容','文件缺失'][op]}</Status></div>
      <div className="sc-filegroup"><span>乙的视图</span><Status tone="green">原文</Status></div>
      <div className="sc-filelayer" key={op}><Box size={15}/>{['上层为空','独立副本','whiteout'][op]}</div>
      <div className="sc-filelayer"><Box size={15}/>上层为空</div>
      <div className="sc-baselayer"><HardDrive size={15}/>共用只读层 · {size} MiB</div>
    </div>
  </Lab>
}

export function Mounts() {
  const [mount,setMount] = useState(0)
  const [op,setOp] = useState(1)
  const visible = Boolean(mount || !op)
  return <Lab task="写入 42 后，换一个容器来读取" outcome={visible?'读取到 42':'文件不存在'} tone={visible?'green':'amber'}
    controls={<>
      <Pick label="/data 的位置" list={['容器写层','同一数据卷']} value={mount} set={setMount}/>
      <Pick label="读取动作" list={['原容器 exec','新建容器']} value={op} set={setOp}/>
    </>}
    why={op ? mount?'读写两次都指向卷 V。卷保留，镜像没有被改动。':'新容器有全新的写层，即使路径完全相同也没有旧记录。':'exec 在现有容器中启动进程，沿用当前挂载视图。换成新建容器后再比较。'}>
    <Chain title="/data/ticket" stops={[[Terminal,'写入','42'],[mount ? HardDrive : Boxes, '落点',mount?'卷 V':'写层 A','blue'],[op ? Cpu : SquareTerminal,'读取者',op?'容器 B':'容器 A',visible?'green':'amber'],[FolderOpen,'返回值',visible?'42':'ENOENT',visible?'green':'muted']]}/>
  </Lab>
}
