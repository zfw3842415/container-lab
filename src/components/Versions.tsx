import {ArrowRight,ExternalLink} from 'lucide-react'
import {books,courses,lessonLink,sectionCode} from '../catalog'
import type {Course} from '../model'
import {changes,releases,verified} from '../releases'
import {Code,PageTitle,TrackIcon} from './Shared'
import {byId} from '../content'

export function Versions({track}:{track:Course}){
  const v=releases[track]
  return <main className="narrow pad-page versions">
    <PageTitle over={'核对日期 · '+verified} title="课程使用的版本">下面列出校订时采用的稳定版。书中的历史实现会标出适用条件，实践示例优先使用当前接口。版本切换不会修改你的设备。</PageTitle>
    <div className="mini-pick">{courses.map(t=><a key={t} aria-current={track===t?'page':undefined} href={'#/versions/'+t}>{books[t].name}</a>)}</div>
    <section className={'ver-sheet '+track}>
      <header><TrackIcon track={track} size={34}/><h2>{v.name} <b>{v.version}</b></h2></header>
      <p>稳定版发布于 {v.date}　<a href={v.url} target="_blank" rel="noreferrer">官方发布记录 <ExternalLink size={14}/></a></p>
      <Code key={track} code={v.command} label="在本机核对版本" lang="Shell"/>
      <p>{v.explain}</p>
    </section>
    <h2>读原书、做实验时要注意什么？</h2>
    {changes[track].map(([title,detail,lesson,url])=>{
      const unit=byId.get(lesson)!
      return <section className="ver-item" key={title}>
        <h3>{title}</h3><p>{detail}</p>
        <nav><a href={lessonLink(lesson)}>{sectionCode(lesson)}　{unit.title}<ArrowRight size={15}/></a>
          <a href={url} target="_blank" rel="noreferrer">官方说明 <ExternalLink size={14}/></a></nav>
      </section>
    })}
    <div className="inline-ctas"><a href={'#/workbench/'+track} className="pill">进入工作台 <ArrowRight size={16}/></a><a href={'#/courses/'+track} className="link">浏览课程</a></div>
  </main>
}
