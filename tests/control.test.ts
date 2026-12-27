import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  CAPACITY, advance, applyManifest, deletePod, isEndpoint, nodes, podIP, requiresRebuild, rolloutBudget,
  sendRequest, start, summary, toggleReadiness, usage, type Cluster,
} from '../src/control/engine'
import {
  MAX_CHARS, editDraft, matches, parseManifest, type DraftEdit, type Parsed,
} from '../src/control/manifest'
import {
  baseImage, baseYaml, createSession, current, diagnose, examples, rolloutImage, transition, type Session,
} from '../src/control/workbench'
import Topology from '../src/control/Topology'
import Editor from '../src/control/Editor'

function parse(source: string): Parsed {
  const result = parseManifest(source)
  if (!result.ok) assert.fail('line ' + result.line + ': ' + result.message + '\n' + source)
  return result
}

function reject(source: string, line?: number) {
  const result = parseManifest(source)
  if (result.ok) assert.fail('unexpected acceptance of ' + source.slice(0, 180))
  assert.ok(result.message.length > 3)
  assert.ok(result.line >= 1)
  if (line != null) assert.equal(result.line, line, result.message)
  return result
}

function apply(session: Session, edit: DraftEdit) {
  const draft = parse(current(session).source)
  return transition(session, { type: 'apply', parsed: parse(editDraft(draft, edit)) })
}

function stable(session: Session): Session {
  for (let i = 0; i < 128; i++) {
    const next = transition(session, { type: 'step' })
    if (next === session) return session
    session = next
  }
  assert.fail('automatic progression must reach a fixed point')
}

function checkCluster(state: Cluster) {
  for (const name of nodes) assert.ok(usage(state.pods, name) <= CAPACITY)
  assert.equal(new Set(state.pods.map(p => p.id)).size, state.pods.length)
  for (const pod of state.pods) {
    if (pod.phase === 'Running') assert.ok(pod.node)
    if (pod.ready) assert.equal(pod.phase, 'Running')
    if (pod.failed) assert.equal(pod.ready, false)
    if (isEndpoint(state.manifest, pod)) {
      assert.ok(pod.ready)
      assert.ok(matches(pod.template.labels, state.manifest.service.selector))
    }
  }
}

test('control | structured manifests support both document orders, defaults and named ports', () => {
  const original = parse(baseYaml)
  assert.equal(original.value.template.image, baseImage)
  assert.equal(original.value.namespace, 'default')
  assert.equal(original.value.template.cpu, 250)
  assert.equal(original.lines.replicas, 6)
  assert.equal(original.lines.cpu, 22)
  assert.equal(original.lines.probe, 25)
  assert.equal(original.lines.selector, 33)
  assert.equal(original.lines.targetPort, 36)
  const swapped = baseYaml.split('\n---\n').reverse().join('\n---\n')
  assert.deepEqual(parse(swapped).value, original.value)
  const minimal = swapped.replace('  replicas: 3\n', '').replace('\n      targetPort: 80', '')
    .replace('\n          resources:\n            requests:\n              cpu: 250m', '')
  const bare = parse(minimal)
  assert.equal(bare.value.replicas, 1)
  assert.equal(bare.value.template.cpu, 0)
  assert.equal(bare.value.service.targetPort, 80)
  const withCpu = parse(editDraft(bare, { field: 'cpu', value: 400 }))
  assert.equal(withCpu.value.template.cpu, 400)
  const withCount = parse(editDraft(withCpu, { field: 'replicas', value: 4 }))
  assert.equal(withCount.value.replicas, 4)
  const patched = parse(editDraft(withCount, { field: 'targetPort', value: 9000 }))
  assert.equal(patched.value.service.targetPort, 9000)
  assert.equal(patched.value.template.cpu, 400)
  const named = parse(baseYaml.replace('containerPort: 80', 'containerPort: 80\n              name: http').replace('targetPort: 80', 'targetPort: http'))
  assert.equal(named.value.template.portName, 'http')
  assert.equal(named.value.service.targetPort, 'http')
})

