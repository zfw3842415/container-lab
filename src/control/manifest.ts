import { isAlias, isMap, isNode, isScalar, isSeq, parseAllDocuments, stringify, type Document } from 'yaml'

export type Labels = Readonly<Record<string, string>>
export type Template = {
  labels: Labels
  container: string
  image: string
  cpu: number
  port?: number
  portName?: string
  probe?: number | string
}
export type Manifest = {
  namespace: string
  name: string
  replicas: number
  selector: Labels
  template: Template
  service: { name: string; selector: Labels; port: number; targetPort: number | string }
}

export const MAX_REPLICAS = 12
export const MAX_CHARS = 16_384
const container = 'spec.template.spec.containers.0'
const fields = {
  replicas: ['Deployment', 'spec.replicas'],
  cpu: ['Deployment', container + '.resources.requests.cpu'],
  image: ['Deployment', container + '.image'],
  probe: ['Deployment', container + '.readinessProbe.tcpSocket.port'],
  selector: ['Service', 'spec.selector'],
  targetPort: ['Service', 'spec.ports.0.targetPort'],
  matchLabels: ['Deployment', 'spec.selector.matchLabels'],
} as const

export type Field = keyof typeof fields
export type DraftEdit =
  | { field: 'cpu' | 'replicas' | 'targetPort' | 'probe'; value: number }
  | { field: 'image'; value: string }
  | { field: 'selector'; value: Labels }

export type Parsed = {
  ok: true
  value: Manifest
  lines: Record<Field, number>
  source: string
  docs: Document.Parsed[]
}
export type Issue = { ok: false; line: number; message: string }
export type Result = Parsed | Issue

export function matches(labels: Labels, selector: Labels) {
  return Object.entries(selector).every(([key, value]) => Object.hasOwn(labels, key) && labels[key] === value)
}

export function sameLabels(a: Labels, b: Labels) {
  return Object.keys(a).length === Object.keys(b).length && matches(a, b)
}

export function formatLabels(map: Labels) {
  return Object.entries(map).map(([key, value]) => key + '=' + value).join(', ')
}

const dns = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/
const labelPart = /^[A-Za-z0-9](?:[A-Za-z0-9_.-]{0,61}[A-Za-z0-9])?$/
function validKey(key: string) {
  const parts = key.split('/')
  if (!labelPart.test(parts.pop() ?? '')) return false
  return !parts.length || (parts.length === 1 && parts[0].length <= 253 && parts[0].split('.').every(s => dns.test(s)))
}

function cpuMilli(value: unknown) {
  if (typeof value !== 'number' && typeof value !== 'string') return NaN
  const input = String(value)
  if (/^\d+m$/.test(input)) return Number(input.slice(0, -1))
  if (!/^(?:\d+|\d*\.\d{1,3})$/.test(input)) return NaN
  return Math.round(Number(input) * 1000)
}

class Invalid extends Error {
  constructor(readonly offset: number, message: string) {
    super(message)
  }
}

function offset(node: unknown) {
  return isNode(node) ? node.range?.[0] ?? 0 : 0
}

// Inspect the syntax tree before reading any fields. Never resolve aliases or
// materialize a user-controlled JS object via toJS()/toJSON().
function guard(node: unknown, budget: { remaining: number }, depth = 0) {
  if (!isNode(node)) return
  if (--budget.remaining < 0 || depth > 22) throw new Invalid(offset(node), '文档结构过于复杂，请简化嵌套。')
  if (isAlias(node) || node.anchor || node.tag) {
    throw new Invalid(offset(node), '工作台不接受锚点、别名或显式 YAML 标签。请直接填写值。')
  }
  if (isMap(node)) {
    for (const { key, value } of node.items) {
      if (!isScalar(key) || typeof key.value !== 'string') throw new Invalid(offset(key), '映射的键必须是字符串。')
      if (['<<', '__proto__', 'prototype', 'constructor'].includes(key.value)) {
        throw new Invalid(offset(key), '请使用普通字段名。工作台不支持合并键和保留键。')
      }
      guard(key, budget, depth + 1)
      guard(value, budget, depth + 1)
    }
  } else if (isSeq(node)) {
    for (const child of node.items) guard(child, budget, depth + 1)
  }
}

const pathOf = (path: string) => path ? path.split('.').map(s => s === '0' ? 0 : s) : []

