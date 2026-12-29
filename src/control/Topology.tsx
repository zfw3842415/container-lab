import { Box, Boxes, HeartPulse, Network, Send, Server, Trash2, TriangleAlert } from 'lucide-react'
import {
  CAPACITY, endpointRecord, isEndpoint, nodes, podIP, podName, probeIssue, rolloutBudget, summary, usage,
  type Cluster, type NodeName, type Pod,
} from './engine'
import { formatLabels, type DraftEdit } from './manifest'
import { diagnose, type Action } from './workbench'
import { Packet } from '../components/Packet'

type Props = {
  state: Cluster
  selected: number | null
  onSelect: (id: number) => void
  onAction: (action: Action) => void
  onEdit: (edit: DraftEdit) => void
  canEdit: boolean
}

function condition(pod: Pod) {
  if (pod.failed) return '未就绪'
  if (pod.ready) return 'Ready'
  return pod.phase === 'Pending' ? 'Pending' : '待就绪'
}

function tone(pod: Pod) {
  return pod.failed ? 'warn' : pod.ready ? 'ready' : 'starting'
}

function Host({ state, node, selected, onSelect }: Pick<Props, 'state' | 'selected' | 'onSelect'> & { node: NodeName }) {
  const pods = state.pods.filter(p => p.node === node)
  const allocated = usage(pods, node)
  return <section className="ctrl-host" aria-label={node}>
    <div className="ctrl-host-title">
      <strong><Server size={15} /> {node}</strong>
      <span aria-label={'已请求 CPU ' + allocated + 'm，容量 ' + CAPACITY + 'm'}>{allocated} / {CAPACITY}m</span>
    </div>
    <div className="ctrl-meter" aria-hidden="true">
      {pods.filter(p => p.template.cpu > 0).map(pod =>
        <span key={pod.id} style={{ flexBasis: (100 * pod.template.cpu / CAPACITY) + '%' }} data-tone={tone(pod)} />,
      )}
    </div>
    <div className="ctrl-pods">
      {!pods.length && <span className="ctrl-empty">暂无 Pod</span>}
      {pods.map(pod => {
        const name = podName(state, pod)
        const endpoint = isEndpoint(state.manifest, pod)
        const delivered = state.delivery?.pod === pod.id
        const info = [name, 'r' + pod.revision, pod.phase, condition(pod), pod.template.cpu + 'm', endpoint ? '可用端点' : '未参与转发'].join(' · ')
        return <button key={pod.id} type="button" aria-pressed={selected === pod.id} aria-label={info} title={info}
          className="ctrl-pod" data-tone={tone(pod)} data-served={endpoint} data-delivered={delivered}
          onClick={() => onSelect(pod.id)}>
          <Box size={16} />
          <strong>{name}</strong>
          <small>r{pod.revision}</small>
          <span className="ctrl-condition">{condition(pod)}</span>
          {delivered && <span key={state.step} aria-hidden="true" className="ctrl-target" data-warn={!state.delivery?.success} />}
        </button>
      })}
    </div>
  </section>
}

function Wires({ state, endpoints }: { state: Cluster; endpoints: Pod[] }) {
  return <svg key={state.step} className="ctrl-wires" aria-hidden="true" viewBox="0 0 100 34" preserveAspectRatio="none">
    {nodes.map((node, i) => {
      const active = endpoints.some(p => p.node === node)
      const request = endpoints.some(p => p.id === state.delivery?.pod && p.node === node)
      const d = i === 0 ? 'M 50 0 V 7 Q 50 16 48 16 H 26 Q 24 16 24 25 V 34'
        : 'M 50 0 V 7 Q 50 16 52 16 H 74 Q 76 16 76 25 V 34'
      return <g key={node} data-connected={active}>
        <path d={d} vectorEffect="non-scaling-stroke" />
        {request && <Packet path={d} duration={510} color={state.delivery?.success?'var(--blue)':'var(--ctrl-amber)'}/>}
      </g>
    })}
  </svg>
}

