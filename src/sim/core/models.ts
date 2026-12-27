// Pure, bounded models for the local exercises. None of these functions contact a cluster.
export function pack(cores: number, workers: number, slots = [3, 2]) {
  const free = slots.slice()
  let placed = 0
  for (; placed < workers; placed++) {
    const i = free.findIndex(n => n >= cores)
    if (i < 0) break
    free[i] -= cores
  }
  return { free, placed, missing: workers - placed }
}

export function quotaTime(budget: number, threads: number) {
  // Isolated 100 ms period, one free physical core per runnable thread.
  const run = Math.min(100, budget / threads)
  return { run, idle: 100 - run, used: run * threads, cores: run * threads / 100 }
}

// One regular init, one restartable init, one app. CPU quantities use millicores.
export function effectiveCpu(app: number, init: number, sidecar: number, sidecarFirst: boolean, pod?: number, overhead = 0) {
  const startup = Math.max(sidecar, init + (sidecarFirst ? sidecar : 0))
  const running = app + sidecar
  const aggregate = Math.max(startup, running)
  return { startup, running, aggregate, effective: (pod ?? aggregate) + overhead }
}

export function gracePlan(grace: number, hook: number, drain: number) {
  const remaining = Math.max(0, grace - hook)
  return { remaining, need: hook + drain, over: Math.max(0, drain + hook - grace) }
}

// During these exercises all steps occur exactly at the nominal check interval.
export function probes(failures: number, threshold: number, live: boolean, startup = false) {
  const hit = failures >= threshold
  return { hit, restart: (live || startup) && hit, remove: !live && !startup && hit, until: Math.max(0, threshold - failures) }
}

export type ReconcileState = { target: number; active: number; observed: number; sent: number }
export const initialReconcile: ReconcileState = { target: 4, active: 2, observed: 2, sent: 0 }
export type ReconcileAction = 'sync' | 'work' | 'lose' | { target: number }

export function reconcile(s: ReconcileState, action: ReconcileAction): ReconcileState {
  if (typeof action === 'object') return { ...s, target: action.target }
  if (action === 'sync') return { ...s, observed: s.active, sent: 0 }
  if (action === 'lose') return { ...s, active: Math.max(0, s.active - 1) }
  if (s.sent || s.observed === s.target) return s
  // A single accepted write per turn. Wait for observation before writing again.
  const sent = Math.sign(s.target - s.observed)
  return { ...s, active: Math.max(0, s.active + sent), sent }
}

export const policies = [
  { name: '双 25%', surge: .25, down: .25 },
  { name: '先增 1', surge: 1, down: 0 },
  { name: '先减 1', surge: 0, down: 1 }
] as const

export function limits(n: number, policy: number) {
  const p = policies[policy]
  const surge = policy === 0 ? Math.ceil(p.surge * n) : p.surge
  const down = policy === 0 ? Math.floor(p.down * n) : p.down
  return { max: n + surge, min: n - down, surge, down }
}

export type Roll = { old: number; next: number; ready: number }
export const beginRoll = (n: number): Roll => ({ old: n, next: 0, ready: 0 })
export function rollAction(s: Roll, n: number, policy: number, canStart: boolean) {
  const { max, min } = limits(n, policy)
  const add = Math.min(n - s.next, max - s.old - s.next)
  if (add > 0) return { state: { ...s, next: s.next + add }, label: '新增 ' + add + ' 个', done: false }
  if (s.ready < s.next && canStart) {
    return { state: { ...s, ready: s.next }, label: '通过探针', done: false }
  }
  const remove = Math.min(s.old, s.old + s.ready - min)
  if (remove > 0) return { state: { ...s, old: s.old - remove }, label: '撤下 ' + remove + ' 个', done: false }
  const done = !s.old && s.ready === n
  return { state: s, label: done ? '再次发布' : '等待探针', done }
}

