import { useReducer, useState } from 'react'
import { FileJson, KeyRound, Database, Waypoints, Pencil, ShieldCheck, UserRound, ListChecks, Boxes, HardDrive } from 'lucide-react'
import { Lab, Pick, Slide, Actions, Act, Status, Chain, Key, indices, ink } from './shared'
import { merge, reportCode, processQueue, seedQueue, authorize, consensus } from './models'

export function Ownership() {
  const [manager,setManager] = useState(1)
  const [key,setKey] = useState(0)
  const [different,setDifferent] = useState(1)
  const m = merge(manager,key,!!different)
  return <Lab task="让两位管理者分别维护自己的字段" outcome={m.conflict?'409 · 冲突':m.shared?'共同管理':'写入成功'} tone={m.conflict?'amber':'green'}
    controls={<>
      <Pick label="申请者" list={['release','platform']} value={manager} set={setManager}/>
      <Pick label="要管理的字段" list={['颜色','团队']} value={key} set={setKey}/>
      <Pick label="本次意图" list={['保留原值','写入新值']} value={different} set={setDifferent}/>
    </>}
    why={m.conflict?'字段已有其他管理者且值不同，默认拒绝。试试保留原值，比较所有权变化。':m.shared?'声明相同值可形成共同管理。以后其中一方要改值，仍要协调其他管理者。':'本例只模拟一处字段的服务端应用，固定其余字段。每次选择都从同一初始对象重算。'}>
    <div className="sc-grid">
      <div><span>字段</span><span>原属</span><span>申请值</span><span>结果值</span></div>
      {['accent','team'].map((k,i)=><div key={k} className={key===i?'':'sc-faint'}>
        <b>{k}</b><span>{['release','platform'][i]}</span><b>{key===i?m.value:'—'}</b>
        <Status tone={key!==i?'muted':m.conflict?'amber':'green'}>{key===i?m.final:['teal','print'][i]}</Status>
      </div>)}
    </div>
    <div className="sc-subtitle sc-animate" key={m.writer+m.value}>{m.writer} → {key?'metadata.labels.team':'data.accent'} = {m.value}</div>
  </Lab>
}

export function Registration() {
  const [version,setVersion] = useState(0)
  const [shards,setShards] = useState(10)
  const code = reportCode(version,shards)
  return <Lab task="在服务端校验前后定位错误" outcome={code+' · '+(code===201?'已创建':code===422?'字段不合法':'路径未提供')} tone={code===201?'green':'amber'}
    controls={<>
      <Pick label="请求的 API 版本" list={['v1','v2']} value={version} set={setVersion}/>
      <Slide label="spec.shards" lo={0} hi={12} value={shards} set={setShards}/>
    </>}
    why={code===404?'CRD 只对外提供 v1。请求 v2 时还没有进入字段校验。':code===422?'整数字段必须在 1 至 8 之间。修改分片数，观察何时可以写入。':'使用全新名称的模拟 POST 已通过校验。对象可以保存，生成报表仍需配套控制器。'}>
    <Chain title={'/apis/lab.example.org/v'+(version+1)+'/namespaces/default/reports'} stops={[
      [FileJson,'Report','n='+shards],
      [Waypoints,'路由',version?'未匹配':'匹配 v1',version?'red':'green'],
      [ListChecks,'校验',version?'未执行':code===422?'超范围':'通过',version?'muted':code===422?'red':'green'],
      [Database,'保存',code===201?'1 份':'0 份',code===201?'green':'muted']
    ]}/>
  </Lab>
}

export function Queue() {
  const [s,dispatch] = useReducer(processQueue,seedQueue)
  const idle = s.notifications === 0
  const outcome = idle ? '尚无通知' : s.failures ? '排队键 1 · 失败 '+s.failures
    : s.queued ? '通知 '+s.notifications+' 次 · 排队键 1' : '已同步 · 队列为空'
  return <Lab task="连续改三次目标，再让工作线程处理一次" outcome={outcome} tone={s.failures?'amber':idle||s.queued?'blue':'green'}
    controls={<Actions label="每次更新同一份 daily 报表，目标在 1 到 6 之间循环">
      <Act onClick={()=>dispatch('update')} primary>修改目标</Act>
      <Act onClick={()=>dispatch('fail')} disabled={!s.queued}>模拟失败</Act>
      <Act onClick={()=>dispatch('process')} disabled={!s.queued}>协调一次</Act>
    </Actions>}
    why={idle?'连续点三次「修改目标」，比较通知次数和队列里的键数。':s.failures?'失败后保留待重试的键。这里省略退避等待，手动重试将重新读取缓存。':s.queued?'相同的待处理键会合并。点「协调一次」，工作线程会按键读取缓存中的最新目标。':'缓存目标和实际任务数一致。工作线程已清空队列并清除该键的失败记录。'}>
    <Chain title="default/daily" stops={[
      [Pencil,'通知',s.notifications+' 次'],[HardDrive,'缓存','目标 '+s.desired],
      [KeyRound,'工作队列',s.queued?'daily':'空',s.failures?'amber':s.queued?'blue':'muted'],
      [Boxes,'实际任务',s.actual+' 个',s.actual===s.desired?'green':'amber']
    ]}/>
  </Lab>
}

