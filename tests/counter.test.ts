import { strict as assert } from 'node:assert'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { parse, parseAllDocuments } from 'yaml'

function source(name: string) {
  return readFileSync(new URL('../examples/counter/' + name, import.meta.url), 'utf8')
}

const compose = parse(source('compose.yaml'))
const docs = parseAllDocuments(source('k8s.yaml')).map(doc => {
  assert.deepEqual(doc.errors, [])
  return doc.toJS()
})

function resource(kind: string, name: string) {
  const matches = docs.filter(doc => doc.kind === kind && doc.metadata.name === name)
  assert.equal(matches.length, 1, [kind, name].join('/'))
  return matches[0]
}

test('counter image runs a single non-root worker and keeps the API consistent with the guide', () => {
  const dockerfile = source('Dockerfile')
  assert.match(dockerfile, /^FROM python:3\.12-slim$/m)
  assert.match(dockerfile, /^USER 10001:10001$/m)
  assert.match(dockerfile, /^EXPOSE 8080$/m)
  assert.match(dockerfile, /"gunicorn".*"0\.0\.0\.0:8080".*"--workers", "1".*"app:app"/)
  const deps = source('requirements.txt')
  for (const name of ['Flask', 'gunicorn', 'redis']) {
    assert.match(deps, new RegExp('^' + name + '==\\d+\\.\\d+\\.\\d+$', 'mi'))
  }
  const app = source('app.py')
  const guide = source('README.md')
  for (const route of ['/', '/healthz', '/readyz']) {
    assert.ok(app.includes('@app.route("' + route + '")'))
    assert.ok(guide.includes('GET ' + route + '`'))
  }
  for (const value of ['COUNTER_MODE', 'REDIS_HOST', 'REDIS_PORT', 'counter:visits', 'redis_unavailable']) {
    assert.ok(app.includes(value) && guide.includes(value), value)
  }
  assert.match(app, /store\.incr\(KEY\)/)
  assert.match(app, /retry=Retry\(NoBackoff\(\), 0\)/)
  assert.ok(guide.includes('kind load docker-image counter-lab:1.0 redis:7-alpine --name counter-lab'))
  assert.ok(guide.includes('Docker Engine 29.10.2') && guide.includes('Compose v5.8.1'))
  const image = 'counter-lab-node:v1.38.0'
  assert.ok(guide.includes('kind build node-image --type release --image ' + image + ' v1.38.0'))
  assert.ok(guide.includes('kind create cluster --name counter-lab --image ' + image))
  assert.ok(guide.includes('kubectl version') && guide.includes('endpointslices.discovery.k8s.io'))
  assert.equal(compose.version, undefined)
})

test('Compose publishes only the application on loopback and checks readiness without incrementing', () => {
  const { counter, redis } = compose.services
  assert.deepEqual(Object.keys(compose.services).sort(), ['counter', 'redis'])
  assert.deepEqual(counter.ports, ['127.0.0.1:8080:8080'])
  assert.equal(redis.ports, undefined)
  assert.equal(compose.networks.data.internal, true)
  assert.deepEqual(redis.networks, ['data'])
  assert.deepEqual(counter.networks, ['default', 'data'])
  assert.deepEqual(counter.environment, {
    COUNTER_MODE: '$' + '{COUNTER_MODE:-redis}', REDIS_HOST: 'redis', REDIS_PORT: '6379',
  })
  assert.match(counter.healthcheck.test.join(' '), /127\.0\.0\.1:8080\/readyz/)
  assert.match(redis.healthcheck.test.join(' '), /redis-cli ping/)
  for (const svc of [counter, redis]) {
    assert.equal(svc.read_only, true)
    assert.deepEqual(svc.cap_drop, ['ALL'])
    assert.ok(svc.security_opt.includes('no-new-privileges:true'))
    assert.ok(!svc.privileged && !svc.volumes && !svc.network_mode)
  }
})

