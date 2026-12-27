import {useState} from 'react'
import {Box, BoxSelect, Database, ScrollText} from 'lucide-react'
import {Bench, Choice, Flip, Legend, Slider, Tiles, signal} from './kit'
import {logBuffer,sampleRate,scale} from './models'

type PlotProps = {values:number[], first?:number, captions:string[], ymax:number, restartAt?:number}

export function Plot({values,first=0,captions,ymax,restartAt}:PlotProps) {
  const step = 100/(values.length-1)
  const y = (v:number)=>100-80*v/ymax
  const pairs = values.map((n,i)=>`${i*step},${y(n)}`)
  const active = pairs.slice(first)
  return <div className="ss-plot" aria-label="等间隔观测值">
    <svg aria-hidden className="ss-wires" viewBox="0 0 100 100" preserveAspectRatio="none">
      {[25,50,75,100].map(j=><path key={j} d={`M0 ${j}H100`} stroke="var(--ss-border)" strokeWidth={1} vectorEffect="non-scaling-stroke" strokeDasharray="2 4"/>)}
      <polygon points={`${step*first},100 ${active.join(' ')} 100,100`} fill="var(--blue)" opacity=".09"/>
      <polyline points={pairs.join(' ')} fill="none" stroke="var(--ss-border)" strokeWidth={2} vectorEffect="non-scaling-stroke"/>
      <polyline key={active.join(' ')} points={active.join(' ')} pathLength="100" className="ss-data-line"
        fill="none" stroke="var(--blue)" strokeWidth={2.5} strokeLinecap="round" strokeLinejoin="round" vectorEffect="non-scaling-stroke"/>
    </svg>
    {values.map((n,i)=><div key={i} className="ss-sample"
      style={{left:`${i*step}%`}} data-ss-tone={i<first?'muted':i===restartAt?'orange':'blue'}>
      <span style={{top:`${y(n)}%`}}><b>{n}</b></span>
      <small>{captions[i]}</small>
    </div>)}
  </div>
}

export function Rates() {
  const [minutes,setMinutes] = useState(4)
  const [reset,setReset] = useState(true)
  const {series,first,delta,drops,mean} = sampleRate(minutes,reset)
  return <Bench label="窗口平均请求速率" value={`${mean.toFixed(2)} 次/秒`}
    note={`窗口内增加 ${delta} 次，除以 ${minutes*60} 秒。${drops?'第 4 分钟计数器归零后又增加 60 次，不能直接用首尾相减。':'逐段累加计数变化，未作 PromQL 的边界外推。'}`}
    task="选 4 分钟窗口，切换重启开关。比较累计值和实际请求速率。"
    controls={<>
      <Slider label="回看窗口" value={minutes} max={6} change={setMinutes} unit=" 分钟"/>
      <Flip label="第 3 分钟采样后" options={['继续运行','进程重启']} value={reset} change={setReset}/>
    </>}>
    <Plot values={series} first={first} captions={['0 分','1 分','2 分','3 分','4 分','5 分','6 分']} ymax={720} restartAt={reset?4:undefined}/>
  </Bench>
}

export function Hpa() {
  const [load,setLoad] = useState(210)
  const [goal,setGoal] = useState(1)
  const targets = [25,50,75]
  const target = targets[goal]
  const [up,setUp] = useState(5)
  const {raw,mean,desired} = scale(load,target,up)
  return <Bench label="HPA 建议 · 当前 3 个" value={`3 → ${desired} 个`} tone={desired===raw?'blue':'orange'}
    note={`当前均值 ${mean.toFixed(1)} 次/秒，3 × 均值 ÷ ${target} 向上取整为 ${raw}。${desired!==raw&&desired===3?'落在扩容容差内，保持 3 个。':desired!==raw?'按 2 至 8 个副本的边界截取。':'本例样本齐全，暂不计稳定窗口与步长限制。'}`}
    task="目标设为 50，总量调至 160，对比扩容容差 5% 与 10%。"
    controls={<>
      <Slider label="每秒总请求数" value={load} min={30} max={600} step={10} change={setLoad}/>
      <Choice label="单副本目标 · 次/秒" value={goal} change={setGoal} options={targets.map(String)}/>
      <Choice label="扩容容差" value={up===5?0:1} change={n=>setUp(n?10:5)} options={['5%','10%']}/>
    </>}>
    <Tiles count={8} dense render={i=>({icon:i<desired?Box:BoxSelect, label:`P${i+1}`,
      tone:i<desired?i<3?'blue':'green':i<3?'orange':'muted'})}/>
    <Legend items={[['保留','blue'],['新增','green'],['缩减','orange'],['未使用','muted']]}/>
  </Bench>
}

export function LogQueue() {
  const [rate,setRate] = useState(3)
  const [duration,setDuration] = useState(80)
  const {total,kept,lost,fullAfter} = logBuffer(rate,duration)
  return <Bench label="代理恢复时的缺口" tone={signal(!lost)} value={lost?`丢失 ${lost}MiB`:'全部保留'}
    note={`假设离线期间有 300MiB 空间，写满即覆盖最早的内容。按 ${rate}MiB/s 约 ${Number(fullAfter.toFixed(1))} 秒写满，总写入 ${total}MiB。`}
    task="设定每秒 5MiB，比较中断 60 秒与 70 秒的损失。"
    controls={<>
      <Slider label="日志写入速率" value={rate} max={8} change={setRate} unit="MiB/s"/>
      <Slider label="采集中断时长" value={duration} min={10} max={180} step={10} change={setDuration} unit=" 秒"/>
    </>}>
    <div className="ss-buffer">
      <div className="ss-ring" data-ss-tone={lost?'red':'green'}>
        <svg aria-hidden viewBox="0 0 114 114">
          <circle cx={57} cy={57} r={50} fill="none" stroke="var(--ss-faint)" strokeWidth={9}/>
          <circle cx={57} cy={57} r={50} fill="none" stroke="var(--ss-tone)" strokeWidth={9} strokeLinecap="round"
            transform="rotate(-90 57 57)" pathLength={300} strokeDasharray="300" strokeDashoffset={300-kept}/>
        </svg>
        <div><b>{Math.round(kept/3)}%</b><span>本地占用</span></div>
      </div>
      <div className="ss-totals">
        <span><Database size={15} aria-hidden/>留存 <b>{kept}MiB</b></span>
        <span><ScrollText size={15} aria-hidden/>覆盖 <b>{lost}MiB</b></span>
      </div>
    </div>
  </Bench>
}
