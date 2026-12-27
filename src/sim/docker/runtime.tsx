import { useState } from 'react'
import { CloudDownload, Container, File, Folder, HardDrive, Layers, Lock, Server, Terminal } from 'lucide-react'
import { boot, bundleWrite, countVisits, criList, pull } from './models'
import { Actions, Act, Branch, Choose, ColorKey, Hint, Lab, Meter, Path, Slider, tone } from './ui'

export function Nginx() {
  const [foreground,setForeground] = useState(0)
  const [publish,setPublish] = useState(1)
  const [edition,setEdition] = useState(0)
  const reachable = foreground && publish
  return <Lab goal="让本机收到 edition-17 首页" done={!!(reachable&&edition)} warn={!reachable}
    result={!foreground?'容器退出':!publish?'无端口映射':'HTTP 200'}
    controls={<>
      <Choose label="Nginx 进程" value={foreground} set={setForeground} items={['转入后台','前台运行']}/>
      <Choose label="宿主 18080" value={publish} set={setPublish} items={['未发布','映射 :80']}/>
      <Choose label="首页内容" value={edition} set={setEdition} items={['默认','版本 17']}/>
    </>} note={!foreground?'本例直接启动 Nginx。daemon on 使原主进程退出，容器随之结束。改用 daemon off 保持前台运行。'
      : !publish?'服务在容器内部监听 80，但本机 18080 还没有发布到这个服务。'
      : edition?'状态码和首页标识都正确。检查访问日志还可确认命中的是这次请求。':'收到 200 表示有响应，但默认首页不能证明部署的是目标版本。'}>
    <div className="sd-http">
      <div><span/><span/><span/><code>127.0.0.1:18080</code></div>
      <article key={foreground+':'+publish+':'+edition}>
        <small>GET /</small>
        <b>{!foreground?'主进程已退出':!publish?'连接被拒绝':edition?'edition-17':'Welcome to nginx!'}</b>
        <em>{reachable ? '200 OK · text/html' : '无 HTTP 响应'}</em>
      </article>
    </div>
  </Lab>
}

export function Redis() {
  const [mode,setMode] = useState(1)
  const [count,setCount] = useState(3)
  const r = countVisits(mode,count)
  return <Lab goal="让每个请求都得到不同的计数" done={r.unique===count}
    result={'存储值 '+r.stored+' · 返回 '+r.unique+' 种'}
    controls={<>
      <Choose label="请求的执行方式" value={mode} set={setMode} items={['先读再写','INCR + GET','用 INCR 返回值']}/>
      <Slider label="并发请求" min={2} max={4} value={count} set={setCount}/>
    </>} note={['示例中所有请求先读到 40，再各自写 41。并发写入互相覆盖，少记了 '+(count-1)+' 次。','所有递增先完成，再分别 GET。数据库计数正确，各响应却都读到了最后的值。','直接使用每次 INCR 的返回值。本次调度按 A、B、C、D 的顺序处理实际到达的请求。'][mode]}>
    <div className="sd-count" key={mode+':'+count}>
      {r.responses.map((v,i)=><div key={i} style={{animationDelay:i*.085+'s'}}>
        <span>{String.fromCharCode(65+i)}</span>
        <span>{mode?'INCR → '+(41+i):'读 40'}</span>
        <span>{mode===0?'写 41':mode===1?'GET':'直接返回'}</span>
        <strong style={tone(mode===2?'green':'orange')}>{v}</strong>
      </div>)}
    </div>
    <Hint>初始计数 40　·　预期终值 {40+count}　·　实际 {r.stored}</Hint>
  </Lab>
}

