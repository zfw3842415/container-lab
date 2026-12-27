import { useState } from 'react'
import { Cpu, Gpu, LockKeyhole, ServerCrash, ShieldCheck } from 'lucide-react'
import { Bench, Choice, Flip, Legend, Measure, Slider, Tiles, signal, type Tone } from './kit'
import { assumption, candidates, cpuPeak, devicePool, preemption, rank } from './models'

export function ResourcePeak() {
  const [init,setInit] = useState(900)
  const [helper,setHelper] = useState(200)
  const [early,setEarly] = useState(false)
  const {preparing,main,effective,free} = cpuPeak(init,helper,early)
  const cap = early ? 2400 : 1400
  return <Bench label="Pod 有效 CPU 请求" tone={signal(free>=0)} value={`${effective}m`}
    note={`${early?"辅助容器先以原生 sidecar 启动，两阶段都要计入。":"辅助容器仅与主容器并行。"}未设 Pod 级预算，取并发峰值。节点${free>=0?'余下':'还缺'} ${Math.abs(free)}m。`}
    task="保持 900m + 200m，调整辅助容器的启动时机，观察是否放得下。"
    controls={<>
      <Slider label="初始化容器" value={init} min={100} max={1400} step={100} unit="m" change={setInit}/>
      <Slider label="辅助容器" value={helper} min={100} max={1000} step={100} unit="m" change={setHelper}/>
      <Flip label="辅助容器何时启动" value={early} change={setEarly} options={['业务期','初始化前']}/>
    </>}>
    <Measure name="初始化" parts={[[init,'blue'],[early?helper:0,'orange']]} max={cap} threshold={1000} value={preparing+'m'}/>
    <Measure name="业务阶段" parts={[[400,'blue'],[helper,'orange']]} max={cap} threshold={1000} value={main+'m'}/>
    <Measure name="有效请求" parts={[[effective,signal(free>=0)]]} tone={signal(free>=0)} max={cap} threshold={1000} value={effective+'m'}/>
    <Legend items={[['准备或主容器','blue'],['辅助容器','orange'],['竖线 1000m','muted']]}/>
  </Bench>
}

export function SchedulerCache() {
  const [free,setFree] = useState(2)
  const [state,setState] = useState(0)
  const {observed,available,fits} = assumption(free,state)
  return <Bench label="后续的 B 需要 2 核" value={fits?'可参与选址':'容量不足'} tone={signal(fits)}
    note={state===0 ? 'A 等待绑定时，缓存中已扣除它的 1 核。API 侧按已确认绑定计算的余量暂时多出 1 核。'
      :state===1?'A 绑定成功，临时假定由已确认记录接替。不能再扣一次。':'A 的绑定明确失败，缓存回滚后，B 可以按恢复的余量重新检查。'}
    task="把初始余量设为 2 核，依次比较绑定等待、成功和失败三种结果。"
    controls={<>
      <Slider label="节点初始余量" value={free} max={4} unit=" 核" change={setFree}/>
      <Choice label="A 的绑定状态" options={['等待','成功','失败']} value={state} change={setState}/>
    </>}>
    <Measure name="已确认余量" parts={[[observed,'blue']]} value={observed+' 核'} max={4} threshold={2}/>
    <Measure name="缓存余量" parts={[[available,signal(fits)]]} value={available+' 核'} tone={signal(fits)} max={4} threshold={2}/>
    <Tiles count={4} render={i=>i>=free ? {icon:LockKeyhole,label:'已占用',tone:'muted'}
      :i>=available ? {icon:Cpu,label:state===0?'暂记 A':'确认 A',tone:'orange'}
      :{icon:Cpu,label:'可承诺',tone:'green'}}/>
  </Bench>
}

