import { useEffect, useLayoutEffect, useMemo, useRef, useState, useSyncExternalStore, type DragEvent } from 'react'
import {
  ArrowUpRight, BookOpen, ChevronLeft, FileQuestion, FolderOpen, List, LoaderCircle, Monitor,
  RotateCcw, Upload, X,
} from 'lucide-react'
import { books, lessonLink, readingLink, sectionCode, tracks } from '../catalog'
import { byId } from '../content'
import type { Track } from '../model'
import Contents from './Contents'
import { PageBar, ZoomBar } from './PageBar'
import { embeddedBook, volumes } from './localPdf'
import {
  adjustZoom, clampTo, initialPdf, lessonTarget, navigation, pageDescription, pageSize, placeAt, placeLabel, turnKey,
  type Zoom,
} from './navigation'
import { paintPage } from './paint'
import './reader.css'

type Props = { track: Track; page: number; back?: string }
const smallWindow = '(max-width: 940px)'
function subscribeWidth(notify: () => void) {
  const media = window.matchMedia(smallWindow)
  media.addEventListener('change', notify)
  return () => media.removeEventListener('change', notify)
}
const compactWidth = () => window.matchMedia(smallWindow).matches

function OpenPrompt({ track, index, choose }: { track: Track; index: number; choose: () => void }) {
  const book = books[track]
  return <div className="readpdf-prompt">
    <div className="readpdf-illustration" aria-hidden="true">
      <span /><span><BookOpen size={28} strokeWidth={1.65} /><i /><i /><i /></span>
    </div>
    <h2>打开《{book.title}》</h2>
    <p>选择 {book.total} 页的原书 PDF，或将文件拖到这里。<br />打开后将定位到{pageDescription(track, index)}。</p>
    <button className="readpdf-btn readpdf-primary" onClick={choose}><FolderOpen size={17} />选择本地 PDF</button>
    <small>仅在此标签页读取，不上传文件。刷新后需重新选择。</small>
  </div>
}

