import { useState } from 'react'
import { AppWindow, Box, Braces, CircleDot, Cpu, FileCode, Play, Terminal, Workflow } from 'lucide-react'
import { capacity, memory, period, readArgs } from './models'
import { Branch, Choose, ColorKey, Hint, Lab, Meter, Path, Slider, Token, seq, type Stop } from './ui'

export function Replicas() {
  const [workers, setWorkers] = useState(2)
  const [disk, setDisk] = useState(0)
  const writes = disk ? 120 : 50
  const c = capacity(workers, writes)
  return <Lab goal="用最少的副本处理 70 张/秒" done={workers === 3 && !c.queued}
    result={'每秒完成 ' + c.completed + ' 张'} controls={<>
      <Slider label="副本数" max={5} value={workers} set={setWorkers}/>
      <Choose label="存储写入上限" items={['50 张/秒','120 张/秒']} value={disk} set={setDisk}/>
    </>} note={c.queued ? c.bottleneck + '能力不足，每秒积压 ' + c.queued + ' 张。完成量取到达率、计算量和写入上限中的最小值。'
      : workers === 3 ? '3 个副本可处理 90 张/秒，存储可写 120 张/秒。现在上限来自请求量。'
      : '队列已经不再增长，继续减少副本，找到刚好满足需求的数量。'}>
    <div className="sd-replicas">
      {seq(workers).map(i => <span key={i}><Box size={19} aria-hidden/>30</span>)}
      <b>= {c.compute} 张/秒</b>
    </div>
    <Meter label="每秒进入队列的 70 张图片" tip={'积压 ' + c.queued + ' 张'} parts={[[c.completed,'green'],[c.queued,'orange']]} total={70}/>
    <ColorKey items={[['green','已完成'],['orange','新增积压']]}/>
  </Lab>
}

export function GoTasks() {
  const [kind, setKind] = useState(1)
  const [count, setCount] = useState(2)
  const leaves: Stop[] = seq(count).map(i => [kind ? Cpu : Braces, (kind ? '子进程 ' : '任务 ') + (i+1), 'PID ' + (kind ? 4813+i : 4812), kind ? 'blue' : 'green'])
  return <Lab goal="用同一个 PID 执行 3 个工作任务" done={!kind && count === 3}
    result={(kind ? count + 1 : 1) + ' 个进程'} controls={<>
      <Choose label="启动方式" items={['goroutine','子进程']} value={kind} set={setKind}/>
      <Slider label="工作任务" value={count} set={setCount} max={4}/>
    </>} note={kind ? '每次 Start 都创建一个子进程。加上主进程，一共能读到 ' + (count + 1) + ' 个 PID。'
      : '主函数和工作任务都属于 PID 4812。它们可能运行在不同的系统线程上，主函数仍需等待任务完成。'}>
    <Branch root="main  ·  PID 4812" leaves={leaves}/>
  </Lab>
}

export function Namespaces() {
  const [pid,setPid] = useState(0)
  const [net,setNet] = useState(0)
  return <Lab goal="让两个 PID 1 各自监听 8080" done={!!(pid && net)} warn={!net}
    result={net ? '两端都在监听' : '第二次绑定失败'}
    controls={<>
      <Choose label="PID 空间" value={pid} set={setPid} items={['共享','独立']}/>
      <Choose label="网络空间" value={net} set={setNet} items={['共享','独立']}/>
    </>} note={!net ? '两个进程在同一网络空间争用同一地址的 TCP 8080。即使内部 PID 相同，端口冲突仍然存在。'
      : !pid ? '网络已拆开，TCP 8080 可以复用。现在再让两个服务分别成为各自 PID 空间的首进程。'
      : '宿主仍能区分 6201 和 6202。两个内部 PID 均为 1，端口表由各自的网络空间维护。'}>
    <Branch root="宿主进程树 · launcher 6200" leaves={[
      [Box, 'A · 6201', 'PID ' + (pid ? 1 : 6201) + ' · net 42', 'blue'],
      [Box, 'B · 6202', 'PID ' + (pid ? 1 : 6202) + ' · net ' + (net ? 51 : 42), net ? 'green' : 'red'],
    ]}/>
    <Hint>A 绑定成功　·　B {net ? '绑定成功' : '返回 EADDRINUSE'}</Hint>
  </Lab>
}

export function Memory() {
  const [requested,setRequested] = useState(120)
  const [other,setOther] = useState(160)
  const m = memory(requested,other)
  return <Lab goal="让 A 组用足 128 MiB" result={m.short ? '差 ' + m.short + ' MiB' : '可满足申请'}
    done={!m.short && requested === 128} warn={m.short > 0}
    controls={<>
      <Slider label="A 组申请" min={64} max={160} step={8} unit=" MiB" value={requested} set={setRequested}/>
      <Slider label="同级组已用" min={64} max={192} step={8} unit=" MiB" value={other} set={setOther}/>
    </>} note={'不考虑回收和换出，A 最多可用 min(128, 256 − ' + other + ') = ' + m.headroom + ' MiB。' +
      (m.short ? '当前受' + m.bound + '上限约束。' : '蓝色是实际可容纳的用量。')}>
    <Meter label="父组 · memory.max" total={256} tip={other+m.granted + ' / 256 MiB'} parts={[[other,'muted'],[m.granted,'blue']]}/>
    <Meter label="A 组申请 · 竖线为有效上限" total={160} tip={requested + ' MiB'} marker={m.headroom} parts={[[m.granted,'blue'],[m.short,'orange']]}/>
    <ColorKey items={[['muted','其他组'],['blue','组 A'],['orange','超出预算']]}/>
  </Lab>
}

