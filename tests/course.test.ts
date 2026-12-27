import {strict as assert} from 'node:assert'
import {test} from 'node:test'
import {books,chapters,courses,entries,lastPage,trackOf} from '../src/catalog'
import {byId,byQuestion,lessons,questions,search} from '../src/content'
import {topics} from '../src/content/subtopics'
import {missions,labLink,nextExercise} from '../src/labs'
import {changes, releases} from '../src/releases'
import {topicIds} from '../src/compose/config'
import {examples} from '../src/control/workbench'
import {blank,mergeStudy,parseStudy,isCorrect} from '../src/store'

test('course | all three tracks follow the catalogue in order, including the epilogue',()=>{
  assert.deepEqual(entries,lessons.map(({id,page})=>({id,page})))
  assert.equal(byId.size,105)
  assert.equal(lessons.length,byId.size)
  assert.equal(lessons.flatMap(l=>topics(l.id)).length,83)
  assert.equal(lessons.flatMap(l=>l.sections).length,416)
  for(const course of courses){
    const chaptersOnly=chapters.filter(c=>c.track===course&&c.id!=='kx')
    assert.equal(chaptersOnly.length,books[course].chapters)
    assert.equal(lessons.filter(l=>trackOf(l.id)===course).length,books[course].count)
    assert.ok(byId.has(books[course].first))
    assert.ok(new URL(releases[course].url).protocol==='https:')
    for(const [,,id,url] of changes[course]){
      assert.ok(byId.has(id),id)
      assert.equal(new URL(url).protocol,'https:')
    }
  }
})

test('course | original Compose track has no fabricated page numbers, book links are in range',()=>{
  for(const l of lessons){
    const book=trackOf(l.id)
    if(book==='compose'){
      assert.equal(l.page,0)
      assert.equal(lastPage(l.id),0)
    }else{
      assert.ok(l.page>0&&l.page<=lastPage(l.id)&&lastPage(l.id)<=books[book].last,l.id)
      for(const t of topics(l.id))assert.ok(l.page<=t.page&&t.page<=lastPage(l.id),t.num)
    }
    assert.ok(l.sections.length>=3&&l.trace.length>=4&&l.quizzes.length>=2&&l.refs.length,l.id)
    for(const [label,url] of l.refs){
      assert.ok(label.trim().length>0)
      assert.equal(new URL(url).protocol,'https:')
    }
  }
})

test('course | every quiz has three distinct choices, a key and an explanation',()=>{
  assert.equal(byQuestion.size,214)
  assert.equal(questions.length,byQuestion.size)
  assert.equal(new Set(questions.map(q=>q.quiz[0])).size,byQuestion.size)
  for(const {key,quiz:[question,choices,correct,why]} of questions){
    assert.equal(new Set(choices).size,3,key)
    assert.ok(question.trim()&&choices[correct]?.trim()&&why.trim(),key)
    const record=blank()
    for(const choice of [0,1,2]){
      record.answers[key]={choice,count:1,wrong:Number(correct!==choice)}
      assert.equal(isCorrect(record,key),choice===correct)
    }
  }
})

test('course | search accepts Chinese concepts, exact IDs, acronyms and printed pages',()=>{
  for(const [query,first] of [['RBAC','k5.14'],['P. 217','k6.1'],['第 196 页','k5.14'],['依赖顺序','c1.4'],['Docker Compose','c1.1'],['c1.4','c1.4']]){
    assert.equal(search(query)[0]?.id,first,query)
  }
  assert.ok(search('K8s').some(l=>l.id.startsWith('k')))
  assert.equal(search('P. 9999').length,0)
  assert.equal(search(' ').length,105)
})

test('course | 17 distinct tasks resolve to existing lessons and presets',()=>{
  assert.equal(new Set(missions.map(labLink)).size,17)
  assert.deepEqual(missions.filter(m=>m.track==='compose').map(m=>m.id).sort(),[...topicIds].sort())
  assert.deepEqual(missions.filter(m=>m.track==='kube').map(m=>m.id).sort(),examples.map(m=>m.id).sort())
  for(const m of missions){
    assert.ok(byId.has(m.lesson))
    assert.equal(trackOf(m.lesson),m.track)
    assert.equal(nextExercise(m.lesson),m)
  }
  for(const l of lessons)assert.ok(missions.includes(nextExercise(l.id)))
})

test('study | full-course backup preserves the last five lessons and every question and mission',()=>{
  const ids=[...byId.keys()]
  const skills=missions.map(m=>m.track+'/'+m.id)
  const notes=Object.fromEntries(ids.map(id=>[id,'练习记录 '+id]))
  const answers=Object.fromEntries(questions.map(q=>[q.key,{choice:q.quiz[2],count:3,wrong:1}]))
  const all={...blank(),visited:ids,stars:ids,done:ids,skills,notes,answers}
  assert.deepEqual(parseStudy(JSON.stringify(all)),all)
  assert.deepEqual(mergeStudy(all,all),all)
  const local={...blank(),notes:{'c1.4':'我的实践'}}
  const merged=mergeStudy(local,all)
  assert.equal(merged.notes['c1.4'],'我的实践')
  assert.equal(merged.notes['kx'],notes['kx'])
})

test('study | ignore unknown items, invalid scores and duplicates when restoring',()=>{
  const key=questions[0].key
  const data={...blank(),visited:['unknown','c1.4','c1.4'],notes:{unknown:'x','c1.4':'a'.repeat(6000)},skills:['bad','compose/startup'],answers:{[key]:{choice:1,count:2,wrong:3}}}
  const result=parseStudy(JSON.stringify(data))
  assert.deepEqual(result.visited,['c1.4'])
  assert.deepEqual(result.notes,{'c1.4':'a'.repeat(5000)})
  assert.deepEqual(result.skills,['compose/startup'])
  assert.deepEqual(result.answers,{})
  assert.throws(()=>parseStudy('{}'))
  assert.throws(()=>parseStudy(' '.repeat(3_000_001)))
})
