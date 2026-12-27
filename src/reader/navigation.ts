import { books, chapters, sectionCode, toPaper, toPdf, trackOf } from '../catalog'
import { byId } from '../content'
import { topics } from '../content/subtopics'
import type { Track } from '../model'

export type Place = {
  id: string
  group: string
  pdf: number
  title: string
  code?: string
  lesson?: string
  kind: 'leaf' | 'part' | 'lesson' | 'topic' | 'review'
}

export type Group = { id: string; title: string; places: Place[] }
export type Navigation = { groups: Group[]; all: Place[] }

// Front and end matter carry PDF page indices. Only numbered body pages are
// translated with the offsets shared with the course and the search index.
const leaves: Record<Track, { front: [number, string][]; end: [number, string][] }> = {
  docker: {
    front: [[1, '文件说明'], [2, '封面'], [3, '作者简介'], [4, '扉页'], [5, '版权页'], [6, '序'], [8, '前言'], [11, '读者服务'], [12, '原书目录']],
    end: [[212, '推荐阅读'], [213, '封底']],
  },
  kube: {
    front: [[1, '封面与封底'], [2, '勒口'], [3, '扉页'], [4, '版权页'], [5, '前言'], [7, '原书目录'], [10, '书前空白页']],
    end: [[394, '书末空白页']],
  },
}

const kubeParts: Record<string, string> = {
  k1: '第一部分 · Kubernetes 基础',
  k5: '第二部分 · Kubernetes 核心原理',
  k11: '第三部分 · Kubernetes 实践进阶',
}

function matter(track: Track, key: 'front' | 'end'): Group {
  return {
    id: key, title: key === 'front' ? '书前' : '书末',
    places: leaves[track][key].map(([pdf, title]) => ({ id: 'pdf-' + pdf, group: key, pdf, title, kind: 'leaf' })),
  }
}

export function navigation(track: Track): Navigation {
  const groups = [matter(track, 'front')]
  for (const chapter of chapters) {
    if (chapter.track !== track) continue
    const group = chapter.id
    const places: Place[] = []
    const part = kubeParts[group]
    if (part) places.push({ id: 'part-' + group, group, pdf: toPdf(track, chapter.page - 1), title: part, kind: 'part' })
    for (const item of chapter.items) {
      const lesson = byId.get(item.id)
      if (!lesson) continue
      places.push({
        id: lesson.id, group, pdf: toPdf(track, lesson.page), title: lesson.title,
        code: sectionCode(lesson.id), lesson: lesson.id, kind: 'lesson',
      })
      for (const topic of topics(lesson.id)) {
        places.push({
          id: 'topic-' + topic.num, group, pdf: toPdf(track, topic.page), title: topic.label, code: topic.num,
          lesson: lesson.id, kind: 'topic',
        })
      }
    }
    if (chapter.reviewPage) places.push({
      id: 'review-' + group, group, pdf: toPdf(track, chapter.reviewPage), title: '本章小结',
      code: sectionCode(group) + '.' + (chapter.items.length + 1), kind: 'review',
    })
    groups.push({
      id: group,
      title: group === 'kx' ? chapter.title : chapter.number + '　' + chapter.title,
      places: places.sort((a, b) => a.pdf - b.pdf),
    })
  }
  groups.push(matter(track, 'end'))
  return { groups, all: groups.flatMap(group => group.places) }
}

export function placeAt(nav: Navigation, pdf: number, chosen?: string) {
  const exact = chosen && nav.all.find(place => place.id === chosen && place.pdf === pdf)
  if (exact) return exact
  const section = nav.all.find(place => place.kind === 'lesson' && place.pdf === pdf)
  if (section) return section
  return nav.all.filter(place => place.pdf <= pdf).at(-1) ?? nav.all[0]
}

export function placeLabel(place: Place) {
  return place.code ? place.code + '　' + place.title : place.title
}

export function pageDescription(track: Track, pdf: number) {
  const printed = toPaper(track, pdf)
  const text = printed === null ? (pdf <= books[track].offset ? '书前' : '书末') : '印刷第 ' + printed + ' 页'
  return text + ' · PDF 第 ' + pdf + ' 页'
}

export function lessonTarget(track: Track, place: Place, back?: string) {
  if (back && byId.has(back) && trackOf(back) === track) return back
  return place.lesson ?? books[track].first
}

const normalize = (text: string) => text.normalize('NFKC').toLowerCase().replace(/\s/g, '')
export function filterGroups(groups: Group[], value: string): Group[] {
  const query = normalize(value)
  if (!query) return groups
  return groups.flatMap(group => {
    if (normalize(group.title).includes(query)) return [group]
    const places = group.places.filter(place => normalize(placeLabel(place)).includes(query))
    return places.length ? [{ ...group, places }] : []
  })
}

export function clampTo(value: number, max: number) {
  return Math.min(max, Math.max(1, Number.isFinite(value) ? Math.floor(value) : 1))
}

export function initialPdf(track: Track, printed: number) {
  return toPdf(track, clampTo(printed, books[track].last))
}

export function jumpValue(text: string, max: number) {
  const raw = text.normalize('NFKC').trim()
  const n = Number(raw)
  return /^\d+$/.test(raw) && Number.isSafeInteger(n) && n >= 1 && n <= max ? n : null
}

export function turnKey(key: string, pdf: number, total: number, overflow: boolean) {
  if (key === 'PageDown' || (key === 'ArrowRight' && !overflow)) return clampTo(pdf + 1, total)
  if (key === 'PageUp' || (key === 'ArrowLeft' && !overflow)) return clampTo(pdf - 1, total)
  return null
}

export type Zoom = number | 'page'

export function pageSize(width: number, height: number, ratio: number, zoom: Zoom) {
  const gap = width < 580 ? 8 : 22
  const base = Math.max(1, Math.min(width - gap * 2, 1080))
  const fit = Math.min(base, Math.max(1, height - gap * 2) * ratio)
  const pixels = Math.max(1, Math.floor(zoom === 'page' ? fit : base * zoom / 100))
  return { pixels, percent: zoom === 'page' ? Math.round(fit / base * 100) : zoom, gap }
}

export function adjustZoom(percent: number, delta: number) {
  return Math.min(260, Math.max(40, Math.round(percent / 20) * 20 + delta * 20))
}