class Reader {
  constructor(readonly doc: Document.Parsed) {}

  get(path: string) {
    return path ? this.doc.getIn(pathOf(path), true) : this.doc.contents
  }

  position(path: string) {
    const keys = pathOf(path)
    while (keys.length) {
      const node = this.doc.getIn(keys, true)
      if (isNode(node)) return offset(node)
      keys.pop()
    }
    return this.doc.range[0]
  }

  fail(path: string, message: string): never {
    throw new Invalid(this.position(path), message)
  }

  map(path: string, allowed?: string[]) {
    const node = this.get(path)
    if (!isMap(node)) return this.fail(path, path ? '请填写 ' + path + ' 下的字段，检查缩进。' : '每个文档需要包含 apiVersion、kind、metadata 和 spec。')
    if (allowed) {
      for (const { key } of node.items) {
        if (isScalar(key) && !allowed.includes(String(key.value))) {
          throw new Invalid(offset(key), '本模型不支持字段 ' + String(key.value).slice(0, 60) + '，请移除或参照示例。')
        }
      }
    }
    return node
  }

  single(path: string, keys: string[]) {
    const list = this.get(path)
    if (!isSeq(list) || list.items.length !== 1) this.fail(path, '本模型要求 ' + path + ' 为仅含一项的列表，检查短横线和缩进。')
    this.map(path + '.0', keys)
  }

  scalar(path: string): unknown {
    const node = this.get(path)
    return isScalar(node) ? node.value : undefined
  }

  text(path: string): string {
    const value = this.scalar(path)
    if (typeof value !== 'string' || !value.trim()) this.fail(path, path + ' 应为非空字符串。')
    return value
  }

  expect(path: string, expected: string) {
    if (this.scalar(path) !== expected) this.fail(path, '此处请使用 ' + path.split('.').pop() + ': ' + expected + '。')
  }

  name(path: string) {
    const value = this.text(path)
    if (!dns.test(value)) {
      this.fail(path, '请使用 1–63 位小写字母、数字和短横线，首尾不能为短横线。')
    }
    return value
  }

  labels(path: string): Labels {
    const map = this.map(path)
    if (!map.items.length || map.items.length > 8) this.fail(path, path + ' 需要 1–8 对标签。')
    const entries: [string, string][] = []
    for (const { key, value } of map.items) {
      if (!isScalar(key) || typeof key.value !== 'string' || !validKey(key.value)) throw new Invalid(offset(key), '标签键请使用合法的名称或 域名/名称。')
      if (!isScalar(value) || typeof value.value !== 'string' || (value.value && !labelPart.test(value.value))) {
        throw new Invalid(offset(value), '标签值请使用最多 63 位的字符串，纯数字和布尔值需加引号。')
      }
      entries.push([key.value, value.value])
    }
    return Object.fromEntries(entries)
  }

  integer(path: string, min = 1, max = 65535) {
    const value = this.scalar(path)
    if (typeof value !== 'number' || !Number.isInteger(value) || value < min || value > max) {
      this.fail(path, (min === 0 ? '副本数 replicas' : '端口号') + ' 请填写 ' + min + '–' + max + ' 的整数，不加引号。')
    }
    return value
  }

  portName(path: string) {
    const value = this.text(path)
    if (!dns.test(value) || value.length > 15 || !/[a-z]/.test(value) || value.includes('--')) {
      this.fail(path, '命名端口请使用 1–15 位小写字母、数字或短横线，至少含一个字母。数字端口请去掉引号。')
    }
    return value
  }

  portRef(path: string) {
    return typeof this.scalar(path) === 'string' ? this.portName(path) : this.integer(path)
  }

  meta(service = false) {
    this.map('', ['kind', 'apiVersion', 'metadata', 'spec'])
    this.expect('apiVersion', service ? 'v1' : 'apps/v1')
    this.map('metadata', ['name', 'namespace', 'labels'])
    if (this.get('metadata.labels')) this.labels('metadata.labels')
    const namespace = this.get('metadata.namespace') ? this.name('metadata.namespace') : 'default'
    // Service names may start with a digit since RelaxedServiceNameValidation
    // reached stable in 1.37. Deployment names may also be DNS subdomains.
    const name = service ? this.name('metadata.name') : this.text('metadata.name')
    if (!service && (name.length > 253 || !name.split('.').every(part => dns.test(part)))) {
      this.fail('metadata.name', 'Deployment 名称应为合法的 DNS 子域名，最长 253 个字符。')
    }
    return { name, namespace }
  }
}