test('control | scalar edits preserve unrelated source, comments, quoting and document order', () => {
  const source = baseYaml.replace('250m', '"0.25" # budget').replace('replicas: 3', 'replicas: 3 # scale')
  const result = parse(source)
  assert.equal(result.value.template.cpu, 250)
  assert.equal(editDraft(result, { field: 'replicas', value: 5 }), source.replace('replicas: 3', 'replicas: 5'))
  assert.equal(editDraft(result, { field: 'cpu', value: 750 }), source.replace('"0.25"', '750m'))
  assert.equal(editDraft(result, { field: 'image', value: rolloutImage }), source.replace(baseImage, rolloutImage))
  const withComments = source.replace('    app: web\n  ports:', '    app: web # route\n  ports:')
  assert.equal(editDraft(parse(withComments), { field: 'selector', value: { app: 'api' } }),
    withComments.replace('web # route', 'api # route'))
  const mismatch = parse(editDraft(result, { field: 'selector', value: { app: 'false', zone: 'ny' } }))
  assert.deepEqual(mismatch.value.service.selector, { app: 'false', zone: 'ny' })
  assert.deepEqual(mismatch.value.template.labels, { app: 'web' })
  assert.equal(editDraft(result, { field: 'cpu', value: 100 }), source.replace('"0.25"', '100m'))
})

test('control | schema errors report the original line with Chinese feedback', () => {
  for (const bad of ['13', '-1', '0.5', '"3"', 'true', 'null']) {
    reject(baseYaml.replace('replicas: 3', 'replicas: ' + bad), 6)
  }
  for (const bad of ['1.2m', '12Mi', '0.0001', '-1', '8001m', 'null', '[]', '0.0005m']) {
    reject(baseYaml.replace('250m', bad), 22)
  }
  for (const bad of ['65536', '0', '-1', '"80"', '[]', 'protocol/01']) {
    reject(baseYaml.replace('targetPort: 80', 'targetPort: ' + bad), 36)
    reject(baseYaml.replace('              port: 80', '              port: ' + bad), 25)
  }
  reject(baseYaml.replace('replicas: 3', 'replicas: 3\n  replicas: 4'), 7)
  reject(baseYaml.replace('apps/v1', 'extensions/v1beta1'), 1)
  reject(baseYaml.replace('kind: Service', 'kind: DaemonSet'), 28)
  reject(baseYaml.replace('        app: web\n    spec:', '        app: bad\n    spec:'), 13)
  reject(baseYaml.replace('app: web', 'app: 123'), 9)
  reject(baseYaml.replace('app: web', 'bad/key/name: web'), 9)
  reject(baseYaml.replace('  replicas:', '  unknown:'), 6)
  reject(baseYaml.replace('  replicas:', '\treplicas:'), 6)
  reject(baseYaml.replace('  name: web', '  name: example..org'), 4)
  reject(baseYaml.replace('  name: web', '  namespace: example\n  name: web'))
  reject(baseYaml + '\n---\nkind: Job', 37)
  reject(baseYaml.split('\n---')[0])
  reject('')
})

test('control | bounded AST rejects tags, directives, aliases, merges and reserved keys before use', () => {
  for (const expression of ['&x web', '*x', '!!str web', '!custom web', '!!binary V0VC', '!!timestamp 2001-12-01']) {
    reject(baseYaml.replace('app: web', 'app: ' + expression), 9)
  }
  for (const key of ['<<', 'prototype', 'constructor', '__proto__']) reject(baseYaml.replace('app: web', key + ': web'), 9)
  reject('%YAML 1.1\n---\n' + baseYaml, 1)
  reject(baseYaml.replace('matchLabels:', 'matchLabels: &recursive').replace('app: web', 'app: [*recursive, *recursive]'))
  reject(baseYaml.replace('250m', '['.repeat(39) + '1' + ']'.repeat(39)), 22)
  reject('['.repeat(6000))
  reject('\n'.repeat(202), 201)
  reject('a'.repeat(MAX_CHARS + 1), 1)
  reject(baseYaml.replace('250m', 'a'.repeat(1200)), 22)
  assert.equal(Object.hasOwn(Object.prototype, 'app'), false)
})

