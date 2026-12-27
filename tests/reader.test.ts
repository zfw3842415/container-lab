import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { books, toPaper, toPdf, tracks, trackOf } from '../src/catalog'
import { byId } from '../src/content'
import { topics } from '../src/content/subtopics'
import Contents from '../src/reader/Contents'
import { PageBar, ZoomBar } from '../src/reader/PageBar'
import {
  adjustZoom, filterGroups, initialPdf, jumpValue, lessonTarget, navigation, pageDescription,
  pageSize, placeAt, turnKey,
} from '../src/reader/navigation'
import { decodePayload, Volume, type FileInput, type Job } from '../src/reader/volume'

test('reader | both editions map all 607 PDF pages to the correct numbered or unnumbered region', () => {
  assert.equal(books.docker.total, 213)
  assert.equal(books.kube.total, 394)
  assert.equal(initialPdf('docker', 8), 24)
  assert.equal(initialPdf('kube', 82), 92)
  assert.equal(initialPdf('docker', 195), 211)
  assert.equal(initialPdf('kube', 383), 393)
  assert.equal(initialPdf('docker', NaN), 17)
  assert.equal(initialPdf('kube', 900), 393)
  for (const track of tracks) {
    const { total, offset, last } = books[track]
    const nav = navigation(track)
    assert.equal(new Set(nav.all.map(place => place.id)).size, nav.all.length)
    for (let p = 1; p <= total; p++) {
      const printed = toPaper(track, p)
      if (printed !== null) assert.equal(toPdf(track, printed), p)
      else assert.ok(p <= offset || p > offset + last)
      assert.ok(placeAt(nav, p).pdf <= p)
      assert.match(pageDescription(track, p), /PDF 第 \d+ 页/)
    }
    assert.ok(nav.all.every((p, i) => p.pdf <= total && (!i || p.pdf >= nav.all[i - 1].pdf)))
  }
})

test('reader | course and subsection locators are complete, including multiple headings on one page', () => {
  for (const track of tracks) {
    const { all } = navigation(track)
    const source = [...byId.values()].filter(item => trackOf(item.id) === track)
    const lessons = all.filter(place => place.kind === 'lesson')
    assert.equal(lessons.length, source.length)
    assert.equal(lessons.length, books[track].count)
    for (const item of source) {
      const dest = lessons.find(place => place.id === item.id)
      assert.ok(dest)
      assert.equal(dest.pdf, toPdf(track, item.page))
      for (const sub of topics(item.id)) {
        const place = all.find(p => p.code === sub.num && p.lesson === item.id)
        assert.ok(place)
        assert.equal(place.pdf, toPdf(track, sub.page))
      }
    }
  }
  const nav = navigation('docker')
  assert.equal(placeAt(nav, 24).id, 'd2.1')
  assert.equal(placeAt(nav, 24, 'topic-2.1.1').id, 'topic-2.1.1')
  assert.equal(placeAt(nav, 20, 'topic-1.1.4').id, 'topic-1.1.4')
  assert.equal(placeAt(nav, 20, 'topic-1.1.5').id, 'topic-1.1.5')
  assert.equal(placeAt(nav, 29, 'topic-1.1.5').id, 'topic-2.1.4')
  assert.equal(placeAt(nav, 211).kind, 'review')
  assert.equal(placeAt(nav, 212).group, 'end')
  assert.equal(placeAt(nav, 213).title, '封底')
})

test('reader | front matter, part dividers, conclusion and course return links never produce invalid lesson IDs', () => {
  const nav = navigation('kube')
  assert.equal(placeAt(nav, 10).group, 'front')
  for (const [p, group] of [[11, 'k1'], [91, 'k5'], [375, 'k11']] as const) {
    assert.equal(placeAt(nav, p).id, 'part-' + group)
    assert.equal(placeAt(nav, p).lesson, undefined)
    assert.equal(placeAt(nav, p + 1).lesson, group + '.1')
  }
  assert.equal(placeAt(nav, 393).id, 'kx')
  assert.equal(placeAt(nav, 394).group, 'end')
  assert.equal(lessonTarget('kube', placeAt(nav, 92), 'k2.1'), 'k2.1')
  assert.equal(lessonTarget('kube', placeAt(nav, 92), 'd1.1'), 'k5.1')
  assert.equal(lessonTarget('kube', placeAt(nav, 92), 'missing'), 'k5.1')
  assert.equal(lessonTarget('kube', placeAt(nav, 1)), 'k1.1')
  assert.equal(lessonTarget('docker', placeAt(navigation('docker'), 29)), 'd2.1')
  assert.match(pageDescription('docker', 16), /^书前/)
  assert.match(pageDescription('kube', 394), /^书末/)
})