function BookView({ track, page, back }: Props) {
  const book = books[track]
  const volume = volumes[track]
  const source = useSyncExternalStore(volume.subscribe, volume.snapshot, volume.snapshot)
  const { pdf, origin, opening, error } = source
  const compact = useSyncExternalStore(subscribeWidth, compactWidth, () => false)
  const entries = useMemo(() => navigation(track), [track])
  const [index, setIndex] = useState(() => initialPdf(track, page))
  const [choice, setChoice] = useState<string | undefined>(back)
  const [side, setSide] = useState(true)
  const [drawer, setDrawer] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [dragging, setDragging] = useState(false)
  const [zoom, setZoom] = useState<Zoom>(100)
  const [ratio, setRatio] = useState(.74)
  const [bounds, setBounds] = useState({ width: 768, height: 700 })
  const root = useRef<HTMLDivElement>(null)
  const filePicker = useRef<HTMLInputElement>(null)
  const viewer = useRef<HTMLDivElement>(null)
  const sheet = useRef<HTMLDivElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const menu = useRef<HTMLButtonElement>(null)
  const anchor = useRef<{ x: number; y: number; top: boolean } | null>(null)
  const request = useMemo(() => ({ pdf, index, attempt }), [pdf, index, attempt])
  const [paint, setPaint] = useState<{ request: typeof request; failed: boolean } | null>(null)
  const visible = paint?.request === request
  const failed = visible && paint.failed
  const ready = visible && !failed
  const hasBook = typeof document !== 'undefined' && !!embeddedBook(track)
  const loading = opening || !source.checked || (!!pdf && !visible)
  const active = placeAt(entries, index, choice)
  const destination = lessonTarget(track, active, back)
  const pageName = pageDescription(track, index)
  const open = compact ? drawer : side
  const size = pageSize(bounds.width, bounds.height, ratio, zoom)
  const navOnly = compact && drawer
  const choose = () => filePicker.current?.click()

  function closeDrawer() {
    setDrawer(false)
    requestAnimationFrame(() => menu.current?.focus({ preventScroll: true }))
  }

  function attach(file: File) {
    setDrawer(false)
    void volume.attach(file)
  }

  function jump(next: number, id?: string) {
    const n = clampTo(next, book.total)
    if (index === n && failed) setAttempt(value => value + 1)
    setIndex(n)
    setChoice(id)
    viewer.current?.scrollTo(0, 0)
    if (navOnly) closeDrawer()
  }

  function changeScale(next: Zoom) {
    if (!pdf || zoom === next) return
    const el = viewer.current
    const paper = sheet.current
    if (el && paper && paper.clientHeight) {
      const edge = el.getBoundingClientRect()
      const box = paper.getBoundingClientRect()
      anchor.current = {
        x: (edge.left + el.clientWidth / 2 - box.left) / box.width,
        y: (edge.top + el.clientHeight / 2 - box.top) / box.height,
        top: el.scrollTop === 0,
      }
    }
    setZoom(next)
  }

  useEffect(() => volume.mount(), [volume])
  useLayoutEffect(() => {
    const el = viewer.current
    if (!el) return
    const measure = () => {
      const width = el.clientWidth, height = el.clientHeight
      if (!width || !height) return
      setBounds(prev => prev.width === width && prev.height === height ? prev : { width, height })
    }
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(el)
    return () => observer.disconnect()
  }, [])

  useLayoutEffect(() => {
    const pin = anchor.current
    anchor.current = null
    const el = viewer.current
    const paper = sheet.current
    if (!pin || !el || !paper) return
    const edge = el.getBoundingClientRect()
    const box = paper.getBoundingClientRect()
    el.scrollLeft += box.left + pin.x * box.width - edge.left - el.clientWidth / 2
    if (pin.top || zoom === 'page') el.scrollTop = 0
    else el.scrollTop += box.top + pin.y * box.height - edge.top - el.clientHeight / 2
  }, [zoom])

  useLayoutEffect(() => { viewer.current?.scrollTo(0, 0) }, [pdf, index])
  useEffect(() => {
    if (!request.pdf || !canvas.current) return
    let disposed = false
    const job = paintPage(request.pdf, request.index, canvas.current, setRatio)
    const settle = (failed: boolean) => {
      if (!disposed) setPaint({ request, failed })
    }
    void job.ready.then(() => settle(false), () => settle(true))
    return () => { disposed = true; job.cancel() }
  }, [request])

  useEffect(() => {
    function keyboard(event: KeyboardEvent) {
      if (event.defaultPrevented || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || event.isComposing) return
      const target = event.target
      if (target instanceof Element) {
        if (target !== document.body && !root.current?.contains(target)) return
        if (target.closest('input, textarea, select, [contenteditable="true"]')) return
      }
      if (navOnly) {
        if (event.key === 'Escape') closeDrawer()
        return
      }
      const el = viewer.current
      const turned = turnKey(event.key, index, book.total, !!el && el.scrollWidth > el.clientWidth + 1)
      if (turned !== null) {
        event.preventDefault()
        jump(turned)
      } else if (pdf && ['+', '=', '-', '0'].includes(event.key)) {
        event.preventDefault()
        changeScale(event.key === '0' ? 100 : adjustZoom(size.percent, event.key === '-' ? -1 : 1))
      }
    }
    window.addEventListener('keydown', keyboard)
    return () => window.removeEventListener('keydown', keyboard)
  })

  function acceptDrop(event: DragEvent<HTMLDivElement>) {
    if (!event.dataTransfer.types.includes('Files')) return
    event.preventDefault()
    event.dataTransfer.dropEffect = 'copy'
    setDragging(true)
  }

  return <div className="readpdf-root" ref={root} data-track={track} role="main"
    onDragOver={acceptDrop}
    onDragLeave={event => {
      if (!(event.relatedTarget instanceof Node) || !event.currentTarget.contains(event.relatedTarget)) setDragging(false)
    }}
    onDrop={event => {
      event.preventDefault()
      setDragging(false)
      const file = event.dataTransfer.files?.[0]
      if (file) attach(file)
    }}>
    <header className="readpdf-bookbar">
      <a href={lessonLink(destination)} className="readpdf-back" title={'返回课程 · ' + byId.get(destination)?.title}>
        <ChevronLeft size={16} />返回课程<span>{sectionCode(destination)}</span>
      </a>
      <nav className="readpdf-books" aria-label="切换原书">
        {tracks.map(value => <a key={value} href={readingLink(value, 1)} aria-current={track === value ? 'page' : undefined}
          title={'切换到《' + books[value].title + '》'}>{books[value].name}</a>)}
      </nav>
      <h1>{book.title}</h1>
      <div className="readpdf-source">
        <span><Monitor size={14} />{origin === 'embedded' ? '内置原书' : origin === 'file' ? '本机文件' : '本地阅读'}</span>
        {origin !== 'embedded' && hasBook && !opening && <button className="readpdf-btn readpdf-icon" aria-label="恢复内置原书" title="恢复内置原书" onClick={() => void volume.attach()}>
          <RotateCcw size={15} />
        </button>}
        <button className="readpdf-btn readpdf-import" aria-label={pdf ? '更换 PDF' : '导入 PDF'} title={pdf ? '选择另一份本机 PDF' : '导入本机 PDF'} onClick={choose}>
          <Upload size={15} /><span>{pdf ? '更换 PDF' : '导入 PDF'}</span>
        </button>
      </div>
      <input type="file" accept=".pdf,application/pdf" ref={filePicker} hidden aria-label="选择本地 PDF 文件" onChange={event => {
        const file = event.currentTarget.files?.[0]
        event.currentTarget.value = ''
        if (file) attach(file)
      }} />
    </header>
    {error && <div className="readpdf-error" role="alert">
      <span>{error}{pdf && ' 已保留原先的文件。'}</span>
      {hasBook && !pdf && <button className="readpdf-btn" onClick={() => void volume.attach()}>重试</button>}
      <button className="readpdf-btn readpdf-icon" aria-label="关闭提示" onClick={volume.clearError}><X size={17} /></button>
    </div>}
    <div className="readpdf-split">
      {open && <Contents track={track} entries={entries} active={active} compact={compact}
        onClose={closeDrawer} onPick={place => jump(place.pdf, place.id)} />}
      <section className="readpdf-stage" aria-label="原书阅读" inert={navOnly}>
        <div className="readpdf-toggle">
          <button ref={menu} className="readpdf-btn" aria-expanded={open} aria-label={open ? '收起目录' : '展开目录'}
            onClick={() => compact ? setDrawer(value => !value) : setSide(value => !value)}>
            <List size={17} /><span>目录</span>
          </button>
        </div>
        <PageBar track={track} pdf={index} onJump={jump} />
        <ZoomBar active={!!pdf} percent={size.percent} zoom={zoom} onZoom={changeScale} />
        <div className="readpdf-page-area">
          <div ref={viewer} className="readpdf-view" role="region" aria-label={pageName} tabIndex={pdf ? 0 : undefined} aria-busy={loading}>
            {pdf && !failed && <div className="readpdf-margin" data-fit={zoom === 'page'} style={{ padding: size.gap }}>
              <div ref={sheet} className="readpdf-sheet" data-visible={ready} style={{ width: size.pixels, aspectRatio: String(ratio) }}>
                <canvas ref={canvas} aria-label={book.title + ' · ' + pageName} role="img" aria-hidden={!ready}>
                  {pageName}，{placeLabel(active)}
                </canvas>
              </div>
            </div>}
            {!pdf && !loading && <OpenPrompt track={track} index={index} choose={choose} />}
            {failed && <div className="readpdf-prompt" role="alert">
              <FileQuestion size={36} />
              <h2>未能显示 PDF 第 {index} 页</h2>
              <p>请重试，或选择一份完整的同版 PDF。</p>
              <button className="readpdf-btn readpdf-primary" onClick={() => setAttempt(value => value + 1)}>
                <RotateCcw size={16} />重试渲染
              </button>
            </div>}
          </div>
          {loading && <div className="readpdf-loading" role="status" data-replacing={!!pdf && opening}>
            <LoaderCircle size={17} />
            {opening ? '正在读取 PDF' + (source.progress > 0 ? ' · ' + source.progress + '%' : '') : '正在绘制页面'}
            {opening && <button className="readpdf-btn" onClick={volume.cancel}>取消</button>}
          </div>}
        </div>
        <footer className="readpdf-position">
          <span aria-live="polite" aria-atomic="true">
            <span className="readpdf-sr">{pageName}，</span>
            <span className="readpdf-location" title={placeLabel(active)}>{placeLabel(active)}</span>
          </span>
          {active.lesson && <a href={lessonLink(active.lesson)} title={'查看本页课程 · ' + byId.get(active.lesson)?.title}>本页课程<ArrowUpRight size={14} /></a>}
        </footer>
        <div className="readpdf-keys">{size.percent > 100 ? 'PgUp / PgDn' : '←  →'} 翻页</div>
      </section>
    </div>
    {dragging && <div className="readpdf-drop">松开以打开《{book.title}》</div>}
  </div>
}

export default function Reader(props: Props) {
  return <BookView key={props.track + '-' + props.page + '-' + props.back} {...props} />
}