export function Permission() {
  const [cluster,setCluster] = useState(0)
  const [other,setOther] = useState(1)
  const [verb,setVerb] = useState(0)
  const a = authorize(!!cluster,!!other,verb)
  const ns = other?'west':'east'
  return <Lab task="比较同一账户在 east 和 west 读取 theme 的权限" outcome={ns+(a.allowed?' · 允许请求':' · 未获授权')} tone={a.allowed?'green':'amber'}
    controls={<>
      <Pick label="绑定同一个 ClusterRole" list={['仅 east','全局']} value={cluster} set={setCluster}/>
      <Pick label="目标命名空间" list={['east','west']} value={other} set={setOther}/>
      <Pick label="操作 ConfigMap" list={['读指定','列举','修改','读别项']} value={verb} set={setVerb}/>
    </>}
    why={!a.scope?'RoleBinding 只在 east 生效。把目标命名空间切到 east，观察同一请求的结果。绑定范围取决于目标资源所在的命名空间。':verb===3?'请求的动作是 get，但 other 不在 resourceNames 列表内。切换为“读指定”再比较。':!a.resource?'角色只允许 get configmaps/theme。扩大授权范围也不会增加 list 或 update 动作。':cluster?'ClusterRoleBinding 把这条权限授予全部命名空间。若只需 east，请切换为局部绑定再验证 west。':'east 中的 RoleBinding 引用可复用角色。没有其他授权时，只能按名读取 theme。'}>
    <Chain title={'规则 get configmaps/theme　·　请求目标 '+ns} stops={[
      [UserRound,'服务账户','palette'],[ShieldCheck,'绑定范围',a.scope?'命中':'未命中',a.scope?'green':'red'],
      [ListChecks,'动作',['get','list','update','get'][verb],!a.scope?'muted':(a.resource||verb===3)?'green':'red'],
      [FileJson,'资源',verb === 1 ? '集合' : verb===3?'other':'theme',a.allowed?'green':a.scope&&verb===3?'red':'muted']
    ]}/>
  </Lab>
}

export function Majority() {
  const [voters,setVoters] = useState(3)
  const [down,setDown] = useState(2)
  const [learner,setLearner] = useState(1)
  const q = consensus(voters,down)
  const n = voters + learner
  const positions = indices(n).map(i=>{
    const angle = Math.PI * (2 * i/n-.5)
    return {x:138+Math.cos(angle)*96,y:78+Math.sin(angle)*60, tone: i===voters ? 'blue' as const : i<q.online?'green' as const:'red' as const}
  })
  return <Lab task="寻找能容忍两名投票者离线的规模" outcome={'在线 '+q.online+' · 需要 '+q.need+' 票'} tone={q.majority?'green':'red'}
    controls={<>
      <Pick label="投票成员" list={['3','4','5']} value={voters-3} set={i=>{setVoters(i+3);setDown(Math.min(down,i+3))}}/>
      <Slide label="离线投票者" lo={0} hi={voters} value={down} set={setDown}/>
      <Pick label="学习者" list={['没有','另加 1 名']} value={learner} set={setLearner}/>
    </>}
    why={'严格多数为 ⌊'+voters+' ÷ 2⌋ + 1。学习者只同步数据。假设在线者互相连通，'+(q.majority?'还能再失去 '+q.spare+' 票。':'还差 '+(-q.spare)+' 票才能形成多数派。')}>
    <div className="sc-vote">
      <svg viewBox="0 0 276 156" aria-label={'投票者在线 '+q.online+' 名，离线 '+down+' 名，学习者 '+learner+' 名'} role="img">
        {positions.map(({x,y,tone},i)=><g key={i===voters?'learner':i} className="sc-peer" style={{transform:'translate('+x+'px,'+y+'px)'}}>
          <circle r={15} fill={ink(tone)} opacity=".14"/>
          <circle r={14.5} stroke={ink(tone)} fill="none" strokeWidth="1.4" strokeDasharray={tone==='blue'?'3 3':undefined}/>
          <text textAnchor="middle" y="5" fill="var(--ink)" fontSize="14" fontWeight="600">{i===voters?'L':String.fromCharCode(65+i)}</text>
          {tone==='red'&&<g transform="translate(12,-10)">
            <circle r="7" fill={ink(tone)}/>
            <path d="M-2.6 -2.6L2.6 2.6M2.6 -2.6L-2.6 2.6" stroke="var(--panel)" strokeWidth="1.8" strokeLinecap="round"/>
          </g>}
        </g>)}
        <text x="138" y="75" fill="var(--ink)" textAnchor="middle" fontSize="16" fontWeight="600">{q.majority?'达到多数':'票数不足'}</text>
        <text x="138" y="96" fill="var(--muted)" textAnchor="middle" fontSize="14">{q.online} / {voters} 在线</text>
      </svg>
      <Key entries={[['green','在线投票者'],['red','离线投票者'],['blue','L 学习者']]}/>
    </div>
  </Lab>
}
