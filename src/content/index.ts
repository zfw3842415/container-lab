import {lessons} from './all'
import {topics} from './subtopics'
import {books,chapter,lastPage,trackOf} from '../catalog'
import type {Lesson} from '../model'
export {lessons}
export const byId=new Map(lessons.map(l=>[l.id,l]))
export const questions=lessons.flatMap(lesson=>lesson.quizzes.map((quiz,i)=>({key:lesson.id+'-'+i,lesson,quiz,i})))
export const byQuestion=new Map(questions.map(item=>[item.key,item]))
export type Question=typeof questions[number]
export const duration=(l:Lesson)=>Math.ceil((l.sections.reduce((n,p)=>n+p[1].length,0)+l.pitfall.length+l.example.result.length)/270+l.example.code.split('\n').length/10+l.quizzes.length*.8+l.trace.length*.25+1)
const plain=(s:string)=>s.normalize('NFKC').toLowerCase().replace(/[\s·_/-]+/g,'')
const aliases=[['dockercompose','compose','多容器'],['环境变量','environment'],['依赖顺序','dependson'],['镜像','image'],['kubernetes','k8s'],['容器运行时','runtime'],['命名空间','namespace'],['网络策略','networkpolicy'],['配额','quota'],['持久卷声明','pvc'],['调度器','scheduler'],['数据卷','volume'],['服务发现','dns'],['角色授权','rbac'],['健康检查','探针','probe'],['自动扩缩','hpa'],['写时复制','copyup','cow'],['控制器','controller'],['有状态','statefulset']]
const idx=lessons.map(l=>{
  const track=trackOf(l.id)
  const match=plain(l.id+' '+l.title+' '+l.lead)
  const body=plain([l.pitfall,l.example.label,l.example.code,l.example.result,...l.sections.flat(),...l.trace.flat()].join(' '))
  const extra=plain((track==='compose'?'Docker ':'')+books[track].name+' '+chapter(l.id).title+' '+topics(l.id).map(t=>t.num+t.label).join(' '))
  return {l,match,body,extra}
})
export function search(input:string){
  const q=input.trim().toLowerCase()
  if(!q)return lessons
  const terms=q.split(/\s+/).map(plain).filter(Boolean).slice(0,10)
  const parts=terms.map(t=>[t,...(aliases.find(words=>words.includes(t))??[]).filter(s=>s!==t)])
  const page=q.match(/^(?:p\.?\s*|第\s*)([0-9]+)\s*页?$/)
  if(page)return lessons.filter(l=>l.page>0&&l.page<=Number(page[1])&&lastPage(l.id)>=Number(page[1]))
  return idx.map(({l,match,body,extra})=>{
    let score=0
    for(const words of parts){
      let best=0
      words.forEach((w,i)=>{
        const n=w===l.id||w===l.id.slice(1)?48:plain(l.title).includes(w)?18:match.includes(w)?12:extra.includes(w)?8:body.includes(w)?4:0
        if(n)best=Math.max(best,n-(i?2:0))
      })
      if(!best)return {l,score:0}
      score+=best
    }
    return {l,score}
  }).filter(r=>r.score>0).sort((a,b)=>b.score-a.score).map(r=>r.l)
}
