import { useState } from 'react'
import { Box, Cable, Cloud, Container, Network, Package, Router, Server, Waypoints } from 'lucide-react'
import { Bench, Choice, Diagram, Flip, Legend, Meter, Slider, Station, Tiles, signal, type Tone } from './kit'
import { encap, ipPool, nextHop, routes } from './models'

export function Bridge() {
  const [dest,setDest] = useState(1)
  const [warm,setWarm] = useState(false)
  const {local,gateway,arp,ip,neighbor} = nextHop(dest,warm)
  return <Bench label="第一跳" value={local?'回环 lo':gateway?'默认网关':'同网段的 B'}
    note={local ? '回环请求留在 A 的网络空间，不经过 veth，也不查询邻居表。'
      : `IP 目的地是 ${ip}。发送前${arp?'用 ARP 查询':'从邻居记录读取'} ${neighbor} 的 MAC。${gateway?'后续由网关转发。':''}`}
    task="把目标从 B 换成远端 C，观察下一跳和最终目的 IP 有何不同。"
    controls={<>
      <Choice label="目标地址" value={dest} change={setDest} options={['本机','同网段 B','远端 C']}/>
      <Flip label="下一跳邻居表" value={warm} change={setWarm} options={['无记录','已缓存']}/>
    </>}>
    <Diagram wires={[
      ['M14 64C0 64 0 10 14 10S28 64 14 64',local?'blue':'muted'],
      ['M14 64H47',local?'muted':'blue'],
      ['M47 64C61 64 57 25 85 25',local?'muted':gateway?(arp?'orange':'muted'):'green'],
      ['M47 64C61 64 57 104 85 104',local?'muted':gateway?'green':arp?'orange':'muted'],
    ]}>
      <Station x={14} y={64} point={{icon:Container,title:'容器 A',detail:local?'lo':'eth0'}}/>
      <Station x={47} y={64} point={{icon:Network,title:'网桥',detail:local?'未经过':arp?'先广播':'直接单播',tone:local?'muted':'blue'}}/>
      <Station x={85} y={25} point={{icon:Box,title:'同网段 B',detail:'10.8.1.9',tone:dest===1?'green':'muted'}}/>
      <Station x={85} y={104} point={{icon:Router,title:'网关',detail:'10.8.1.1',tone:gateway?'green':'muted'}}/>
    </Diagram>
  </Bench>
}

export function Tunnel() {
  const [inner,setInner] = useState(1440)
  const [v6,setV6] = useState(false)
  const {overhead,total,spare,maxPayload} = encap(inner,v6)
  const fits = spare>=0
  return <Bench label="封装后的 IP 包" tone={signal(fits)} value={`${total} B · ${fits?'可通过':'超出 MTU'}`}
    note={`外层 IP ${v6?40:20} + UDP 8 + VXLAN 8 + 内层以太网 14 = ${overhead} B。${fits?'还可多放':'需减少'} ${Math.abs(spare)} B，假设全程 MTU 为 1500，不分片。`}
    task={`把内层包调到 ${maxPayload} B，再增加 10 B。`}
    controls={<>
      <Slider label="内层 IP 包" value={inner} min={1100} max={1500} step={10} unit=" B" change={setInner}/>
      <Flip label="底层协议" value={v6} change={setV6} options={['IPv4','IPv6']}/>
    </>}>
    <div className="ss-packet">
      <Diagram wires={[
        ['M14 34H50','blue'],
        ['M50 34H86',signal(fits)],
      ]}>
        <Station x={14} y={34} point={{icon:Package,title:`${inner} B`}}/>
        <Station x={50} y={34} point={{icon:Cloud,title:`+${overhead} B`,tone:'orange'}}/>
        <Station x={86} y={34} point={{icon:Server,title:fits?'节点 B':'受阻',tone:signal(fits)}}/>
      </Diagram>
      <div className="ss-packet-width">
        <Meter parts={[[inner,'blue'],[Math.min(1500-inner,overhead),'orange'],[Math.max(0,-spare),'red']]} max={1600} threshold={1500}/>
        <Legend items={[['内层包','blue'],['封装','orange'],['超过 1500 B','red']]}/>
      </div>
    </div>
  </Bench>
}

export function Ipam() {
  const [pods,setPods] = useState(4)
  const [each,setEach] = useState(2)
  const {ready,containers,waiting} = ipPool(pods,each)
  return <Bench label="本节点可分配地址" tone={signal(waiting===0)} value={`已用 ${ready} / 5`}
    note={`假设地址池只含 .2 到 .6。${ready} 个沙箱共运行 ${containers} 个普通容器，${waiting===0?'地址够用。':`另有 ${waiting} 个 Pod 等待地址。`}`}
    task="先增加每个 Pod 的容器数，再增加 Pod 数，比较地址用量。"
    controls={<>
      <Slider label="请求的 Pod 数" value={pods} max={8} change={setPods}/>
      <Slider label="每个 Pod 的容器数" value={each} max={4} change={setEach}/>
    </>}>
    <Tiles count={5} render={i=>({icon:i<ready?Container:Cable, label:`.${i+2}`, tone:i<ready?'blue':'muted', detail:i<ready?`${each} 容器`:'空闲'})}/>
    <div className="ss-ip-bars" aria-hidden>{Array.from({length:5},(_,i)=>
      <span key={i}>{i<ready && Array.from({length:each},(_,j)=><i key={j}/>)}</span>)}</div>
  </Bench>
}

export function LayerThree() {
  const [mode,setMode] = useState(0)
  const [cross,setCross] = useState(true)
  const [reverse,setReverse] = useState(true)
  const {forward,roundTrip,tunnel} = routes(mode,cross,reverse)
  const back:Tone = !forward?'muted':signal(roundTrip)
  return <Bench label="双向通信" value={!forward?'去程不通':!roundTrip?'回程不通':'连接可建立'} tone={signal(roundTrip)}
    note={!forward?'不同二层网段的 B 无法直接作为下一跳。本例没有为 host-gw 设置中间路由。'
      : !reverse?'去程已到 B，返回 A 的路由缺失。只验证一个方向会漏掉这个问题。'
      : tunnel?'底层网络只需能送达两端节点，Pod 包封装在节点之间的 IP 包里。'
      : mode===1?'假设底层路由器已经通过 BGP 学到双向 Pod 前缀，数据包按路由直接转发。':'同一二层网络下，远端节点可以直接作为该 Pod 网段的下一跳。'}
    task="试着让不同网段的两端互通，再移除返回路由。"
    controls={<>
      <Choice label="转发方案" value={mode} change={setMode} options={['host-gw','底层 BGP','IPIP']}/>
      <Flip label="节点二层网络" value={cross} change={setCross} options={['同网段','跨网段']}/>
      <Flip label="回程路由" value={reverse} change={setReverse} options={['缺失','已配置']}/>
    </>}>
    <Diagram wires={[
      ['M14 64C30 10 70 10 86 64',signal(forward)],
      ['M86 64C70 150 30 150 14 64',back],
    ]}>
      <Station x={14} y={64} point={{icon:Server,title:'节点 A',detail:'10.8.1.0/24'}}/>
      <Station x={50} y={64} point={{icon:tunnel?Cloud:mode===0?Cable:Waypoints,title:['直连下一跳','底层路由','IPIP 隧道'][mode],tone:signal(forward)}}/>
      <Station x={86} y={64} point={{icon:Server,title:'节点 B',detail:'10.8.2.0/24',tone:forward?'green':'muted'}}/>
      <span className="ss-outward">去程 →</span><span className="ss-return">← 回程</span>
    </Diagram>
  </Bench>
}
