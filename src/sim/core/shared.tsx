import type { ReactNode, CSSProperties } from 'react'
import { Check, CircleAlert, CornerDownRight, Minus, ArrowRight, ChevronRight } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'

export type Tone = 'blue' | 'green' | 'amber' | 'red' | 'muted' | 'orange'
export const ink = (tone: Tone) => 'var(--' + tone + ')'
export const tint = (tone: Tone) => ({ '--sc-tone': ink(tone) }) as CSSProperties
export const pct = (ratio: number) => Math.max(0, Math.min(100, ratio * 100)) + '%'
export const round = (n: number) => String(Math.round(n * 10) / 10)
export const indices = (n: number) => Array.from({length: n}, (_, i) => i)

type LabProps = {
  task: string
  outcome: string
  why: ReactNode
  tone?: Tone
  children: ReactNode
  controls: ReactNode
}
export function Lab({task, outcome, why, tone = 'blue', children, controls}: LabProps) {
  const Mark = tone === 'green' ? Check : tone === 'red' || tone === 'amber' ? CircleAlert : ChevronRight
  return <section className="sc-lab" aria-label={task}>
    <div className="sc-interior">
      <div className="sc-line1">
        <div className="sc-task">{task}</div>
        <output className="sc-readout" style={tint(tone)} aria-live="polite" aria-atomic="true">
          <Mark size={15} aria-hidden="true"/><span key={outcome}>{outcome}</span>
        </output>
      </div>
      <div className="sc-stage">{children}</div>
      <div className="sc-controls">{controls}</div>
      <div className="sc-why"><CornerDownRight size={15} aria-hidden="true"/><div>{why}</div></div>
    </div>
  </section>
}

export function Pick({ label, list, value, set }: {
  label: string; list: readonly string[]; value: number; set: (i: number) => void
}) {
  return <div className="sc-field" role="group" aria-label={label}>
    <span className="sc-caption">{label}</span>
    <div className="sc-pick">
      {list.map((s, i) => <button key={s} type="button" aria-pressed={value === i} onClick={() => set(i)}>{s}</button>)}
    </div>
  </div>
}
export function Slide({ label, lo = 1, hi, step = 1, unit = '', value, set }: {
  label: string; lo?: number; hi: number; step?: number; unit?: string; value: number; set: (i: number) => void
}) {
  return <label className="sc-field">
    <span className="sc-caption">{label}<strong>{value}{unit}</strong></span>
    <input type="range" min={lo} max={hi} step={step} value={value}
      aria-label={label} aria-valuetext={value + unit}
      style={{ '--sc-fill': pct((value - lo) / (hi - lo)) } as CSSProperties}
      onChange={e => set(e.currentTarget.valueAsNumber)}/>
  </label>
}

export function Actions({ label, children }: { label: string; children: ReactNode }) {
  return <div className="sc-field" role="group" aria-label={label}><span className="sc-caption">{label}</span><div className="sc-actions">{children}</div></div>
}
export function Act({ children, primary, disabled, onClick }: {
  children: ReactNode; primary?: boolean; disabled?: boolean; onClick: () => void
}) {
  return <button type="button" className={primary ? 'sc-primary' : undefined} onClick={onClick} disabled={disabled}>{children}</button>
}

export type Station = [icon: LucideIcon, label: string, value: string, tone?: Tone]
export function Chain({ stops, title }: { stops: Station[]; title?: string }) {
  const flow=stops.map(([,label,value,tone])=>[label,value,tone].join(':')).join('/')
  return <div className="sc-chainblock">
    {title && <div className="sc-subtitle">{title}</div>}
    <div className="sc-chain">
      {stops.map(([Icon, label, value, tone = 'blue'], i) =>
        <div key={label} className="sc-stop" style={tint(tone)}>
          {i > 0 && <div className={'sc-wire' + (tone === 'muted' || tone === 'red' ? ' sc-broken' : '')} aria-hidden="true">
            <i key={flow} style={{animationDelay:(i-1)*340+'ms'}}/><ArrowRight size={14}/>
          </div>}
          <div className="sc-glyph" key={tone + value}><Icon size={25} strokeWidth={1.7} aria-hidden="true"/></div>
          <span>{label}</span><b>{value}</b>
        </div>)}
    </div>
  </div>
}

export type Segment = [value: number, tone: Tone, text?: string]
export function Track({ parts, max }: { parts: Segment[]; max: number }) {
  return <div className="sc-track">{parts.map(([v, color, label], i) => <div key={i} className="sc-part" style={{...tint(color), width: pct(v / max)}}>
    {v / max >= .14 ? label : ''}
  </div>)}</div>
}

export function Row({ label, end, children }: { label: string; end: string; children: ReactNode }) {
  return <div className="sc-meter"><span>{label}</span><div>{children}</div><b>{end}</b></div>
}

export function Cells({ list, limit, unit }: {
  list: [count: number, tone: Tone, text?: string][]; limit: number; unit?: string
}) {
  const marks = list.flatMap(([count, tone, text]) => Array.from({ length: count }, () => ({ tone, text })))
  return <div className="sc-cells" aria-label={unit} style={{ gridTemplateColumns: 'repeat(' + limit + ',minmax(0,1fr))' }}>
    {indices(limit).map(i => <div key={i} className={marks[i] ? 'sc-full' : 'sc-empty'} style={tint(marks[i]?.tone ?? 'muted')}>
      <span key={marks[i]?.tone}>{marks[i]?.text || <Minus size={10} aria-hidden="true"/>}</span>
    </div>)}
  </div>
}
export function Key({ entries }: { entries: [Tone, string][] }) {
  return <div className="sc-key">{entries.map(([tone, label]) => <span key={label}><i style={tint(tone)}/>{label}</span>)}</div>
}

export function Status({ tone, children }: { tone: Tone; children: ReactNode }) {
  return <span className="sc-status" style={tint(tone)}><i key={tone}/>{children}</span>
}
