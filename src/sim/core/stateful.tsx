import { useState } from 'react'
import { Database, Box, HardDrive, ChevronDown } from 'lucide-react'
import { Lab, Pick, Slide, Key, Actions, Act, Status, Row, Track, ink, round, pct, tint } from './shared'
import { identities, newBook, updateBook, replicate, coverage, agents, cron } from './models'

export function AddressBook() {
  const [ordered,setOrdered] = useState(0)
  const [bad,setBad] = useState(1)
  const [replacement,setReplacement] = useState(0)
  const states = identities(!ordered, bad-1)
  const ready = states.filter(s=>s==='ready').length
  return <Lab task="观察一个未就绪成员如何影响后续成员" outcome={ready+' / 3 个可解析'} tone={ready===3?'green':'amber'}
    controls={<>
      <Pick label="首次扩到 3 个成员" list={['有序','并行']} value={ordered} set={setOrdered}/>
      <Pick label="模拟未就绪序号" list={['无','0','1']} value={bad} set={setBad}/>
      <Pick label="比较 0 号实例两次分配" list={['原 IP','替代 IP']} value={replacement} set={setReplacement}/>
    </>}
    why={ordered?'并行创建不必等待前一个成员就绪。只有已就绪的成员会在本例的无头服务下发布地址。':'有序扩容需要前一个成员先就绪。试着解除故障，再切换 0 号分配，观察域名和 IP 的区别。'}>
    <div className="sc-grid">
      <div><span>DNS 短名</span><span>状态</span><span>可解析 IP</span></div>
      {states.map((v,i)=><div key={i}>
        <b>db-{i}.peers</b>
        <Status tone={v==='ready'?'green':v==='hold'?'muted':'amber'}>{v==='ready'?'就绪':v==='hold'?'未创建':'未就绪'}</Status>
        <b key={String(replacement)+v} className="sc-animate">{v==='ready'?'10.2.0.'+(i===0&&replacement ? 41 : 11+i):'—'}</b>
      </div>)}
    </div>
  </Lab>
}

export function Books() {
  const [member,setMember] = useState(0)
  const [pvc,setPvc] = useState(0)
  const [book,setBook] = useState(newBook)
  return <Lab task="给一位成员写入记录，再替换它的 Pod" outcome={'成员 '+member+' · '+book.data[member]+' 条'} tone={book.data[member]?'blue':'amber'}
    controls={<>
      <Pick label="存储模型，切换后重算" list={['emptyDir','独立 PVC']} value={pvc} set={v=>{if(v!==pvc){setPvc(v);setBook(newBook())}}}/>
      <Pick label="操作对象" list={['log-0','log-1']} value={member} set={setMember}/>
      <Actions label="仅操作模拟数据">
        <Act onClick={()=>setBook(b=>updateBook(b,member,false,!!pvc))}>写入 +1</Act>
        <Act primary onClick={()=>setBook(b=>updateBook(b,member,true,!!pvc))}>替换 Pod</Act>
      </Actions>
    </>}
    why={pvc?'故障替换会沿用该序号的申请。whenScaled 和 whenDeleted 分别控制缩容与删除整个集合时的处理。':'每次替换都会获得全新的 emptyDir。试试换成独立 PVC，再重复写入和替换。'}>
    <div className="sc-files sc-storage">
      {book.revision.map((v,i)=><div className={'sc-filegroup'+(member===i?' sc-selected':'')} key={i}>
        <div key={v} className="sc-node sc-animate"><Box size={15}/> log-{i} · 第 {v} 代</div>
        <ChevronDown size={15}/>
        <div className="sc-node">{pvc?<HardDrive size={15}/>:<Database size={15}/>}{pvc ? 'data-log-'+i : '临时卷 '+i+'-'+v}</div>
        <b className="sc-animate" key={'count'+book.data[i]}>{book.data[i]} 条</b>
      </div>)}
    </div>
  </Lab>
}