test('control | equals-based labels include all selector keys, independent of object order', () => {
  const rich = baseYaml.replace('        app: web\n    spec:', '        app: web\n        demo.dev/zone: cn-east\n    spec:')
    .replace('    app: web\n  ports:', '    app: web\n    demo.dev/zone: cn-east\n  ports:')
  const { template, service } = parse(rich).value
  assert.equal(matches(template.labels, service.selector), true)
  assert.equal(matches(template.labels, { ...service.selector, tier: 'backend' }), false)
  assert.equal(matches({}, { toString: 'example' }), false)
  const old = parse(baseYaml).value
  const changed = parse(baseYaml.replaceAll('app: web', 'app: api')).value
  assert.equal(requiresRebuild(old, changed), true)
  assert.throws(() => applyManifest(start(old), changed), /重建/)
  const rebuilt = transition(createSession('deploy'), { type: 'apply', parsed: parse(baseYaml.replaceAll('app: web', 'app: api')) })
  assert.equal(current(rebuilt).cluster.pods.length, 0)
  assert.deepEqual(current(transition(rebuilt, { type: 'back' })).cluster.manifest, old)
})

test('control | v1.38 Deployment names accept DNS subdomains and Service labels may start with digits', () => {
  const renamed = baseYaml.replace('  name: web', '  name: edge.v2')
    .replace('  name: web', '  name: 3-web')
  assert.equal(parse(renamed).value.name, 'edge.v2')
  assert.equal(parse(renamed).value.service.name, '3-web')
  assert.equal(parse(renamed.replace('3-web', '"123"')).value.service.name, '123')
  for (const bad of ['web.example', '-app', 'api-', 'Upper', 'a'.repeat(64)]) reject(renamed.replace('3-web', bad), 30)
  reject(renamed.replace('edge.v2', 'a'.repeat(63) + '.'.repeat(190) + 'x'), 4)
  reject(renamed.replace('apiVersion: v1', 'apiVersion: apps/v1'), 27)
})

test('control | create, bind, run and become ready are deliberately separate steps', () => {
  const initial = start(parse(baseYaml).value)
  assert.equal(initial.pods.length, 0)
  const created = advance(initial)
  assert.equal(summary(created).unscheduled.length, 3)
  assert.equal(initial.pods.length, 0)
  const bound = advance(created)
  assert.equal(summary(bound).pending.length, 3)
  assert.equal(summary(bound).unscheduled.length, 0)
  assert.deepEqual(nodes.map(n => usage(bound.pods, n)), [500, 250])
  const running = advance(bound)
  assert.ok(running.pods.every(p => p.phase === 'Running'))
  assert.equal(summary(running).ready.length, 0)
  assert.equal(summary(running).endpoints.length, 0)
  assert.equal(summary(running).records.length, 3)
  assert.deepEqual(summary(running).records[0].conditions, { ready: false, serving: false, terminating: false })
  const first = advance(running)
  assert.equal(summary(first).endpoints.length, 1)
  const complete = advance(advance(first))
  assert.equal(summary(complete).ready.length, 3)
  assert.deepEqual(summary(complete).records[0].conditions, { ready: true, serving: true, terminating: false })
  assert.equal(complete, advance(complete))
  const sent = sendRequest(complete)
  assert.equal(sent.delivery?.pod, 1)
  assert.equal(sendRequest(sent).delivery?.pod, 2)
  assert.equal(sendRequest(sendRequest(sent)).delivery?.pod, 3)
  assert.equal(sendRequest(sendRequest(sendRequest(sent))).delivery?.pod, 1)
})

test('control | TCP readiness supports named ports and a bad probe stalls only the new revision', () => {
  const healthy = createSession('rollout')
  const named = parse(baseYaml
    .replace('containerPort: 80', 'containerPort: 80\n              name: web-port')
    .replace('              port: 80', '              port: web-port'))
  assert.equal(named.value.template.probe, 'web-port')
  const updated = stable(transition(healthy, { type: 'apply', parsed: named }))
  assert.equal(summary(current(updated).cluster).endpoints.length, 3)
  assert.equal(current(updated).cluster.revision, 2)
  for (const wrong of ['8080', 'missing-name']) {
    const draft = parse(baseYaml.replace('              port: 80', '              port: ' + wrong))
    const blocked = stable(transition(healthy, { type: 'apply', parsed: draft }))
    const state = current(blocked).cluster
    const { records, endpoints, failed } = summary(state)
    assert.equal(records.length, 4)
    assert.equal(endpoints.length, 3)
    assert.equal(failed.length, 1)
    assert.equal(failed[0].phase, 'Running')
    assert.equal(toggleReadiness(state, failed[0].id), state, 'a configuration failure cannot be toggled away')
    assert.ok(endpoints.every(p => p.revision === 1))
    const fix = diagnose(state)?.fix
    assert.ok(fix)
    assert.deepEqual(fix.edit, { field: 'probe', value: 80 })
    const fixed = current(stable(apply(blocked, fix.edit))).cluster
    assert.equal(fixed.revision, 3)
    assert.equal(summary(fixed).endpoints.length, 3)
    assert.ok(summary(fixed).settled)
  }
})