function deployment(d: Reader) {
  const meta = d.meta()
  d.map('spec', ['replicas', 'selector', 'template'])
  const replicas = d.get('spec.replicas') ? d.integer('spec.replicas', 0, MAX_REPLICAS) : 1
  d.map('spec.selector', ['matchLabels'])
  const selector = d.labels('spec.selector.matchLabels')
  d.map('spec.template', ['metadata', 'spec'])
  d.map('spec.template.metadata', ['labels'])
  const labels = d.labels('spec.template.metadata.labels')
  if (!matches(labels, selector)) {
    d.fail('spec.template.metadata.labels', 'Pod 模板的 labels 必须包含 Deployment 的全部 matchLabels（' + formatLabels(selector) + '）。')
  }
  d.map('spec.template.spec', ['containers'])
  d.single('spec.template.spec.containers', ['name', 'image', 'resources', 'ports', 'readinessProbe'])
  const image = d.text(container + '.image')
  if (image.length > 200 || /[\s\x00-\x1f]/.test(image)) d.fail(container + '.image', '镜像名不能有空白，长度上限为 200 个字符。')
  const template: Template = { labels, image, container: d.name(container + '.name'), cpu: 0 }
  if (d.get(container + '.resources')) {
    d.map(container + '.resources', ['requests'])
    if (d.get(container + '.resources.requests')) {
      d.map(container + '.resources.requests', ['cpu'])
      const path = container + '.resources.requests.cpu'
      if (d.get(path)) {
        const cpu = cpuMilli(d.scalar(path))
        if (!Number.isFinite(cpu) || cpu < 0 || cpu > 8000) d.fail(path, 'CPU 请求范围为 0–8000m，精度为 1m。试试 250m 或 0.25。')
        template.cpu = cpu
      }
    }
  }
  if (d.get(container + '.ports')) {
    d.single(container + '.ports', ['containerPort', 'name', 'protocol'])
    template.port = d.integer(container + '.ports.0.containerPort')
    if (d.get(container + '.ports.0.protocol')) d.expect(container + '.ports.0.protocol', 'TCP')
    if (d.get(container + '.ports.0.name')) template.portName = d.portName(container + '.ports.0.name')
  }
  const probe = container + '.readinessProbe'
  if (d.get(probe)) {
    d.map(probe, ['tcpSocket'])
    d.map(probe + '.tcpSocket', ['port'])
    template.probe = d.portRef(probe + '.tcpSocket.port')
  }
  return { ...meta, replicas, selector, template }
}

function service(s: Reader, namespace: string): Manifest['service'] {
  const meta = s.meta(true)
  if (meta.namespace !== namespace) s.fail('metadata', '两份资源需位于同一命名空间，省略 namespace 时使用 default。')
  s.map('spec', ['type', 'selector', 'ports'])
  if (s.get('spec.type')) s.expect('spec.type', 'ClusterIP')
  const selector = s.labels('spec.selector')
  s.single('spec.ports', ['port', 'targetPort', 'name', 'protocol'])
  if (s.get('spec.ports.0.protocol')) s.expect('spec.ports.0.protocol', 'TCP')
  if (s.get('spec.ports.0.name')) s.name('spec.ports.0.name')
  const port = s.integer('spec.ports.0.port')
  const path = 'spec.ports.0.targetPort'
  const targetPort = s.get(path) ? s.portRef(path) : port
  return { name: meta.name, selector, port, targetPort }
}

const syntaxMessages: Record<string, string> = {
  DUPLICATE_KEY: '同一层级存在重复的键，请保留一项。',
  BAD_INDENT: '缩进层级不一致，请用空格对齐同级字段。',
  TAB_AS_INDENT: '缩进需要空格，请将制表符替换成空格。',
  MISSING_CHAR: '检查缺失的引号或括号。',
  TAG_RESOLVE_FAILED: '工作台不支持显式 YAML 标签。',
  MULTILINE_IMPLICIT_KEY: '检查上一行的冒号、换行和缩进。',
  BLOCK_AS_IMPLICIT_KEY: '检查冒号后的空格和子字段的缩进。',
}

