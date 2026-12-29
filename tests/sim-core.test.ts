import { strict as assert } from 'node:assert'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { parse, parseAllDocuments } from 'yaml'
import ch1 from '../src/content/kube/1'
import ch2 from '../src/content/kube/2'
import ch3 from '../src/content/kube/3'
import ch4 from '../src/content/kube/4'
import ch5 from '../src/content/kube/5'
import Scene, { coreScenes } from '../src/sim/core'
import {
  pack, quotaTime, effectiveCpu, gracePlan, probes, initialReconcile, reconcile, limits, beginRoll, rollAction,
  policies, identities, updateBook, newBook, replicate, coverage, cron, merge, reportCode,
  processQueue, seedQueue, authorize, consensus,
} from '../src/sim/core/models'

test('core | 28 lesson ids render 28 deterministic and independently controllable scenes', () => {
  const lessons = [...ch1,...ch2,...ch3,...ch4,...ch5]
  assert.deepEqual(Object.keys(coreScenes), lessons.map(l => l.id))
  assert.equal(new Set(Object.values(coreScenes)).size, 28)
  const results = new Set<string>()
  for (const lesson of lessons) {
    const render = () => renderToStaticMarkup(createElement(Scene, {lesson}))
    const markup = render()
    assert.equal(markup, render(), lesson.id)
    assert.match(markup, /class="sc-lab" aria-label="[^"]+"/, lesson.id)
    assert.match(markup, /class="sc-controls"/, lesson.id)
    assert.match(markup, /class="sc-why"/, lesson.id)
    assert.match(markup, /aria-live="polite"/, lesson.id)
    assert.match(markup, /type="(?:button|range)"/, lesson.id)
    assert.doesNotMatch(markup, /Infinity|NaN|undefined|\[object Object\]/, lesson.id)
    assert.ok(!markup.includes(lesson.trace[0][2]), 'must not duplicate the trace')
    results.add(markup)
  }
  assert.equal(results.size,28)
})

test('core | opening a lab shows the actual starting state before any interaction', () => {
  const initial = (id:string) => renderToStaticMarkup(createElement(coreScenes[id]))
  const transfer = initial('k1.2')
  assert.match(transfer, /aria-pressed="true">空仓库/)
  assert.match(transfer, /100 MB · 10 秒/)
  for (const size of [4,36,60]) assert.ok(transfer.includes('传输 '+size+' MB'))
  const queue = initial('k5.13')
  assert.match(queue, /尚无通知/)
  assert.doesNotMatch(queue, /已同步|已清空/)
  assert.match(queue, /disabled="">协调一次/)
  assert.match(initial('k5.14'), /west · 未获授权/)
  const quorum = initial('k5.15')
  assert.match(quorum, /投票者在线 1 名，离线 2 名/)
  assert.match(quorum, /票数不足/)
})

test('core | placement cannot combine two hosts, CPU consumption is bounded within one period', () => {
  assert.deepEqual(pack(4,1), { free:[3,2], placed:0, missing:1 })
  assert.deepEqual(pack(2,2), { free:[1,0], placed:2, missing:0 })
  assert.deepEqual(quotaTime(50,2), { run:25, idle:75, used:50, cores:.5 })
  for (const t of [1,2,4]) for (let b = 10; b <= 200; b += 10) {
    const q = quotaTime(b,t)
    assert.equal(q.run+q.idle,100)
    assert.ok(q.used<=b && q.used<=t*100)
  }
})

test('core | shutdown shares one clock; availability and liveness failures differ', () => {
  assert.deepEqual(gracePlan(20,8,15),{remaining:12,need:23,over:3})
  assert.equal(gracePlan(23,8,15).over,0)
  assert.equal(gracePlan(10,15,15).remaining,0)
  assert.equal(probes(2,3,true).restart,false)
  assert.equal(probes(3,3,false).remove,true)
  assert.equal(probes(3,3,true).restart,true)
  assert.deepEqual(probes(2,3,false,true),{hit:false,restart:false,remove:false,until:1})
  assert.deepEqual(probes(3,3,false,true),{hit:true,restart:true,remove:false,until:0})
})