test('control | an unprobed container becomes ready without a fictional health check', () => {
  const noProbe = parse(baseYaml.replace('\n          readinessProbe:\n            tcpSocket:\n              port: 80', ''))
  const running = advance(advance(advance(start(noProbe.value))))
  assert.equal(summary(running).endpoints.length, 3)
  assert.equal(summary(running).settled, true)
  assert.equal(toggleReadiness(running, 1), running)
  assert.equal(advance(running), running)
  assert.equal(applyManifest(running, parse(baseYaml).value).revision, 2)
})

test('control | all six launchable lessons are solvable and use live state', () => {
  assert.equal(examples.length, 6)
  for (const example of examples) {
    let session = createSession(example.id)
    assert.equal(current(session).completed, false)
    if (['capacity', 'selector', 'port'].includes(example.id)) {
      const advice = diagnose(current(session).cluster)
      assert.ok(advice?.fix)
      session = apply(session, advice.fix.edit)
    }
    if (example.id === 'rollout') session = apply(session, { field: 'image', value: rolloutImage })
    if (example.id === 'heal') session = transition(session, { type: 'delete', id: 2 })
    session = stable(session)
    if (['deploy', 'selector', 'port'].includes(example.id)) {
      assert.equal(current(session).completed, false)
      session = transition(session, { type: 'send' })
      assert.equal(current(session).cluster.delivery?.success, true)
    }
    assert.equal(current(session).completed, true, example.id)
    assert.equal(summary(current(session).cluster).endpoints.length, 3)
  }
  assert.equal(createSession('missing').example.id, 'deploy')
})

test('control | preset loading, no-op apply, autoplay and replay alone never earn completion', () => {
  for (const { id } of examples) {
    const initial = createSession(id)
    const unchanged = transition(initial, { type: 'apply', parsed: parse(current(initial).source) })
    const restarted = transition(unchanged, { type: 'restart' })
    for (const sample of [initial, unchanged, stable(initial), restarted, stable(restarted)]) {
      assert.equal(current(sample).completed, false, id)
    }
    if (id !== 'deploy') {
      assert.equal(current(transition(stable(initial), { type: 'send' })).completed, false, id)
    }
  }
})

test('control | CPU fragmentation leaves one Pod Pending, with a stable fixed point', () => {
  const initial = createSession('capacity')
  const state = current(initial).cluster
  const status = summary(state)
  assert.deepEqual(status.available, [400, 400])
  assert.equal(status.blocked.length, 1)
  assert.equal(status.pending.length, 1)
  assert.equal(status.endpoints.length, 2)
  assert.equal(state, advance(state))
  const repaired = stable(apply(initial, { field: 'cpu', value: 250 }))
  assert.equal(summary(current(repaired).cluster).blocked.length, 0)
  assert.equal(current(repaired).cluster.revision, 2)
  assert.equal(current(initial).cluster.manifest.template.cpu, 600)
  const tooLarge = stable(apply(initial, { field: 'cpu', value: 1250 }))
  assert.ok(summary(current(tooLarge).cluster).blocked.length > 0)
  const restart = stable(transition(tooLarge, { type: 'restart' }))
  assert.equal(summary(current(restart).cluster).blocked.length, 3)
  assert.equal(sendRequest(current(restart).cluster).delivery, undefined)
})