test('counter-lab has only internal Services, matching named targets and restricted workloads', () => {
  assert.equal(docs.length, 6)
  const namespace = resource('Namespace', 'counter-lab')
  assert.equal(namespace.metadata.labels['pod-security.kubernetes.io/enforce'], 'restricted')
  assert.equal(namespace.metadata.labels['pod-security.kubernetes.io/enforce-version'], 'v1.38')
  assert.equal(namespace.apiVersion, 'v1')
  assert.equal(resource('NetworkPolicy','redis-from-counter').apiVersion, 'networking.k8s.io/v1')
  for (const doc of docs) {
    if (doc !== namespace) assert.equal(doc.metadata.namespace, 'counter-lab')
  }
  for (const [name, port, count] of [['counter', 8080, 2], ['redis', 6379, 1]] as const) {
    assert.equal(resource('Service', name).apiVersion, 'v1')
    assert.equal(resource('Deployment', name).apiVersion, 'apps/v1')
    const service = resource('Service', name).spec
    const workload = resource('Deployment', name).spec
    const pod = workload.template.spec
    assert.equal(service.type, 'ClusterIP')
    assert.equal(service.externalIPs, undefined)
    assert.deepEqual(service.selector, { app: name })
    assert.deepEqual(workload.selector.matchLabels, service.selector)
    assert.deepEqual(workload.template.metadata.labels, service.selector)
    assert.equal(workload.replicas, count)
    assert.equal(pod.containers.length, 1)
    const c = pod.containers[0]
    assert.equal(c.image, compose.services[name].image)
    assert.equal(c.imagePullPolicy, 'IfNotPresent')
    assert.equal(service.ports.length, 1)
    assert.equal(service.ports[0].port, port)
    assert.deepEqual(c.ports, [{ name: service.ports[0].targetPort, containerPort: port }])
    assert.equal(pod.automountServiceAccountToken, false)
    assert.equal(pod.enableServiceLinks, false)
    assert.ok(!pod.hostNetwork && !pod.hostPID && !pod.hostIPC)
    assert.equal(pod.securityContext.runAsNonRoot, true)
    assert.ok(pod.securityContext.runAsUser > 0)
    assert.equal(pod.securityContext.seccompProfile.type, 'RuntimeDefault')
    assert.equal(c.securityContext.allowPrivilegeEscalation, false)
    assert.equal(c.securityContext.readOnlyRootFilesystem, true)
    assert.deepEqual(c.securityContext.capabilities, { drop: ['ALL'] })
    assert.equal(pod.volumes.length, 1)
    assert.ok(pod.volumes[0].emptyDir.sizeLimit)
    assert.deepEqual(c.volumeMounts, [{ name: pod.volumes[0].name, mountPath: name === 'redis' ? '/data' : '/tmp' }])
  }
})

test('two instances use the same temporary Redis and separate health from readiness', () => {
  const app = resource('Deployment', 'counter').spec.template.spec.containers[0]
  const redis = resource('Deployment', 'redis').spec
  const backend = redis.template.spec.containers[0]
  assert.deepEqual(Object.fromEntries(app.env.map(({ name, value }: { name: string; value: string }) => [name, value])), {
    COUNTER_MODE: 'redis', REDIS_HOST: 'redis', REDIS_PORT: '6379',
  })
  assert.deepEqual(app.readinessProbe.httpGet, { path: '/readyz', port: 'http' })
  assert.deepEqual(app.livenessProbe.httpGet, { path: '/healthz', port: 'http' })
  assert.match(backend.readinessProbe.exec.command.join(' '), /redis-cli ping/)
  assert.equal(redis.strategy.type, 'Recreate')
  assert.deepEqual(backend.args, ['redis-server', '--save', '', '--appendonly', 'no'])
  assert.deepEqual(backend.args, compose.services.redis.command)
  assert.match(compose.services.redis.tmpfs[0], /^\/data:/)
  const policy = resource('NetworkPolicy', 'redis-from-counter').spec
  assert.deepEqual(policy.podSelector.matchLabels, { app: 'redis' })
  assert.deepEqual(policy.policyTypes, ['Ingress'])
  assert.deepEqual(policy.ingress, [{
    from: [{ podSelector: { matchLabels: { app: 'counter' } } }],
    ports: [{ protocol: 'TCP', port: 6379 }],
  }])
})
