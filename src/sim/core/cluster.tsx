import { useState } from 'react'
import { Box, Database, FileKey2, KeyRound, Package, Route, ShieldCheck, Waypoints } from 'lucide-react'
import { Lab, Chain, Pick, Slide, Cells, Row, Key, Status, ink, type Tone } from './shared'

export function Scheduling() {
  const [cpu,setCpu] = useState(600)
  const [image,setImage] = useState(1)
  const host = cpu <= 400 ? 'n1' : cpu <= 700 ? 'n2' : ''
  const good = Boolean(image && host)
  return <Lab task="比较调度和镜像拉取引起的两种 Pending" outcome={good?'Running':host?'Pending · 拉取失败':'Pending · 未调度'} tone={good?'green':'amber'}
    controls={<>
      <Slide label="Pod 的 CPU 请求" lo={100} hi={900} step={100} unit="m" value={cpu} set={setCpu}/>
      <Pick label="镜像仓库" list={['不可达','可达']} value={image} set={setImage}/>
    </>}
    why={!host?'没有单个节点满足 CPU 请求，nodeName 为空。将请求降到 600m，试试仓库不可达时会怎样。':!image?'Pod 已绑定到 '+host+'。节点无法拉取本地缺少的镜像，Pod 仍处于 Pending。把请求调到 800m，比较调度结果。':'按 n1、n2 的顺序选第一个够用的节点，忽略评分和其他约束。把请求调到 800m，或让镜像仓库不可达。'}>
    <Chain title="n1 剩余 400m　·　n2 剩余 700m" stops={[
      [Database,'API','已保存','green'],[Route,'调度器',host || '未绑定',host?'green':'amber'],
      [Package,'运行时',host ? image?'拉取完成':'拉取失败':'未请求',!host?'muted':image?'green':'red'],
      [Box,'应用',good?'已启动':'未启动',good?'green':'muted']
    ]}/>
  </Lab>
}

// 3 parallel routes. SVG draws the wires only; labels remain normal text at all widths.
export function Endpoints() {
  const [selector,setSelector] = useState(0)
  const [ready,setReady] = useState(0)
  const nodes = ['blue','blue','gold']
  const choices = ['blue','gold','red']
  const using = nodes.map((c,i) => choices[selector] === c && (i !== 1 || ready === 1))
  const count = using.filter(Boolean).length
  return <Lab task="让 Service 只把请求送到两个蓝色副本" outcome={'可用端点 '+count+' / 3'} tone={count===2?'green':count?'blue':'amber'}
    controls={<>
      <Pick label="选择器 track" list={choices} value={selector} set={setSelector}/>
      <Pick label="蓝色副本 B" list={['未就绪','已就绪']} value={ready} set={setReady}/>
    </>}
    why={count === 2?'两个 Pod 都满足标签和就绪条件，单次连接通常只会选择一个后端。':selector===2?'没有 track=red 的 Pod。服务入口即使存在也没有可用后端。':selector===1?'只有 C 的标签匹配。蓝色副本的健康状态不改变这条选择器的结果。':'EndpointSlice 中 A、B 均匹配标签，B 的 ready 为 false。普通 Service 只会选 A 转发新连接。'}>
    <div className="sc-fan">
      <div className="sc-entry"><Waypoints size={25}/><b>Service</b><span>track={choices[selector]}</span></div>
      <svg viewBox="0 0 160 120" preserveAspectRatio="none" aria-hidden="true">
        {[20,60,100].map((y,i) => <path key={i} d={'M1 60 C65 60 88 '+y+' 159 '+y}
          fill="none" stroke={using[i] ? ink('blue') : 'var(--line)'} strokeWidth={using[i]?2:1.5}
          className={using[i]?'sc-flowing':''} vectorEffect="non-scaling-stroke"/>)}
      </svg>
      <div>{nodes.map((n,i)=><div key={i} className="sc-endpoint">
        <b>{'ABC'[i]} · {n}</b>
        <Status tone={using[i]?'green':i===1&&!ready?'amber':'muted'}>{using[i]?'可用':i===1&&!ready?'未就绪':'未选'}</Status>
      </div>)}</div>
    </div>
  </Lab>
}

