import { useState } from 'react'
import { Cable, Check, CircleOff, Cloud, Container, Database, FileCheck2, Files, HardDrive, Laptop, RotateCw, Server, X } from 'lucide-react'
import { Act, Bench, Choice, Diagram, Flip, Meter, Row, Slider, Station, signal, type Tone } from './kit'
import { bindVolume, csiStatus, inventory, localVolume, repeatCreate } from './models'

export function VolumeMatch() {
  const [size, setSize] = useState(5)
  const [multi, setMulti] = useState(false)
  const selected = bindVolume(size, multi)
  const available = selected >= 0
  return <Bench label="最小可用卷" value={available ? inventory[selected].name + ' · Bound' : 'Pending'}
    tone={signal(available)}
    note={available
      ? `绑定整块 ${inventory[selected].size}Gi 卷，容量差 ${inventory[selected].size-size}Gi 不再单独分配。两块盘均支持 RWO，同一节点可以有多个使用者。`
      : '没有匹配的空闲卷。该存储类只提供两块预置卷，不会自动创建新盘。'}
    task="保持 5Gi 请求，改成多节点读写，观察候选如何变化。"
    controls={<>
      <Slider label="PVC 容量下限" min={2} max={14} unit="Gi" value={size} change={setSize}/>
      <Flip label="访问要求" value={multi} change={setMulti} options={['单节点 RWO','多节点 RWX']}/>
    </>}>
    <div className="ss-disks">
      {inventory.map((disk,i)=>{
        const fits = size <= disk.size && (!multi || disk.multi)
        const chosen = selected === i
        const tone:Tone = chosen ? 'green' : fits ? 'muted' : 'red'
        return <div className="ss-drive" key={disk.name} data-ss-tone={tone}>
          <div className="ss-drive-head">
            <HardDrive size={20} aria-hidden/>
            <b>{disk.name}</b><span>{disk.size}Gi</span>
          </div>
          <Meter parts={[[Math.min(size,disk.size),tone]]} max={disk.size}/>
          <small>{disk.multi ? 'RWO + RWX' : 'RWO'}</small>
          <div>{chosen ? <Check size={13}/> : !fits ? <X size={13}/> : null}
            {chosen ? '已绑定' : fits ? '保持空闲' : size > disk.size ? '容量不足' : '模式不符'}</div>
        </div>
      })}
    </div>
  </Bench>
}

export function LocalDisk() {
  const [cpu, setCpu] = useState(3)
  const [delayed, setDelayed] = useState(false)
  const {selected, bound} = localVolume(cpu,delayed)
  const tone = (i:number):Tone => selected === i ? 'green' : bound === i ? 'red' : 'muted'
  return <Bench label="Pod 可运行位置" tone={signal(selected>=0)} value={selected < 0 ? '无可行节点' : '节点 ' + (selected === 0 ? 'A' : 'B')}
    task="申请 3 核，只改变 PVC 绑定时机，比较选址结果。"
    note={selected >= 0 ? '两块本地盘都够大。模拟器优先检查 A，每次调整都从一份新申领开始。'
      : delayed ? '两个节点都没有足够 CPU，延迟绑定也无法消除算力缺口。'
      : '即时绑定已经选了 A 的盘。即使 B 有空闲 CPU，也无法直接读取 A 的本地数据。'}
    controls={<>
      <Slider label="Pod 请求" value={cpu} change={setCpu} max={5} unit=" 核"/>
      <Flip label="绑定时机" value={delayed} change={setDelayed} options={['即时绑定','等消费者']}/>
    </>}>
    <Diagram wires={[
      ['M50 35H22 M22 76V103', tone(0)],
      ['M50 35H78 M78 76V103', tone(1)],
    ]}>
      <Station x={50} y={35} point={{icon:Container,title:`请求 ${cpu} 核`,detail:'1 个本地卷'}}/>
      {[0,1].map(i=><div key={i}>
        <Station x={i ? 78:22} y={35} point={{icon:Server,title:`${i?'B':'A'} 余 ${i?4:2} 核`,tone:tone(i)}}/>
        <Station x={i ? 78:22} y={103} point={{icon:HardDrive,title:i?'本地盘 B':'本地盘 A',detail:bound === i?'已绑定':'空闲',tone:bound === i?'blue':'muted'}}/>
      </div>)}
    </Diagram>
  </Bench>
}

