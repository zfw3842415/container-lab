import {useState} from 'react'
import {ArrowRight, Box, CircleCheck, CircleX, Globe, House, Monitor, Network, Server, Signpost, Waypoints} from 'lucide-react'
import {Act, Bench, Branch, Choice, Diagram, Flip, Row, Station, signal, type Tone} from './kit'
import {callers, endpointPool, externalPaths, ingress, policy} from './models'

export function Policy() {
  const [caller,setCaller] = useState(1)
  const [split,setSplit] = useState(false)
  const [egress,setEgress] = useState(true)
  const {ingress:inbound,allowed} = policy(caller,split,egress)
  const check = (pass:boolean) => pass ? CircleCheck : CircleX
  const who = callers[caller]
  return <Bench label="新连接 · TCP 7070" value={allowed?'允许':'未放行'} tone={signal(allowed)}
    note={split?'拆为两项后，允许 pay 内全部 Pod，或策略所在 store 内的 api。仍须通过来源的出站规则。'
      :'同一来源项要求命名空间为 pay 且角色为 api。目标在 store，出站和入站都允许才能建连。'}
    task="选择 pay/job，拆开来源条件，然后关闭出站。"
    controls={<>
      <Choice label="来源命名空间 / 角色" options={callers.map(c=>c.ns+'/'+c.role)} value={caller} change={setCaller}/>
      <Flip label="入站选择器" options={['同项 且','分项 或']} value={split} change={setSplit}/>
      <Flip label="来源出站" options={['禁止','允许']} value={egress} change={setEgress}/>
    </>}>
    <Row points={[
      {icon:Box,title:who.ns,detail:who.role},
      {icon:check(egress),title:'出站',detail:egress?'通过':'阻断',tone:signal(egress)},
      {icon:check(inbound),title:'入站',detail:inbound?'匹配':'不匹配',tone:signal(inbound)},
      {icon:Server,title:'store',detail:'7070',tone:allowed?'green':'muted'},
    ]} paths={['blue',egress?'blue':'red',egress?signal(inbound):'muted']}/>
  </Bench>
}

export function ServiceMembers() {
  const [filter,setFilter] = useState(0)
  const [ready,setReady] = useState(true)
  const [connection,setConnection] = useState(0)
  const {labels,usable,count,next} = endpointPool(filter,ready,connection)
  const line = (i:number):Tone => next === i?'green':usable[i]?'blue':'muted'
  const member = (i:number)=>({
    icon:Box, title:i?'green':'blue', tone:line(i),
    detail:!labels[i]?'未被选中':!usable[i]?'未就绪':next===i?'本次命中':'就绪',
  })
  return <Bench label="可接收新连接的端点" value={`${count} / 2`} tone={signal(count>0)}
    note={count===0?'ClusterIP 的 DNS 仍解析到虚拟地址。当前没有就绪且匹配的端点。'
      : `按 EndpointSlice 就绪条件筛选 app=web 的副本。本例按轮转模拟选址，第 ${connection+1} 条连接选中 ${next===0?'blue':'green'}。`}
    task="只选择 blue，再把它改为未就绪，观察 DNS 与端点。"
    controls={<>
      <Choice label="选择条件" options={['全部 web','仅 blue','无匹配']} value={filter} change={n=>{setFilter(n);setConnection(0)}}/>
      <Flip label="blue 就绪状态" options={['未就绪','就绪']} value={ready} change={setReady}/>
      <Act disabled={!count} onClick={()=>setConnection(n=>n+1)}>新建连接 <ArrowRight size={14}/></Act>
    </>}>
    <Branch key={connection} origin={{icon:Globe,title:'DNS',detail:'web.lab'}} middle={{icon:Network,title:'Service',detail:'10.96.0.8'}}
      a={member(0)} b={member(1)} paths={['blue',line(0),line(1)]}/>
  </Bench>
}

