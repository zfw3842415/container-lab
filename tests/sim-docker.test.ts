import assert from 'node:assert/strict'
import { test } from 'node:test'
import { createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import DockerScene from '../src/sim/docker'
import {
  allocate, archive, boot, bundleWrite, capacity, cleanup, countVisits, criList, logView, lookup,
  memory, newWorkspace, packet, period, poolStart, pull, readArgs, release, route,
  stopPlan, workspace, type Cleanup,
} from '../src/sim/docker/models'
import a from '../src/content/docker/1'
import b from '../src/content/docker/2'
import c from '../src/content/docker/3'
import d from '../src/content/docker/4'
import e from '../src/content/docker/5'
import f from '../src/content/docker/6'
import g from '../src/content/docker/7'

const lessons = [...a,...b,...c,...d,...e,...f,...g]

test('Docker lessons have distinct, deterministic, operable SSR scenes', () => {
  assert.equal(lessons.length, 32)
  const goals = new Set()
  for (const lesson of lessons) {
    const render = () => renderToStaticMarkup(createElement(DockerScene, {lesson}))
    const html = render()
    assert.equal(render(),html,lesson.id)
    assert.ok(html.includes('data-docker-scene="' + lesson.id + '"'),lesson.id)
    assert.ok(html.includes('aria-live="polite"'),lesson.id)
    assert.match(html,/class="sd-tools"/,lesson.id)
    assert.match(html,/class="sd-note"/,lesson.id)
    assert.match(html,/type="(?:button|range)"/,lesson.id)
    assert.doesNotMatch(html,/Infinity|NaN|undefined|\[object Object\]/,lesson.id)
    assert.ok(!html.includes(lesson.trace[0][2]),lesson.id)
    const goal = html.match(/class="sd-goal"[^>]*>.*?<span>([^<]+)/)?.[1]
    assert.ok(goal,lesson.id)
    goals.add(goal)
  }
  assert.equal(goals.size,32)
})

test('Docker chapter and page mapping, quizzes and trace lengths', () => {
  assert.deepEqual(lessons.map(l=>l.page), [1,5,8,20,26,38,45,53,59,63,67,75,78,82,90,93,100,104,105,117,122,128,137,144,149,159,164,169,177,182,186,189])
  for (const l of lessons) {
    assert.ok(l.sections.length >= 3 && l.sections.length <= 6,l.id)
    assert.ok(l.trace.length >= 4 && l.trace.length <= 7,l.id)
    assert.ok(l.trace.every(([node,state])=>node.length>=2 && node.length<=14 && state.length>=2 && state.length<=22),l.id)
    assert.ok(l.quizzes.length>=2,l.id)
    for(const [,answers,index,reason] of l.quizzes) {
      assert.equal(new Set(answers).size,3)
      assert.ok(answers[index] && reason)
    }
    assert.ok(l.refs.every(([,url])=>new URL(url).protocol==='https:'))
  }
})

test('Throughput is bounded by storage and request rate, CPU time by period and parallelism', () => {
  assert.equal(capacity(5,50).queued,20)
  assert.equal(capacity(3,120).queued,0)
  assert.equal(capacity(2,120).completed,60)
  assert.equal(memory(128,160).short,32)
  assert.equal(memory(160,64).short,32)
  assert.equal(memory(128,128).short,0)
  assert.equal(period(80,2).running,40)
  for(const workers of [1,2,4]) for(let quota=10;quota<=200;quota+=10){
    const p=period(quota,workers)
    assert.equal(p.running+p.stalled,100)
    assert.equal(p.idle+p.used,quota)
    assert.equal(p.used,Math.min(quota,workers*100))
  }
})

test('EOF and argument serialization are independent',()=>{
  assert.deepEqual(readArgs(true,false).parsed,[])
  assert.deepEqual(readArgs(true,true).parsed,['printf','[%s]','A B',''])
  assert.equal(readArgs(true,true).output,'[A B][]')
  assert.equal(readArgs(false,true).output,'[A][B]')
})

test('Layer changes, volumes, archive scope and mount writes',()=>{
  assert.equal(lookup('empty'),'green')
  assert.equal(lookup('copy'),'red')
  assert.equal(lookup('whiteout'),'缺失')
  const used = workspace(newWorkspace,'write')
  assert.ok(used.layer)
  assert.equal(workspace(used,'layer').layer,false)
  const saved = workspace(workspace(used,'volume'),'write')
  assert.equal(workspace(saved,'volume').volume,true)
  const blocked = workspace(workspace(saved,'bind'),'write')
  assert.equal(blocked.blocked,true)
  assert.equal(blocked.volume,true)
  assert.equal(newWorkspace.volume,false)
  assert.deepEqual([0,1,2].map(archive).map(x=>[x.change,x.config]),[[true,false],[false,true],[true,true]])
  assert.equal(bundleWrite(true,false,1),'只读根拒绝')
  assert.equal(bundleWrite(true,true,8),'写入 tmpfs')
  assert.equal(bundleWrite(false,true,9),'空间不足')
})

test('Lifecycle rules guard timeout, log selection and reverse-order cleanup',()=>{
  assert.deepEqual(logView(0,2),[1,3])
  assert.deepEqual(logView(1,3),[0,3])
  assert.deepEqual(logView(2,3),[1])
  assert.equal(stopPlan(2,4,true).graceful,false)
  assert.equal(stopPlan(3,4,true).graceful,true)
  assert.equal(stopPlan(6,1,false).graceful,false)
  let state: Cleanup = cleanup({step:0},3)
  assert.deepEqual(state,{step:0,blocked:3})
  for (let i=0;i<4;i++)state=cleanup(state,i)
  assert.deepEqual(state,{step:4})
  assert.equal(cleanup(state,3),state)
})

test('Route, address pool, stale lease and encapsulation boundaries',()=>{
  assert.equal(route(10,29,false).hop,null)
  assert.equal(route(10,29,true).hop,1)
  assert.equal(route(10,28,false).hop,10)
  const p = allocate(release(poolStart,2,'L1'))
  assert.equal(p.owners[2],'L3')
  assert.equal(poolStart.owners[2],'L1')
  assert.deepEqual(release(p,2,'L1').owners,p.owners)
  assert.deepEqual(release(p,1,'网关').owners,p.owners)
  const full=allocate(allocate(allocate(p)))
  assert.equal(full.owners.includes(''),false)
  assert.deepEqual(allocate(full).owners,full.owners)
  for(const [mode,expected] of [1450,1430,1500].entries()) {
    assert.equal(packet(1500,expected,mode).remaining,0)
    assert.equal(packet(1500,expected+1,mode).remaining,-1)
  }
})

test('Redis interleavings, OCI state and containerd content reuse',()=>{
  assert.deepEqual(countVisits(0,2).responses,[41,41])
  assert.deepEqual(countVisits(1,2).responses,[42,42])
  assert.deepEqual(countVisits(2,2).responses,[41,42])
  assert.equal(boot(89,500).status,'creating')
  assert.equal(boot(90,500).status,'created')
  assert.equal(boot(532,500).status,'running')
  assert.equal(boot(939,500).available,false)
  assert.equal(boot(940,500).available,true)
  assert.equal(pull(1,2).download,2)
  assert.equal(pull(2,2).download,0)
  assert.equal(pull(2,2).snapshotBytes,48)
  assert.equal(pull(2,2).total,58)
  assert.equal(pull(2,2,true).total,48)
  assert.equal(criList(true,true),"StreamContainers")
  assert.equal(criList(true,false),"ListContainers")
  assert.equal(criList(false,false),"无法注册")
})
