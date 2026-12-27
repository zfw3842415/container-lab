import { useState } from 'react'
import { Box, Cable, HardDrive, Lock, Monitor, Network, Router, Server } from 'lucide-react'
import { allocate, packet, poolStart, release, route } from './models'
import { Act, Actions, Choose, ColorKey, Hint, Lab, Meter, Path, Slider, tone } from './ui'

export function RouteChoice() {
  const [mask,setMask] = useState(0)
  const [target,setTarget] = useState(1)
  const [gw,setGw] = useState(1)
  const prefix = mask ? 28 : 29
  const last = [3,10,22][target]
  const r = route(last,prefix,!!gw)
  const reachable = r.hop !== null
  return <Lab goal="让 .2 直接解析 .10 的 MAC" done={r.direct && last===10} warn={!reachable}
    result={r.direct?'走直连路由':reachable?'下一跳 .1':'没有路由'}
    controls={<>
      <Choose label="目的 IP 末段" items={['.3','.10','.22']} value={target} set={setTarget}/>
      <Choose label="直连前缀" items={['/29','/28']} value={mask} set={setMask}/>
      <Choose label="默认网关" items={['无','有 .1']} value={gw} set={setGw}/>
    </>} note={'直连范围为 .0 到 .' + (mask?15:7) + '。' + (r.direct ? '前缀命中，ARP 查询目标自己的 MAC。模型只判断选路，不保证对方在线。'
      : reachable ? '目的不在直连范围，帧发给网关。IP 目的仍是 .'+last+'。' : '目标不在直连网段，也没有默认路由，因此不能选出下一跳。')}>
    <Path stops={[[Box,'容器','.2/'+prefix],[Router,'选路',r.direct?'/'+prefix:reachable?'/0':'未命中',reachable?'blue':'red'],
      [Network,'ARP 查询',reachable?'查 .'+r.hop:'未发包',reachable?r.direct?'green':'orange':'muted']]} blockedAt={reachable?3:2}/>
    <Hint>10.44.0.2　→　10.44.0.{last}</Hint>
  </Lab>
}

export function Endpoints() {
  const [front,setFront] = useState(1)
  const [data,setData] = useState(0)
  return <Lab goal="让 C17 只保留数据网" done={!!data&&!front} result={front+data+' 个端点'}
    controls={<>
      <Choose label="N17 前端网" items={['断开','连接']} value={front} set={setFront}/>
      <Choose label="N18 数据网" items={['断开','连接']} value={data} set={setData}/>
    </>} note={front && data ? '两个端点各有独立租约。若 N17 的 gw-priority 为 1，N18 为 0，默认网关优先走 N17。'
      : !data&&!front ? 'C17 还存在，两条连接都已解除，两个地址池都可重新分配原来的地址。'
      : data ? '仅保留 E2 及其租约。只有 C17 到 N17 的那条连接被解除。' : '先接入 N18，再断开 N17，就能避免出现没有任何端点的时刻。'}>
    <div className="sd-endpoints">
      <div className="sd-endpoint" data-live={!!front}><Network size={22} aria-hidden/><b>front</b><small>{front?'10.44.0.2':'L1 空闲'}</small></div>
      <div className="sd-endpoint" data-live="true"><Box size={26} aria-hidden/><b>C17</b><small>{front && data?'双网接入':front||data?'单网接入':'无连接'}</small></div>
      <div className="sd-endpoint" data-live={!!data}><HardDrive size={22} aria-hidden/><b>data</b><small>{data?'10.45.0.2':'L2 空闲'}</small></div>
      <span className="sd-link sd-link1" data-on={!!front}>E1</span><span className="sd-link sd-link2" data-on={!!data}>E2</span>
    </div>
    <Hint>默认网关　·　{front ? "N17 / .1" : data ? "N18 / .1" : "无"}</Hint>
  </Lab>
}

export function Pool() {
  const [pool,setPool] = useState(poolStart)
  const free = pool.owners.filter(x=>!x).length
  const reused = !!pool.owners[2] && pool.owners[2] !== 'L1'
  return <Lab goal="归还 .2 并分给新租约" done={reused} result={'空闲 ' + free + ' / 5'}
    controls={<Actions label="IPAM · 先点租约格归还，再申请">
      <Act primary onClick={()=>setPool(allocate(pool))}>申请下一格</Act>
      <Act onClick={()=>setPool(release(pool,2,'L1'))}>尝试用 L1 归还 .2</Act>
    </Actions>} note={pool.note}>
    <Hint>10.44.0.0/29　·　位图 {pool.owners.map(x=>x?'1':'0').join('')}</Hint>
    <div className="sd-bitmap">
      {pool.owners.map((label,i)=>{
        const fixed = i<2 || i===7
        const color = fixed?'muted':label ? 'blue' : 'green'
        return <button type="button" key={i} style={tone(color)} disabled={!label || fixed}
          data-empty={!label} data-fixed={fixed} aria-label={fixed?'.'+i+' 保留':label?'归还租约 '+label+' 的地址 .'+i:'.'+i+' 空闲'}
          onClick={()=>setPool(release(pool,i,label))}>
          <b>.{i}</b><span key={label}>{fixed && <Lock size={11} aria-hidden/>}{label || '空'}</span>
        </button>
      })}
    </div>
    <ColorKey items={[['muted','保留'],['blue','已分配'],['green','可申请']]}/>
  </Lab>
}