test('reader | search and numeric jumps normalize full-width input but reject malformed numbers', () => {
  const { groups } = navigation('docker')
  assert.equal(filterGroups(groups, ' '), groups)
  assert.ok(filterGroups(groups, '２.１.４').flatMap(g => g.places).some(p => p.pdf === 29))
  assert.ok(filterGroups(groups, 'p i D').flatMap(g => g.places).some(p => p.code === '2.1.4'))
  assert.equal(filterGroups(groups, 'invalid-heading-123').length, 0)
  assert.equal(jumpValue(' １９５ ', 195), 195)
  assert.equal(jumpValue('008', 195), 8)
  for (const invalid of ['0', '-1', '1.5', '1e2', '+8', '', '   ', 'NaN', '196', '1 9']) {
    assert.equal(jumpValue(invalid, 195), null)
  }
})

test('reader | page turns keep horizontal keys available when zoomed and clamp at both ends', () => {
  assert.equal(turnKey('ArrowLeft', 1, 213, false), 1)
  assert.equal(turnKey('ArrowRight', 1, 213, false), 2)
  assert.equal(turnKey('ArrowRight', 17, 213, true), null)
  assert.equal(turnKey('PageUp', 17, 213, true), 16)
  assert.equal(turnKey('PageDown', 17, 213, true), 18)
  assert.equal(turnKey('PageDown', 394, 394, false), 394)
  assert.equal(turnKey('Enter', 16, 213, false), null)
  for (const width of [286, 320, 390, 750, 1380]) {
    for (const height of [200, 360, 700]) {
      for (const ratio of [.73, 1.75]) {
        const fit = pageSize(width, height, ratio, 'page')
        assert.ok(fit.pixels + fit.gap * 2 <= width)
        assert.ok(fit.pixels / ratio + fit.gap * 2 <= height + .01)
        const normal = pageSize(width, height, ratio, 100)
        assert.ok(normal.pixels + normal.gap * 2 <= width)
      }
    }
  }
  assert.equal(adjustZoom(100, 1), 120)
  assert.equal(adjustZoom(40, -1), 40)
  assert.equal(adjustZoom(260, 1), 260)
})

test('reader | server render exposes real section controls, independent page inputs and zoom controls', () => {
  const entries = navigation('docker')
  const markup = renderToStaticMarkup(createElement(Contents, {
    track: 'docker', entries, active: placeAt(entries, 24), compact: false, onClose() {}, onPick() {},
  }))
  assert.match(markup, /搜索原书目录/)
  assert.match(markup, /2\.1\.1/)
  assert.match(markup, /aria-current="page"/)
  const controls = renderToStaticMarkup(createElement(PageBar, { track: 'docker', pdf: 24, onJump() {} }))
  assert.match(controls, /跳转到印刷页/)
  assert.match(controls, /value="8"/)
  assert.match(controls, /value="24"/)
  assert.match(renderToStaticMarkup(createElement(ZoomBar, {
    active: true, zoom: 140, percent: 140, onZoom() {},
  })), /适合宽度，当前缩放 140%/)
})

test('reader | base64 block decoder handles all padding lengths and abandons superseded work', async () => {
  for (const length of [1, 2, 3, 196607, 196608, 196609, 393219]) {
    const input = Buffer.alloc(length)
    for (let i = 0; i < length; i++) input[i] = (i * 17) % 256
    const restored = await decodePayload('\n' + input.toString('base64') + '\n')
    assert.ok(restored)
    assert.equal(Buffer.compare(input, restored), 0)
  }
  await assert.rejects(() => decodePayload('abc'), /内置 PDF 数据不完整/)
  let calls = 0
  const aborted = await decodePayload(Buffer.alloc(500_000).toString('base64'), () => ++calls > 1)
  assert.equal(aborted, null)
})

type DummyPdf = { numPages: number; id: number }
const sample = new TextEncoder().encode('%PDF-1.7\ndemo')
function file(name = 'sample.pdf', body = sample): FileInput {
  return { name, size: body.length, arrayBuffer: async () => body.slice().buffer }
}