export function CatchUp() {
  const [write,setWrite] = useState(3)
  const [apply,setApply] = useState(6)
  const [time,setTime] = useState(5)
  const q = replicate(write,apply,time)
  const finish = replicate(write,apply,18)
  const end = Math.min(18, q.caughtAt)
  const y = (value: number) => 95 - (value - 80)*85/(finish.source-80)
  const point = replicate(write,apply,end)
  return <Lab task="让新副本在 18 秒内追平源库" outcome={q.lag?'还差 '+q.lag+' 笔':'已追平'} tone={!q.lag?'green':write>=apply?'amber':'blue'}
    controls={<>
      <Slide label="源库写入" lo={0} hi={8} unit=" 笔/秒" value={write} set={setWrite}/>
      <Slide label="副本处理" hi={10} unit=" 笔/秒" value={apply} set={setApply}/>
      <Slide label="已过去" lo={0} hi={18} unit=" 秒" value={time} set={setTime}/>
    </>}
    why={'备份截至第 84 笔，初始缺口为 36。'+(Number.isFinite(q.caughtAt)?'按恒定速率，36 ÷ ('+apply+' − '+write+') = '+round(q.caughtAt)+' 秒可追平。':'处理速度不高于写入速度，初始缺口无法消除。')}>
    <Key entries={[['blue','源库 '+q.source],['green','副本 '+q.replica],['muted','当前 '+time+' 秒']]}/>
    <svg className="sc-plot" viewBox="0 0 540 100" preserveAspectRatio="none" role="img" aria-label={'源库已提交 '+q.source+'，副本已应用 '+q.replica}>
      <path d="M0 95H540" stroke="var(--line)"/>
      <path d={'M0 '+y(120)+'L540 '+y(finish.source)} stroke={ink('blue')} fill="none" strokeWidth="2.8"/>
      <path key={write+'-'+apply} pathLength="1" className="sc-draw" d={'M0 '+y(84)+'L'+(end*30)+' '+y(point.replica)+'L540 '+y(finish.replica)} stroke={ink('green')} fill="none" strokeWidth="2.5"/>
      <path d={'M'+time*30+' 0V96'} stroke={ink('muted')} strokeWidth="1.2" strokeDasharray="3 4"/>
      <path d={'M'+time*30+' '+y(q.source)+'V'+y(q.replica)} stroke={ink('amber')} strokeWidth="4"/>
    </svg>
    <div className="sc-axis"><span>0 s</span><span>9 s</span><span>18 s</span></div>
  </Lab>
}

export function Daemons() {
  const [tol,setTol] = useState(0)
  const [request,setRequest] = useState(200)
  const c = coverage(!!tol,request)
  return <Lab task="让三台 Linux 节点各运行一个采集器" outcome={'就绪 '+c.ready+' / 目标 '+c.desired} tone={c.ready===3?'green':'amber'}
    controls={<>
      <Pick label="是否容忍专用节点污点" list={['不容忍','容忍']} value={tol} set={setTol}/>
      <Slide label="每个代理请求 CPU" lo={50} hi={500} step={50} unit="m" value={request} set={setRequest}/>
    </>}
    why={'n2 带有专用 NoSchedule 污点，n3 不符合 Linux 选择器。容量不足的目标仍计入期望数。定向亲和性锁定节点后，调度器仍需检查 CPU。'}>
    <div className="sc-servers">{agents.map((node,i)=>{
      const t = c.states[i]==='已就绪'?'green':c.states[i]==='CPU 不足'?'amber':'muted'
      return <div key={node.node} style={tint(t)}>
        <div className="sc-chassis" key={c.states[i]}><div/><div/><div/></div>
        <b>{node.node}</b><span>{node.free}m</span>
        <Status tone={t}>{c.states[i]}</Status>
      </div>
    })}</div>
  </Lab>
}

export function Batch() {
  const [parallel,setParallel] = useState(2)
  const [interval,setInterval] = useState(4)
  const [mode,setMode] = useState(1)
  const c = cron(parallel,interval,mode)
  const max = Math.max(12,interval+c.duration)
  return <Lab task="安排两批作业，控制峰值并发" outcome={'峰值 '+c.peak+' 个 Pod'} tone={c.peak>parallel?'amber':'blue'}
    controls={<>
      <Slide label="每批并行度" hi={4} value={parallel} set={setParallel}/>
      <Slide label="触发间隔" hi={12} unit=" 分" value={interval} set={setInterval}/>
      <Pick label="重叠策略" list={['允许','跳过','替换']} value={mode} set={setMode}/>
    </>}
    why={'每批 6 个分片，每片 2 分钟，需 '+c.duration+' 分钟。'+(c.skipped?'上轮未完成，Forbid 暂不启动。若迟到窗口允许，稍后仍可补跑。':c.replaced?'Replace 提前停止第一批。':c.overlap?'Allow 让两批重叠 '+c.overlap+' 分钟。':'第二批启动时第一批已经完成。')+'忽略重试、迟到补跑和停止耗时。'}>
    <div className="sc-subtitle">0 分开始 · 第二批计划在第 {interval} 分钟</div>
    <Row label="第一批" end={c.replaced?'被替换':c.first+' 分'}><Track max={max} parts={[[c.first,c.replaced?'amber':'blue']]}/></Row>
    <Row label="第二批" end={c.skipped?'已跳过':c.second+' 分'}>
      <div className="sc-offset"><span style={{left:pct(interval/max),width:pct(c.second/max)}}/><i style={{left:pct(interval/max)}}/></div>
    </Row>
    <Key entries={[['blue','首批计划'],['green','第二批'],['amber','提前终止']]}/>
  </Lab>
}