export function Bridge() {
  const [stage,setStage] = useState(0)
  const [linked,setLinked] = useState(false)
  const [blocked,setBlocked] = useState(false)
  const toggle=()=>{setLinked(!linked);setBlocked(false)}
  const remove=()=>{
    if(linked){setBlocked(true);return}
    setStage(4);setBlocked(false)
  }
  const ready = stage===3
  const exists = stage>0 && stage<4
  const actions=['创建设备','配置网关','启用网桥','已启用','重新创建']
  return <Lab goal="启用网桥并接入 E17" done={ready&&linked&&!blocked} warn={blocked}
    result={blocked?'仍有端点':!stage?'尚未建桥':!exists?'网络已删除':ready ? linked?'UP · 1 端口':'UP · 0 端口':'待初始化'}
    controls={<Actions label="网桥管理">
      <Act primary={!ready} disabled={ready} onClick={()=>setStage(exists?stage+1:1)}>{actions[stage]}</Act>
      <Act primary={ready&&!linked} disabled={!ready} onClick={toggle}>{linked?'断开 E17':'接入 E17'}</Act>
      <Act disabled={!exists} onClick={remove}>删除网桥</Act>
    </Actions>} note={blocked?'网桥还承担 E17 的连接。先断开端点，再删除设备并归还网关租约。'
      : !stage?'先创建独立的网桥设备 br17，再为它配置网关地址和直连路由。'
      : !exists?'网桥、对应直连路由和网关预留均已撤销。可重新创建。'
      : stage===1?'br17 已存在，给它分配 10.44.0.1/29 后再启用。'
      : stage===2?'网关已配置，核对对应直连路由后启用网桥。'
      : linked ? '宿主端 veth 已成为网桥端口。试着删除网桥，观察仍有端点时的保护条件。' : '设备处于管理启用状态。还没有活跃端口，此时不一定有载波。'}>
    <Path stops={[[Router,'网关',exists&&stage>=2?'.1/29':'未分配',exists&&stage>=2?'blue':'muted'],
      [Network,'br17',!exists?'不存在':ready?'UP':'DOWN',ready?'green':'muted'],
      [Cable,'E17',linked?'已连接':'未连接',linked?'green':'muted']]} blockedAt={linked?3:ready?2:1}/>
    <Hint>直连路由　{exists && stage>=2?'10.44.0.0/29 dev br17':'—'}</Hint>
  </Lab>
}

export function Publish() {
  const [origin,setOrigin] = useState(0)
  const [scope,setScope] = useState(0)
  const [port,setPort] = useState(1)
  const mapped = origin===1 || port===0
  const ok = mapped && !!scope
  return <Lab goal="让宿主 18080 访问容器的 80" done={ok && !origin} warn={!ok} result={ok?'HTTP 200':'未连接'}
    controls={<>
      <Choose label="请求来源" items={['宿主','同网容器']} value={origin} set={setOrigin}/>
      <Choose label="应用监听" items={['仅回环','所有接口']} value={scope} set={setScope}/>
      <Choose label="发布的目标端口" items={['80','8080']} value={port} set={setPort}/>
    </>} note={!mapped?'宿主端口的目标是容器 8080，应用实际使用 80。先改对发布端口。'
      : !scope?'报文到达容器网卡，但应用只在自己的 127.0.0.1 上监听。'
      : origin?'同网请求通过别名直达 web:80，无需宿主端口。再从宿主验证另一条路径。':'本机回环端口映射到 .2:80，容器网卡上的请求能被应用接收。'}>
    <Path stops={[[origin?Box:Monitor,origin?'同网端点':'本机',origin?'web:80':':18080'],
      [Network,'网桥','br17'],[Cable,'veth',mapped?'.2:80':'.2:8080',mapped?'blue':'red'],
      [Server,'服务',ok?'200 OK':':80',ok?'green':'muted']]} blockedAt={ok?4:3} revision={origin+':'+scope+':'+port}/>
    <Hint>{origin?'web:80':'127.0.0.1:18080'}　→　10.44.0.2:{mapped?80:8080}</Hint>
  </Lab>
}

export function Overlay() {
  const [mode,setMode] = useState(0)
  const [length,setLength] = useState(1480)
  const p = packet(1500,length,mode)
  return <Lab goal="找出 IPv4 VXLAN 的最大内层包" done={!mode && p.remaining===0} warn={p.remaining<0}
    result={p.remaining<0 ? '超出 '+(-p.remaining)+' B' : '剩余 '+p.remaining+' B'}
    controls={<>
      <Choose label="跨主机方案" items={['外层 IPv4','外层 IPv6','路由']} value={mode} set={setMode}/>
      <Slider label="内层 IP 包" min={1380} max={1500} step={5} value={length} set={setLength} unit=" B"/>
    </>} note={(mode===2?'直接路由不增加这层隧道头，但底层需认识两个容器前缀。':'外层 IP、UDP、VXLAN 与内层以太网头合计 '+p.overhead+' B。')+
      '路径 MTU 固定为 1500 B，单包上限 '+p.max+' B。'}>
    <div className="sd-tunnel" data-fits={p.remaining>=0} key={mode+':'+(p.remaining<0)}>
      <div><Server size={23} aria-hidden/><b>主机 A</b><small>.2</small></div>
      <div className="sd-tube">
        <span>{mode===2?'10.44.0.8/29':mode===0?'IPv4 · VXLAN':'IPv6 · VXLAN'}</span>
        <div><i/></div>
        <span>{p.size} B</span>
      </div>
      <div><Server size={23} aria-hidden/><b>主机 B</b><small>.10</small></div>
    </div>
    <Meter label="竖线为路径 MTU" tip={length+' + '+p.overhead+' B'} total={1580} marker={1500}
      parts={[[length,'blue','内层 IP'],[Math.min(1500-length,p.overhead),'orange'],[Math.max(0,-p.remaining),'red']]}/>
  </Lab>
}
