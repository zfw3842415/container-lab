// All values describe a local simulation. No scene sends requests to a runtime.
export function capacity(replicas: number, writes: number, requests = 70) {
  const compute = replicas * 30
  const completed = Math.min(compute, writes, requests)
  return {compute, completed, queued: requests - completed, bottleneck: compute < writes ? '计算' : '存储'}
}

export function memory(request: number, siblings: number) {
  const headroom = Math.min(128, 256 - siblings)
  const granted = Math.min(request, headroom)
  return {headroom, granted, short: request - granted, bound: siblings > 128 ? '父组' : '本组'}
}

// Saturated threads on separate cores. Ignore scheduling granularity and bursts.
export function period(quota: number, threads: number) {
  const running = Math.min(100, quota / threads)
  return {running, stalled: 100 - running, used: running * threads, idle: Math.max(0, quota - running * threads)}
}

export const originalArgs = ['printf', '[%s]', 'A B', '']
export function readArgs(json: boolean, eof: boolean) {
  const bytes = json ? JSON.stringify(originalArgs) : originalArgs.join(' ')
  const parsed: string[] = !eof ? [] : json ? JSON.parse(bytes) : bytes.trim().split(/ +/)
  const intact = JSON.stringify(parsed) === JSON.stringify(originalArgs)
  return {bytes, parsed, intact, output: parsed.slice(2).map(value => '[' + value + ']').join('')}
}

export type Upper = 'empty' | 'copy' | 'whiteout'
export function lookup(upper: Upper) {
  return upper === 'copy' ? 'red' : upper === 'whiteout' ? '缺失' : 'green'
}

export type Mount = 'layer' | 'volume' | 'bind'
export type Workspace = {mount: Mount; layer: boolean; volume: boolean; run: number; blocked: boolean}
export const newWorkspace: Workspace = {mount: 'layer', layer: false, volume: false, run: 1, blocked: false}
export function workspace(s: Workspace, change: 'write' | Mount): Workspace {
  if (change !== 'write') return {...s, mount: change, layer: false, blocked: false, run: s.run + 1}
  if (s.mount === 'bind') return {...s, blocked: true}
  return {...s, [s.mount]: true, blocked: false}
}

export function archive(method: number) {
  // Base image is 20 MiB. The new file (2 MiB) has no lower-layer counterpart.
  const change = method !== 1
  const config = method !== 0
  return {change, config, total: change ? 22 : 20, layers: !config ? 0 : change ? 2 : 1}
}

export function stopPlan(grace: number, inflight: number, handlesTerm: boolean) {
  const drain = Math.ceil(inflight / 2)
  const elapsed = drain + 1
  const graceful = handlesTerm && grace >= elapsed
  return {drain, elapsed, graceful, stoppedAt: graceful ? elapsed : grace}
}

export const cleanupOrder = ['停止进程', '卸载卷', '卸根挂载', '删除记录'] as const
export type Cleanup = {step: number; blocked?: number}
export function cleanup(s: Cleanup, requested: number): Cleanup {
  if (requested < s.step || s.step === cleanupOrder.length) return s
  return requested === s.step ? {step: s.step + 1} : {...s, blocked: requested}
}

export const logLines = [
  ['stdout', 'accepted #17'],
  ['stderr', 'retry #17'],
  ['file', 'audit #17'],
  ['stdout', 'done #17'],
] as const
export function logView(mode: number, tail: number) {
  return logLines.map(([stream], i) => ({stream, i}))
    .filter(({stream}) => mode === 0 ? stream !== 'file' : stream === (mode === 1 ? 'stdout' : 'stderr'))
    .slice(-tail).map(({i}) => i)
}

export function route(target: number, prefix: number, gateway: boolean) {
  // subnet starts at 10.44.0.0. Inputs represent offsets from that base.
  const direct = target < 2 ** (32 - prefix)
  return {direct, hop: direct ? target : gateway ? 1 : null}
}

export type Pool = {owners: string[]; serial: number; note: string}
export const poolStart: Pool = {
  owners: ['网络', '网关', 'L1', 'L2', '', '', '', '广播'],
  serial: 2,
  note: '租约 L1 占用 .2，L2 占用 .3。点按已分配的格子归还地址。',
}
export function allocate(s: Pool): Pool {
  const index = s.owners.indexOf('')
  if (index < 0) return {...s, note: '池已满。先释放一笔端点租约，再申请。'}
  const serial = s.serial + 1
  const owners = [...s.owners]
  owners[index] = 'L' + serial
  return {owners, serial, note: '租约 L' + serial + ' 拿到最靠前的空位 10.44.0.' + index + '。'}
}
export function release(s: Pool, index: number, lease: string): Pool {
  if (index < 2 || index > 6 || !lease || s.owners[index] !== lease)
    return {...s, note: '归属不符，保留当前位图。旧租约不能释放新租约占用的地址。'}
  const owners = [...s.owners]
  owners[index] = ''
  return {...s, owners, note: '已核验 ' + lease + ' 并归还 .' + index + '，这个位置现在可以再次申请。'}
}

export function packet(mtu: number, payload: number, mode: number) {
  const overhead = [50, 70, 0][mode]
  const max = mtu - overhead
  return {max, overhead, size: payload + overhead, remaining: max - payload}
}

export function countVisits(mode: number, count: number) {
  const stored = mode === 0 ? 41 : 40 + count
  const responses = Array.from({length: count}, (_, i) => mode === 2 ? 41 + i : stored)
  return {stored, responses, unique: new Set(responses).size}
}

export function bundleWrite(readonly: boolean, mounted: boolean, size: number) {
  if (mounted) return size <= 8 ? '写入 tmpfs' : '空间不足'
  return readonly ? '只读根拒绝' : '写入根目录'
}

export function boot(now: number, start: number) {
  const running = start + 32
  const ready = running + 408
  const status = now < 90 ? 'creating' : now < running ? 'created' : 'running'
  return {running, ready, status, available: now >= ready}
}

// This example models complete eager pulls. Blob sizes are compressed, snapshots are not.
export function pull(cache: number, tasks: number, classic = false) {
  const cached = [0, 8, 10][cache]
  const snapshotBytes = 40 + tasks * 4
  const blobs = classic ? 0 : 10
  return {cached, download: 10 - cached, extra: tasks * 4, snapshotBytes, blobs, total: blobs + snapshotBytes}
}

export function criList(v1: boolean, streaming: boolean) {
  if (!v1) return '无法注册'
  return streaming ? 'StreamContainers' : 'ListContainers'
}
