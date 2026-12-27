import {useState} from 'react'
import {Box, ClipboardCheck, CodeXml, Database, FileCheck2, FileStack, Globe, Layers, Network, RotateCcw, Server, SquareDashed, Workflow} from 'lucide-react'
import {Act, Bench, Choice, Diagram, Flip, Measure, Slider, Station, Tiles, signal} from './kit'
import {ownership,reconcile,rollout,writers} from './models'
import {Plot} from './observability'

export function Reconnect() {
  const [retry,setRetry] = useState(true)
  const [dedup,setDedup] = useState(false)
  const applied = retry && !dedup ? 2 : 1
  const ok = retry && dedup
  return <Bench label="同一业务请求的写入次数" value={`${applied} 次 · ${!retry?'结果待确认':ok?'已去重':'重复写入'}`}
    tone={!retry?'orange':signal(ok)}
    note={!retry?'第一次写入已提交但响应丢失，客户端无法从超时判断成败。需要另行查询结果。'
      :dedup?'新副本收到同一个请求号。共享存储原子地检查并返回原有结果，不再重复写入。'
      :'Service 让客户端找到新副本，但重试会再次写入。仅有稳定地址无法保证业务只处理一次。'}
    task="让客户端重连，再打开共享去重，比较账本记录数。"
    controls={<>
      <Flip label="响应丢失后的动作" options={['等待查询','重连并重试']} value={retry} change={setRetry}/>
      <Flip label="服务端按请求号去重" options={['关闭','共享去重']} value={dedup} change={setDedup}/>
    </>}>
    <Diagram wires={[
      ['M14 64C32 64 28 25 50 25H86V64','blue'],
      ['M14 64C32 64 28 103 50 103C72 103 68 64 86 64',retry?ok?'green':'orange':'muted'],
    ]}>
      <Station x={14} y={64} point={{icon:Globe,title:'请求 r42',detail:'稳定地址'}}/>
      <Station x={50} y={25} point={{icon:Server,title:'旧副本',detail:'已提交'}}/>
      <Station x={50} y={103} point={{icon:Server,title:'新副本',detail:!retry?'未请求':dedup?'返回原结果':'再次写入',tone:retry?ok?'green':'orange':'muted'}}/>
      <Station x={86} y={64} point={{icon:Database,title:'共享账本',detail:`${applied} 条记录`,tone:signal(applied===1)}}/>
    </Diagram>
  </Bench>
}

export function Reconciler() {
  const [state,setState] = useState({goal:3, live:2, gen:4, seen:3})
  const {goal,live,gen,seen} = state
  const synced = goal===live && gen===seen
  const step = () => setState(s=>({...s, live:reconcile(s.goal,s.live),seen:s.gen}))
  return <Bench label="控制器观察状态" value={synced?'已经收敛':gen!==seen?'新目标待观察':'还需调谐'} tone={synced?'green':'orange'}
    note={`目标代次 ${gen}，最近观察到 ${seen}。${goal===live ? gen===seen?'此时重复调谐无需改动。':'数量相同仍需确认新目标。':`差 ${Math.abs(goal-live)} 个副本。本例每轮最多${goal>live?'补建':'缩减'} 1 个副本。`}`}
    task="调到目标数量后模拟一次故障，观察副本数和代次是否都发生变化。"
    controls={<>
      <Slider label="目标副本" value={goal} max={6} change={n=>setState(s=>({...s,goal:n,gen:s.gen+1}))}/>
      <div className="ss-actions">
        <Act onClick={step} disabled={synced}><RotateCcw size={14}/>调谐一轮</Act>
        <Act disabled={live===0} onClick={()=>setState(s=>({...s,live:Math.max(0,s.live-1)}))}>故障 −1</Act>
      </div>
    </>}>
    <Measure name="spec" parts={[[goal,'blue']]} value={goal+' 个'} max={6}/>
    <Measure name="实际副本" parts={[[live,live===goal?'green':'orange']]} value={live+' 个'} max={6} tone={live===goal?'green':'orange'}/>
    <Tiles count={6} dense render={i=>i<live
      ? {icon:Box,tone:i<goal?'green':'orange',label:i<goal?'存在':'多余'}
      : {icon:SquareDashed,tone:i<goal?'blue':'muted',label:i<goal?'待补':'空位'}}/>
  </Bench>
}

export function FieldOwners() {
  const [mode,setMode] = useState(2)
  const [desired,setDesired] = useState(5)
  const {history,conflict} = writers(mode,desired)
  return <Bench label="replicas 的连续写入" value={conflict?'反复改写':'数值稳定'} tone={signal(!conflict)}
    note={`平台希望维持 2 个，HPA 建议 ${desired} 个。${conflict?'两方轮流覆盖同一字段，目标来回跳变。':mode===2?'当前值恰好相等，仍有两方可以改同一个字段。':'当前只有一方负责副本数，另一方跳过写入。'}`}
    task="让两方同时控制，再改成只由 HPA 负责，比较六轮观测。"
    controls={<>
      <Choice label="负责写入的控制器" options={['仅平台','仅 HPA','双方']} value={mode} change={setMode}/>
      <Slider label="HPA 建议副本" value={desired} max={6} change={setDesired}/>
    </>}>
    <Plot values={history} ymax={6} captions={['起点','HPA','平台','HPA','平台','HPA','平台']}/>
  </Bench>
}

