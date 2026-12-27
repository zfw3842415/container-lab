import { useLayoutEffect, useRef, useState, type KeyboardEvent } from 'react'
import { AlertCircle, Check, ChevronDown, Copy, FileCode2, Minus, Plus, Undo2 } from 'lucide-react'
import {
  MAX_CHARS, MAX_REPLICAS, formatLabels, matches, type DraftEdit, type Result,
} from './manifest'

interface Props {
  source: string
  result: Result
  dirty: boolean
  rebuild: boolean
  focusLine?: { line: number }
  onChange: (source: string) => void
  onEdit: (edit: DraftEdit) => void
  onApply: () => void
  onRestore: () => void
}

function markLine(line: string) {
  if (line.length > 1024) return line
  if (/^\s*(#|---(?:\s|$))/.test(line)) return <span className="ctrl-comment">{line}</span>
  const match = /^(\s*(?:-\s+)?)([\w./-]+)(:(?:\s+|$))(.*)$/.exec(line)
  if (!match) return line
  const [, space, key, sep, tail] = match
  const hash = tail.search(/(?:^|\s)#/)
  const value = hash < 0 ? tail : tail.slice(0, hash)
  return <>
    {space}<span className="ctrl-key">{key}</span>{sep}
    <span className={/^\d/.test(value) ? 'ctrl-number' : 'ctrl-value'}>{value}</span>
    {hash >= 0 && <span className="ctrl-comment">{tail.slice(hash)}</span>}
  </>
}

function QuickEdits({ result, onEdit }: Pick<Props, 'result' | 'onEdit'>) {
  const spec = result.ok ? result.value : undefined
  const count = spec?.replicas ?? 0
  const cpu = spec?.template.cpu ?? 0
  const values = [...new Set([cpu, 100, 250, 500, 600, 750, 1000, 1250])].sort((a, b) => a - b)
  const matched = spec && matches(spec.template.labels, spec.service.selector)
  const key = Object.keys(spec?.selector ?? {})[0]
  return <div className="ctrl-quick" role="group" aria-label="快速修改 YAML 草稿">
    <div>
      <span>副本数</span>
      <div className="ctrl-stepper">
        <button className="ctrl-btn ctrl-icon" aria-label="减少副本" disabled={!spec || count <= 0}
          onClick={() => onEdit({ field: 'replicas', value: count - 1 })}><Minus size={14} /></button>
        <output aria-label="副本数">{spec ? count : '–'}</output>
        <button className="ctrl-btn ctrl-icon" aria-label="增加副本" disabled={!spec || count >= MAX_REPLICAS}
          onClick={() => onEdit({ field: 'replicas', value: count + 1 })}><Plus size={14} /></button>
      </div>
    </div>
    <label>
      <span>CPU 请求</span>
      <span className="ctrl-select">
        <select disabled={!spec} value={cpu} onChange={event => onEdit({ field: 'cpu', value: Number(event.target.value) })}>
          {values.map(n => <option key={n} value={n}>{spec ? n + 'm' : '–'}</option>)}
        </select>
        <ChevronDown size={14} />
      </span>
    </label>
    <label>
      <span>服务选择器</span>
      <span className="ctrl-select" title={spec && formatLabels(spec.service.selector)}>
        <select disabled={!spec} value={matched ? 'match' : 'mismatch'} onChange={event => {
          if (!spec) return
          const mismatch = spec.template.labels[key] === 'other' ? 'alternate' : 'other'
          onEdit({ field: 'selector', value: event.target.value === 'match' ? spec.selector : { ...spec.selector, [key]: mismatch } })
        }}>
          <option value="match">匹配标签</option>
          <option value="mismatch">{spec ? '标签错配' : '–'}</option>
        </select>
        <ChevronDown size={14} />
      </span>
    </label>
  </div>
}

export default function Editor({ source, result, dirty, rebuild, focusLine, onChange, onEdit, onApply, onRestore }: Props) {
  const editor = useRef<HTMLTextAreaElement>(null)
  const colors = useRef<HTMLDivElement>(null)
  const gutter = useRef<HTMLDivElement>(null)
  const [line, setLine] = useState(1)
  const [copyState, setCopyState] = useState('')
  const copyTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  const rows = source.split('\n')

  function sync() {
    const el = editor.current
    if (!el || !colors.current || !gutter.current) return
    colors.current.style.transform = 'translate(' + -el.scrollLeft + 'px,' + -el.scrollTop + 'px)'
    gutter.current.style.transform = 'translateY(' + -el.scrollTop + 'px)'
  }

  function jump(n: number, focus = true) {
    const el = editor.current
    if (!el) return
    const lines = el.value.split('\n')
    const index = Math.max(0, Math.min(n, lines.length) - 1)
    const start = lines.slice(0, index).reduce((size, row) => size + row.length + 1, 0)
    if (focus) {
      el.focus({ preventScroll: true })
      el.setSelectionRange(start, start + lines[index].length)
    }
    el.scrollTop = index * parseFloat(getComputedStyle(el).lineHeight) - el.clientHeight / 2 + 30
    el.scrollLeft = 0
    setLine(index + 1)
    sync()
  }

  useLayoutEffect(() => { if (focusLine) jump(focusLine.line, false) }, [focusLine])
  useLayoutEffect(sync, [source])
  useLayoutEffect(() => () => clearTimeout(copyTimer.current), [])

  function apply() {
    if (!result.ok) jump(result.line)
    else onApply()
  }

  function shortcut(event: KeyboardEvent<HTMLTextAreaElement>) {
    if ((event.metaKey || event.ctrlKey) && event.key === 'Enter' && !event.nativeEvent.isComposing) {
      event.preventDefault()
      apply()
    }
  }

  async function copy() {
    try {
      await navigator.clipboard.writeText(source)
      setCopyState('已复制')
    } catch {
      editor.current?.select()
      setCopyState('已选中，请手动复制')
    }
    clearTimeout(copyTimer.current)
    copyTimer.current = setTimeout(() => setCopyState(''), 2400)
  }

  return <section className="ctrl-editor" aria-label="YAML 编辑器">
    <div className="ctrl-toolbar">
      <h2><FileCode2 size={17} /> <span>workload.yaml</span>{dirty && <span className="ctrl-unsaved" title="草稿待应用" />}</h2>
      <div className="ctrl-buttons">
        <button className="ctrl-btn ctrl-icon" aria-label="复制 YAML" title="复制清单" onClick={copy}>
          {copyState === '已复制' ? <Check size={16} /> : <Copy size={16} />}
        </button>
        <button className="ctrl-btn ctrl-icon" aria-label="撤销未应用的修改" title="恢复上次应用的清单" disabled={!dirty} onClick={onRestore}>
          <Undo2 size={16} />
        </button>
        <button className="ctrl-btn ctrl-main" onClick={apply} aria-keyshortcuts="Control+Enter Meta+Enter">
          {rebuild ? '重建并应用' : '应用 YAML'}
        </button>
      </div>
    </div>
    <QuickEdits result={result} onEdit={onEdit} />
    <div className="ctrl-code">
      <div className="ctrl-gutter" aria-hidden="true">
        <div ref={gutter}>
          {rows.slice(0, 201).map((_, index) => <div key={index} data-active={line === index + 1} data-error={!result.ok && result.line === index + 1}>{index + 1}</div>)}
        </div>
      </div>
      <div className="ctrl-codebody">
        <div className="ctrl-colors" ref={colors} aria-hidden="true">
          {rows.length <= 200 && rows.map((row, index) =>
            <div key={index} data-active={line === index + 1} data-error={!result.ok && result.line === index + 1}>{markLine(row)}</div>,
          )}
        </div>
        <textarea aria-label="Deployment 和 Service YAML 清单" ref={editor} className="ctrl-input" dir="ltr"
          autoCorrect="off" autoCapitalize="off" spellCheck={false} wrap="off" autoComplete="off"
          aria-invalid={!result.ok} aria-describedby="ctrl-check" data-plain={rows.length > 200}
          maxLength={MAX_CHARS + 1} value={source} onScroll={sync} onKeyDown={shortcut}
          onSelect={event => {
            const el = event.currentTarget
            setLine(el.value.slice(0, el.selectionStart).split('\n').length)
          }}
          onChange={event => onChange(event.currentTarget.value)}
        />
      </div>
    </div>
    <div className="ctrl-editor-status" id="ctrl-check" role="status">
      {!result.ok ? <button className="ctrl-error" onClick={() => jump(result.line)}>
        <AlertCircle size={15} /><span>第 {result.line} 行 · {result.message}</span>
      </button> : rebuild ? <span className="ctrl-alert">名称、命名空间或不可变的选择器已变更。应用时将清空模拟集群。</span> : <>
        <span className={dirty ? 'ctrl-alert' : ''}>{copyState || (dirty ? '草稿已修改，等待应用' : '已应用 · ' + rows.length + ' 行')}</span>
        <span className="ctrl-shortcut">Ctrl / ⌘ + Enter</span>
      </>}
    </div>
  </section>
}
