import { useState } from 'react'
import { ChevronLeft, ChevronRight, Maximize, Minus, Plus } from 'lucide-react'
import { books, toPaper, toPdf } from '../catalog'
import type { Track } from '../model'
import { adjustZoom, jumpValue, type Zoom } from './navigation'

type FieldProps = { label: string; current: number | null; max: number; onJump: (value: number) => void }

function Field({ label, current, max, onJump }: FieldProps) {
  const [draft, setDraft] = useState<string | null>(null)
  const [invalid, setInvalid] = useState(false)
  const text = draft ?? current?.toString() ?? ''
  function reset() {
    setInvalid(false)
    setDraft(null)
  }
  function submit(blur = false) {
    const n = jumpValue(text, max)
    if (n === null && !blur) {
      setInvalid(true)
      return
    }
    reset()
    if (n && n !== current) onJump(n)
  }
  return <form onSubmit={event => { event.preventDefault(); submit() }} noValidate>
    <label>
      {label}
      <input type="text" inputMode="numeric" enterKeyHint="go" autoComplete="off"
        aria-label={'跳转到' + label + '页'} title={'输入 1–' + max + '，按回车跳转'}
        value={text} placeholder="—" maxLength={6} aria-invalid={invalid}
        onChange={event => { setInvalid(false); setDraft(event.currentTarget.value) }}
        onFocus={event => event.currentTarget.select()}
        onKeyDown={event => { if (event.key === 'Escape') reset() }}
        onBlur={() => { if (draft !== null) submit(true); else reset() }} />
      <span>/ {max}</span>
    </label>
    {invalid && <span role="alert" className="readpdf-invalid">请输入 1–{max} 的整数</span>}
  </form>
}

export function PageBar({ track, pdf, onJump }: { track: Track; pdf: number; onJump: (pdf: number) => void }) {
  const book = books[track]
  const printed = toPaper(track, pdf)
  return <div className="readpdf-pages" role="group" aria-label="翻页与页码跳转">
    <button className="readpdf-btn readpdf-icon" disabled={pdf === 1} onClick={() => onJump(pdf - 1)}
      title="上一页 · ← 或 Page Up" aria-label="上一页"><ChevronLeft size={18} /></button>
    <Field key={'print-' + pdf} label="印刷" current={printed} max={book.last} onJump={n => onJump(toPdf(track, n))} />
    <Field key={'pdf-' + pdf} label="PDF" current={pdf} max={book.total} onJump={onJump} />
    <button className="readpdf-btn readpdf-icon" disabled={pdf === book.total} onClick={() => onJump(pdf + 1)}
      title="下一页 · → 或 Page Down" aria-label="下一页"><ChevronRight size={18} /></button>
  </div>
}

type ZoomProps = { active: boolean; percent: number; zoom: Zoom; onZoom: (value: Zoom) => void }

export function ZoomBar({ active, percent, zoom, onZoom }: ZoomProps) {
  return <div className="readpdf-scales" role="group" aria-label="页面缩放">
    <button className="readpdf-btn readpdf-icon" disabled={!active || percent <= 40} onClick={() => onZoom(adjustZoom(percent, -1))}
      aria-label="缩小" title="缩小"><Minus size={15} /></button>
    <button className="readpdf-btn readpdf-percent" disabled={!active} title="适合宽度 · 0" aria-label={'适合宽度，当前缩放 ' + percent + '%'}
      onClick={() => onZoom(100)}>{percent}%</button>
    <button className="readpdf-btn readpdf-icon" disabled={!active || percent >= 260} onClick={() => onZoom(adjustZoom(percent, 1))}
      aria-label="放大" title="放大"><Plus size={15} /></button>
    <button className="readpdf-btn readpdf-icon" disabled={!active} aria-pressed={zoom === 'page'} title={zoom === 'page' ? '适合宽度' : '显示整页'}
      aria-label="显示整页" onClick={() => onZoom(zoom === 'page' ? 100 : 'page')}><Maximize size={15} /></button>
  </div>
}
