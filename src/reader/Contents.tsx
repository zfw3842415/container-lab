import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, LocateFixed, Search, X } from 'lucide-react'
import { toPaper } from '../catalog'
import type { Track } from '../model'
import { filterGroups, pageDescription, placeLabel, type Navigation, type Place } from './navigation'

type Props = {
  track: Track
  entries: Navigation
  active: Place
  compact: boolean
  onClose: () => void
  onPick: (place: Place) => void
}

export default function Contents({ track, entries, active, compact, onClose, onPick }: Props) {
  const [query, setQuery] = useState('')
  const [opened, setOpened] = useState(active.group)
  const list = useRef<HTMLDivElement>(null)
  const current = useRef<HTMLButtonElement>(null)
  const close = useRef<HTMLButtonElement>(null)
  const searching = Boolean(query.trim())
  const results = useMemo(() => filterGroups(entries.groups, query), [entries, query])

  function locate() {
    setQuery('')
    setOpened(active.group)
    requestAnimationFrame(() => reveal(true))
  }

  function reveal(center = false) {
    const item = current.current
    const view = list.current
    if (!view || !item) return
    const top = item.getBoundingClientRect().top - view.getBoundingClientRect().top
    if (center || top < 0 || top + item.offsetHeight > view.clientHeight) {
      view.scrollTop += top - view.clientHeight * .34
    }
  }

  useLayoutEffect(() => { if (compact) close.current?.focus({ preventScroll: true }) }, [compact])
  useLayoutEffect(() => { setOpened(active.group) }, [active.id, active.group])
  useLayoutEffect(() => { if (!searching) reveal() }, [opened, active.id, searching])

  return <nav className="readpdf-contents" aria-label="原书目录">
    <div className="readpdf-contents-head">
      <h2>原书目录</h2>
      <button className="readpdf-btn" onClick={locate} title="展开并定位当前阅读位置"><LocateFixed size={15} />定位本页</button>
      {compact && <button className="readpdf-btn readpdf-icon" ref={close} onClick={onClose} aria-label="关闭目录"><X size={18} /></button>}
    </div>
    <label className="readpdf-search">
      <Search size={15} />
      <input type="search" placeholder="搜索章节或编号" aria-label="搜索原书目录" value={query}
        onChange={event => setQuery(event.currentTarget.value)} />
    </label>
    <div className="readpdf-list" ref={list}>
      {results.length === 0 && <p className="readpdf-no-results" role="status">没有匹配的课节。试试编号或标题中的词。</p>}
      {results.map(group => {
        const expanded = searching || group.id === opened
        return <div className="readpdf-group" key={group.id}>
          {searching ? <h3>{group.title}</h3> :
            <button className="readpdf-summary" aria-expanded={expanded} data-current={active.group === group.id}
              onClick={() => setOpened(expanded ? '' : group.id)}>
              <span>{group.title}</span><ChevronDown size={15} />
            </button>}
          {expanded && <ol>
            {group.places.map(place => {
              const selected = place.id === active.id
              const printed = toPaper(track, place.pdf)
              return <li key={place.id}>
                <button className="readpdf-place" data-kind={place.kind} ref={selected ? current : undefined}
                  title={placeLabel(place) + ' · ' + pageDescription(track, place.pdf)} aria-current={selected ? 'page' : undefined}
                  onClick={() => onPick(place)}>
                  <span>{place.code && <span>{place.code}</span>}{place.title}</span>
                  <small>{printed ?? 'PDF ' + place.pdf}</small>
                </button>
              </li>
            })}
          </ol>}
        </div>
      })}
    </div>
  </nav>
}
