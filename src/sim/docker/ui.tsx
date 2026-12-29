import { Check, ArrowRight, Target, type LucideIcon } from 'lucide-react'
import type { CSSProperties, ReactNode } from 'react'

export type Tone = 'blue' | 'muted' | 'green' | 'amber' | 'orange' | 'red' | 'ink'
export const tone = (color: Tone) => ({'--sd-t': 'var(--' + color + ')'} as CSSProperties)
export const percent = (value: number) => Math.max(0, Math.min(value, 1)) * 100 + '%'
export const seq = (n: number) => Array.from({length:n}, (_, i) => i)

export function Lab({goal, result, done, warn, children, controls, note}: {
  goal: string
  result: string
  done: boolean
  warn?: boolean
  children: ReactNode
  controls: ReactNode
  note: ReactNode
}) {
  const Mark = done ? Check : Target
  return <div className="sd-inner">
    <div className="sd-head">
      <div className="sd-goal" data-done={done}>
        <Mark size={16} strokeWidth={done ? 2.6 : 2} aria-hidden />
        <span>{goal}</span>
      </div>
      <output className="sd-result" style={tone(done ? 'green' : warn ? 'red' : 'blue')} aria-live="polite" aria-atomic="true">
        <span className="sd-sr">{done ? '已达成。' : '当前结果。'}</span><span key={result}>{result}</span>
      </output>
    </div>
    <div className="sd-stage">{children}</div>
    <div className="sd-tools">{controls}</div>
    <div className="sd-note">{note}</div>
  </div>
}

export function Choose({label, items, value, set}: {
  label: string
  items: readonly string[]
  value: number
  set: (next: number) => void
}) {
  return <div className="sd-input" role="group" aria-label={label}>
    <span className="sd-label">{label}</span>
    <div className="sd-switch">{items.map((item, index) =>
      <button type="button" key={item} aria-pressed={index === value} onClick={() => set(index)}>{item}</button>
    )}</div>
  </div>
}

export function Slider({label, value, set, min = 1, max, step = 1, unit = ''}: {
  label: string
  value: number
  set: (next: number) => void
  min?: number
  max: number
  step?: number
  unit?: string
}) {
  return <label className="sd-input">
    <span className="sd-label">{label}<b>{value}{unit}</b></span>
    <input type="range" aria-label={label} aria-valuetext={value + unit} min={min} max={max} step={step} value={value}
      style={{'--sd-range': percent((value - min) / (max - min))} as CSSProperties}
      onChange={event => set(event.currentTarget.valueAsNumber)} />
  </label>
}

export function Actions({label, children}: {label: string; children: ReactNode}) {
  return <div className="sd-input" role="group" aria-label={label}>
    <span className="sd-label">{label}</span>
    <div className="sd-actions">{children}</div>
  </div>
}

export function Act({children, disabled, primary, onClick}: {
  children: ReactNode
  disabled?: boolean
  primary?: boolean
  onClick: () => void
}) {
  return <button type="button" className="sd-act" data-primary={!!primary} disabled={disabled} onClick={onClick}>{children}</button>
}

export function Hint({children}: {children: ReactNode}) {
  return <div className="sd-hint">{children}</div>
}

export function Token({color = 'blue', children}: {color?: Tone; children: ReactNode}) {
  return <span className="sd-token" style={tone(color)}>{children}</span>
}

export type Stop = [icon: LucideIcon, name: string, detail: string, color?: Tone]
export function Device({data: [Icon, name, detail, color = 'blue']}: {data: Stop}) {
  return <div className="sd-device" style={tone(color)}>
    <span className="sd-square" key={name + color + detail}><Icon strokeWidth={1.75} aria-hidden /></span>
    <b>{name}</b><em>{detail}</em>
  </div>
}

// A packet is drawn once per change. The text always shows the settled state.
export function Path({stops, revision, blockedAt = Infinity}: {stops: Stop[]; revision?: string | number; blockedAt?: number}) {
  const key = revision ?? stops.map(row => row[2]).join('-')
  return <div className="sd-route" style={{gridTemplateColumns: 'repeat(' + stops.length + ',minmax(0,1fr))'}}>
    {stops.map((stop, index) => <div className="sd-station" key={index}>
      {index > 0 && <span className="sd-wire" aria-hidden data-off={index >= blockedAt}>
        {index < blockedAt && <i key={key} style={{animationDelay: (index-1)*360+'ms'}} />}
        <ArrowRight strokeWidth={2} size={14} />
      </span>}
      <Device data={stop}/>
    </div>)}
  </div>
}

export function Branch({root, leaves}: {root: string; leaves: Stop[]}) {
  return <div className="sd-tree">
    <strong>{root}</strong>
    <div className="sd-leaves" style={{gridTemplateColumns:'repeat('+leaves.length+',minmax(0,1fr))'}}>
      {leaves.map((leaf,index) => <div className="sd-leaf" key={index}><Device data={leaf}/></div>)}
    </div>
  </div>
}

export type Part = [amount: number, color: Tone, label?: string]
export function Meter({parts, total, label, tip, marker, ticks}: {
  parts: Part[]
  total: number
  label: string
  tip: string
  marker?: number
  ticks?: number
}) {
  return <div className="sd-meter">
    <div className="sd-caption"><span>{label}</span><b>{tip}</b></div>
    <div className="sd-meter-slot">
      <div className="sd-track" data-ticks={!!ticks} style={ticks ? ({"--sd-increment":percent(1/ticks)} as CSSProperties) : undefined}>
        {parts.map(([n, color, name], i) => <span key={i} className="sd-part" data-tone={color}
          style={{...tone(color),width:percent(n / total)}}>{n / total > .2 ? name : ''}</span>)}
      </div>
      {marker !== undefined && <div aria-hidden className="sd-mark" style={{left:percent(marker/total)}}/>}
    </div>
  </div>
}

export function DataRows({rows, title}: {
  rows: [key: string, value: string, detail: string, color: Tone][]
  title: string
}) {
  return <div className="sd-rows" role="group" aria-label={title}>
    {rows.map(([name, value, detail, color]) => <div key={name} className="sd-row" style={tone(color)}>
      <b>{name}</b><span>{value}</span><strong key={detail}>{detail}</strong>
    </div>)}
  </div>
}

export function ColorKey({items}: {items: [Tone, string][]}) {
  return <div className="sd-legend">{items.map(([color,label]) => <span style={tone(color)} key={label}><i/>{label}</span>)}</div>
}