export function Scores() {
  const [weight,setWeight] = useState(2)
  const [ssd,setSSD] = useState(true)
  const {totals,winners} = rank(weight,ssd)
  const names = candidates.filter((_,i)=>winners[i]).map(c=>c.name)
  return <Bench label={names.length===1?'本轮最高分':'最高分并列'} value={`${names.join('、')} · ${Math.max(...totals)} 分`}
    note={`按示例权重计分。A 是 HDD，B 和 C 是 SSD。B 得 80 × ${weight} + 20，C 得 60 × ${weight} + 80。${names.length>1?'并列时还需决胜。':''}`}
    task="保持 SSD 硬条件，找出 B 与 C 恰好同分时的资源权重。"
    controls={<>
      <Slider label="资源评分权重" value={weight} max={5} unit=" 倍" change={setWeight}/>
      <Flip label="磁盘硬条件" value={ssd} change={setSSD} options={['不限','仅 SSD']}/>
    </>}>
    {candidates.map((c,i)=><Measure key={c.name} name={c.name + (c.ssd?' · SSD':' · HDD')}
      parts={[[c.space*weight,'blue'],[c.cache,'orange']]} max={100*weight+100}
      ghost={totals[i]<0} value={totals[i]<0?'已过滤':totals[i]+(winners[i]?' ✓':'')} tone={winners[i]?'green':'muted'}/>)}
    <Legend items={[['加权资源分','blue'],['镜像分','orange'],['浅色已过滤','muted']]}/>
  </Bench>
}

export function Preempt() {
  const [need,setNeed] = useState(3)
  const [can,setCan] = useState(true)
  const {evict,passes,possible} = preemption(need,can)
  return <Bench label="单节点抢占评估" value={evict?'可提名':passes?'直接放置':'继续等待'} tone={passes ? evict?'orange':'green':'red'}
    note={evict ? '一个低优先级任务占两核。它要整体退出，等待宽限期结束并重新检查后才可能绑定。'
      : passes ? '空闲的一核已经够用，无需终止任何任务。'
      : `允许调配的上限为 ${possible} 核。${can?'即使移除低优先级任务也不够，保留原任务。':'Never 不允许主动抢占。'}`}
    task="从请求 3 核改成 4 核，观察低优先级任务会不会被无效抢占。"
    controls={<>
      <Slider label="紧急任务请求" value={need} max={6} unit=" 核" change={setNeed}/>
      <Flip label="抢占策略" value={can} change={setCan} options={['Never','允许抢占']}/>
    </>}>
    <Tiles count={6} dense render={i=> i===0 ? {icon:Cpu,tone:'green',label:'空闲'}
      :i<3 ? {icon:Cpu,tone:evict?'orange':'blue',label:evict?'拟让位':'低优'}
      :{icon:ShieldCheck,tone:'muted',label:'高优'}}/>
    <Measure name="可用上限" parts={[[1,'green'],[possible-1,'orange']]} value={possible+' 核'} max={6} tone="green"/>
    <Measure name="本次请求" parts={[[need,signal(passes)]]} value={need+' 核'} max={6} tone={signal(passes)}/>
  </Bench>
}

export function Devices() {
  const [health,setHealth] = useState([true,true,true,false])
  const [need,setNeed] = useState(2)
  const {free,assigned,allocatable} = devicePool(health,need)
  const ok = assigned.length===need
  return <Bench label="新任务分配模拟" value={ok ? assigned.map(i=>'G'+i).join(' + ') : '设备不足'} tone={signal(ok)}
    note={`总数 4，健康设备 ${allocatable}，G0 已分配。新任务可申请 ${free.length} 张。${ok?'模拟按编号选卡。':'数量不足时整组等待。'}`}
    task="点按 G1 至 G3 改变健康状态，观察可分配数与已用数的区别。"
    controls={<Slider label="新任务请求的 GPU" value={need} max={4} unit=" 张" change={setNeed}/>}>
    <div className="ss-devices" role="group" aria-label="设备健康状态">
      {health.map((up,i)=>{
        const picked = assigned.includes(i)
        const tone:Tone = !i?'muted':!up?'red':picked?'green':'blue'
        const state = !i?'已占用':!up?'故障':picked?'拟分配':'空闲'
        const Icon = up?Gpu:ServerCrash
        return <button key={i} type="button" data-ss-tone={tone} disabled={!i}
          aria-label={`G${i}，${state}${i?'，切换健康状态':''}`} aria-pressed={up}
          onClick={()=>setHealth(list=>list.map((prev,j)=>j===i?!prev:prev))}>
          <span className="ss-stamp"><Icon size={26} strokeWidth={1.65}/></span>
          <b>G{i}</b><small>{state}</small>
        </button>
      })}
    </div>
  </Bench>
}
