import assert from 'node:assert/strict'
import {test} from 'node:test'
import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {parseAllDocuments} from 'yaml'
import chapter3 from '../src/content/compose/3'
import chapter4 from '../src/content/compose/4'
import AdvancedCompose,{advancedScenes} from '../src/sim/compose/advanced'
import {
  activeServices, cases, diagnose, evidence, firstRecorder, importedModel, mergedPortList,
  migration, remedies, replicas, updateRecorder, watchChange,
} from '../src/sim/compose/advancedModels'

const lessons=[...chapter3,...chapter4]

test('advanced Compose lessons have 8 independent, server-renderable controls and valid examples',()=>{
  assert.equal(lessons.length,8)
  const goals=new Set<string>()
  assert.deepEqual(Object.keys(advancedScenes),lessons.map(l=>l.id))
  assert.equal(new Set(Object.values(advancedScenes)).size,8)
  for(const lesson of lessons) {
    assert.equal(lesson.page,0)
    assert.ok(lesson.title.length>=6&&lesson.title.length<=22)
    assert.ok(lesson.sections.length>=3&&lesson.sections.length<=6)
    assert.ok(lesson.sections.reduce((n,[,body])=>n+body.length,0)>=400,lesson.id)
    assert.ok(lesson.trace.length>=4&&lesson.trace.length<=7&&lesson.quizzes.length>=2)
    for(const [q,choices,correct,why] of lesson.quizzes) {
      assert.equal(new Set(choices).size,3,q)
      assert.ok(choices[correct]&&why.length>5,q)
    }
    assert.ok(lesson.refs.length>0&&lesson.refs.every(([,url])=>new URL(url).protocol==='https:'))
    for(const [node,state] of lesson.trace) {
      assert.ok(node.length>=2&&node.length<=14)
      assert.ok(state.length>=2&&state.length<=22)
    }
    for(const doc of parseAllDocuments(lesson.example.code)) assert.deepEqual(doc.errors,[])
    const html=renderToStaticMarkup(createElement(AdvancedCompose,{lesson}))
    assert.ok(html.includes('data-compose-scene="'+lesson.id+'"'))
    assert.match(html,/<output[^>]+aria-live="polite"/)
    assert.match(html,/<button/)
    const goal=html.match(/class="sd-goal" data-done="false".*?<span>([^<]+)/)?.[1]
    assert.ok(goal,lesson.id)
    goals.add(goal)
    assert.doesNotMatch(html,/<button(?![^>]*type="button")/)
    assert.doesNotMatch(html,/undefined|NaN|Infinity|\[object Object\]/)
  }
  assert.equal(goals.size,8)
})

test('port merge uses published port as one component of the unique key',()=>{
  assert.deepEqual(mergedPortList(0,8080),[8080])
  assert.deepEqual(mergedPortList(0,9090),[8080,9090])
  assert.deepEqual(mergedPortList(1,9090),[])
  assert.deepEqual(mergedPortList(2,9090),[9090])
})

test('targeted profile execution skips sibling tools, optional dependency and the removed container',()=>{
  assert.equal(activeServices(0,false).kept,1)
  assert.equal(activeServices(1,false).kept,3)
  assert.equal(activeServices(2,false).console,false)
  assert.equal(activeServices(2,false).kept,2)
  assert.equal(activeServices(3,false).failed,false)
  assert.equal(activeServices(3,false).kept,1)
  assert.equal(activeServices(3,true).failed,true)
  assert.equal(activeServices(3,true).kept,0)
})

test('watch edits in the active directory, startup script and build definition need different actions',()=>{
  for(let file=0;file<3;file++){
    assert.deepEqual([0,1,2].filter(a=>watchChange(file,a).efficient),[file])
    assert.equal(watchChange(file,2).rebuilt,true)
  }
  assert.equal(watchChange(0,0).restarted,false)
  assert.equal(watchChange(1,0).effective,false)
  assert.equal(watchChange(1,1).restarted,true)
  assert.equal(watchChange(1,1).rebuilt,false)
  assert.equal(watchChange(2,1).effective,false)
  for(const a of [0,1,2]) assert.equal(watchChange(3,a).ignored,true)
})

test('fixed names fail model validation, fixed listeners constrain slots, dynamically assigned host ports are unique',()=>{
  for(let count=1;count<=4;count++) {
    assert.equal(replicas(count,true,0).nameClash,count>1)
    assert.equal(replicas(count,false,0).feasible,count)
    assert.equal(replicas(count,false,1).feasible,1)
    assert.equal(new Set(replicas(count,false,2).ports).size,count)
  }
})

test('failure case evidence distinguishes health failure, missing command and successful one-off exits',()=>{
  const expected=[1,0,2]
  for(let id=0;id<cases.length;id++)for(let view=0;view<evidence.length;view++){
    assert.equal(diagnose(id,view,null).correct,false)
    assert.equal(diagnose(id,view,null).rows.length,2)
    assert.deepEqual(remedies.map((_,i)=>i).filter(i=>diagnose(id,view,i).correct),[expected[id]])
  }
})

test('restart preserves environment, changed up replaces layer, only simulated volume removal loses history',()=>{
  const restart=updateRecorder(firstRecorder,'green','restart')
  assert.equal(restart.sequence,1)
  assert.deepEqual(restart.records,['blue','blue'])
  const updated=updateRecorder(restart,'green','up')
  assert.equal(updated.sequence,2)
  assert.deepEqual(updated.records,['blue','blue','green'])
  assert.equal(updated.layerWrites,1)
  assert.deepEqual(updateRecorder(updated,'green','up'),updated)
  const stopped=updateRecorder(updated,'green','stop')
  assert.equal(stopped.running,false)
  assert.equal(stopped.layerWrites,1)
  assert.equal(updateRecorder(stopped,'green','up').sequence,2)
  const down=updateRecorder(stopped,'green','down')
  assert.equal(down.configuration,null)
  assert.equal(down.layerWrites,0)
  assert.equal(down.records.length,3)
  assert.equal(updateRecorder(down,'green','up').records.length,4)
  const removed=updateRecorder(updated,'green','down -v')
  assert.equal(removed.records.length,0)
  const newVolume=updateRecorder(removed,'blue','up')
  assert.deepEqual(newVolume.records,['blue'])
  assert.equal(newVolume.originalVolume,false)
  assert.equal(updateRecorder(newVolume,'green','up').originalVolume,false)
  assert.equal(updateRecorder(down,'green','up').originalVolume,true)
  assert.deepEqual(firstRecorder.records,['blue'])
})

test('YAML fragments, inherited service references and included application scopes differ',()=>{
  assert.equal(importedModel(0,true).inheritsMount,false)
  assert.equal(importedModel(1,false).missing,true)
  assert.equal(importedModel(1,true).services,1)
  assert.equal(importedModel(1,true).missing,false)
  assert.equal(importedModel(2,false).volume,true)
  assert.equal(importedModel(2,false).services,2)
  assert.equal(importedModel(2,true).conflict,true)
})

test('after node A fails a reachable gateway and a surviving ready endpoint are both necessary',()=>{
  for(const spread of [false,true])for(const gateway of [false,true]){
    assert.equal(migration(spread,gateway,false).endpoints,2)
    assert.equal(migration(spread,gateway,true).internal,spread)
    assert.equal(migration(spread,gateway,true).external,spread&&gateway)
  }
})
