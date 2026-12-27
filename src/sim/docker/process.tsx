import { useState } from 'react'
import { Check, ChevronRight, Circle, Clock3, Monitor, Terminal, Waypoints } from 'lucide-react'
import { cleanup, cleanupOrder, logLines, logView, stopPlan, type Cleanup } from './models'
import { Act, Actions, Choose, ColorKey, DataRows, Hint, Lab, Meter, Path, Slider, Token, percent, tone, type Tone } from './ui'

export function Detach() {
  const [mode,setMode] = useState(0)
  const [time,setTime] = useState(1)
  const returned = time >= (mode ? 1 : 4)
  const ended = time >= 4
  return <Lab goal="在任务运行中拿回终端" done={returned && !ended}
    result={ended ? '任务退出码 7' : returned ? '客户端已返回' : '前台等待中'}
    controls={<>
      <Choose label="启动模式" value={mode} set={setMode} items={['前台','后台 -d']}/>
      <Slider label="观察时刻" min={0} max={5} step={0.5} unit=" 秒" value={time} set={setTime}/>
    </>} note={ended ? '主进程在第 4 秒退出。后台模式下，监督者仍可保存退出码，供后续 wait 查询。'
      : time < 1 ? '第 1 秒才收到启动确认。此时两种模式都还在等容器 ID。'
      : mode ? '客户端已返回 ID。任务仍由监督者跟踪，退出码要等任务实际结束才知道。'
      : '前台命令继续等待任务。切到后台模式，对比同一个时刻两条时间线的差别。'}>
    <Meter label="客户端等待" tip={returned?'已返回':'等待中'} total={5} marker={time} parts={[[1,'muted'],[mode ? 0 : 3,'blue','等待退出']]}/>
    <Meter label="容器任务" tip={ended?'已退出':time < 1?'准备中':'运行中'} total={5} marker={time} parts={[[1,'muted'],[3,'green','执行 3 秒']]}/>
    <Hint>0 秒提交　·　1 秒启动　·　4 秒退出　·　竖线为当前时刻</Hint>
  </Lab>
}

export function PsList() {
  const [verify,setVerify] = useState(0)
  const [all,setAll] = useState(0)
  const table: [string,string,string,Tone][] = [
    ['C17','4102 / 8300','运行中','green'],
    ['C18','4103 / 8400',verify?'编号复用':'运行中',verify?'red':'blue'],
    ['C19','exit 3','已退出','muted'],
  ]
  const visible = table.filter((_,i)=> all || (i === 0 || i === 1 && !verify))
  return <Lab goal="只列出已核实的运行实例" done={!!verify && !all}
    result={'显示 ' + visible.length + ' 条'}
    controls={<>
      <Choose label="身份核验" value={verify} set={setVerify} items={['只查 PID','加查启动时钟']}/>
      <Choose label="状态过滤" value={all} set={setAll} items={['运行中','全部 -a']}/>
    </>} note={verify ? 'C18 的记录为 8400，实际读到 9650，PID 4103 已被复用。全量查询保留异常记录，避免误认。'
      : '4103 仍存在，但启动时钟变成了 9650。仅凭编号存在，容易把另一个进程当成 C18。'}>
    <Hint>磁盘记录　·　容器 ID　/　PID 与启动时钟　/　核验结果</Hint>
    <DataRows title="查询结果" rows={visible}/>
    <Hint>当前进程　<Token>4102 / 8300</Token>　<Token color="orange">4103 / 9650</Token></Hint>
  </Lab>
}