export function NodePort() {
  const [local,setLocal] = useState(true)
  const [placement,setPlacement] = useState(1)
  const [secondary,setSecondary] = useState(false)
  const {a,b,toA,toB,count} = externalPaths(local,placement,!secondary)
  function line(to:number, target:number):Tone {
    return to===-1 ? 'red' : to===target ? 'green' : 'muted'
  }
  return <Bench label="外部可用的节点入口" value={`${count} / 2`} tone={count===2?'green':'orange'}
    note={secondary?'nftables 模式默认只在主地址接收 NodePort。访问辅助地址时，流量尚未进入后端选择环节。'
      : local?'Local 只接有本地端点的外部流量。无后端节点要由上游健康检查排除。'
      :'Cluster 允许转到别的节点。本例为便于观察，有本地端点时先选本地，实际算法依实现而定。'}
    task="切换主地址和辅助地址，再比较 Local 与 Cluster。"
    controls={<>
      <Choice label="就绪端点位置" options={['仅 A','仅 B','A 和 B']} value={placement} change={setPlacement}/>
      <Flip label="外部流量策略" options={['Cluster','Local']} value={local} change={setLocal}/>
      <Flip label="nftables 默认地址" options={['主地址','辅助地址']} value={secondary} change={setSecondary}/>
    </>}>
    <Diagram wires={[
      ['M15 25H85',line(toA,0)],
      ['M15 104H85',line(toB,1)],
      ...(toA===1 ? [['M15 25C58 25 42 104 85 104','blue'] as [string,Tone]] : []),
      ...(toB===0 ? [['M15 104C58 104 42 25 85 25','blue'] as [string,Tone]] : []),
    ]}>
      {['A','B'].map((name,i)=>{
        const y = i===0?25:104
        const backend = i===0?a:b
        const dest = i===0?toA:toB
        return <div key={name}>
          <Station x={15} y={y} point={{icon:Server,title:name+':31080',tone:signal(dest>=0)}}/>
          <Station x={85} y={y} point={{icon:Box,title:'节点 '+name,detail:backend?'端点 8080':'无端点',tone:backend?'green':'muted'}}/>
        </div>
      })}
    </Diagram>
  </Bench>
}

export function IngressMatch() {
  const [path,setPath] = useState('/api/v2')
  const [exact,setExact] = useState(false)
  const [host,setHost] = useState(true)
  const [gateway,setGateway] = useState(true)
  const route = ingress(path,exact,host,gateway)
  const match = route === 'api' || route === 'home'
  const title = { api:'api:80', home:'home:80', default:'示例默认后端', unmatched:'404 · 无路由', invalid:'路径需以 / 开头' }[route]
  const tone = (test:string):Tone => route === test?'green':'muted'
  return <Bench label="命中的后端" value={title} tone={match?'green':'orange'}
    note={route==='invalid'?'在输入框中填写请求路径，例如 /api/v2。':!host?(gateway?'本例 Gateway 接收任意主机名，只有一条 HTTPRoute。Host 未命中时返回 404。':'Host 不匹配时，示例 Ingress 控制器选择已配置的默认后端。')
      : route==='api'?'根路径和 /api 同时命中，更长的 /api 优先。路径内容原样保留。'
      : exact?'Exact 只接受 /api 本身。其余路径仍由根规则接住。':'路径前缀按斜杠分段。/api-old 的首段不是 api，因此只命中根规则。'}
    task="输入 /api-old，然后切换 Host，比较两种入口的默认行为。"
    controls={<>
      <label className="ss-control"><span className="ss-label">请求路径</span>
        <input type="text" className="ss-path" value={path} maxLength={80} autoComplete="off" spellCheck={false}
          onChange={event=>setPath(event.currentTarget.value)}/>
      </label>
      <Flip label="/api 路径类型" value={exact} change={setExact} options={[gateway?'PathPrefix':'Prefix','Exact']}/>
      <Flip label="请求 Host" value={host} change={setHost} options={['其他','shop.test']}/>
      <Flip label="入口规则" value={gateway} change={setGateway} options={['Ingress','HTTPRoute']}/>
    </>}>
    <Branch origin={{icon:Monitor,title:'浏览器',detail:host?'shop.test':'other.test'}}
      middle={{icon:Signpost,title:gateway?'HTTPRoute':'Ingress',detail:match?'Host 命中':'未命中',tone:match?'blue':'orange'}}
      a={{icon:Waypoints,title:'/api',detail:'api:80',tone:tone('api')}}
      b={{icon:House,title:'/',detail:'home:80',tone:tone('home')}}
      paths={[match?'blue':'orange',tone('api'),tone('home')]}/>
  </Bench>
}
