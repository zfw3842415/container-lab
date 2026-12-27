import test from 'node:test'
import assert from 'node:assert/strict'
import {parse,preset,interpolate,topicIds,type Draft} from '../src/compose/config'
import {init,facts,transition,type State} from '../src/compose/simulation'

function apply(s:State,d:Draft){
  const r=parse(d)
  assert.ok(r.ok,JSON.stringify(r))
  return transition(s,{kind:'apply',draft:d,config:r.config})
}
function finish(s:State){
  for(let t=0;t<4;t++)s=transition(s,{kind:'step'})
  return s
}
const call=(s:State)=>transition(s,{kind:'request'})

test('All six missions require an actual correction, including persistence after down',()=>{
  for(const task of topicIds){
    const s=init(task)
    assert.equal(s.completed,false,task)
    assert.equal(call(finish(s)).completed,false,task)
    let next=call(finish(apply(s,preset(task,true))))
    assert.equal(next.value,1)
    if(task==='store'){
      assert.equal(next.completed,false)
      next=call(finish(transition(transition(next,{kind:'down'}),{kind:'up'})))
      assert.equal(next.value,2)
    }
    assert.equal(next.completed,true,task)
    assert.equal(s.completed,false)
  }
})
test('Do not equate a started process, a reachable listener and a working store',()=>{
  let s=init('startup')
  assert.equal(s.phase,2);assert.ok(facts(s).canRun)
  assert.equal(call(s).entries[0].label,'HTTP 503')
  s=transition(s,{kind:'step'})
  assert.equal(call(s).entries[0].label,'HTTP 200')
  s=transition(apply(s,preset('startup',true)),{kind:'step'})
  assert.equal(facts(s).canRun,false)
  assert.equal(call(s).entries[0].label,'连接失败')
  assert.equal(call(init('expose')).entries[0].label,'连接失败')
  assert.equal(call(init('connect')).entries[0].label,'HTTP 503')
})
test('The simulator distinguishes unbound, named, removed and project-scoped volumes',()=>{
  const s=init('store')
  const again=(x:State)=>finish(transition(transition(x,{kind:'down'}),{kind:'up'}))
  assert.equal(again(call(s)).value,0)
  const named=call(finish(apply(s,preset('store',true))))
  assert.equal(again(named).value,1)
  assert.equal(transition(transition(named,{kind:'purge'}),{kind:'up'}).value,0)
  assert.equal(again(named).value,1)
  const other={...named.applied,source:named.applied.source.replace('name: dockyard','name: test2')}
  assert.equal(finish(apply(named,other)).value,0)
})
test('Interpolation distinguishes unset vs empty and profiles filter optional services',()=>{
  const s='$'+'{A:-x}/$'+'{A-x}'
  assert.equal(interpolate(s,{A:''}),'x/')
  assert.equal(interpolate(s,{}),'x/x')
  assert.equal(interpolate(s,{A:'z'}),'z/z')
  assert.throws(()=>interpolate('$NO',{}))
  const hidden=init('profile')
  assert.doesNotMatch(hidden.config.preview,/inspect:/)
  const ready=finish(apply(hidden,preset('profile',true)))
  assert.match(ready.config.preview,/inspect:/)
  assert.equal(facts(ready).toolReady,true)
})
test('Invalid or unsupported YAML cannot alter a previously applied project',()=>{
  const d=preset('startup',true),s=d.source
  for(const source of ['','abc: [','name: a\nname: b\n'+s,'bad: !x value\n'+s,
    s.replace('6379','65536'),s.replace('[front, data]','[bad]'),s.replace('redis:7-alpine','other'),
    s.replace('visits:/data','/host:/data'),s.replace('redis-cli','invalid'),
    s.replace('127.0.0.1:8080:8080','-1:9080'),s.replace('visits:/data','unknown:/data'),
    s.replace('service_healthy','n/a'),'x: &a [1]\n'+s.replace('[front, data]','*a'),
    '    '.repeat(2600),s.replace('services:','__proto__: 23\nservices:')]){
    assert.equal(parse({...d,source}).ok,false,source.slice(0,30))
  }
  const r=parse({...d,vars:'A is not a binding'})
  assert.ok(!r.ok&&r.where==='vars')
  assert.ok(parse(d).ok)
})