export function Logs() {
  const [mode,setMode] = useState(1)
  const [tail,setTail] = useState(1)
  const visible = logView(mode,tail)
  const retry = visible.includes(1)
  return <Lab goal="同时找到 retry 和 done 两条记录" done={retry && visible.includes(3)}
    result={'读到 ' + visible.length + ' 条'}
    controls={<>
      <Choose label="收集范围" value={mode} set={setMode} items={['两路','stdout','stderr']}/>
      <Slider label="末尾行数" value={tail} set={setTail} min={1} max={4} unit=" 行"/>
    </>} note={retry ? (mode === 2 ? 'stderr 捕获了重试信息，但成功结束的消息走 stdout。' : '先按标准流筛选，再取末尾若干条。audit 直接写入文件，不走这两条通道。')
      : mode === 1 ? 'retry 写到了标准错误，只接标准输出时看不见它。' : '当前只保留末尾一条。增加行数，找回之前的重试记录。'}>
    <div className="sd-logs">
      {logLines.map(([stream,text],i) => <div key={i} data-visible={visible.includes(i)}
        style={tone(stream==='stderr'?'orange':stream==='file'?'muted':'blue')}>
        <span>0{i+1}</span><b>{stream}</b><code>{text}</code>
        <span>{visible.includes(i)?'保留':stream==='file'?'文件':'略过'}</span>
      </div>)}
    </div>
  </Lab>
}

export function ExtraProcess() {
  const [action,setAction] = useState(0)
  const [stopped,setStopped] = useState(0)
  const denied = !!stopped && action !== 2
  const newContainer = action === 2
  return <Lab goal="在 lab17 内创建独立的检查进程" done={action===1 && !denied} warn={denied}
    result={denied ? '原任务已退出' : ['复用 PID 1','新 PID 7','新容器 · PID 1'][action]}
    controls={<>
      <Choose label="终端命令" items={['attach','exec','run']} value={action} set={setAction}/>
      <Choose label="lab17 的主进程" items={['运行','退出']} value={stopped} set={setStopped}/>
    </>} note={denied ? '先确认主进程仍在运行。已结束的运行现场无法再接入输入输出，也无法新增 exec 任务。' :
      ['attach 把终端连接到已有 shell 的标准流，不会创建新进程。','临时命令与主进程共享实验容器的主机名与文件视图，自己的退出码可以独立读取。','从同一镜像 run 出新容器，得到另一套主机名和进程视图。'][action]}>
    <Path blockedAt={denied?1:3} stops={[[Terminal,'终端',['attach','exec','run'][action]],
      [Waypoints,newContainer?'新容器':'原容器',newContainer?'lab18':'lab17',denied?'red':'blue'],
      [Monitor,denied?'不可用':action===1?'检查命令':'主程序',denied?'无进程':action===1?'PID 7':'PID 1',denied?'muted':action===1?'green':'blue']]}/>
    <Hint>lab17　·　{stopped ? '已退出' : '交互式 sh 持有 PID 1'}　·　{action===1 && !stopped ? '2 个进程' : stopped ? '0 个进程' : '1 个进程'}</Hint>
  </Lab>
}

export function StopJob() {
  const [grace,setGrace] = useState(2)
  const [requests,setRequests] = useState(4)
  const [signal,setSignal] = useState(1)
  const p = stopPlan(grace,requests,!!signal)
  const cutoff = p.graceful ? undefined : percent(grace / 6)
  return <Lab goal="用最短的整数宽限期完成落盘" done={p.graceful && grace===p.elapsed} warn={!p.graceful}
    result={p.graceful?'正常退出 · '+p.elapsed+' s':'超时 · SIGKILL'}
    controls={<>
      <Slider label="宽限期" min={1} max={6} unit=" 秒" value={grace} set={setGrace}/>
      <Slider label="在途请求" min={1} max={8} unit=" 个" value={requests} set={setRequests}/>
      <Choose label="主进程收到 TERM" items={['忽略','处理']} value={signal} set={setSignal}/>
    </>} note={signal ? '每秒排空 2 个请求，共需 ' + p.drain + ' 秒，再用 1 秒落盘。模型把恰好按时完成算作成功，真实服务应额外留出余量。'
      : '若主进程忽略通知且一直运行，加长超时也不会开始有序收尾。'}>
    <div className="sd-shutdown">
      <Meter label="计划工作 · 每格 1 秒" tip={signal ? '至少 '+p.elapsed+' 秒':'没有响应'} total={6} marker={grace} ticks={6}
        parts={signal ? [[p.drain,'blue'],[1,'green']] : [[6,'muted']]}/>
      {cutoff && <span className="sd-cut" style={{left:cutoff,right:signal?percent(1-p.elapsed/6):0}}/>}
    </div>
    <ColorKey items={[['blue','排空请求'],['green','落盘'],['ink','宽限截止'],['red','将中断']]}/>
    <Hint>TERM → {p.stoppedAt} s → {p.graceful ? 'wait 确认退出' : '强制终止'}</Hint>
  </Lab>
}