export function Definitions() {
  const [missing,setMissing] = useState(0)
  const [replicas,setReplicas] = useState(2)
  const component = missing!==1
  const trait = missing!==2
  const valid = component && trait
  return <Bench label="Application 渲染结果" value={valid?`生成 ${replicas} 个副本`:'缺少类型定义'} tone={signal(valid)}
    note={valid?'组件定义提供 Web 工作负载，scaler 特征配置副本数。模拟从一份新应用开始，假设发布后副本均可用。'
      :component?'组件类型存在，但平台找不到 scaler 的定义，因此无法解释这条伸缩要求。':'只有 Application 对象还不够。平台缺少把 webservice 参数转换为实际工作负载的定义。'}
    task="先改副本数，再移除特征定义，查看原来的参数是否还能生效。"
    controls={<>
      <Choice label="平台能力" options={['齐全','缺组件','缺特征']} value={missing} change={setMissing}/>
      <Slider label="scaler 的副本数" value={replicas} max={5} change={setReplicas}/>
    </>}>
    <Diagram wires={[
      ['M14 64C30 64 30 25 50 25',signal(component)],
      ['M14 64C30 64 30 103 50 103',signal(trait)],
      ['M50 25C70 25 70 64 86 64',valid?'blue':'muted'],
      ['M50 103C70 103 70 64 86 64',valid?'blue':'muted'],
    ]}>
      <Station x={14} y={64} point={{icon:FileStack,title:'应用',detail:'landing'}}/>
      <Station x={50} y={25} point={{icon:Layers,title:'组件定义',detail:component?'webservice':'缺失',tone:signal(component)}}/>
      <Station x={50} y={103} point={{icon:Workflow,title:'特征定义',detail:trait?`scaler × ${replicas}`:'缺失',tone:signal(trait)}}/>
      <Station x={86} y={64} point={{icon:Box,title:'工作负载',detail:valid?`Pod × ${replicas}`:'未生成',tone:valid?'green':'muted'}}/>
    </Diagram>
  </Bench>
}

const reviewItems = [
  {icon:CodeXml, label:'内容评审'},
  {icon:FileCheck2, label:'A 批准'},
  {icon:FileCheck2, label:'B 批准'},
  {icon:ClipboardCheck, label:'CI 通过'},
]

export function Review() {
  const [multi,setMulti] = useState(true)
  const [checks,setChecks] = useState([true,true,false,true])
  const {eligible,covered} = ownership(multi,checks)
  const pending = reviewItems.filter((_,i)=>!checks[i] && (i!==2 || multi))
  return <Bench label="模拟 PR 合并条件" value={eligible?'条件齐全':`还差 ${pending.length} 项`} tone={eligible?'green':'orange'}
    note={eligible?'本例假设其他仓库条件也已满足，可以进入合并队列。这里不会提交或修改真实仓库。'
      :`还需完成${pending.map(item=>item.label).join('、')}。${covered?'批准范围已覆盖，评审和 CI 仍需独立检查。':'本例两目录没有共享批准者，需分别覆盖。'}`}
    task="点按条件图标，比较单目录和跨目录改动需要哪些批准。"
    controls={<Flip label="改动范围" options={['只改目录 A','同时改 A 和 B']} value={multi} change={setMulti}/>}>
    <div className="ss-devices" role="group" aria-label="贡献检查项">
      {reviewItems.map(({icon:Icon,label},i)=>{
        const skip = i===2 && !multi
        return <button type="button" disabled={skip} key={label} data-ss-tone={skip?'muted':checks[i]?'green':'orange'}
          aria-pressed={!skip&&checks[i]} onClick={()=>setChecks(old=>old.map((c,j)=>i===j?!c:c))}>
          <span className="ss-stamp"><Icon size={23} strokeWidth={1.75}/></span>
          <span>{label}</span><small>{skip?'无需':checks[i]?'已完成':'待完成'}</small>
        </button>
      })}
    </div>
  </Bench>
}

export function Release() {
  const [updated,setUpdated] = useState(3)
  const [selector,setSelector] = useState(1)
  const members = rollout(updated,selector)
  const count = members.filter(m=>m.active).length
  return <Bench label="4 个就绪副本中的服务端点" value={count+' / 4'} tone={count===4?'green':count?'orange':'red'}
    note={`所有 Pod 都带 app=web。当前 v1 有 ${4-updated} 个，v2 有 ${updated} 个。${!count?'入口没有后端，继续增加相同版本也无法修复筛选条件。':selector?'只有匹配版本的副本接流量。':'选择稳定身份后，两版均可接流量。'}`}
    task="把发布进度拉到 4，验证只选旧版会发生什么，再恢复单入口滚动发布。"
    controls={<>
      <Slider label="已替换为 v2 的 Pod" value={updated} min={0} max={4} change={setUpdated}/>
      <Choice label="Service 的选择范围" value={selector} change={setSelector} options={['全部 web','仅 v1','仅 v2']}/>
    </>}>
    <Diagram wires={members.map((m,i)=>[`M50 26C50 70 ${12.5+i*25} 45 ${12.5+i*25} 102`,m.active?'green':'muted'])}>
      <Station x={50} y={26} point={{icon:Network,title:'Service',tone:signal(count>0)}}/>
      {members.map((m,i)=><Station key={i} x={12.5+i*25} y={102} point={{icon:Box,title:m.current?'v2':'v1',detail:m.active?'接流量':'未选中',tone:m.active?'green':'muted'}}/>)}
    </Diagram>
  </Bench>
}