test('core | 1.38 sidecar order changes init demand; explicit Pod request replaces the aggregation before overhead', () => {
  assert.deepEqual(effectiveCpu(600,1000,250,true),{startup:1250,running:850,aggregate:1250,effective:1250})
  assert.equal(effectiveCpu(600,1000,250,false).effective,1000)
  assert.equal(effectiveCpu(600,50,250,true).effective,850)
  assert.equal(effectiveCpu(600,1000,250,true,1500,30).effective,1530)
  assert.equal(effectiveCpu(600,1000,250,false,undefined,30).effective,1030)
})

test('core | kubeadm config and kind explicitly target the same server release', () => {
  const config = (code: string) => parse(code.split("<<'YAML'\n")[1].split('\nYAML')[0])
  const init = config(ch4[0].example.code)
  assert.equal(init.apiVersion, 'kubeadm.k8s.io/v1beta4')
  assert.equal(init.kind, 'ClusterConfiguration')
  assert.equal(init.kubernetesVersion, 'v1.38.0')
  assert.equal(init.imageRepository, 'registry.k8s.io')
  const kind = ch4[1].example.code
  assert.equal(config(kind).apiVersion, 'kind.x-k8s.io/v1alpha4')
  assert.deepEqual(config(kind).nodes.map((n:{role:string}) => n.role), ['control-plane','worker'])
  assert.ok(kind.includes('kind build node-image --type release --image kbook-node:v1.38.0 v1.38.0'))
  assert.ok(kind.includes('kind create cluster --name kbook --image kbook-node:v1.38.0'))
  assert.ok(kind.includes('kubectl version'))
})

test('core | all runnable workload manifests parse with stable APIs and scoped access', () => {
  const versions:Record<string,string> = {
    Service:'v1', Pod:'v1', ServiceAccount:'v1', Deployment:'apps/v1', StatefulSet:'apps/v1',
    DaemonSet:'apps/v1', Job:'batch/v1', CustomResourceDefinition:'apiextensions.k8s.io/v1',
    Role:'rbac.authorization.k8s.io/v1', RoleBinding:'rbac.authorization.k8s.io/v1',
  }
  const all = [...ch1,...ch2,...ch3,...ch4,...ch5]
  const manifests = all.filter(l=>l.example.lang==='yaml').flatMap(l => {
    const docs = parseAllDocuments(l.example.code)
    for (const doc of docs) assert.deepEqual(doc.errors, [], l.id)
    if (l.id === 'k1.3') {
      const compose = docs[0].toJS()
      assert.equal(compose.version,undefined)
      assert.equal(compose.services.reader.depends_on.cache.condition,'service_healthy')
      return []
    }
    return docs.map(doc=>doc.toJS())
  })
  for (const m of manifests) {
    assert.ok(m.kind in versions)
    assert.equal(m.apiVersion,versions[m.kind],m.kind)
    const pod = m.kind==='Pod' ? m.spec : m.spec?.template?.spec
    if (pod) assert.equal(pod.automountServiceAccountToken,false,m.metadata.name)
  }
  const get = (name:string) => manifests.find(m=>m.metadata.name===name)
  assert.equal(get('preview').spec.resources.requests.cpu,'100m')
  assert.equal(get('badge').spec.containers[0].readinessProbe.timeoutSeconds,2)
  assert.deepEqual(get('ledger').spec.persistentVolumeClaimRetentionPolicy,{whenScaled:'Retain',whenDeleted:'Retain'})
  assert.equal(get('shards').spec.completionMode,'Indexed')
  assert.equal(get('shards').spec.backoffLimitPerIndex,2)
  assert.equal(get('shards').spec.podReplacementPolicy,'Failed')
  assert.equal(get('shards').spec.template.spec.restartPolicy,'Never')
  assert.deepEqual(get('theme-reader').rules,[{apiGroups:[''],resources:['configmaps'],resourceNames:['theme'],verbs:['get']}])
  assert.deepEqual(get('palette-theme').subjects,[{kind:'ServiceAccount',name:'palette',namespace:'default'}])
})

test('core | control loop waits for observations and heals a lost pod', () => {
  const a = reconcile(initialReconcile,'work')
  assert.equal(a.active,3)
  assert.equal(a.observed,2)
  assert.equal(reconcile(a,'work'),a)
  const b = reconcile(reconcile(reconcile(a,'sync'),'work'),'sync')
  assert.equal(b.active,b.target)
  const c = reconcile(b,'lose')
  assert.equal(c.observed-c.active,1)
  assert.deepEqual(reconcile(reconcile(reconcile(c,'sync'),'work'),'sync'),b)
})

