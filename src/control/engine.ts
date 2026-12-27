import { matches, sameLabels, type Manifest, type Template } from './manifest'

export const nodes = ['node-a', 'node-b'] as const
export const CAPACITY = 1000
export type NodeName = typeof nodes[number]
export type Pod = {
  id: number
  revision: number
  template: Template
  node: NodeName | null
  phase: 'Pending' | 'Running'
  ready: boolean
  failed: boolean
}

export type Event = {
  actor: 'API Server' | 'ReplicaSet' | 'Deployment' | 'Scheduler' | 'kubelet' | 'Service'
  title: string
  detail: string
  warn?: boolean
}

export type Cluster = {
  manifest: Manifest
  pods: Pod[]
  revision: number
  serial: number
  step: number
  requests: number
  event: Event
  delivery?: { pod: number; success: boolean; port: number }
}

export function podName(state: Cluster, pod: Pod) {
  return state.manifest.name + '-' + String(pod.id).padStart(2, '0')
}

export function podIP(pod: Pod) {
  if (!pod.node || pod.phase !== 'Running') return '等待分配 IP'
  return [10, 42 + nodes.indexOf(pod.node), Math.floor((pod.id - 1) / 254) % 256, (pod.id - 1) % 254 + 1].join('.')
}

export function usage(pods: Pod[], node: NodeName) {
  return pods.reduce((sum, p) => p.node === node ? sum + p.template.cpu : sum, 0)
}

export function sameTemplate(a: Template, b: Template) {
  return a.image === b.image && a.container === b.container && a.cpu === b.cpu &&
    a.port === b.port && a.portName === b.portName && a.probe === b.probe && sameLabels(a.labels, b.labels)
}

export function requiresRebuild(previous: Manifest, manifest: Manifest) {
  return previous.name !== manifest.name || previous.namespace !== manifest.namespace ||
    !sameLabels(previous.selector, manifest.selector)
}

function resolvePort(template: Template, target: number | string) {
  if (typeof target === 'number') return target
  return template.portName === target ? template.port : undefined
}

export function targetPort(manifest: Manifest, pod: Pod) {
  return resolvePort(pod.template, manifest.service.targetPort)
}

export function probeIssue(template: Template) {
  if (template.probe === undefined) return
  const port = resolvePort(template, template.probe)
  if (port === undefined) return '就绪探针引用的端口名 ' + template.probe + ' 不存在。'
  if (template.port !== undefined && port !== template.port) {
    return '就绪探针检测 ' + port + ' 端口，示例中的应用监听 ' + template.port + ' 端口。'
  }
}

// One matched Pod with an IP can be listed even while ready=false. This
// model never publishes not-ready addresses or retains terminating Pods.
export function endpointRecord(manifest: Manifest, pod: Pod) {
  if (pod.phase !== 'Running' || !pod.node || !matches(pod.template.labels, manifest.service.selector)) return
  return {
    pod, address: podIP(pod), port: targetPort(manifest, pod),
    conditions: { ready: pod.ready, serving: pod.ready, terminating: false },
  }
}

export function isEndpoint(manifest: Manifest, pod: Pod) {
  const record = endpointRecord(manifest, pod)
  return !!record?.conditions.ready && record.port !== undefined
}

export function summary(state: Cluster) {
  const { manifest, pods, revision } = state
  const available = nodes.map(node => CAPACITY - usage(pods, node))
  const maxFree = Math.max(...available)
  const ready = pods.filter(p => p.ready)
  const records = pods.map(p => endpointRecord(manifest, p)).filter(r => r !== undefined)
  const endpoints = records.filter(r => r.conditions.ready && r.port !== undefined).map(r => r.pod)
  const unscheduled = pods.filter(p => p.node === null)
  const blocked = unscheduled.filter(p => p.template.cpu > maxFree)
  const failed = pods.filter(p => p.failed)
  const old = pods.filter(p => p.revision !== revision)
  const pending = pods.filter(p => p.phase === 'Pending')
  const mismatchedPorts = endpoints.filter(p => p.template.port !== undefined && p.template.port !== targetPort(manifest, p))
  const settled = ready.length === manifest.replicas && ready.length === pods.length && !old.length
  return { available, ready, records, endpoints, unscheduled, blocked, old, pending, failed, mismatchedPorts, settled }
}

export function start(manifest: Manifest): Cluster {
  return {
    manifest, pods: [], revision: 1, serial: 0, requests: 0, step: 0,
    event: {
      actor: 'API Server', title: '已接收两份资源',
      detail: 'Deployment 期望 ' + manifest.replicas + ' 个副本。下一步由控制器协调实际数量。',
    },
  }
}

