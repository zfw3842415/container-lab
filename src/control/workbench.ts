import {
  advance, applyManifest, deletePod, probeIssue, requiresRebuild, sendRequest, start, summary, toggleReadiness,
  type Cluster,
} from './engine'
import { formatLabels, matches, parseManifest, type DraftEdit, type Parsed } from './manifest'

export const baseImage = 'nginx:1.30.9'
export const rolloutImage = baseImage + '-alpine'
export const examples = [
  { id: 'deploy', name: '部署与访问', task: '让 3 个 Pod 全部就绪，再通过 Service 发送一次请求。' },
  { id: 'capacity', name: 'CPU 不足', task: '保留 3 个副本，降低每个 Pod 的 CPU 请求，让它们全部就绪。' },
  { id: 'selector', name: '选择器错配', task: '修复 Service 选择器，让 3 个已就绪的 Pod 接到流量，再发送请求。' },
  { id: 'heal', name: '副本自愈', task: '删除一个 Pod，再推进模拟，观察新编号的 Pod 如何补回第 3 个副本。' },
  { id: 'rollout', name: '滚动更新', task: '把镜像改为 ' + rolloutImage + '，应用后推进模拟，直至 3 个新副本全部就绪。' },
  { id: 'port', name: '目标端口错误', task: '修复 targetPort，再发送请求，验证流量已转发到容器监听的 80 端口。' },
] as const
export type Example = typeof examples[number]
export function exampleFor(id?: string) {
  return examples.find(x => x.id === id) ?? examples[0]
}

export const baseYaml = [
  'apiVersion: apps/v1',
  'kind: Deployment',
  'metadata:',
  '  name: web',
  'spec:',
  '  replicas: 3',
  '  selector:',
  '    matchLabels:',
  '      app: web',
  '  template:',
  '    metadata:',
  '      labels:',
  '        app: web',
  '    spec:',
  '      containers:',
  '        - name: nginx',
  '          image: ' + baseImage,
  '          ports:',
  '            - containerPort: 80',
  '          resources:',
  '            requests:',
  '              cpu: 250m',
  '          readinessProbe:',
  '            tcpSocket:',
  '              port: 80',
  '---',
  'apiVersion: v1',
  'kind: Service',
  'metadata:',
  '  name: web',
  'spec:',
  '  selector:',
  '    app: web',
  '  ports:',
  '    - port: 80',
  '      targetPort: 80',
].join('\n')

export type Snapshot = {
  cluster: Cluster
  source: string
  removed?: number
  completed: boolean
}
export type Session = {
  example: Example
  history: Snapshot[]
}
export type Action =
  | { type: 'step' | 'send' | 'back' | 'restart' }
  | { type: 'apply'; parsed: Parsed }
  | { type: 'delete' | 'readiness'; id: number }

export function current(session: Session) {
  return session.history[session.history.length - 1]
}

function goalReached(example: Example, snap: Snapshot) {
  const { cluster, removed } = snap
  const { endpoints, settled, mismatchedPorts } = summary(cluster)
  if (!settled || endpoints.length !== 3 || mismatchedPorts.length) return false
  switch (example.id) {
    case 'capacity': return cluster.manifest.template.cpu <= 500
    case 'heal': return removed !== undefined && cluster.pods.some(pod => pod.id > removed)
    case 'rollout': return cluster.revision > 1 && cluster.manifest.template.image === rolloutImage
    case 'port': return !!cluster.delivery?.success && cluster.delivery.port === 80 && cluster.manifest.template.port === 80
    default: return !!cluster.delivery?.success
  }
}

export function transition(session: Session, action: Action): Session {
  const { history, example } = session
  const prev = current(session)
  const state = prev.cluster
  const next = { ...prev }
  switch (action.type) {
    case 'back':
      return history.length <= 1 ? session : { ...session, history: history.slice(0, -1) }
    case 'restart':
      next.cluster = start(state.manifest)
      next.completed = false
      next.removed = undefined
      break
    case 'step':
      next.cluster = advance(state)
      break
    case 'send':
      next.cluster = sendRequest(state)
      break
    case 'delete':
      next.cluster = deletePod(state, action.id)
      next.removed = state.serial
      break
    case 'readiness':
      next.cluster = toggleReadiness(state, action.id)
      break
    case 'apply':
      next.source = action.parsed.source
      if (requiresRebuild(state.manifest, action.parsed.value)) {
        next.cluster = start(action.parsed.value)
        next.removed = undefined
        next.completed = false
      } else {
        next.cluster = applyManifest(state, action.parsed.value)
      }
      break
  }
  if (next.cluster === state) return session
  next.completed ||= goalReached(example, next)
  return { example, history: [...history.slice(-127), next] }
}

