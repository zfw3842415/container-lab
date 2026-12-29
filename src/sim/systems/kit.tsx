import { useId, type CSSProperties, type ReactNode } from 'react'
import { Packet } from '../../components/Packet'
import { Check, CircleAlert, MousePointer2, type LucideIcon } from 'lucide-react'

export type Tone = 'blue' | 'green' | 'orange' | 'red' | 'muted' | 'amber'
export const signal = (on: boolean): Tone => on ? 'green' : 'red'
export const muted = (on: boolean): Tone => on ? 'blue' : 'muted'

type FrameProps = {
  label: string
  value: ReactNode
  tone?: Tone
  task: string
  note: ReactNode
  controls: ReactNode
  children: ReactNode
}

export function Bench({label, value, tone = 'blue', controls, note, task, children}: FrameProps) {
  return <div className="ss-bench">
    <div className="ss-heading" aria-live="polite" aria-atomic="true">
      <span>{label}</span>
      <strong data-ss-tone={tone} className="ss-value">
        {tone === 'red' && <CircleAlert size={15} aria-hidden/>}
        {tone === 'green' && <Check size={16} strokeWidth={2.5} aria-hidden/>}
        <span key={String(value)}>{value}</span>
      </strong>
    </div>
    <div className="ss-stage">{children}</div>
    <div className="ss-controls">{controls}</div>
    <div className="ss-note">{note}</div>
    <div className="ss-task"><MousePointer2 size={13} aria-hidden/><span>{task}</span></div>
  </div>
}

export function Slider({label, value, change, min = 1, max, step = 1, unit = ''}: {
  label: string, value: number, change:(value: number) => void, min?:number, max:number, step?:number, unit?:string
}) {
  const id = useId()
  const text = `${value}${unit}`
  return <div className="ss-control">
    <label htmlFor={id}>{label}<span>{text}</span></label>
    <input id={id} type="range" value={value} min={min} max={max} step={step}
      aria-valuetext={text} onChange={e=>change(Number(e.currentTarget.value))}
      style={{'--ss-pct': `${(value-min)/(max-min)*100}%`} as CSSProperties}/>
  </div>
}

export function Choice({label, value, change, options}: {
  label:string, value:number, change:(value:number)=>void, options:readonly string[]
}) {
  return <div className="ss-control" role="group" aria-label={label}>
    <div className="ss-label">{label}</div>
    <div className="ss-options">
      {options.map((option,i)=><button key={option} type="button" aria-pressed={value===i} onClick={()=>change(i)}>{option}</button>)}
    </div>
  </div>
}

export function Flip({label, value, change, options}: {
  label:string, value:boolean, change:(value:boolean)=>void, options:[string,string]
}) {
  return <Choice label={label} value={Number(value)} options={options} change={i=>change(i===1)}/>
}

export function Act({onClick, children, disabled = false}: {onClick:()=>void, children:ReactNode, disabled?:boolean}) {
  return <button type="button" className="ss-act" onClick={onClick} disabled={disabled}>{children}</button>
}

export type Point = {icon: LucideIcon, title: string, detail?: string, tone?: Tone}

export function Station({x,y,point}: {x:number, y:number, point:Point}) {
  const {icon:Icon, title, detail, tone = 'blue'} = point
  return <div className="ss-station" data-ss-tone={tone} style={{left:`${x}%`, top: `${y/160*100}%`}}>
    <span className="ss-stamp"><Icon size={21} strokeWidth={1.85} aria-hidden/></span>
    <b>{title}</b>
    {detail && <small>{detail}</small>}
  </div>
}

// Wires use relative horizontal positions and a common 160-unit vertical drawing plane.
// Text is ordinary HTML so it stays legible on a narrow screen.
export type Route = [path:string, tone:Tone, moving?:boolean, delay?:number]

export function Diagram({wires, children}: {wires:Route[], children:ReactNode}) {
  return <div className="ss-diagram">
    <svg key={wires.map(w=>w.join(':')).join('|')} aria-hidden viewBox="0 0 100 160" preserveAspectRatio="none" className="ss-wires">
      {wires.map(([d, tone, moving, delay],i)=><g key={i + d + tone} data-ss-tone={tone}>
        <path className="ss-wire" d={d} vectorEffect="non-scaling-stroke"/>
        {(moving ?? (tone !== 'muted' && tone !== 'red')) &&
          <Packet path={d} color="var(--ss-tone)" delay={delay}/>}
      </g>)}
    </svg>
    {children}
  </div>
}

export function Branch({origin, middle, a, b, paths}: {origin:Point, middle:Point, a:Point, b:Point, paths:[Tone,Tone,Tone]}) {
  return <Diagram wires={[
    ['M14 65H47',paths[0]],
    ['M47 65C67 65 60 25 85 25',paths[1],undefined,430],
    ['M47 65C67 65 60 104 85 104',paths[2],undefined,430],
  ]}>
    <Station x={14} y={65} point={origin}/>
    <Station x={47} y={65} point={middle}/>
    <Station x={85} y={25} point={a}/>
    <Station x={85} y={104} point={b}/>
  </Diagram>
}

export function Row({points, paths}: {points:[Point,Point,Point]|[Point,Point,Point,Point], paths:Tone[]}) {
  const xs = points.length === 3 ? [15,50,85] : [12.5,37.5,62.5,87.5]
  return <Diagram wires={paths.map((tone,i)=>[`M${xs[i]} 65H${xs[i+1]}`,tone,undefined,i*430])}>
    {points.map((p,i)=><Station key={i} x={xs[i]} y={65} point={p}/>)}
  </Diagram>
}

export function Meter({parts, max, threshold, ghost = false}: {
  parts: [amount:number,tone:Tone][], max:number, threshold?:number, ghost?:boolean
}) {
  return <div className={'ss-meter'+(ghost?' ss-ghost':'')} aria-hidden>
    {parts.map(([n,tone],i)=><span key={i} data-ss-tone={tone} style={{width:`${Math.max(0,n)/max*100}%`}}/>)}
    {threshold !== undefined && <i style={{left:`${100*threshold/max}%`}}/>}
  </div>
}

export function Measure({name, parts, max, value, tone, threshold, ghost}: {
  name:string, parts:[number,Tone][], max:number, value:string, tone?:Tone, threshold?:number, ghost?:boolean
}) {
  return <div className="ss-measure" data-ss-tone={tone ?? 'blue'}>
    <b>{name}</b>
    <Meter parts={parts} max={max} threshold={threshold} ghost={ghost}/>
    <strong>{value}</strong>
  </div>
}

export function Legend({items}: {items:[label:string,tone:Tone][]}) {
  return <div className="ss-legend">{items.map(([title,tone])=><span key={title} data-ss-tone={tone}><i/>{title}</span>)}</div>
}

export function Tiles({count, render, dense}: {
  count:number, render:(i:number)=>{icon:LucideIcon, label:string, tone:Tone, detail?:string}, dense?:boolean
}) {
  return <div className={'ss-tiles'+(dense?' ss-dense':'')}>
    {Array.from({length:count},(_,i)=>{
      const cell=render(i)
      const Icon = cell.icon
      return <div key={i} data-ss-tone={cell.tone}>
        <span className="ss-stamp" key={cell.tone + cell.label}><Icon size={dense ? 18 : 22} strokeWidth={1.85} aria-hidden/></span>
        <b>{cell.label}</b>
        {cell.detail && <small>{cell.detail}</small>}
      </div>
    })}
  </div>
}