function dummySlot(track: 'docker' | 'kube' = 'docker', embedded = false) {
  const jobs: {
    finish: (n: number) => void; crash: () => void; closed: boolean; id: number
  }[] = []
  const volume = new Volume<DummyPdf>(track, (_bytes, crash): Job<DummyPdf> => {
    const id = jobs.length
    let resolve!: (value: DummyPdf | null) => void
    const ready = new Promise<DummyPdf | null>(fn => { resolve = fn })
    const job = {
      id, closed: false, crash, finish: (n: number) => resolve({ numPages: n, id }),
    }
    jobs.push(job)
    return { ready, dispose: () => { job.closed = true; resolve(null) } }
  }, () => embedded ? Buffer.from(sample).toString('base64') : null)
  return { volume, jobs }
}

test('reader | unsuccessful imports never replace the valid book, and wrong-edition hints identify the expected size', async () => {
  const { volume, jobs } = dummySlot()
  const unmount = volume.mount()
  assert.equal(volume.snapshot().checked, true)
  assert.equal(volume.snapshot().pdf, null)
  const opening = volume.attach(file())
  await Promise.resolve()
  jobs[0].finish(213)
  await opening
  const first = volume.snapshot().pdf
  assert.equal(first?.id, 0)
  assert.equal(volume.snapshot().origin, 'file')
  await volume.attach(file('bad.txt'))
  assert.match(volume.snapshot().error, /\.pdf/)
  await volume.attach(file('broken.pdf', new Uint8Array([1, 2])))
  assert.match(volume.snapshot().error, /文件头/)
  await volume.attach({ ...file(), size: 120_000_001 })
  assert.match(volume.snapshot().error, /120 MB/)
  assert.equal(jobs.length, 1)
  const second = volume.attach(file('wrong-book.PDF'))
  await Promise.resolve()
  jobs[1].finish(394)
  await second
  assert.match(volume.snapshot().error, /394 页.*213 页.*Kubernetes/)
  assert.equal(volume.snapshot().pdf, first)
  assert.ok(jobs[1].closed)
  assert.ok(!jobs[0].closed)
  volume.clearError()
  assert.equal(volume.snapshot().error, '')
  const replacement = volume.attach(file('correct.PDF'))
  await Promise.resolve()
  jobs[2].finish(213)
  await replacement
  assert.equal(volume.snapshot().pdf?.id, 2)
  assert.ok(jobs[0].closed)
  unmount()
  await Promise.resolve()
  assert.ok(jobs[2].closed)
  assert.equal(volume.snapshot().pdf, null)
})

test('reader | newest selection wins across delayed reads, early cancellation and worker crashes', async () => {
  const { volume, jobs } = dummySlot('kube')
  let finishRead!: (buffer: ArrayBuffer) => void
  const slowRead = new Promise<ArrayBuffer>(fn => { finishRead = fn })
  const slow = volume.attach({ ...file(), arrayBuffer: () => slowRead })
  const newer = volume.attach(file())
  await Promise.resolve()
  jobs[0].finish(394)
  await newer
  finishRead(sample.slice().buffer)
  await slow
  assert.equal(jobs.length, 1)
  assert.equal(volume.snapshot().pdf?.id, 0)
  const discarded = volume.attach(file())
  await Promise.resolve()
  const latest = volume.attach(file())
  await Promise.resolve()
  jobs[2].finish(394)
  await Promise.all([discarded, latest])
  assert.ok(jobs[1].closed)
  assert.equal(volume.snapshot().pdf?.id, 2)
  const cancelled = volume.attach(file())
  await Promise.resolve()
  volume.cancel()
  await cancelled
  assert.equal(volume.snapshot().opening, false)
  assert.equal(volume.snapshot().pdf?.id, 2)
  const failed = volume.attach(file())
  await Promise.resolve()
  jobs[4].crash()
  await failed
  assert.equal(volume.snapshot().pdf?.id, 2)
  assert.match(volume.snapshot().error, /意外停止/)
  jobs[2].crash()
  assert.equal(volume.snapshot().pdf, null)
})

test('reader | StrictMode cycles reuse an in-flight opening and unmount frees the active worker', async () => {
  const { volume, jobs } = dummySlot('docker', true)
  const stop = volume.mount()
  stop()
  const release = volume.mount()
  await Promise.resolve()
  assert.equal(jobs.length, 1)
  jobs[0].finish(213)
  await Promise.resolve()
  assert.equal(volume.snapshot().origin, 'embedded')
  assert.equal(volume.snapshot().pdf?.id, 0)
  const load = volume.attach(file())
  await Promise.resolve()
  release()
  await load
  assert.ok(jobs.every(job => job.closed))
  assert.equal(volume.snapshot().pdf, null)
  assert.equal(volume.snapshot().opening, false)
})