function PodDetails({ state, pod, onAction }: Pick<Props, 'state' | 'onAction'> & { pod?: Pod }) {
  if (!pod) return <div className="ctrl-detail ctrl-empty">集群中暂无 Pod。推进模拟后可选择 Pod 查看详情。</div>
  const { template } = pod
  const record = endpointRecord(state.manifest, pod)
  const status = record ? record.address + (record.port === undefined ? ' · 端口未解析' : ':' + record.port) +
    ' · ready=' + record.conditions.ready : podIP(pod)
  const probeDisabled = template.probe === undefined ? '此容器未配置就绪探针' : probeIssue(template)
  return <section className="ctrl-detail" aria-label="所选 Pod 详情">
    <div className="ctrl-spec">
      <div>
        <strong>{podName(state, pod)}</strong>
        <span>{pod.phase} · {status}</span>
      </div>
      <div>
        <span>{template.image}</span>
        <span>{template.cpu}m CPU</span>
        <span>{formatLabels(template.labels)}</span>
      </div>
    </div>
    <div className="ctrl-buttons">
      <button className="ctrl-btn ctrl-outline" disabled={!!probeDisabled || (!pod.ready && !pod.failed)}
        onClick={() => onAction({ type: 'readiness', id: pod.id })}
        title={probeDisabled ?? (pod.failed ? '模拟就绪检查恢复' : '模拟就绪检查失败，保留正在运行的容器')}>
        <HeartPulse size={15} />{pod.failed ? '恢复就绪' : '就绪失败'}
      </button>
      <button className="ctrl-btn ctrl-outline" title={'删除 ' + podName(state, pod) + '，观察控制器如何补回副本'}
        onClick={() => onAction({ type: 'delete', id: pod.id })}>
        <Trash2 size={14} />删除 Pod
      </button>
    </div>
  </section>
}

export default function Topology({ state, selected, onSelect, onAction, onEdit, canEdit }: Props) {
  const { manifest, pods, revision } = state
  const { service } = manifest
  const { ready, records, endpoints, unscheduled, pending, old, failed } = summary(state)
  const { surge, unavailable } = rolloutBudget(manifest.replicas)
  const detail = pods.find(p => p.id === (selected ?? state.delivery?.pod)) ?? failed[0] ?? unscheduled[0] ?? pods[0]
  const advice = diagnose(state)
  return <>
    <div className="ctrl-scene">
      <div className="ctrl-readings">
        <div className="ctrl-deployment">
          <Boxes size={16} /><span title={manifest.namespace + ' / ' + manifest.name}>Deployment · {manifest.name}</span>
          <small>r{revision}</small>
        </div>
        <div className="ctrl-counts" aria-label="副本状态">
          <span>期望 <b>{manifest.replicas}</b></span>
          <span>就绪 <b>{ready.length}</b></span>
          <span data-warning={pending.length > 0}>Pending <b>{pending.length}</b></span>
        </div>
      </div>
      <div className="ctrl-service-row">
        <div className="ctrl-service" data-empty={!endpoints.length}>
          <Network size={22} />
          <div className="ctrl-svc-info">
            <strong title={service.name + ':' + service.port}>Service · {service.name}:{service.port}</strong>
            <span title={formatLabels(service.selector) + ' → ' + service.targetPort}>{formatLabels(service.selector)} → {service.targetPort}</span>
          </div>
          <div className="ctrl-endpoints" title="可转发的就绪端点数 / EndpointSlice 中的端点总数">
            <strong>{endpoints.length} / {records.length} 可用</strong><span>EndpointSlice</span>
          </div>
        </div>
        <button className="ctrl-btn ctrl-send" onClick={() => onAction({ type: 'send' })} title="模拟一个请求，查看转发路径"><Send size={14} />发送请求</button>
      </div>
      <Wires state={state} endpoints={endpoints} />
      <div className="ctrl-hosts">
        {nodes.map(node => <Host key={node} state={state} node={node} selected={detail?.id ?? null} onSelect={onSelect} />)}
      </div>
      {unscheduled.length > 0 && <div className="ctrl-waiting">
        <span>等待调度</span>
        {unscheduled.map(p => <button className="ctrl-btn" key={p.id} aria-pressed={detail?.id === p.id} onClick={() => onSelect(p.id)}>
          <Box size={13} />{podName(state, p)}
        </button>)}
      </div>}
      {old.length > 0 && <p className="ctrl-rolling">
        滚动更新 · 新版 {pods.length - old.length} 个，旧版 {old.length} 个 · 最多增建 {surge} 个，允许不可用 {unavailable} 个
      </p>}
    </div>
    <PodDetails state={state} pod={detail} onAction={onAction} />
    {advice && <div className="ctrl-advice">
      <TriangleAlert size={17} />
      <div>
        <strong>{advice.title}</strong>
        <p>{advice.detail}</p>
      </div>
      {advice.fix && <button className="ctrl-btn ctrl-outline" disabled={!canEdit} onClick={() => onEdit(advice.fix!.edit)}>
        {advice.fix.label}
      </button>}
    </div>}
  </>
}