export function parseManifest(source: string): Result {
  if (source.length > MAX_CHARS) return { ok: false, line: 1, message: '清单超过 16,384 个字符，请精简内容。' }
  const lines = source.split('\n')
  if (lines.length > 200) return { ok: false, line: 201, message: '本工作台最多解析 200 行。' }
  const lineAt = (pos: number) => source.slice(0, Math.max(0, pos)).split('\n').length
  try {
    let flow = 0
    let pos = 0
    for (const row of lines) {
      flow += (row.match(/[[{]/g) ?? []).length
      if (row.length > 1024 || flow > 160 || /^ {100}/.test(row)) throw new Invalid(pos, '此行过长或嵌套过多，请简化清单。')
      if (/^%/.test(row)) throw new Invalid(pos, '请移除 YAML 指令，工作台使用 YAML 1.2。')
      pos += row.length + 1
    }
    const docs: Document.Parsed[] = parseAllDocuments(source, {
      version: '1.2', schema: 'core', customTags: [], resolveKnownTags: false,
      uniqueKeys: true, merge: false, strict: true, prettyErrors: false,
    })
    const budget = { remaining: 320 }
    for (const doc of docs) {
      const issue = doc.errors[0] ?? doc.warnings[0]
      if (issue) throw new Invalid(issue.pos[0], syntaxMessages[issue.code] ?? 'YAML 格式有误，请检查此行附近的冒号、空格和缩进。')
      guard(doc.contents, budget)
    }
    if (docs.length !== 2) throw new Invalid(docs[2]?.range[0] ?? source.length, '请提供一个 Deployment 和一个 Service，用单独一行 --- 分隔。')
    const d = docs.find(doc => doc.get('kind') === 'Deployment')
    const s = docs.find(doc => doc.get('kind') === 'Service')
    if (!d || !s) {
      const other = docs.find(doc => !['Deployment', 'Service'].includes(String(doc.get('kind')))) ?? docs[1]
      throw new Invalid(new Reader(other).position('kind'), 'kind 应分别为 Deployment 和 Service，各一份。')
    }
    const readers = { Deployment: new Reader(d), Service: new Reader(s) }
    const spec = deployment(readers.Deployment)
    const value = { ...spec, service: service(readers.Service, spec.namespace) }
    const positions = Object.entries(fields).map(([id, [kind, path]]) => [id, lineAt(readers[kind].position(path))])
    return { ok: true, value, source, docs, lines: Object.fromEntries(positions) }
  } catch (error) {
    if (error instanceof Invalid) return { ok: false, line: lineAt(error.offset), message: error.message }
    return { ok: false, line: 1, message: '无法读取清单，请检查嵌套层级和 YAML 格式。' }
  }
}

// Preserve comments, newlines and ordering for the common scalar edits.
// Only fall back to writing the document tree for a missing field or a map.
export function editDraft(draft: Parsed, edit: DraftEdit) {
  const [kind, path] = fields[edit.field]
  const index = draft.docs.findIndex(doc => doc.get('kind') === kind)
  const doc = draft.docs[index]
  const keys = pathOf(path)
  const node = doc.getIn(keys, true)
  const value = edit.field === 'cpu' ? edit.value + 'm' : edit.value
  if (isMap(node) && typeof value === 'object' && node.items.length === Object.keys(value).length) {
    const changes: [number, number, string][] = []
    for (const [key, text] of Object.entries(value)) {
      const scalar = node.get(key, true)
      if (!isScalar(scalar) || !scalar.range || scalar.type?.startsWith('BLOCK')) break
      changes.push([scalar.range[0], scalar.range[1], stringify(text, { lineWidth: 0 }).trimEnd()])
    }
    if (changes.length === node.items.length) {
      return changes.sort((a, b) => b[0] - a[0]).reduce(
        (src, [start, end, text]) => src.slice(0, start) + text + src.slice(end), draft.source,
      )
    }
  }
  if (isScalar(node) && node.range && typeof value !== 'object' && !node.type?.startsWith('BLOCK')) {
    const [start, end] = node.range
    const formatted = stringify(value, { lineWidth: 0 }).trimEnd()
    return draft.source.slice(0, start) + formatted + draft.source.slice(end)
  }
  const clone = doc.clone()
  clone.setIn(keys, clone.createNode(value))
  return draft.docs.map((original, i) => (i === index ? clone : original).toString({ lineWidth: 0 })).join('')
}