export function Bundle() {
  const [read,setRead] = useState(1)
  const [mount,setMount] = useState(0)
  const [size,setSize] = useState(10)
  const outcome = bundleWrite(!!read,!!mount,size)
  const success = outcome.startsWith('写入')
  return <Lab goal="保持根只读，向临时目录写入 8 MiB" done={!!read && !!mount && size===8}
    warn={!success} result={outcome} controls={<>
      <Choose label="root.readonly" items={['false','true']} value={read} set={setRead}/>
      <Choose label="/tmp 挂载" items={['随根','tmpfs']} value={mount} set={setMount}/>
      <Slider label="写入大小" min={1} max={12} unit=" MiB" value={size} set={setSize}/>
    </>} note={!mount ? '没有额外挂载，/tmp 随根目录的读写属性。本例假定目录权限允许普通用户写入。'
      : size>8 ? '独立 tmpfs 的容量为 8 MiB。忽略元数据开销，这次请求仍超出 '+(size-8)+' MiB。'
      : 'cwd=/tmp，程序写 ticket 时命中独立挂载。只读根不会阻止写入这个另行挂载的 tmpfs。'}>
    <Path stops={[[read?Lock:Folder,'rootfs',read?'只读':'可写'],[mount?HardDrive:Folder,'/tmp',mount?'8 MiB':'随根',mount?'blue':'muted'],
      [File,'ticket',success?size+' MiB':'失败',success?'green':'red']]} blockedAt={success?3:2}/>
    <Meter total={12} marker={mount?8:undefined} label={mount?'tmpfs · 8 MiB':'计划写入'} tip={size+' MiB'}
      parts={[[mount?Math.min(size,8):size,!mount&&read?'red':'blue'],[mount?Math.max(0,size-8):0,'red']]}/>
  </Lab>
}

export function StartTime() {
  const [mode,setMode] = useState(1)
  const [now,setNow] = useState(320)
  const start = [200,500,800][mode]
  const b = boot(now,start)
  return <Lab goal="找到进程已运行但 HTTP 尚未就绪的时刻"
    done={b.status==='running'&&!b.available} result={b.status+' · '+(b.available?'200':'未就绪')}
    controls={<>
      <Choose label="发送 start 的时刻" value={mode} set={setMode} items={['200 ms','500 ms','800 ms']}/>
      <Slider label="当前时刻" min={0} max={1300} step={10} value={now} set={setNow} unit=" ms"/>
    </>} note={now<90?'运行时还在创建环境，尚无稳定的进程身份。':now<start?'已具备容器进程，仍在等待 start 请求。'
      :now<b.running?'start 已送达，运行时执行最后的同步。':!b.available?'用户程序已经执行。还需 '+(b.ready-now)+' ms 才首次通过就绪探测。'
      :'HTTP 就绪不属于 OCI 的 running 定义，本例由独立探测给出。'}>
    <Meter label="运行时 · 竖线为观察时刻" tip={now+' / 1300 ms'} marker={now} total={1300}
      parts={[[90,'muted'],[b.running-90,'orange','created'],[1300-b.running,'blue','running']]}/>
    <Meter label="应用就绪" tip={'首次 200 · '+b.ready+' ms'} marker={now} total={1300}
      parts={[[b.running,'muted'],[408,'blue','初始化'],[1300-b.ready,'green','可服务']]}/>
    <Hint>PID 7312 出现于 90 ms　·　exec 完成于 {b.running} ms</Hint>
  </Lab>
}

export function Snapshot() {
  const [cache,setCache] = useState(1)
  const [tasks,setTasks] = useState(1)
  const [classic,setClassic] = useState(0)
  const p = pull(cache,tasks,!!classic)
  return <Lab goal="用新版默认后端启动两个任务，补拉量为零" done={!classic&&cache===2&&tasks===2}
    result={'补拉 '+p.download+' MiB'} controls={<>
      <Choose label="存储后端" items={['containerd','经典驱动']} value={classic} set={setClassic}/>
      <Choose label="本地缓存" items={['空','仅 L0','L0 + L1']} value={cache} set={setCache}/>
      <Slider label="运行任务" value={tasks} max={4} set={setTasks}/>
    </>} note={(classic?'经典 overlay2 只保留解包后的层。':'默认 overlayfs 快照器解包后，还在内容库保留 10 MiB 压缩数据。')+
       '这里只比较完整拉取，忽略元数据和额外去重。每个任务写入 4 MiB。'}>
    <Path stops={[[CloudDownload,'避免下载',p.cached+' MiB'],[Layers,'解包只读层','40 MiB'],[Container,'任务写层',tasks+' × 4 MiB','green']]}/>
    <Meter label="完整拉取后的合计占用" tip={p.total+' MiB'} total={66}
      parts={[[p.blobs,'orange'],[40,'blue','40 MiB'],[p.extra,'green']]}/>
    <ColorKey items={[['orange','压缩内容'],['blue','只读层'],['green','私有变化']]}/>
  </Lab>
}

