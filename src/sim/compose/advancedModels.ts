// Models below deliberately use a small, fixed application. No engine connection.
export const hostPorts = [8080, 9090] as const
export const mergeRules = ['普通合并', '!reset', '!override'] as const

export function mergedPortList(rule: number, nextPort: number) {
  // The example holds host IP, protocol and container port constant.
  if (rule === 1) return []
  if (rule === 2) return [nextPort]
  return [...new Set([8080, nextPort])]
}

export const targetCommands = ['up', '整组 up', 'up probe', 'run --rm'] as const
export function activeServices(command: number, skipDeps: boolean) {
  const explicit = command >= 2
  const oneShot = command === 3
  const site = !explicit || !skipDeps
  const probe = command !== 0
  const console = command === 1
  const failed = probe && !site
  const kept = Number(site) + Number(probe && !oneShot) + Number(console)
  return {site, probe, console, failed, oneShot, kept}
}

export const watchFiles = ['首页','脚本','构建文件','草稿'] as const
export const watchActions = ['sync','sync+restart','rebuild'] as const
export function watchChange(file: number, action: number) {
  const ignored = file === 3
  const rebuilt = !ignored && action === 2
  const restarted = !ignored && action >= 1
  const effective = !ignored && action >= file
  return {ignored, rebuilt, restarted, effective, efficient: effective && action === file}
}

export const publishKinds = ['内部访问','固定 9080','动态端口'] as const
export function replicas(wanted: number, fixedName: boolean, publish: number) {
  const nameClash = fixedName && wanted > 1
  const portClash = !nameClash && publish === 1 && wanted > 1
  // This is an upper bound on simultaneous listeners, not a prediction of the
  // order in which Compose creates or starts containers on a real host.
  const feasible = nameClash ? 0 : portClash ? 1 : wanted
  const ports = Array.from({length:feasible},(_,i)=>publish === 2 ? 52001+i : publish === 1 ? 9080 : null)
  return {nameClash, portClash, feasible, ports}
}

export const cases = [
  {
    title: '事件 A',
    ps: ['origin   running · unhealthy', 'reader   未启动'],
    logs: ['origin   listening-8080', 'reader   没有日志'],
    events: ['10:10:00   origin start', '10:10:06   origin unhealthy'],
    inspect: ['GET 127.0.0.1:8081', 'connection refused · 2 次'],
    fix: 1,
    reason: '进程在 8080 监听，探测却访问了 8081。应先修正检查目标，再用 up 应用新配置。',
  },
  {
    title: '事件 B',
    ps: ['origin   exited · 127', 'reader   未启动'],
    logs: ['origin   sh: htpd: not found', 'reader   没有日志'],
    events: ['10:12:00   origin start', '10:12:01   origin die · 127'],
    inspect: ['启动命令   sh -c htpd', '健康检查   尚无记录'],
    fix: 0,
    reason: 'shell 报告找不到 htpd，进程在健康检查开始前就退出了。核对镜像与正确的 httpd 启动命令。',
  },
  {
    title: '事件 C',
    ps: ['origin   running · healthy', 'reader   exited · 0'],
    logs: ['origin   listening-8080', 'reader   ok'],
    events: ['10:14:03   origin healthy', '10:14:04   reader die · 0'],
    inspect: ['GET 127.0.0.1:8080', 'HTTP 200 · ok'],
    fix: 2,
    reason: 'reader 是一次性任务，已经读到 ok 并以 0 退出。origin 仍然健康，无需重启。',
  },
] as const
export const evidence = ['ps -a','logs','events','inspect'] as const
export const remedies = ['修启动命令','改探针端口','无需修复'] as const
export function diagnose(id: number, view: number, choice: number | null) {
  const c = cases[id]
  const rows = [c.ps,c.logs,c.events,c.inspect][view]
  return {rows, correct: choice === c.fix, feedback: choice === c.fix ? c.reason : null}
}

export const lifecycleActions = ['restart', 'up', 'stop', 'down', 'down -v'] as const
export type LifeAction = typeof lifecycleActions[number]
export type Color = 'blue'|'green'
export type ContainerState = {
  sequence: number
  configuration: Color | null
  running: boolean
  records: Color[]
  layerWrites: number
  originalVolume: boolean
}
export const firstRecorder: ContainerState = {sequence:1,configuration:'blue',running:true,records:['blue'],layerWrites:1,originalVolume:true}

export function updateRecorder(s: ContainerState, desired: Color, action: LifeAction): ContainerState {
  if(action === 'down' || action === 'down -v') {
    return {...s, configuration:null, running:false, records:action==='down' ? s.records : [], layerWrites:0,
      originalVolume:s.originalVolume && action==='down'}
  }
  if(action === 'stop') return {...s, running:false}
  if(action === 'restart' && !s.configuration) return s
  const recreate = action === 'up' && desired !== s.configuration
  if(action === 'up' && !recreate && s.running) return s
  const configuration = recreate ? desired : s.configuration
  if(!configuration) return s
  return {
    sequence:s.sequence+Number(recreate),configuration,running:true,
    records:[...s.records,configuration],layerWrites:recreate ? 1 : s.layerWrites+1,
    originalVolume:s.originalVolume,
  }
}

export const reuseKinds = ['锚点','extends','include'] as const
export function importedModel(method:number, declareCache:boolean) {
  // Root contains web. External source has worker, backed by a named cache
  // volume. The optional root declaration uses a different physical name.
  const inheritsMount = method === 1
  const addsWorker = method === 2
  const missing = inheritsMount && !declareCache
  const conflict = addsWorker && declareCache
  const volume = declareCache || addsWorker
  return {inheritsMount,addsWorker,missing,conflict,volume,services:1+Number(addsWorker)}
}

export function migration(spread: boolean, gateway: boolean, nodeADown: boolean) {
  const hosts = spread ? ['A','B'] : ['A','A']
  const ready = hosts.map(host=>host!=='A'||!nodeADown)
  const endpoints = ready.filter(Boolean).length
  return {hosts,ready,endpoints,internal:endpoints>0,external:gateway && endpoints>0}
}