export function identities(ordered: boolean, fault: number) {
  return Array.from({ length: 3 }, (_, i) =>
    i === fault ? 'unready' : ordered && fault >= 0 && i > fault ? 'hold' : 'ready'
  )
}

export type Book = { data: number[]; revision: number[] }
export const newBook = (): Book => ({ data: [12, 28], revision: [1, 1] })
export function updateBook(s: Book, id: number, replace: boolean, pvc: boolean): Book {
  return {
    data: s.data.map((v, i) => i !== id ? v : !replace ? v + 1 : pvc ? v : 0),
    revision: s.revision.map((v, i) => i === id && replace ? v + 1 : v)
  }
}

export function replicate(write: number, apply: number, elapsed: number) {
  const gap = 36
  const diff = apply - write
  const source = 120 + elapsed * write
  const lag = Math.max(0, gap - elapsed * diff)
  return { source, replica: source - lag, lag, caughtAt: diff > 0 ? gap / diff : Infinity }
}

export const agents = [
  { node: 'n1', linux: true, taint: false, free: 300 },
  { node: 'n2', linux: true, taint: true, free: 500 },
  { node: 'n3', linux: false, taint: false, free: 600 },
  { node: 'n4', linux: true, taint: false, free: 150 }
]
export function coverage(tolerate: boolean, request: number) {
  const states = agents.map(a =>
    !a.linux ? '系统不符' : a.taint && !tolerate ? '有污点' : a.free < request ? 'CPU 不足' : '已就绪'
  )
  return { states, desired: states.filter(t => t === 'CPU 不足' || t === '已就绪').length, ready: states.filter(t => t === '已就绪').length }
}

// Exactly two nominal trigger times. Each shard takes 2 minutes; startup and cleanup take zero time.
export function cron(parallel: number, interval: number, policy: number) {
  const duration = Math.ceil(6 / parallel) * 2
  const overlap = Math.max(0, duration - interval)
  const skipped = overlap > 0 && policy === 1
  const replaced = overlap > 0 && policy === 2
  const first = replaced ? interval : duration
  const second = skipped ? 0 : duration
  const peak = policy === 0 && overlap > 0 ? parallel + Math.min(parallel, 6 - Math.floor(interval / 2) * parallel) : parallel
  return { duration, overlap, first, second, peak, skipped, replaced }
}

export function merge(manager: number, field: number, change: boolean) {
  const owners = ['release', 'platform']
  const old = ['teal', 'print'][field]
  const value = change ? ['plum', 'studio'][field] : old
  const conflict = manager !== field && old !== value
  const shared = !conflict && manager !== field
  return { old, value, owner: owners[field], writer: owners[manager], conflict, shared, final: conflict ? old : value }
}

export function reportCode(version: number, shards: number) {
  return version !== 0 ? 404 : shards < 1 || shards > 8 ? 422 : 201
}

export type QueueState = { desired: number; actual: number; notifications: number; queued: boolean; failures: number }
export const seedQueue: QueueState = { desired: 2, actual: 2, notifications: 0, queued: false, failures: 0 }
export function processQueue(s: QueueState, op: 'update' | 'fail' | 'process') {
  if (op === 'update') return { ...s, desired: s.desired === 6 ? 1 : s.desired + 1, notifications: s.notifications + 1, queued: true }
  if (!s.queued) return s
  if (op === 'fail') return { ...s, failures: s.failures + 1 }
  return { ...s, actual: s.desired, queued: false, failures: 0 }
}

// Exactly one rule: get on configmaps/theme. No other permission source is assumed.
// Request 0 gets theme, 1 lists, 2 updates theme, 3 gets another name.
export function authorize(cluster: boolean, other: boolean, verb: number) {
  const scope = cluster || !other
  return { scope, resource: verb === 0, allowed: scope && verb === 0 }
}
export function consensus(voters: number, offline: number) {
  const need = Math.floor(voters / 2) + 1
  const online = voters - offline
  return { need, online, majority: online >= need, spare: online - need }
}
