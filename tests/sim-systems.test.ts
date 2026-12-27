import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {parseAllDocuments} from 'yaml'
import k6 from '../src/content/kube/6'
import k7 from '../src/content/kube/7'
import k8 from '../src/content/kube/8'
import k9 from '../src/content/kube/9'
import k10 from '../src/content/kube/10'
import k11 from '../src/content/kube/11'
import k12 from '../src/content/kube/12'
import kx from '../src/content/kube/x'
import Systems, {systemsScenes} from '../src/sim/systems'
import {
  assumption, bindVolume, cpuPeak, csiStatus, devicePool, encap, endpointPool, externalPaths, imagePlan,
  ingress, ipPool, localVolume, logBuffer, nextHop, ownership, policy, preemption, rank, reconcile,
  repeatCreate, restart, rollout, routes, runtimeFit, sampleRate, scale, writers,
} from '../src/sim/systems/models'

const lessons = [...k6,...k7,...k8,...k9,...k10,...k11,...k12,...kx]

test('systems: one distinct, interactive, server-renderable scene for each section',()=>{
  assert.equal(lessons.length,29)
  assert.deepEqual(Object.keys(systemsScenes),lessons.map(l=>l.id))
  assert.equal(new Set(Object.values(systemsScenes)).size,29)
  for(const lesson of lessons) {
    const html = renderToStaticMarkup(createElement(Systems,{lesson}))
    assert.ok(html.includes('data-scene="'+lesson.id+'"'),lesson.id)
    assert.match(html,/ss-stage/)
    assert.match(html,/ss-task/)
    assert.match(html,/aria-live="polite"/)
    assert.match(html,/<input|<button/)
    assert.doesNotMatch(html,/undefined|NaN|Infinity/)
    assert.doesNotMatch(html,/<button(?![^>]*type="button")/)
    if(lesson.example.lang==='yaml') {
      for(const doc of parseAllDocuments(lesson.example.code)) assert.deepEqual(doc.errors,[])
    }
    if(lesson.example.lang==='json') JSON.parse(lesson.example.code)
  }
})

test('systems: static claim matches an entire compatible disk and local binding can wait for the Pod',()=>{
  assert.equal(bindVolume(6,false),0)
  assert.equal(bindVolume(7,false),1)
  assert.equal(bindVolume(6,true),1)
  assert.equal(bindVolume(12,true),1)
  assert.equal(bindVolume(13,false),-1)
  assert.deepEqual(localVolume(3,false),{selected:-1,bound:0})
  assert.deepEqual(localVolume(3,true),{selected:1,bound:1})
  assert.deepEqual(localVolume(5,true),{selected:-1,bound:-1})
})

test('systems: network mounts skip attachment, CSI retry preserves volume identity',()=>{
  assert.deepEqual(csiStatus(false,1),{attached:false,accessible:false,published:false})
  assert.equal(csiStatus(true,1).published,true)
  assert.equal(csiStatus(true,2).published,false)
  assert.equal(csiStatus(false,2).attached,true)
  assert.equal(repeatCreate(8,3).reused,3)
  assert.equal(repeatCreate(9,4).errors,4)
  assert.equal(repeatCreate(9,4).count,1)
})

test('systems: direct vs gateway neighbors, IP leases and exact VXLAN MTU boundary',()=>{
  assert.equal(nextHop(0,false).arp,false)
  assert.equal(nextHop(1,true).neighbor,'10.8.1.9')
  assert.equal(nextHop(2,false).ip,'10.8.2.9')
  assert.equal(nextHop(2,false).neighbor,'10.8.1.1')
  for(const v6 of [true,false]) {
    const boundary = v6?1430:1450
    assert.equal(encap(boundary,v6).total,1500)
    assert.equal(encap(boundary+1,v6).spare,-1)
  }
  assert.deepEqual(ipPool(8,3),{ready:5,containers:15,waiting:3})
  assert.equal(routes(0,true,true).forward,false)
  assert.equal(routes(1,true,true).roundTrip,true)
  assert.equal(routes(2,true,false).roundTrip,false)
})

test('systems: NetworkPolicy source intersections, same-namespace OR and independent egress',()=>{
  for(const i of [0,1,2,3]) {
    assert.equal(policy(i,false,true).allowed,i===0)
    assert.equal(policy(i,true,true).allowed,i!==3)
    assert.equal(policy(i,true,false).allowed,false)
  }
})