export function CsiMount() {
  const [network, setNetwork] = useState(false)
  const [fault, setFault] = useState(1)
  const {attached, accessible, published} = csiStatus(network,fault)
  return <Bench label="容器挂载点" value={published?'可用':'未就绪'} tone={signal(published)}
    note={!accessible ? '本例云盘需要先挂接到节点。外部挂接器失败时，PV 仍可以是 Bound。'
      : !published ? '卷已能从节点访问，但节点驱动未完成 NodePublishVolume，容器还看不到目标路径。'
      : network ? '此驱动的 CSIDriver 声明 attachRequired=false，节点插件可直接发布目标目录。' : '挂接使节点能访问设备，发布才让容器看到目标目录。'}
    task="模拟挂接失败，再换成不需要挂接的文件卷。"
    controls={<>
      <Flip label="驱动类型" value={network} change={setNetwork} options={['块存储','文件卷']}/>
      <Choice label="模拟故障" value={fault} change={setFault} options={['正常','挂接失败','发布失败']}/>
    </>}>
    <Diagram wires={network
      ? [['M12.5 67C20 0 54 0 62.5 67','blue'],['M62.5 67H87.5',signal(published)]]
      : [['M12.5 67H37.5','blue'],['M37.5 67H62.5',signal(attached)],['M62.5 67H87.5',accessible ? signal(published) : 'muted']]}>
      <Station x={12.5} y={67} point={{icon:network ? Files:Cloud,title:'PV',detail:'Bound'}}/>
      <Station x={37.5} y={67} point={{icon:network ? CircleOff:Cable,title:'挂接',detail:network?'跳过':attached?'成功':'失败',tone:network?'muted':signal(attached)}}/>
      <Station x={62.5} y={67} point={{icon:Server,title:'节点发布',detail:!accessible?'等待':published?'成功':'失败',tone:!accessible?'muted':signal(published)}}/>
      <Station x={87.5} y={67} point={{icon:Container,title:'容器',detail:published?'/data':'未挂载',tone:published?'green':'muted'}}/>
    </Diagram>
  </Bench>
}

export function CsiRetry() {
  const [min, setMin] = useState(8)
  const [count, setCount] = useState(1)
  const {compatible,reused,errors} = repeatCreate(min,count)
  return <Bench label="同名创建请求" value={compatible ? '返回 vol-8' : 'ALREADY_EXISTS'} tone={signal(compatible)}
    note={`第一次已创建 8Gi 卷但响应丢失。之后 ${count} 次请求中，复用 ${reused} 次，冲突 ${errors} 次。后端始终只有 1 个卷。`}
    task="把下限改为 9Gi，模型会自动重试一次。观察同名创建能否让卷扩容。"
    controls={<>
      <Slider label="重试时的容量下限" value={min} min={4} max={12} unit="Gi" change={n=>{setMin(n);setCount(1)}}/>
      <div className="ss-actions">
        <Act onClick={()=>setCount(n=>n+1)} disabled={count>=9}><RotateCw size={15}/>再试一次</Act>
        <Act onClick={()=>setCount(1)} disabled={count===1}>重置为 1 次</Act>
      </div>
    </>}>
    <Row key={count} points={[
      {icon:Laptop,title:`请求 × ${count}`,detail:`至少 ${min}Gi`},
      {icon:FileCheck2,title:'同名校验',detail:compatible?'可复用':'容量冲突',tone:signal(compatible)},
      {icon:Database,title:'vol-8',detail:'8Gi × 1',tone:'green'},
    ]} paths={['blue',compatible?'green':'red']}/>
  </Bench>
}
