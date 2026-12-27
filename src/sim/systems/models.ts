// Small deterministic cases. Quantities are integers in the unit shown by the scene.
export const clamp = (value: number, min: number, max: number) => Math.max(min, Math.min(value, max))

export const inventory = [
  { name: 'pv-a', size: 6, multi: false },
  { name: 'pv-b', size: 12, multi: true },
] as const

export function bindVolume(size: number, multi: boolean) {
  return inventory.findIndex(disk => disk.size >= size && (!multi || disk.multi))
}

export function localVolume(cpu: number, delayed: boolean) {
  // Each node has an equivalent local disk. Immediate mode has already bound A.
  const selected = cpu <= 2 ? 0 : delayed && cpu <= 4 ? 1 : -1
  return { selected, bound: delayed ? selected : 0 }
}

export function csiStatus(network: boolean, fault: number) {
  const attached = !network && fault !== 1
  const accessible = network || attached
  return { attached, accessible, published: accessible && fault !== 2 }
}

export function repeatCreate(min: number, retries: number) {
  // The first call successfully created an 8 GiB disk but its response was lost.
  const compatible = min <= 8
  return { compatible, errors: compatible ? 0 : retries, reused: compatible ? retries : 0, count: 1 }
}

export function nextHop(dest: number, warm: boolean) {
  const local = dest === 0
  const gateway = dest === 2
  return {
    local, gateway, arp: !local && !warm,
    ip: ['127.0.0.1', '10.8.1.9', '10.8.2.9'][dest],
    neighbor: local ? '' : gateway ? '10.8.1.1' : '10.8.1.9',
  }
}

export function encap(bytes: number, ipv6: boolean) {
  const overhead = (ipv6 ? 40 : 20) + 8 + 8 + 14
  const total = bytes + overhead
  return { overhead, total, spare: 1500 - total, maxPayload: 1500 - overhead }
}

export function ipPool(pods: number, containers: number) {
  const ready = Math.min(pods, 5)
  return { ready, containers: ready * containers, waiting: pods - ready }
}

export function routes(mode: number, cross: boolean, reverse: boolean) {
  // host-gw cannot point directly at a remote node on another L2 segment.
  const forward = mode !== 0 || !cross
  return { forward, roundTrip: forward && reverse, tunnel: mode === 2 }
}

export const callers = [
  { ns: 'pay', role: 'api' },
  { ns: 'pay', role: 'job' },
  { ns: 'store', role: 'api' },
  { ns: 'ops', role: 'api' },
] as const

export function policy(index: number, split: boolean, egress: boolean) {
  const { ns, role } = callers[index]
  // When split, the standalone podSelector applies in the policy's namespace.
  const ingress = split ? ns === 'pay' || (ns === 'store' && role === 'api') : ns === 'pay' && role === 'api'
  return { ingress, allowed: egress && ingress }
}

export function endpointPool(selector: number, ready: boolean, newConnection: number) {
  const labels = [selector < 2, selector === 0]
  const usable = [labels[0] && ready, labels[1]]
  const indexes = [0, 1].filter(i => usable[i])
  const count = indexes.length
  return { labels, usable, count, next: count ? indexes[newConnection % count] : -1 }
}

export function externalPaths(local: boolean, placement: number, addressEnabled = true) {
  const a = placement !== 1, b = placement !== 0
  // Illustrative Cluster policy prefers a local endpoint when one exists.
  const toA = !addressEnabled ? -1 : a ? 0 : local ? -1 : 1
  const toB = !addressEnabled ? -1 : b ? 1 : local ? -1 : 0
  return { a, b, toA, toB, count: Number(toA >= 0) + Number(toB >= 0) }
}