test('core | all 24 publication settings reach a fixed point without violating availability or surge', () => {
  assert.deepEqual(limits(3,0), {max:4,min:3,surge:1,down:0})
  assert.deepEqual(limits(5,0), {max:7,min:4,surge:2,down:1})
  for (let n = 1; n <= 8; n++) for (const p of policies.keys()) {
    const b = limits(n,p)
    let s = beginRoll(n)
    for (let turn=0;turn<64;turn++) {
      const next = rollAction(s,n,p,false)
      if (s===next.state) break
      s = next.state
    }
    assert.equal(s.ready,0)
    assert.ok(s.next>0)
    assert.equal(rollAction(s,n,p,false).state,s)
    for (let turn=0;turn<64;turn++) {
      assert.ok(s.old+s.next<=b.max && s.old+s.ready>=b.min)
      assert.ok(s.old>=0 && s.next>=s.ready && s.ready>=0)
      const next = rollAction(s,n,p,true)
      if(next.done) break
      s = next.state
    }
    assert.deepEqual(s,{old:0,next:n,ready:n})
    assert.equal(rollAction(s,n,p,true).done,true)
  }
})

test('core | ordered membership, volume identity, recovery lag and eligible node coverage', () => {
  assert.deepEqual(identities(true,0), ['unready','hold','hold'])
  assert.deepEqual(identities(false,0), ['unready','ready','ready'])
  const s = updateBook(newBook(),1,false,false)
  assert.deepEqual(updateBook(s,1,true,false),{data:[12,0],revision:[1,2]})
  assert.deepEqual(updateBook(s,1,true,true),{data:[12,29],revision:[1,2]})
  assert.equal(replicate(3,6,12).lag,0)
  assert.equal(replicate(3,3,12).caughtAt,Infinity)
  assert.equal(replicate(3,2,12).lag,48)
  assert.equal(coverage(false,200).ready,1)
  assert.equal(coverage(true,200).desired,3)
  assert.equal(coverage(true,150).ready,3)
})

test('core | two cron runs, ideal work per shard, and a partial last wave', () => {
  assert.equal(cron(2,4,1).skipped,true)
  assert.equal(cron(2,4,2).first,4)
  assert.equal(cron(2,4,0).peak,4)
  assert.equal(cron(2,6,1).skipped,false)
  assert.equal(cron(4,3,0).peak,6)
  for (let workers=1;workers<=4;workers++) for (let period=1;period<=12;period++) {
    const model = cron(workers,period,0)
    const starts = Array.from({length:6},(_,i)=>Math.floor(i/workers)*2)
    const both = starts.concat(starts.map(x=>x+period))
    const real = Math.max(...both.map(t=>both.filter(x=>x<=t && t<x+2).length))
    assert.equal(model.peak,real)
  }
})

test('core | API ownership, version routing, validation and deduplicated work', () => {
  assert.equal(merge(1,0,true).conflict,true)
  assert.equal(merge(1,0,true).final,'teal')
  assert.equal(merge(1,0,false).shared,true)
  assert.equal(merge(0,0,true).final,'plum')
  assert.equal(reportCode(1,20),404)
  assert.equal(reportCode(0,9),422)
  assert.equal(reportCode(0,1),201)
  assert.equal(reportCode(0,8),201)
  const q = processQueue(processQueue(processQueue(seedQueue,'update'),'update'),'update')
  assert.equal(q.notifications,3)
  assert.equal(q.queued,true)
  const r = processQueue(q,'fail')
  assert.equal(r.failures,1)
  const s = processQueue(r,'process')
  assert.equal(s.queued,false)
  assert.equal(s.failures,0)
  assert.equal(s.actual,5)
})

test('core | narrow RBAC bindings and strict quorum', () => {
  assert.equal(authorize(false,true,0).allowed,false)
  assert.equal(authorize(false,false,0).allowed,true)
  assert.equal(authorize(true,true,0).allowed,true)
  assert.equal(authorize(true,false,1).allowed,false)
  assert.equal(authorize(true,false,2).allowed,false)
  assert.equal(authorize(true,false,3).allowed,false)
  assert.equal(consensus(3,1).majority,true)
  assert.equal(consensus(4,2).majority,false)
  assert.equal(consensus(5,2).majority,true)
})