export function Sandbox() {
  const [fault,setFault] = useState(0)
  const [repair,setRepair] = useState(0)
  const selection = <Choose label="观察的故障" items={['Web 退出','沙箱失效','缺少流式方法']} value={fault} set={i=>{setFault(i);setRepair(0)}}/>
  if (fault === 2) {
    const method = criList(repair !== 2,repair === 0)
    return <Lab goal="保留 CRI v1，兼容旧列表方法" done={repair===1} warn={repair===2}
      result={repair===0?'流式调用不支持':method} controls={<>{selection}
        <Choose label="模拟协商" items={['尝试流式','回退列表','改用旧 API']} value={repair} set={setRepair}/>
      </>} note={repair===1?'kubelet 在该服务上自动改用单次响应，缓存回退结果直至自身重启。Pod 无需重建。':repair===2?
        '缺少流式方法不等于不支持 CRI v1。若只提供旧版 API，kubelet 无法正常注册节点。':'运行时支持 CRI v1，尚未实现 StreamContainers。选择符合当前 kubelet 的兼容行为。'}>
      <Path stops={[[Terminal,'kubelet','列举容器'],[Server,'接口',repair===2?'旧版':'CRI v1',repair===2?'red':'blue'],
        [Container,'容器清单',repair===1?'W1 · L1':'未取得',repair===1?'green':'muted']]} blockedAt={repair===1?3:2}/>
    </Lab>
  }
  const replaced = repair === 2
  const healthy = !fault || replaced
  const running = healthy && repair>0
  const log = replaced?'L2':'L1'
  const web = replaced?'W3':running?'W2':'W1'
  return <Lab goal={fault?'让失效的沙箱和两个容器恢复':'只替换故障的 Web 实例'} done={fault?replaced:repair===1}
    result={running?(replaced?'S18':'S17')+' · 2 / 2':healthy?'S17 · 1 / 2':'沙箱失效'} warn={!healthy}
    controls={<>
      {selection}
      <Actions label="模拟 kubelet 的恢复请求">
        <Act onClick={()=>setRepair(1)} disabled={!!repair}>只重建 Web</Act>
        <Act onClick={()=>setRepair(2)} disabled={replaced}>重建沙箱</Act>
        {repair>0 && <Act onClick={()=>setRepair(0)}>回到故障</Act>}
      </Actions>
    </>} note={!healthy ? repair===1?'CreateContainer 需要可用的沙箱 ID。S17 已失效，单独替换 Web 无法恢复共享网络。':'共享网络不可用。需准备新的 PodSandbox，再在其中创建两个容器。'
      : replaced ? fault?'RunPodSandbox 返回 S18。新实例各自引用这个新沙箱。':'服务已恢复，但 L1 也被替换了。回到故障时刻，试用影响更小的操作。'
      : running ? 'S17 和 L1 仍然可用。kubelet 按策略创建 W2 并启动，原有共享环境保持不变。'
      : '只有 W1 退出。沙箱网络和日志任务仍在运行，可分别管理容器的生命周期。'}>
    <Branch root={'PodSandbox · '+(replaced?'S18':'S17')+' · '+(healthy?'Ready':'失效')} leaves={[
      [Server,'Web · '+web,running?'运行':'已退出',running?'green':'red'],
      [Terminal,'Log · '+log,healthy?'运行':'需重建',healthy?'green':'muted']
    ]}/>
  </Lab>
}
