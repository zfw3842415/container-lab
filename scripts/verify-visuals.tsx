import {renderToStaticMarkup as render} from 'react-dom/server'
import {strict as assert} from 'node:assert'
import {lessons,questions} from '../src/content'
import {Scene} from '../src/sim/Scene'
import {Trace} from '../src/components/Trace'
import {QuizCard,Practice,Notebook} from '../src/components/Practice'
import {Courses,Labs,Home,Review} from '../src/components/Courses'
import {LessonPage} from '../src/components/LessonPage'
import {Versions} from '../src/components/Versions'
import {courses,chapters} from '../src/catalog'
import {missions,labLink} from '../src/labs'

const errors:string[]=[]
const original=console.error
console.error=(...args:unknown[])=>{errors.push(String(args[0]))}
const unique=new Set<string>()
let buttons=0,frames=0
try{
  for(const lesson of lessons){
    const view=render(<Scene lesson={lesson}/>)
    assert.ok(view.length>140,lesson.id+' empty')
    assert.ok(!unique.has(view),lesson.id+' duplicates an existing view')
    unique.add(view)
    const controls=view.match(/<(?:input|button|select|textarea)\b/g)||[]
    assert.ok(controls.length>0,lesson.id+' no controls')
    buttons+=controls.length
    assert.doesNotMatch(view,/NaN|Infinity|undefinedpx|="undefined"/,lesson.id)
    const trace=render(<Trace lesson={lesson}/>)
    assert.equal((trace.match(/class="trace-stop/g)??[]).length,lesson.trace.length)
    assert.ok(trace.includes('aria-valuetext="第 1 步，'),lesson.id+' missing trace description')
    assert.equal((trace.match(/class="step-time"/g)??[]).length,1,lesson.id+' missing active step clock')
    frames+=lesson.trace.length
    const html=render(<LessonPage lesson={lesson}/>)
    for(const label of ['重置实验','全屏实验'])assert.equal(html.split('aria-label="'+label+'"').length,2,lesson.id+' duplicate/unavailable '+label)
    assert.match(html,/aria-current="location">实验<\/a>/)
    for(const part of ['sim','read','case','trace','quiz'])assert.ok(html.includes('id="unit-'+part+'"'),lesson.id+' missing '+part)
    assert.equal((html.match(/class="question"/g)??[]).length,lesson.quizzes.length)
    if(lesson.id.startsWith('c'))assert.ok(!html.includes('#/book/compose'))
  }
  for(const item of questions){
    for(const answer of [undefined,0,1,2]){
      const card=render(<QuizCard item={item} n={1} fromBank answer={answer}/>)
      assert.equal((card.match(/aria-pressed=/g)??[]).length,3)
      assert.equal((card.match(/aria-pressed="true"/g)??[]).length,answer===undefined?0:1)
    }
  }
  for(const track of courses){
    assert.ok(render(<Versions track={track}/>).length>200)
    assert.ok(render(<Courses track={track}/>).length>200)
  }
  for(const ch of chapters)assert.ok(render(<Review id={ch.id}/>).length>100)
  for(const component of [<Labs/>,<Home/>]){
    const page=render(component)
    for(const m of missions)assert.ok(page.includes(labLink(m)),m.id+' missing lab shortcut')
  }
  assert.ok(render(<Notebook/>).length>400&&render(<Practice/>).length>400)
}finally{
  console.error=original
}
assert.deepEqual([...new Set(errors)],[])
console.log('Rendered '+unique.size+' distinct experiments, '+buttons+' initial controls, '+frames+' trace steps, '+questions.length*4+' question states. No React warnings.')