export function createSession(id?: string): Session {
  const example = exampleFor(id)
  let source = baseYaml
  if (example.id === 'capacity') source = source.replace('250m', '600m')
  if (example.id === 'selector') source = source.replace('    app: web\n  ports:', '    app: api\n  ports:')
  if (example.id === 'port') source = source.replace('targetPort: 80', 'targetPort: 8080')
  const parsed = parseManifest(source)
  if (!parsed.ok) throw new Error(parsed.message)
  let session: Session = { example, history: [{ source, cluster: start(parsed.value), completed: false }] }
  for (let n = 0; n < 24; n++) {
    if (example.id === 'deploy' && summary(current(session).cluster).ready.length === 2) break
    const next = transition(session, { type: 'step' })
    if (next === session) break
    session = next
  }
  return session
}

export type Advice = {
  title: string
  detail: string
  fix?: { label: string; edit: DraftEdit }
}

export function diagnose(state: Cluster): Advice | undefined {
  const { template, service, replicas } = state.manifest
  const { available, blocked, failed, mismatchedPorts, old } = summary(state)
  if (replicas === 0) {
    return {
      title: '副本数为 0', detail: '服务仍会保留。把副本数改为正数，控制器才会创建新 Pod。',
      fix: { label: '改为 3 个副本', edit: { field: 'replicas', value: 3 } },
    }
  }
  if (failed.length) {
    const error = probeIssue(template)
    if (error && failed.some(p => p.revision === state.revision)) {
      return {
        title: 'TCP 就绪探针无法连接',
        detail: error + ' 请修改 Pod 模板中的 readinessProbe。只改 Service 的端口无法修复探针。',
        fix: template.port ? { label: '探测 ' + template.port + ' 端口', edit: { field: 'probe', value: template.port } } : undefined,
      }
    }
    return {
      title: failed.length + ' 个 Pod 未通过就绪检查',
      detail: '选择标有“未就绪”的 Pod，点击“恢复就绪”。单独的就绪失败不会触发容器重启。',
    }
  }
  if (blocked.length) {
    const cpu = blocked[0].template.cpu
    const recommended = Math.min(250, Math.floor(1000 / Math.ceil(replicas / 2)))
    const saturated = old.length > 0 && Math.max(...available) < recommended && replicas > 1
    const fix: Advice['fix'] = saturated
      ? { label: '先缩为 ' + (replicas - 1) + ' 个副本', edit: { field: 'replicas', value: replicas - 1 } }
      : template.cpu > recommended
        ? { label: '改为 ' + recommended + 'm', edit: { field: 'cpu', value: recommended } }
        : undefined
    return {
      title: 'CPU 不足，' + blocked.length + ' 个 Pod 无法调度',
      detail: '单个 Pod 请求 ' + cpu + 'm，两个节点各剩 ' + available[0] + 'm 和 ' + available[1] + 'm。CPU 不能跨节点拼用。' +
        (saturated ? '可先缩容，释放更新所需的临时空间。完成后再恢复副本数。' : old.length ? '滚动更新还需临时容量。' : ''),
      fix,
    }
  }
  if (!matches(template.labels, service.selector)) {
    return {
      title: 'Service 选不中新模板',
      detail: 'Service 要求 ' + formatLabels(service.selector) + '，Pod 模板只有 ' + formatLabels(template.labels) + '。选择器中的每一项都要匹配。',
      fix: { label: '对齐选择器', edit: { field: 'selector', value: state.manifest.selector } },
    }
  }
  if (typeof service.targetPort === 'string' && template.portName !== service.targetPort) {
    return {
      title: '找不到命名端口',
      detail: '容器没有名为 ' + service.targetPort + ' 的端口。请检查 ports 下的 name，或使用数字 targetPort。',
      fix: template.port ? { label: '改为端口 ' + template.port, edit: { field: 'targetPort', value: template.port } } : undefined,
    }
  }
  if (mismatchedPorts.length && template.port !== undefined && typeof service.targetPort === 'number' && template.port !== service.targetPort) {
    return {
      title: '端点存在，但目标端口不通',
      detail: 'Service 转发到 ' + service.targetPort + '，本例假设容器监听 ' + template.port + '。端点数量无法反映应用是否在监听。',
      fix: { label: '改为端口 ' + template.port, edit: { field: 'targetPort', value: template.port } },
    }
  }
}