test('control | endpoint absence and a refused connection have different causes', () => {
  const mismatch = createSession('selector')
  const state = current(mismatch).cluster
  assert.equal(summary(state).ready.length, 3)
  assert.equal(summary(state).endpoints.length, 0)
  assert.equal(summary(state).records.length, 0)
  assert.equal(sendRequest(state).delivery, undefined)
  const fixed = current(apply(mismatch, { field: 'selector', value: { app: 'web' } })).cluster
  assert.equal(fixed.revision, 1)
  assert.equal(fixed.pods, state.pods)
  assert.equal(summary(fixed).endpoints.length, 3)
  const port = current(createSession('port')).cluster
  assert.equal(summary(port).endpoints.length, 3)
  assert.equal(summary(port).mismatchedPorts.length, 3)
  assert.equal(sendRequest(port).delivery?.success, false)
  const missingName = parse(baseYaml.replace('targetPort: 80', 'targetPort: http'))
  const missing = applyManifest(state, missingName.value)
  assert.equal(summary(missing).endpoints.length, 0)
  assert.equal(summary(missing).records.length, 3)
  assert.ok(summary(missing).records.every(record => record.conditions.ready && record.port === undefined))
  assert.match(diagnose(missing)!.title, /命名端口/)
  const present = parse(missingName.source.replace('containerPort: 80', 'containerPort: 80\n              name: http'))
  const resolved = stable(transition(mismatch, { type: 'apply', parsed: present }))
  assert.equal(sendRequest(current(resolved).cluster).delivery?.port, 80)
})

test('control | readiness loss excludes a running Pod but only deletion triggers replacement', () => {
  const session = createSession('heal')
  const state = current(session).cluster
  const failed = toggleReadiness(state, 1)
  assert.equal(failed.pods[0].phase, 'Running')
  assert.equal(failed.pods[0].ready, false)
  assert.equal(summary(failed).endpoints.length, 2)
  assert.equal(summary(failed).records.length, 3)
  assert.equal(failed, advance(failed))
  assert.equal(sendRequest(failed).delivery?.pod, 2)
  const recovered = toggleReadiness(failed, 1)
  assert.deepEqual(recovered.pods, state.pods)
  assert.equal(deletePod(recovered, 1337), recovered)
  const removed = transition(session, { type: 'delete', id: 1 })
  const healed = current(stable(removed)).cluster
  assert.equal(summary(healed).endpoints.length, 3)
  assert.equal(healed.serial, 4)
  assert.equal(healed.pods.some(p => p.id === 1), false)
  assert.notEqual(podIP(healed.pods[2]), podIP(state.pods[0]))
  assert.equal(healed.revision, 1)
})

test('control | scale to zero, then out and in, without making a new revision', () => {
  const off = stable(apply(createSession('deploy'), { field: 'replicas', value: 0 }))
  assert.equal(current(off).cluster.pods.length, 0)
  assert.ok(diagnose(current(off).cluster)?.fix)
  const full = stable(apply(off, { field: 'replicas', value: 9 }))
  assert.equal(summary(current(full).cluster).ready.length, 8)
  assert.equal(summary(current(full).cluster).blocked.length, 1)
  const narrow = stable(apply(full, { field: 'replicas', value: 4 }))
  assert.equal(summary(current(narrow).cluster).endpoints.length, 4)
  assert.equal(current(narrow).cluster.revision, 1)
})

test('control | rolling image updates obey surge and availability budgets, including rounding', () => {
  assert.deepEqual(rolloutBudget(3), { surge: 1, unavailable: 0 })
  assert.deepEqual(rolloutBudget(5), { surge: 2, unavailable: 1 })
  for (let replicas = 1; replicas <= 12; replicas++) {
    const initial = parse(baseYaml.replace('replicas: 3', 'replicas: ' + replicas).replace('250m', '100m'))
    const stableInitial = stable(transition(createSession('rollout'), { type: 'apply', parsed: initial }))
    const base = current(stableInitial).cluster
    const updated = apply(stableInitial, { field: 'image', value: rolloutImage })
    const frames = stable(updated).history.slice(stableInitial.history.length)
    const { surge, unavailable } = rolloutBudget(replicas)
    for (const { cluster } of frames) {
      checkCluster(cluster)
      assert.ok(cluster.pods.length <= replicas + surge)
      assert.ok(summary(cluster).ready.length >= replicas - unavailable)
    }
    const final = frames[frames.length - 1].cluster
    assert.equal(final.revision, base.revision + 1)
    assert.ok(summary(final).settled)
    assert.ok(final.pods.every(p => p.template.image === rolloutImage))
  }
})

