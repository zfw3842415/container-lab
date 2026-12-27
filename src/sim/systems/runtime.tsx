import {useState} from 'react'
import {Box, CloudDownload, Container, Cpu, HardDrive, Image, Layers, RefreshCw, Server, SquareTerminal} from 'lucide-react'
import {Bench, Choice, Diagram, Flip, Legend, Meter, Row, Slider, Station, signal, type Tone} from './kit'
import {imagePlan, overheads, restart, runtimeFit} from './models'

export function KubeletRestart() {
  const [event,setEvent] = useState(1)
  const [mode,setMode] = useState(1)
  const {recreate,exited,phase} = restart(event,mode)
  const note = !exited?'就绪探针失败会影响接收流量的资格。进程并未退出，重启策略暂时没有触发。'
    :recreate?'节点为同一 Pod 创建新容器实例。假设它正常运行并通过就绪检查，Pod UID 不变。'
    :'本次退出不符合重启条件。假设这是没有上层控制器的单容器 Pod，容器不会再启动。'
  return <Bench label="单次事件后的动作" value={recreate?'重建容器':!exited?'仅标记未就绪':'不重启'}
    tone={recreate?'green':phase==='Failed'?'red':'blue'} note={note}
    task="保留 OnFailure，对比非零退出和单纯就绪失败的差异。"
    controls={<>
      <Choice label="单容器 Pod 的事件" value={event} change={setEvent} options={['退出 0','退出 1','未就绪']}/>
      <Choice label="Pod 策略 · 无容器级覆盖" value={mode} change={setMode} options={['Always','OnFailure','Never']}/>
    </>}>
    <div className="ss-sandbox">
      <div className="ss-identity"><span>Pod UID · p21</span><b>{phase}</b></div>
      <Row key={event+'-'+mode} points={[
        {icon:Container,title:'容器 c1',detail:!exited?'未就绪':event===0?'exit 0':'exit 1',tone:event===0?'blue':'orange'},
        {icon:Cpu,title:'kubelet',detail:['Always','OnFailure','Never'][mode]},
        {icon:recreate?RefreshCw:Box,title:recreate?'容器 c2':'容器 c1',detail:recreate?'已重启':exited?'已终止':'仍在运行',tone:recreate?'green':'muted'},
      ]} paths={['blue',recreate?'green':'muted']}/>
    </div>
  </Bench>
}

export function CriImage() {
  const [cache,setCache] = useState(false)
  const [online,setOnline] = useState(true)
  const [never,setNever] = useState(false)
  const {run,pull,result} = imagePlan(cache,online,never)
  const remoteTone:Tone = pull ? signal(online) : 'muted'
  return <Bench label="业务容器结果" value={result} tone={signal(run)}
    note={cache?'节点已有业务镜像，两种策略都可直接使用本地缓存。沙箱镜像在本例中始终可用。'
      :never?'节点没有该镜像，Never 禁止尝试拉取。沙箱已就绪，业务容器仍无法创建。'
      :online?'本地未命中，ImageService 拉取镜像。随后才能创建并启动容器，假设其余步骤正常。'
      :'需要拉取镜像但仓库不可达，首次拉取失败。连续重试可能进入 ImagePullBackOff。'}
    task="在仓库离线时切换缓存状态，判断哪种组合仍能启动。"
    controls={<>
      <Flip label="镜像拉取策略" value={never} change={setNever} options={['IfNotPresent','Never']}/>
      <Flip label="本地缓存" value={cache} change={setCache} options={['未命中','已有']}/>
      <Flip label="镜像仓库" value={online} change={setOnline} options={['离线','在线']}/>
    </>}>
    <Diagram wires={[
      ['M15 25C32 25 31 65 50 65',cache?'green':'muted'],
      ['M15 104C32 104 31 65 50 65',remoteTone],
      ['M50 65H85',signal(run)],
    ]}>
      <Station x={15} y={25} point={{icon:HardDrive,title:'本地镜像',detail:cache?'命中':'缺失',tone:cache?'green':'muted'}}/>
      <Station x={15} y={104} point={{icon:CloudDownload,title:'远端仓库',detail:!pull?'未请求':online?'拉取成功':'不可达',tone:remoteTone}}/>
      <Station x={50} y={65} point={{icon:Image,title:'镜像服务',detail:run?'镜像可用':'准备失败',tone:signal(run)}}/>
      <Station x={85} y={65} point={{icon:SquareTerminal,title:'业务容器',detail:run?'运行中':'未创建',tone:run?'green':'muted'}}/>
    </Diagram>
  </Bench>
}

export function RuntimeLayers() {
  const [kind,setKind] = useState(1)
  const [budget,setBudget] = useState(768)
  const {cost,count,left} = runtimeFit(kind,budget)
  const kernel = ['宿主机内核','客户机内核','用户态 Sentry'][kind]
  return <Bench label="按内存可容纳的 Pod 数" value={count+' 个'}
    note={`每个应用请求 128Mi，示例 RuntimeClass 加 ${overheads[kind]}Mi，共 ${cost}Mi。放入 ${count} 个后剩 ${left}Mi。这组开销是假设值，不代表性能测试。`}
    task="固定 768Mi，切换运行时，比较处理系统调用的组件和调度开销。"
    controls={<>
      <Choice label="沙箱实现" value={kind} change={setKind} options={['普通','Kata','gVisor']}/>
      <Slider label="内存预算" value={budget} change={setBudget} min={256} max={1536} step={64} unit="Mi"/>
    </>}>
    <div className="ss-layers">
      <div key={kind} className="ss-layer-stack">
        <span data-ss-tone="blue"><Layers size={15}/>应用进程</span>
        <span data-ss-tone={kind?'orange':'green'}>{kernel}</span>
        {!!kind && <span data-ss-tone="muted"><Server size={13}/>{kind===1?'虚拟化与宿主机':'宿主机接口'}</span>}
      </div>
      <div className="ss-layer-usage">
        <div className="ss-capacity" aria-hidden>
          {Array.from({length:count},(_,i)=><div key={kind+'-'+i} style={{width:`${100*cost/budget}%`}}>
            <Meter max={cost} parts={[[128,'blue'],[overheads[kind],'orange']]}/>
          </div>)}
        </div>
        <Legend items={[['应用','blue'],['附加开销','orange']]}/>
      </div>
    </div>
  </Bench>
}