export function RunInit() {
  const [mode,setMode] = useState(1)
  const [stage,setStage] = useState(1)
  const run = stage > 1
  const shift = mode === 0
  const workload = shift ? 'PID 1' : 'PID 2'
  const stops: Stop[] = [[Terminal,'run','外部 8100'],[FileCode,'init',stage ? '外部 8101' : '待启动',stage ? 'blue' : 'muted'],
    [AppWindow,'应用',run ? workload : '等待',run ? shift ? 'green':'orange' : 'muted']]
  return <Lab goal="让应用接手 PID 1" done={run && shift} result={run ? '应用 · ' + workload : stage ? 'init · PID 1' : '仅父进程'}
    controls={<>
      <Choose label="执行方式" items={['exec 替换','派生子进程']} value={mode} set={setMode}/>
      <Choose label="观察时刻" items={['解析','Start','执行']} value={stage} set={setStage}/>
    </>} note={!stage ? '构造命令只生成启动计划，尚无子进程可等待。' : !run ? '外层 PID 8101 对应新空间内的 PID 1。初始化进程正在准备运行环境。'
      : shift ? 'exec 成功后原程序被替换。外部 PID 8101 和内部 PID 1 都保持不变。' : 'init 保留 PID 1，新应用成为它的子进程。init 需要等待子进程并转交退出结果。'}>
    <Path stops={stops} blockedAt={stage+1}/>
    <Hint>{run ? shift ? '8101  ·  init → app' : '8101  ·  init　→　8102  ·  app' : stage ? '内外两种编号指向同一个进程' : '尚未调用 Start'}</Hint>
  </Lab>
}

export function CpuQuota() {
  const [quota,setQuota] = useState(50)
  const [index,setIndex] = useState(1)
  const threads = [1,2,4][index]
  const p = period(quota,threads)
  return <Lab goal="让两个线程各连续跑 40 ms" done={threads === 2 && p.running === 40}
    result={'节流 ' + p.stalled + ' ms'} controls={<>
      <Slider label="每周期 CPU 配额" min={10} max={200} step={10} value={quota} set={setQuota} unit=" ms"/>
      <Choose label="并行线程" items={['1 个','2 个','4 个']} value={index} set={setIndex}/>
    </>} note={'假设每个线程各占一个核，' + threads + ' × ' + p.running + ' = ' + p.used + ' ms CPU 时间。' +
      (p.idle ? '周期结束时还有 ' + p.idle + ' ms 配额未用。' : '耗尽预算后，要等下一个 100 ms 周期再补充。')}>
    <Hint>cgroup v2　·　cpu.max = {quota*1000} 100000</Hint>
    <div className="sd-cpu">
      <div className="sd-scale"><span>0</span><span>25</span><span>50</span><span>75</span><span>100 ms</span></div>
      {seq(threads).map(i => <div key={i} className="sd-thread"><b>T{i+1}</b><div>
        <span style={{width:p.running+'%'}}>{p.running >= 18 && p.running+' ms'}</span>
      </div></div>)}
    </div>
    <ColorKey items={[['blue','运行 ' + p.running + ' ms'],['muted','等待 ' + p.stalled + ' ms']]}/>
  </Lab>
}

export function ArgsPipe() {
  const [format,setFormat] = useState(0)
  const [close,setClose] = useState(0)
  const a = readArgs(!!format,!!close)
  return <Lab goal="传入 A B 和一个空参数" done={a.intact}
    result={!close ? '等待 EOF' : a.output} warn={!!close && !a.intact}
    controls={<>
      <Choose label="参数编码" value={format} set={setFormat} items={['空格拼接','JSON 数组']}/>
      <Choose label="最后一个写端" value={close} set={setClose} items={['保持打开','关闭']}/>
    </>} note={!close ? '本例约定读到 EOF 才解析。数据已经写完，仍有写端打开，ReadAll 会继续等待。'
      : a.intact ? '数组边界完整。printf 先处理含空格的 A B，再处理空字符串。' : '拼接后按空格分词，把 A 和 B 拆成了两项，还丢掉了尾部空值。参数个数恰巧仍是 4。'}>
    <Path stops={[[Braces,'argv','4 项'],[Workflow,'pipe','fd 3'],[close ? Play : CircleDot,'init',close ? '已解码':'阻塞',close ? a.intact ? 'green':'orange' : 'muted']]} blockedAt={close ? 3 : 2}/>
    <div className="sd-args" key={a.bytes+close}>
      {close ? a.parsed.map((s,i)=><Token key={i} color={i < 2 ? 'muted': a.intact ? 'green':'orange'}>{JSON.stringify(s)}</Token>) :
        <code>{a.bytes}</code>}
    </div>
  </Lab>
}