function frame(state: Cluster, event: Event, changes: Partial<Cluster> = {}): Cluster {
  return { ...state, delivery: undefined, step: state.step + 1, event, ...changes }
}

export function applyManifest(state: Cluster, manifest: Manifest) {
  const prev = state.manifest
  if (requiresRebuild(prev, manifest)) throw new Error('Deployment 名称、命名空间或不可变的 selector 已变更，请在空集群中重建。')
  const rolled = !sameTemplate(prev.template, manifest.template)
  const revision = rolled ? state.revision + 1 : state.revision
  const scaled = prev.replicas !== manifest.replicas
  const service = prev.service
  const svcChanged = service.name !== manifest.service.name || service.port !== manifest.service.port ||
    service.targetPort !== manifest.service.targetPort || !sameLabels(service.selector, manifest.service.selector)
  const changes: string[] = []
  if (rolled) changes.push('Pod 模板升级到 r' + revision + '，控制器会滚动替换旧副本。')
  if (scaled) changes.push('期望副本从 ' + prev.replicas + ' 调至 ' + manifest.replicas + '。')
  if (svcChanged) changes.push('已按新 Service 重新计算端点。')
  return frame(state, {
    actor: 'API Server', title: rolled ? '开始滚动更新' : scaled ? '已调整副本数' : svcChanged ? '已更新 Service' : '清单已应用',
    detail: changes.join('') || '生效配置没有变化，现有 Pod 保持不变。',
  }, { manifest, revision })
}

function remove(state: Cluster, pod: Pod, event: Event) {
  return frame(state, event, { pods: state.pods.filter(p => p.id !== pod.id) })
}

export function deletePod(state: Cluster, id: number): Cluster {
  const pod = state.pods.find(p => p.id === id)
  if (!pod) return state
  return remove(state, pod, {
    actor: 'API Server', title: '已删除 ' + podName(state, pod),
    detail: '删除不会改变期望副本数。若副本不足，控制器会创建带有新编号的 Pod。',
  })
}

function updatePod(state: Cluster, pod: Pod, change: Partial<Pod>, event: Event) {
  return frame(state, event, { pods: state.pods.map(p => p.id === pod.id ? { ...p, ...change } : p) })
}

export function toggleReadiness(state: Cluster, id: number): Cluster {
  const pod = state.pods.find(p => p.id === id)
  if (!pod || pod.phase !== 'Running' || (!pod.ready && !pod.failed) ||
      pod.template.probe === undefined || probeIssue(pod.template)) return state
  const name = podName(state, pod)
  const recovering = pod.failed
  return updatePod(state, pod, { failed: !recovering, ready: recovering }, {
    actor: 'kubelet', title: name + (recovering ? ' 恢复就绪' : ' 失去就绪状态'),
    detail: recovering ? 'TCP 探针恢复成功，控制器重新计算可用端点。' : 'TCP 探针持续失败。容器仍在运行，Pod 的 Ready 条件变为 False，不再接收常规新流量。',
    warn: !recovering,
  })
}

function createPods(state: Cluster, count: number) {
  const { manifest, serial, revision } = state
  const pods = Array.from({ length: count }, (_, i): Pod => ({
    id: serial + i + 1, revision, template: manifest.template, node: null,
    phase: 'Pending', ready: false, failed: false,
  }))
  return frame(state, {
    actor: 'ReplicaSet', title: '创建 ' + count + ' 个 Pod',
    detail: 'r' + revision + ' 的新副本进入 Pending，每个请求 ' + manifest.template.cpu + 'm CPU，等待调度。',
  }, { serial: serial + count, pods: [...state.pods, ...pods] })
}

// A teaching step can group several independent bindings. Apply each request
// against the remaining capacity so the second Pod sees the first reservation.
function schedule(state: Cluster) {
  const slots = nodes.map(node => ({
    node, free: CAPACITY - usage(state.pods, node), count: state.pods.filter(p => p.node === node).length,
  }))
  let placed = 0
  let waiting = 0
  const pods = state.pods.map(pod => {
    if (pod.node) return pod
    slots.sort((a, b) => b.free - a.free || a.count - b.count || nodes.indexOf(a.node) - nodes.indexOf(b.node))
    const best = slots[0]
    if (best.free < pod.template.cpu) {
      waiting++
      return pod
    }
    placed++
    best.free -= pod.template.cpu
    best.count++
    return { ...pod, node: best.node }
  })
  if (!placed) return state
  return frame(state, {
    actor: 'Scheduler', title: '已调度 ' + placed + ' 个 Pod',
    detail: '依次选择剩余 CPU 较多的节点。' + (waiting ? '另有 ' + waiting + ' 个副本暂时放不下。' : '已绑定节点的 Pod 正等待容器启动。'),
    warn: waiting > 0,
  }, { pods })
}