test('systems: separate readiness, label selection, traffic locality and HTTP path boundaries',()=>{
  assert.equal(endpointPool(0,true,1).next,1)
  assert.equal(endpointPool(0,true,2).next,0)
  assert.equal(endpointPool(1,false,0).count,0)
  assert.equal(endpointPool(2,true,0).next,-1)
  assert.equal(externalPaths(true,1).toA,-1)
  assert.equal(externalPaths(false,1).toA,1)
  assert.equal(externalPaths(true,2).count,2)
  assert.equal(externalPaths(false,2,false).count,0)
  assert.equal(ingress('/api',false,false,true),'unmatched')
  assert.equal(ingress('/api/7',false,true,true),'api')
  assert.equal(ingress('/api?key=x',true,true),'api')
  assert.equal(ingress('/api/7',true,true),'home')
  assert.equal(ingress('/api/7',false,true),'api')
  assert.equal(ingress('/api-old',false,true),'home')
  assert.equal(ingress('/api',false,false),'default')
  assert.equal(ingress('api',false,true),'invalid')
})

test('systems: peak requests, assumed placements, scoring ties and preemption feasibility',()=>{
  assert.equal(cpuPeak(900,500).effective,900)
  assert.equal(cpuPeak(900,200,true).effective,1100)
  assert.equal(cpuPeak(300,200,true).effective,600)
  assert.equal(cpuPeak(500,600).free,0)
  assert.deepEqual(assumption(2,0),{observed:2,available:1,fits:false})
  assert.equal(assumption(2,1).fits,false)
  assert.equal(assumption(2,2).fits,true)
  assert.deepEqual(rank(2,true).totals,[-1,180,200])
  assert.deepEqual(rank(3,true).winners,[false,true,true])
  assert.deepEqual(rank(4,true).winners,[false,true,false])
  assert.deepEqual(rank(4,false).winners,[true,false,false])
  assert.equal(preemption(3,true).evict,true)
  assert.equal(preemption(4,true).evict,false)
  assert.equal(preemption(2,false).passes,false)
  assert.equal(preemption(1,true).evict,false)
})

test('systems: health and actual device allocation, restart policies and image availability',()=>{
  const healthy=[true,true,false,true]
  assert.deepEqual(devicePool(healthy,2),{allocatable:3,free:[1,3],assigned:[1,3]})
  assert.deepEqual(devicePool(healthy,3).assigned,[])
  assert.equal(restart(0,1).phase,'Succeeded')
  assert.equal(restart(1,1).recreate,true)
  assert.equal(restart(1,2).phase,'Failed')
  assert.equal(restart(2,0).recreate,false)
  assert.equal(imagePlan(false,false,true).result,'ErrImageNeverPull')
  assert.equal(imagePlan(true,false,true).run,true)
  assert.equal(imagePlan(false,true,false).pull,true)
  assert.deepEqual(runtimeFit(1,768),{cost:224,count:3,left:96})
})

test('systems: counter resets, HPA rounding, upper and lower bounds, log retention',()=>{
  for(let n=1;n<=6;n++) assert.equal(sampleRate(n,true).delta,sampleRate(n,false).delta)
  assert.equal(sampleRate(2,true).drops,0)
  assert.equal(sampleRate(4,true).drops,1)
  assert.deepEqual(scale(210,50),{mean:70,raw:5,desired:5})
  assert.equal(scale(401,50).raw,9)
  assert.equal(scale(401,50).desired,8)
  assert.equal(scale(20,50).desired,2)
  assert.equal(scale(160,50,10).desired,3)
  assert.equal(scale(160,50,5).desired,4)
  assert.equal(scale(165,50,10).desired,3)
  assert.equal(scale(166,50,10).desired,4)
  assert.equal(logBuffer(5,60).lost,0)
  assert.equal(logBuffer(5,70).lost,50)
})

test('systems: convergence, competing writers, review path coverage and changing endpoint counts',()=>{
  for(let goal=1;goal<=6;goal++) for(let live=0;live<=6;live++) {
    let actual=live
    for(let round=0;round<7;round++) actual=reconcile(goal,actual)
    assert.equal(actual,goal)
  }
  assert.deepEqual(writers(2,4).history,[2,4,2,4,2,4,2])
  assert.equal(writers(1,4).conflict,false)
  assert.equal(ownership(false,[true,true,false,true]).eligible,true)
  assert.equal(ownership(true,[true,true,false,true]).eligible,false)
  assert.equal(ownership(true,[false,true,true,true]).eligible,false)
  for(let n=0;n<=4;n++) {
    assert.equal(rollout(n,0).filter(p=>p.active).length,4)
    assert.equal(rollout(n,1).filter(p=>p.active).length,4-n)
    assert.equal(rollout(n,2).filter(p=>p.active).length,n)
  }
})