export function ingress(path: string, exact: boolean, host: boolean, gateway = false) {
  const pathname = path.trim().split(/[?#]/, 1)[0]
  if (!pathname.startsWith('/')) return 'invalid'
  if (!host) return gateway ? 'unmatched' : 'default'
  if (pathname === '/api' || (!exact && pathname.startsWith('/api/'))) return 'api'
  return 'home'
}

export function cpuPeak(init: number, helper: number, earlySidecar = false) {
  const main = 400 + helper
  const preparing = init + (earlySidecar ? helper : 0)
  const effective = Math.max(preparing, main)
  return { preparing, main, effective, free: 1000 - effective }
}

export function assumption(free: number, state: number) {
  // A asks for one CPU. State 0 = waiting for confirmation, 1 = accepted, 2 = failed.
  const available = free - Number(state !== 2)
  return { observed: free - Number(state === 1), available, fits: available >= 2 }
}

export const candidates = [
  { name: 'A', ssd: false, space: 90, cache: 100 },
  { name: 'B', ssd: true, space: 80, cache: 20 },
  { name: 'C', ssd: true, space: 60, cache: 80 },
] as const

export function rank(weight: number, requireSSD: boolean) {
  const totals = candidates.map(n => !requireSSD || n.ssd ? n.space * weight + n.cache : -1)
  const best = Math.max(...totals)
  return { totals, winners: totals.map(n => n === best) }
}

export function preemption(need: number, canPreempt: boolean) {
  // Six CPU. One is free, a lower-priority job holds two and a higher one holds three.
  const evict = canPreempt && need > 1 && need <= 3
  return { evict, passes: need <= 1 || evict, possible: canPreempt ? 3 : 1 }
}

export function devicePool(healthy: boolean[], need: number) {
  const allocatable = healthy.filter(Boolean).length
  const free = healthy.flatMap((up, i) => up && i > 0 ? [i] : [])
  return { allocatable, free, assigned: free.length >= need ? free.slice(0, need) : [] }
}

export function restart(event: number, policy: number) {
  const failed = event === 1
  const exited = event !== 2
  const recreate = exited && (policy === 0 || (failed && policy === 1))
  return { exited, recreate, phase: !exited || recreate ? 'Running' : failed ? 'Failed' : 'Succeeded' }
}

export function imagePlan(cache: boolean, online: boolean, never: boolean) {
  const pull = !cache && !never
  const run = cache || (pull && online)
  return { run, pull, result: run ? 'Running' : never ? 'ErrImageNeverPull' : 'ErrImagePull' }
}

export const overheads = [0, 96, 48]
export function runtimeFit(kind: number, available: number) {
  const cost = 128 + overheads[kind]
  return { cost, count: Math.floor(available / cost), left: available % cost }
}

// Simplified one-minute samples. A decrease denotes a counter reset at a sample boundary.
export function sampleRate(minutes: number, reset: boolean) {
  const series = reset ? [50, 110, 230, 350, 60, 240, 360] : [50, 110, 230, 350, 410, 590, 710]
  const first = series.length - minutes - 1
  let delta = 0
  let drops = 0
  for (let i = first + 1; i < series.length; i++) {
    const diff = series[i] - series[i - 1]
    if (diff < 0) drops++
    delta += diff < 0 ? series[i] : diff
  }
  return { series, first, delta, drops, mean: delta / (60 * minutes) }
}

// Three ready replicas with complete samples. Before stabilization and rate limits.
export function scale(total: number, target: number, upTolerancePercent = 10) {
  const raw = Math.ceil(total / target)
  const baseline = 3 * target
  const tolerance = total > baseline ? upTolerancePercent : 10
  const hold = Math.abs(total - baseline) * 100 <= tolerance * baseline
  return { mean: total / 3, raw, desired: hold ? 3 : clamp(raw, 2, 8) }
}

export function logBuffer(rate: number, seconds: number) {
  const total = rate * seconds
  return { total, kept: Math.min(300, total), lost: Math.max(0, total - 300), fullAfter: 300 / rate }
}

export function reconcile(goal: number, live: number) {
  return live + Math.sign(goal - live)
}

export function writers(mode: number, desired: number) {
  const history = [2]
  for (let i = 0; i < 6; i++) {
    history.push(mode === 1 || (mode === 2 && i % 2 === 0) ? desired : 2)
  }
  return { history, conflict: mode === 2 && desired !== 2 }
}

export function ownership(multi: boolean, checks: boolean[]) {
  const covered = checks[1] && (!multi || checks[2])
  return { covered, eligible: checks[0] && covered && checks[3] }
}

export function rollout(newPods: number, selector: number) {
  return Array.from({ length: 4 }, (_, i) => {
    const current = i < newPods
    return { current, active: selector === 0 || (selector === 1 ? !current : current) }
  })
}
