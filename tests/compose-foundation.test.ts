import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {parse} from 'yaml'
import chapter1 from '../src/content/compose/1'
import chapter2 from '../src/content/compose/2'
import Foundation from '../src/sim/compose/foundation'
import {
  accessPlan, apiModes, emptyFiles, endpoint, environmentPlan, fileCycle, imagePlan,
  projectPlan, readiness, topology,
} from '../src/sim/compose/foundationModels'

const lessons = [...chapter1, ...chapter2]

test('Compose foundation has eight original lessons, valid YAML, independent goals and two complete quizzes per lesson', () => {
  assert.deepEqual(lessons.map(l => l.id), ['c1.1','c1.2','c1.3','c1.4','c2.1','c2.2','c2.3','c2.4'])
  const goals = new Set<string>()
  for (const lesson of lessons) {
    assert.equal(lesson.page, 0)
    assert.ok(lesson.title.length >= 6 && lesson.title.length <= 22, lesson.title)
    assert.ok(lesson.sections.length >= 3 && lesson.sections.length <= 6)
    assert.ok(lesson.sections.reduce((n,[,b]) => n + b.length,0) >= 400)
    assert.ok(lesson.trace.length >= 4 && lesson.trace.length <= 7)
    assert.ok(lesson.trace.every(([a,b]) => a.length >= 2 && a.length <= 14 && b.length >= 2 && b.length <= 22))
    assert.ok(lesson.quizzes.length >= 2)
    for (const [q,options,answer,reason] of lesson.quizzes) {
      assert.equal(new Set(options).size,3,q)
      assert.ok(options[answer] && reason,q)
    }
    assert.ok(lesson.refs.length && lesson.refs.every(([,url]) => new URL(url).hostname === 'docs.docker.com'))
    const spec = parse(lesson.example.code)
    assert.ok(Object.keys(spec.services).length,lesson.id)
    assert.ok(!('version' in spec),lesson.id)
    const render = () => renderToStaticMarkup(createElement(Foundation, {lesson}))
    const html = render()
    assert.equal(render(),html)
    assert.ok(html.includes('data-compose-scene="' + lesson.id + '"'), lesson.id)
    assert.match(html,/aria-live="polite"/)
    assert.match(html,/type="button"/)
    assert.match(html,/class="sd-tools"/)
    assert.doesNotMatch(html,/NaN|Infinity|undefined|\[object Object\]/)
    const goal = html.match(/class="sd-goal" data-done="false".*?<span>([^<]+)/)?.[1]
    assert.ok(goal,lesson.id)
    goals.add(goal)
  }
  assert.equal(goals.size,8)
})

test('Compose project precedence leaves resource types independent of the chosen name', () => {
  const flags = [false,true]
  for(const flag of flags) for(const env of flags) for(const file of flags) {
    const plan = projectPlan(flag,env,file)
    const project = flag ? 'trial' : env ? 'ci17' : file ? 'notes' : 'lab'
    assert.equal(plan.project,project)
    assert.equal(plan.network,project + '_default')
    assert.equal(plan.volume,project + '_entries')
  }
})

test('A non-latest tag can use cache or remote without ever evaluating COPY', () => {
  assert.equal(imagePlan('missing',true,false).origin,'cache')
  assert.equal(imagePlan('missing',false,false).origin,'registry')
  assert.equal(imagePlan('always',true,true).revision,2)
  for(const cached of [false,true]) {
    assert.equal(imagePlan('build',cached,false).origin,'badPath')
    assert.equal(imagePlan('build',cached,true).revision,3)
  }
})

test('DNS scope and target listener are independent of port publishing', () => {
  for (const published of [false,true]) {
    assert.equal(endpoint(true,true,80,published),'direct')
    assert.equal(endpoint(true,false,18080,published),'probeLoopback')
    assert.equal(endpoint(true,true,18080,published),'wrongListener')
    assert.equal(endpoint(false,true,80,published),'dnsMiss')
    assert.equal(endpoint(false,false,80,published),'noMapping')
    assert.equal(endpoint(false,false,18080,published), published ? 'mapped' : 'noMapping')
  }
})

test('Health checks end at first success or first failed retry window', () => {
  for(let ready=3;ready<=10;ready++) for(let interval=1;interval<=4;interval++) {
    const state = readiness(ready,interval,true)
    const tries = Math.ceil(ready/interval)
    assert.equal(state.probes.length,Math.min(tries,6))
    assert.equal(state.healthyAt,tries <= 6 ? tries*interval : null)
    assert.equal(state.clientAt,state.healthyAt)
    assert.equal(readiness(ready,interval,false).clientAt,0)
    assert.ok(state.probes.every(p => p.at <= 12))
  }
  assert.equal(readiness(6,1,true).clientAt,6)
  assert.equal(readiness(7,1,true).clientAt,null)
  assert.equal(readiness(7,3,true).delay,2)
})

test('Shell presence and the colon default are separate from the run override', () => {
  const demo = parse(chapter2[0].example.code).services.demo
  assert.equal(demo.environment.MODE,'${TINT:-gray}')
  assert.equal(demo.command[2],'echo $$MODE')
  assert.equal(environmentPlan(undefined,'teal',true).value,'teal')
  assert.equal(environmentPlan('','teal',true).value,'gray')
  assert.equal(environmentPlan('lime','teal',true).value,'lime')
  assert.equal(environmentPlan('lime','teal',false).value,'blue')
  assert.equal(environmentPlan('lime','teal',false,'gold').value,'gold')
  assert.equal(environmentPlan('lime','teal',true,'').value,'')
})

test('Exactly one per-service grant matrix supplies all required files without leaking trial', () => {
  const services = parse(chapter2[1].example.code).services
  assert.deepEqual(services.worker.configs,[{source:'theme',target:'/etc/theme.conf'}])
  assert.deepEqual(services.web.configs,['theme'])
  assert.deepEqual(services.worker.secrets,['trial'])
  assert.equal(services.web.secrets,undefined)
  for(let mask=0;mask<16;mask++) {
    const granted = [1,2,4,8].map(n => !!(mask & n))
    assert.equal(accessPlan(granted).valid,mask === 13)
  }
})

test('Container replacement, volume removal and a process restart retain different files', () => {
  const written = fileCycle(emptyFiles,'write')
  assert.equal(emptyFiles.batch,0)
  const restarted = fileCycle(written,'restart')
  assert.equal(restarted.layer,1)
  assert.equal(restarted.tmpfs,0)
  assert.equal(restarted.container,1)
  const replaced = fileCycle(restarted,'down')
  assert.equal(replaced.layer,0)
  assert.equal(replaced.volume,1)
  assert.equal(replaced.container,2)
  const removed = fileCycle(fileCycle(replaced,'write'),'downVolumes')
  assert.deepEqual(removed,{...emptyFiles, batch:2, container:3, bind:2, external:2})
})

test('Front and database share a direct path only when both join edge', () => {
  for (const api of apiModes) for(const dbOnEdge of [false,true]) {
    const net = topology(api,dbOnEdge,true)
    assert.equal(net.frontToApi,api !== 'private')
    assert.equal(net.frontToDb,dbOnEdge)
    assert.equal(net.apiToDb,dbOnEdge || api !== 'edge')
    const missing = topology(api,dbOnEdge,false)
    assert.ok(!missing.frontToApi && !missing.apiToDb && !missing.frontToDb)
  }
})