export function Bootstrap() {
  const [trust,setTrust] = useState(0)
  const [token,setToken] = useState(1)
  const ok = trust && token
  return <Lab task="帮助工作节点完成 kubeadm join" outcome={ok?'已取得凭据':'引导中断'} tone={ok?'green':'amber'}
    controls={<>
      <Pick label="预期 CA 公钥摘要" list={['不匹配','匹配']} value={trust} set={setTrust}/>
      <Pick label="引导令牌" list={['已过期','有效']} value={token} set={setToken}/>
    </>}
    why={!token?'本例共用一个令牌完成发现和引导。令牌已过期，无法完成基于令牌的发现。':!trust?'发现结果与事先取得的 CA 摘要不符。核对控制平面地址和预期信任根，不能跳过校验。':'假设签发策略允许本次节点申请。工作节点取得独立客户端证书后可注册，网络和 Ready 条件另行检查。'}>
    <Chain title="worker-02 → api.lab:6443" stops={[
      [KeyRound,'发现',token?'令牌有效':'令牌过期',token?'blue':'red'],
      [ShieldCheck,'集群身份',!token?'未验证':trust?'CA 匹配':'校验失败',!token?'muted':trust?'green':'red'],
      [FileKey2,'节点证书',ok?'已签发':'未签发',ok?'green':'muted']
    ]}/>
  </Lab>
}

export function ClusterDns() {
  const [network,setNetwork] = useState(1)
  const [dns,setDns] = useState(0)
  const ready = Boolean(network && dns)
  const service: Tone = network ? 'green' : 'muted'
  return <Lab task="让普通 Pod 用域名访问集群服务" outcome={ready?'解析和访问成功':network?'只能按 IP 访问':'Pod 网络未就绪'} tone={ready?'green':'amber'}
    controls={<>
      <Pick label="CNI 网络" list={['缺失','正常']} value={network} set={setNetwork}/>
      <Pick label="CoreDNS 配置" list={['故障','正常']} value={dns} set={setDns}/>
    </>}
    why={!network?'控制平面使用主机网络，API 仍可达。新建的普通 Pod 无法取得网络条件，后两项尚不能测试。':!dns?'在本例中普通 Pod 按服务 IP 可达。失败发生在域名查询这一段，应检查 CoreDNS 与 DNS 配置。':'假定 Service 数据平面正常，kubernetes 位于默认命名空间。尝试只关闭 DNS，观察哪个测试仍然成功。'}>
    <div className="sc-grid">
      <div><span>从哪里发起</span><span>测试目标</span><span>结果</span></div>
      <div><span>控制节点</span><b>API :6443</b><Status tone="green">可达</Status></div>
      <div><span>普通 Pod</span><b>10.96.0.1</b><Status tone={service}>{network?'可达':'无法发起'}</Status></div>
      <div><span>普通 Pod</span><b>kubernetes</b><Status tone={!network?'muted':dns?'green':'amber'}>{ready?'可达':network?'解析失败':'无法发起'}</Status></div>
    </div>
  </Lab>
}

export function FirstRelease() {
  const [port,setPort] = useState(0)
  const [probe,setProbe] = useState(1)
  const [desired,setDesired] = useState(2)
  const good = port === probe
  const ports = ['8080','9090']
  return <Lab task="让每个运行中的副本都通过 HTTP 探针" outcome={'Ready '+(good?desired:0)+' / '+desired} tone={good?'green':'amber'}
    controls={<>
      <Pick label="程序监听端口" list={ports} value={port} set={setPort}/>
      <Pick label="探针访问端口" list={ports} value={probe} set={setProbe}/>
      <Slide label="副本目标" hi={5} value={desired} set={setDesired}/>
    </>}
    why={good?'在本例中路径 / 总是返回 200，落在 HTTP 探针成功范围 200 到 399 内。把监听端口换掉，比较两行。':'所有副本沿用同一套错误模板。单纯扩容只会增加运行进程，先让探针和监听端口一致。'}>
    <Row label="进程" end={desired+' 运行'}><Cells limit={5} list={[[desired,'blue','▶']]}/></Row>
    <Row label="探针" end={good?'HTTP 200':'拒绝连接'}><Cells limit={5} list={[[desired,good?'green':'red',good?'✓':'×']]}/></Row>
    <Key entries={[['blue','应用 :'+ports[port]],[good?'green':'red','探测 :'+ports[probe]]]}/>
  </Lab>
}
