import {writeFileSync,readFileSync} from 'node:fs'
import {books,courses,chapters,sectionCode,lessonLink} from '../src/catalog'
import {byId,questions} from '../src/content'
import {topics} from '../src/content/subtopics'
import {missions,labLink} from '../src/labs'

const site='https://zfw3842415.github.io/container-lab/'
const result=['# Dockyard 课程索引','',
  '[回到课程首页]('+site+') · [实验室]('+site+'#/labs) · [资料与模型](SOURCES.md)','',
  '共有 '+byId.size+' 节课，'+questions.length+' 道练习题。页码按对应版本的印刷页标注。Compose 为独立编写的课程。','']
function clean(s:string){return s.replaceAll('|','\\|').replace(/[\r\n]/g,' ')}
for(const track of courses){
  const book=books[track]
  result.push('## ['+book.name+']('+site+'#/courses/'+track+') · '+book.count+' 节','',book.desc,'')
  for(const ch of chapters.filter(c=>c.track===track)){
    result.push('### '+(ch.id==='kx'?ch.title:ch.number+'　'+ch.title),'')
    result.push('| 课程 | 起始页 | 工作台 |','| --- | --- | --- |')
    for(const item of ch.items){
      const l=byId.get(item.id)!
      const task=missions.find(m=>m.lesson===l.id)
      const lab=task?'['+task.label+']('+site+labLink(task)+')':''
      const page=l.page?'[第 '+l.page+' 页]('+site+'#/book/'+track+'/'+l.page+'/'+l.id+')':'—'
      result.push('| ['+sectionCode(l.id)+'　'+clean(l.title)+']('+site+lessonLink(l.id)+') | '+page+' | '+lab+' |')
    }
    result.push('')
    const detail=ch.items.flatMap(l=>topics(l.id).map(t=>'['+t.num+' '+t.label+']('+site+'#/book/docker/'+t.page+'/'+l.id+')'))
    if(detail.length)result.push('<details>','<summary>查看本章的 '+detail.length+' 个原书细目</summary>','',detail.join(' · '),'','</details>','')
    result.push('[本章回顾]('+site+'#/review/'+ch.id+')','')
  }
}
const path=new URL('../COURSE.md',import.meta.url)
const page=result.join('\n')
if(process.argv.includes('--check')){
  if(readFileSync(path,'utf8').replaceAll('\r\n','\n')!==page)throw Error('请先执行 npm run outline 刷新课程索引。')
}else writeFileSync(path,page)