export function rolloutBudget(replicas: number) {
  return { surge: Math.ceil(replicas / 4), unavailable: Math.floor(replicas / 4) }
}

// One visible reconciliation step. A fixed point returns the same reference,
// whether the desired state is met or scheduling/readiness is blocked.
export function advance(state: Cluster): Cluster {
  const { pods, manifest, revision } = state
  const desired = manifest.replicas
  const { old, ready } = summary(state)
  const current = pods.filter(p => p.revision === revision)
  const { surge, unavailable } = rolloutBudget(desired)
  const ceiling = desired + (old.length ? surge : 0)
  if (desired === 0 && pods.length) {
    return frame(state, { actor: 'ReplicaSet', title: '副本已缩至 0', detail: '全部 Pod 已移除，Service 仍在，但暂无可用端点。' }, { pods: [] })
  }
  // Never leave an obsolete, unschedulable rollout blocking a subsequent fix.
  const stale = old.find(p => !p.ready) ?? old[0]
  if (stale && (!stale.ready || pods.length > ceiling || ready.length > desired - unavailable)) {
    return remove(state, stale, {
      actor: 'Deployment', title: '移除旧版 ' + podName(state, stale),
      detail: '释放 r' + stale.revision + ' 的资源，逐步切换到 r' + revision + '。',
    })
  }
  if (current.length > desired) {
    const excess = [...current].reverse().sort((a, b) => Number(a.ready) - Number(b.ready))[0]
    return remove(state, excess, {
      actor: 'ReplicaSet', title: '缩容移除 ' + podName(state, excess), detail: '当前副本多于期望值，优先移除未就绪的副本。',
    })
  }
  const deficit = Math.min(desired - current.length, ceiling - pods.length)
  if (deficit > 0) return createPods(state, deficit)

  const scheduled = schedule(state)
  if (scheduled !== state) return scheduled
  const bound = pods.filter(p => p.node && p.phase === 'Pending')
  if (bound.length) {
    const probed = bound.some(p => p.template.probe !== undefined)
    return frame(state, {
      actor: 'kubelet', title: bound.length + ' 个容器开始运行',
      detail: probed ? 'Pod 进入 Running，等待 TCP 就绪探针。匹配的端点可以先出现在 EndpointSlice 中，ready 仍为 false。'
        : '未配置就绪探针和额外就绪条件，本模型在容器运行时直接标记 Ready。',
    }, { pods: pods.map(p => p.node && p.phase === 'Pending'
      ? { ...p, phase: 'Running', ready: p.template.probe === undefined } : p) })
  }
  const started = pods.find(p => p.phase === 'Running' && !p.ready && !p.failed)
  if (started) {
    const issue = probeIssue(started.template)
    if (issue) return updatePod(state, started, { failed: true }, {
      actor: 'kubelet', title: podName(state, started) + ' 就绪探针失败', detail: issue, warn: true,
    })
    const willRoute = isEndpoint(manifest, { ...started, ready: true })
    return updatePod(state, started, { ready: true }, {
      actor: 'kubelet', title: podName(state, started) + ' 已就绪',
      detail: willRoute ? 'TCP 探针通过，标签匹配且端口可解析。EndpointSlice 中的 ready 变为 true。'
        : 'Pod 的 Ready 条件为 True，但选择器或命名端口不匹配，当前 Service 无法转发到它。',
    })
  }
  return state
}

export function sendRequest(state: Cluster): Cluster {
  const { endpoints } = summary(state)
  const requests = state.requests + 1
  if (!endpoints.length) return frame(state, {
    actor: 'Service', title: '请求没有可用后端', warn: true,
    detail: '请检查选择器、就绪状态和命名端口。Service 本身不会创建 Pod。',
  }, { requests })
  const pod = endpoints[state.requests % endpoints.length]
  const port = targetPort(state.manifest, pod)!
  const success = pod.template.port === undefined || pod.template.port === port
  const route = state.manifest.service.name + ':' + state.manifest.service.port + ' → ' + podIP(pod) + ':' + port
  return frame(state, {
    actor: 'Service', title: (success ? '已转发至 ' : '连接失败 · ') + podName(state, pod),
    detail: route + (success ? '，经 ' + pod.node + '。' : '，模拟监听端口为 ' + pod.template.port + '。'),
    warn: !success,
  }, { requests, delivery: { pod: pod.id, port, success } })
}