export function RemoveJob() {
  const [s,setS] = useState<Cleanup>({step:0})
  const done = s.step === 4
  return <Lab goal="回收 R17，保留外部卷 V2" done={done} warn={s.blocked!==undefined}
    result={done ? '清理完毕' : s.blocked!==undefined?'操作被拒绝': s.step + ' / 4 已完成'}
    controls={<Actions label="选择下一项操作">
      {[3,1,0,2].map(i=><Act key={i} disabled={i<s.step} onClick={()=>setS(cleanup(s,i))}>{cleanupOrder[i]}</Act>)}
      {done && <Act primary onClick={()=>setS({step:0})}>再试一次</Act>}
    </Actions>} note={done ? '记录最后移除，V2 的内容仍然独立存在。失败时保留记录，重试才知道哪些资源尚未回收。'
      : s.blocked!==undefined ? '“'+cleanupOrder[s.blocked]+'”还不能执行。请先'+cleanupOrder[s.step]+'，避免仍有使用者时破坏挂载。'
      : ['先让正在使用根目录的进程退出，再按从内到外的顺序卸载。','/data 挂在根目录内部，先解除它和 V2 的关联。','现在可以卸载合并根，释放实例自己的写层。','设备和写层已释放，可以撤销 R17 的登记。'][s.step]}>
    <div className="sd-clean">
      {['进程','/data','根挂载','记录'].map((name,index) => {
        const Icon = index < s.step ? Check : index === s.step ? Clock3 : Circle
        return <div key={name} style={tone(index<s.step?'green':index===s.blocked?'red':index===s.step?'blue':'muted')}>
          <Icon size={20} aria-hidden/><b>{name}</b><small>{index<s.step?'完成':index===s.step?'待处理':'依赖前项'}</small>
          {index<3 && <ChevronRight className="sd-next" size={14} aria-hidden/>}
        </div>
      })}
    </div>
    <Hint>V2　<Token color={s.step>=2?'green':'blue'}>{s.step>=2?'已卸载，数据保留':'仍挂载在 /data'}</Token></Hint>
  </Lab>
}

export function Environment() {
  const [run,setRun] = useState(0)
  const [extra,setExtra] = useState(0)
  const stored = run ? 'blue' : 'gray'
  const temporary = extra ? 'gold' : stored
  const color = (text: string): Tone => text === 'gold' ? 'orange' : text === 'blue' ? 'blue':'muted'
  return <Lab goal="让两次 exec 依次读到 gold 和 blue" done={!!run && !!extra}
    result={temporary+' → '+stored}
    controls={<>
      <Choose label="run 设置 MODE" value={run} set={setRun} items={['继承','blue']}/>
      <Choose label="首次 exec -e" value={extra} set={setExtra} items={['继承','gold']}/>
    </>} note={extra ? '第一次 exec 临时覆盖了 MODE。第二次没有提供覆盖项，仍从容器创建时保存的 '+stored+' 开始。'
      : '创建配置以镜像的 gray 为起点。run 先覆盖一次，每个 exec 还能独立覆盖这份配置。'}>
    <DataRows title="MODE 的来源" rows={[
      ['镜像默认','ENV MODE','gray','muted'],
      ['创建配置',run?'-e MODE=blue':'继承镜像',stored,color(stored)],
      ['第一次 exec',extra?'-e MODE=gold':'继承创建配置',temporary,color(temporary)],
      ['第二次 exec','继承创建配置',stored,color(stored)],
    ]}/>
  </Lab>
}
