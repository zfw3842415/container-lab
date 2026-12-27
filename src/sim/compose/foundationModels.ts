// Pure, local Compose examples. No scene calls the CLI, Docker API or a registry.
export function projectPlan(flag: boolean, environment: boolean, file: boolean) {
  const candidates = [flag ? 'trial' : '', environment ? 'ci17' : '', file ? 'notes' : '', 'lab']
  const winner = candidates.findIndex(Boolean)
  const project = candidates[winner]
  return {candidates, winner, project, network: project + '_default', volume: project + '_entries'}
}

// A fixed non-latest tag is always available remotely. The Dockerfile is explicitly
// located in web/ in both contexts, and only web/site/ exists in the repository.
export const policies = ['missing', 'always', 'build'] as const
export function imagePlan(policy: typeof policies[number], cached: boolean, webContext: boolean) {
  if (policy === 'missing' && cached) return {origin: 'cache', revision: 1} as const
  if (policy !== 'build') return {origin: 'registry', revision: 2} as const
  if (!webContext) return {origin: 'badPath', revision: null} as const
  return {origin: 'build', revision: 3} as const
}

// One isolated default bridge, one web listener on 0.0.0.0:80. No extra DNS records.
export function endpoint(fromProbe: boolean, serviceName: boolean, port: number, published: boolean) {
  if (fromProbe) {
    if (!serviceName) return 'probeLoopback'
    return port === 80 ? 'direct' : 'wrongListener'
  }
  if (serviceName) return 'dnsMiss'
  return published && port === 18080 ? 'mapped' : 'noMapping'
}

// End the display at first success or first unhealthy state. Fixed intervals,
// no start period, zero probe duration and immediate observation by Compose.
export function readiness(readyAt: number, interval: number, wait: boolean, retries = 6) {
  const probes: {at: number; ok: boolean}[] = []
  let healthyAt: number | null = null
  for (let i=1; i<=retries; i++) {
    const at = i * interval
    const ok = at >= readyAt
    probes.push({at, ok})
    if (ok) {
      healthyAt = at
      break
    }
  }
  const clientAt = wait ? healthyAt : 0
  const delay = clientAt === null ? null : clientAt - readyAt
  return {probes, healthyAt, clientAt, delay}
}

// The service's env_file provides MODE=blue. TINT is a different, interpolation-only name.
export function environmentPlan(shell: string | undefined, dotEnv: string | undefined, assign: boolean, run?: string) {
  const tint = shell ?? dotEnv
  const interpolated = tint || 'gray'
  const mode = assign ? interpolated : 'blue'
  const winner = run !== undefined ? 'run' : assign ? 'environment' : 'env_file'
  return {tint, interpolated, mode, winner, value: run ?? mode}
}

export const accessCells = [
  ['web', 'theme'], ['web', 'trial'], ['worker', 'theme'], ['worker', 'trial'],
] as const
export function accessPlan(granted: readonly boolean[]) {
  const missing = accessCells.filter(([,resource], i) => (resource === 'theme' || i === 3) && !granted[i])
  return {missing, leaked: granted[1], valid: !granted[1] && missing.length === 0}
}

export type Cycle = 'write' | 'restart' | 'down' | 'downVolumes'
export const emptyFiles = {batch: 0, container: 1, bind: 0, volume: 0, external: 0, layer: 0, tmpfs: 0}
export function fileCycle(files: typeof emptyFiles, action: Cycle) {
  if (action === 'write') {
    const batch = files.batch + 1
    return {batch, container: files.container, bind: batch, volume: batch, external: batch, layer: batch, tmpfs: batch}
  }
  if (action === 'restart') return {...files, tmpfs: 0}
  // Model a successful down followed by up. The external volume already exists.
  return {...files, container: files.container + 1, tmpfs: 0, layer: 0, volume: action === 'downVolumes' ? 0 : files.volume}
}

export const apiModes = ['edge', 'private', 'both'] as const
export function topology(api: typeof apiModes[number], dbOnEdge: boolean, existing: boolean) {
  const rows = [
    {network:'edge', members:[true, api !== 'private', dbOnEdge]},
    {network:'private', members:[false, api !== 'edge', true]},
  ]
  const joint = (a: number, b: number) => existing && rows.some(row => row.members[a] && row.members[b])
  return {rows, frontToApi: joint(0,1), apiToDb: joint(1,2), frontToDb: joint(0,2)}
}