test('control | blocked surge keeps old endpoints online and can be superseded', () => {
  const heavy = parse(baseYaml.replace('replicas: 3', 'replicas: 2').replace('250m', '1000m'))
  const applied = transition(createSession('rollout'), { type: 'apply', parsed: heavy })
  const original = stable(transition(applied, { type: 'restart' }))
  const stalled = stable(apply(original, { field: 'image', value: rolloutImage }))
  const { old, endpoints, blocked } = summary(current(stalled).cluster)
  assert.equal(old.length, 2)
  assert.equal(endpoints.length, 2)
  assert.equal(blocked.length, 1)
  const fix = diagnose(current(stalled).cluster)?.fix
  assert.ok(fix)
  assert.deepEqual(fix.edit, { field: 'replicas', value: 1 })
  assert.ok(summary(current(stable(apply(stalled, fix.edit))).cluster).settled)
  const freed = transition(stalled, { type: 'delete', id: endpoints[0].id })
  const fixed = stable(apply(freed, { field: 'cpu', value: 250 }))
  assert.ok(summary(current(fixed).cluster).settled)
  assert.equal(summary(current(fixed).cluster).endpoints.length, 2)
})

test('control | backtracking restores YAML, requests, task progress and prior revisions exactly', () => {
  const before = createSession('deploy')
  const source = JSON.stringify(before)
  const scaled = apply(before, { field: 'replicas', value: 4 })
  assert.equal(JSON.stringify(before), source)
  assert.deepEqual(transition(scaled, { type: 'back' }), before)
  const ready = stable(before)
  const sent = transition(ready, { type: 'send' })
  assert.equal(current(sent).completed, true)
  assert.deepEqual(transition(sent, { type: 'back' }), ready)
  const restart = transition(sent, { type: 'restart' })
  assert.equal(current(restart).cluster.step, 0)
  assert.equal(current(restart).completed, false)
  assert.deepEqual(transition(restart, { type: 'back' }), sent)
  let bounded = sent
  for (let n = 0; n < 190; n++) bounded = transition(bounded, { type: 'send' })
  assert.equal(bounded.history.length, 128)
})

test('control | interrupted rollouts and mixed faults settle or expose a reason for waiting', () => {
  const manifest = parse(baseYaml).value
  let state = start(manifest)
  let seed = 93429
  const nextInt = (n: number) => {
    seed = (seed * 16807) % 2147483647
    return seed % n
  }
  for (let i = 0; i < 500; i++) {
    const choice = nextInt(5)
    if (choice < 3) {
      const cpu = [0, 100, 250, 500, 600, 1000, 1250][nextInt(7)]
      state = applyManifest(state, {
        ...manifest, replicas: nextInt(13), template: { ...manifest.template, cpu, image: 'image:' + nextInt(3) },
      })
    } else if (state.pods.length) {
      const pod = state.pods[nextInt(state.pods.length)]
      state = choice === 3 ? deletePod(state, pod.id) : toggleReadiness(state, pod.id)
    }
    const steps = nextInt(4) ? nextInt(10) : 150
    for (let j = 0; j < steps; j++) {
      const next = advance(state)
      checkCluster(next)
      if (next === state) {
        const status = summary(state)
        assert.ok(status.settled || status.blocked.length || status.failed.length)
        break
      }
      assert.ok(j < 149, 'unbounded transition loop')
      state = next
    }
  }
})

test('control | rendering keeps user input as text and exposes controls on every example', () => {
  for (const example of examples) {
    const state = current(createSession(example.id)).cluster
    const markup = renderToStaticMarkup(createElement(Topology, {
      state, selected: null, onSelect() {}, onAction() {}, onEdit() {}, canEdit: true,
    }))
    assert.match(markup, /node-a/)
    assert.match(markup, /node-b/)
    assert.match(markup, /发送请求/)
    assert.match(markup, /删除 Pod/)
    assert.match(markup, /EndpointSlice/)
  }
  const source = '# <script>demo()<\/script>\n' + baseYaml
  const markup = renderToStaticMarkup(createElement(Editor, {
    source, result: parse(source), dirty: true, rebuild: false,
    onChange() {}, onEdit() {}, onApply() {}, onRestore() {},
  }))
  assert.doesNotMatch(markup, /<script>/)
  assert.match(markup, /&lt;script&gt;/)
  assert.match(markup, /textarea/)
})
