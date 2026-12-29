import {useEffect,useState} from 'react'
import {ArrowRight,ArrowUpRight,BookOpen,CheckCircle2,ChevronDown,ChevronLeft,ChevronRight,ClipboardList,Shuffle} from 'lucide-react'
import {chapters,chapter,books,lessonLink,readingLink,sectionCode,shelfLink,courses as tracks,trackOf} from '../catalog'
import {lessons,byId} from '../content'
import {missions,labLink,type Mission} from '../labs'
import type {Course} from '../model'
import {releases} from '../releases'
import {useStudy} from '../store'
import {Carousel,CarouselContent,CarouselItem,CarouselNext,CarouselPrevious,type CarouselApi} from './ui/carousel'
import {Blueprint,Diagram} from './Blueprint'
import {Inline,PageTitle,Row,TrackIcon,TrackName,StudyProgress} from './Shared'

function RouteTile({track}:{track:Course}){
  const b=books[track],study=useStudy(),list=lessons.filter(l=>trackOf(l.id)===track)
  const count=list.filter(l=>study.done.includes(l.id)).length
  return <a href={'#/courses/'+track} className={'route-tile '+track}>
    <div className="tile-inner">
      <div className="route-label"><TrackIcon track={track} size={21}/>{track==='docker'?'容器原理':track==='compose'?'多容器应用':'集群编排'}</div>
      <h3>{b.name}</h3>
      <p>{b.desc}</p>
      <div className="route-meta">{b.chapters} 章 <i/> {b.count} 节{count>0&&<span> · 已学 {count} 节</span>}</div>
    </div>
    <Blueprint track={track}/>
    <span className="tile-arrow"><ArrowUpRight size={21}/></span>
  </a>
}
function MissionTile({m}:{m:Mission}){
  const study=useStudy()
  return <a className="mission-tile" href={labLink(m)}>
    <div className="mission-viz"><Diagram kind={m.scheme}/></div>
    <div className="mission-body">
      <span className="mission-track">{books[m.track].name}{study.skills.includes(m.track+'/'+m.id)&&<CheckCircle2 className="pass" size={15} aria-label="已完成"/>}</span>
      <h3>{m.label}<ArrowUpRight size={19}/></h3>
      <p>{m.objective}</p>
    </div>
  </a>
}
export function Home(){
  const study=useStudy(),last=byId.get(study.visited[0]),[api,setApi]=useState<CarouselApi>(),[page,setPage]=useState(0),[total,setTotal]=useState(0)
  useEffect(()=>{
    const start=document.getElementById('port-start') as HTMLAnchorElement
    const resume=document.getElementById('resume') as HTMLAnchorElement
    if(!start||!resume)return
    start.href=lessonLink(last?.id||'d1.1')
    start.querySelector('span')!.textContent=last?'继续学习':'开始学习'
    resume.hidden=!last
    if(last){resume.href=start.href;resume.textContent='上次学到 '+books[trackOf(last.id)].name+' '+sectionCode(last.id)+'　'+last.title}
  },[last])
  useEffect(()=>{
    if(!api)return
    const update=()=>{setPage(api.selectedScrollSnap());setTotal(api.scrollSnapList().length)}
    api.on('select',update);api.on('reInit',update);update()
    return ()=>{api.off('select',update);api.off('reInit',update)}
  },[api])
  const reduced=typeof document!=='undefined'&&(document.documentElement.classList.contains('reduce')||matchMedia('(prefers-reduced-motion: reduce)').matches)
  return <main className="wrap home-body" id="study-paths">
    <section>
      <div className="home-section-head"><h2>学习路线</h2><a className="link" href="#/courses">全部 {lessons.length} 节 <ChevronRight size={17}/></a></div>
      <div className="route-pair">{tracks.map(t=><RouteTile key={t} track={t}/>)}</div>
    </section>
    <section>
      <Carousel aria-label="动手实验精选" opts={{align:'start',containScroll:'trimSnaps',duration:reduced?0:28}} setApi={setApi}>
        <div className="home-section-head">
          <h2>动手实验</h2>
          <div className="rail-actions"><a className="link" href="#/labs">前往实验室<ChevronRight size={17}/></a><CarouselPrevious/><CarouselNext/></div>
        </div>
        <CarouselContent className="mission-slides">{missions.map(m=><CarouselItem key={m.id} className="one-mission"><MissionTile m={m}/></CarouselItem>)}</CarouselContent>
        {total>1&&<div className="rail-progress" aria-label={'第 '+(page+1)+' 组，共 '+total+' 组'}><i style={{width:(100/total)+'%',transform:'translateX('+(page*100)+'%)'}}/></div>}
      </Carousel>
    </section>
    <section className="bridge-band">
      <div><span><Shuffle size={17}/> 跨书专题</span><h2>一个应用，怎样走到集群里？</h2><p>从 Flask 计数器出发，把镜像、运行时、工作负载和服务发现串成一次发布。</p></div>
      <a className="pill" href="#/bridge">跟着请求走 <ArrowRight size={17}/></a>
    </section>
  </main>
}
export function Labs(){
  const [which,pick]=useState(''),study=useStudy(),shown=missions.filter(m=>!which||m.track===which)
  return <main className="wrap pad-page">
    <PageTitle over="PLAYGROUND" title="实验室">编辑 Dockerfile、Compose 配置或 Kubernetes 清单，观察每次修改造成的变化。所有实验都在浏览器中模拟，不需要连接真实主机。</PageTitle>
    <div className="workbenches">
      {tracks.map(t=><a href={'#/workbench/'+t} className={'bench-entry '+t} key={t}>
        <TrackIcon track={t} size={32}/><div><h2>{books[t].name} 工作台</h2><p>{t==='docker'?'镜像分层、构建缓存、写层与数据卷':t==='compose'?'多服务依赖、网络、变量与持久化':'部署、调度、服务流量与滚动更新'}</p></div><ArrowUpRight size={22}/></a>)}
    </div>
    <div className="lab-head"><div className="mini-pick">{[['','所有任务'],['docker','Docker'],['compose','Compose'],['kube','Kubernetes']].map(([v,n])=><button key={v} aria-pressed={which===v} onClick={()=>pick(v)}>{n}</button>)}</div><small>已完成 {shown.filter(m=>study.skills.includes(m.track+'/'+m.id)).length} / {shown.length}</small></div>
    <div className="mission-grid">{shown.map(m=><MissionTile key={m.id} m={m}/>)}</div>
    <div className="home-section-head lab-extra"><h2>每一节都能动手</h2><a href="#/courses" className="link">查看全部课程 <ChevronRight size={16}/></a></div>
    <div className="lab-direct">{['d2.1','d2.2','d2.3','d6.3','d6.5','c1.4','c2.3','c3.2','c4.3','k5.1','k5.7','k5.14','k6.1','k7.5','k8.3','k10.2'].map(id=><Row key={id} lesson={byId.get(id)!} to={lessonLink(id,'sim')} detail/>)}</div>
  </main>
}
function ChapterGroup({id,initial}:{id:string,initial:boolean}){
  const [expanded,set]=useState(initial)
  const ch=chapter(id),s=useStudy()
  useEffect(()=>{if(initial)set(true)},[initial])
  const count=ch.items.filter(l=>s.done.includes(l.id)).length
  return <section className="chapter-group" id={'chap-'+id}>
    <button className="chapter-toggle" aria-expanded={expanded} onClick={()=>set(x=>!x)}>
      <span>{id==='kx'?'尾声':id.slice(1).padStart(2,'0')}</span>
      <strong>{ch.title}</strong>
      <small>{count===ch.items.length?<CheckCircle2 size={17} aria-label="本章已学完" className="pass"/>:(count?count+' / ':'')+ch.items.length+' 节'}</small>
      <ChevronDown size={19}/>
    </button>
    {expanded&&<div className="chapter-detail">
      <p>{ch.summary}</p>
      {ch.items.map(item=><Row key={item.id} lesson={byId.get(item.id)!}/>)}
      {id!=='kx'&&<a className="chapter-review" href={'#/review/'+ch.id}><ClipboardList size={17}/>本章回顾与练习 <ChevronRight size={16}/></a>}
    </div>}
  </section>
}
export function Courses({track,focus}:{track?:Course,focus?:string}){
  const visible=tracks.includes(track!)?[track!]:tracks
  const [all,setAll]=useState<boolean|null>(null)
  useEffect(()=>{
    if(focus)requestAnimationFrame(()=>document.getElementById('chap-'+focus)?.scrollIntoView({block:'start'}))
  },[focus])
  return <main className="wrap pad-page catalogue">
    <PageTitle title="课程目录" over="LIBRARY">Docker 和 Kubernetes 按两本原书编排，中间加入 Compose 实战。每节都有原理讲解、实验、代码案例和自测。</PageTitle>
    <div className="catalogue-bar">
      <div className="mini-pick">{[['','全部'],['docker','Docker'],['compose','Compose'],['kube','Kubernetes']].map(([v,n])=><a key={v} aria-current={(!v&&visible.length===tracks.length)||(v&&v===track)?'page':undefined} href={'#/courses'+(v?'/'+v:'')}>{n}</a>)}</div>
      <button className="link compact-link" type="button" onClick={()=>setAll(on=>!on)}>{all?'收起全部':'展开全部'}</button>
    </div>
    {visible.map(t=>{
      const book=books[t],chs=chapters.filter(c=>c.track===t)
      return <section className={'book-columns '+t} key={t}>
        <div className="book-plate">
          <div className="plate-label"><TrackName track={t}/><a className="release-link" href={'#/versions/'+t}>v{releases[t].version}<ChevronRight size={14}/></a></div>
          <h2>{book.title}</h2><p>{t==='compose'?'原创专题 · 依据 Docker 官方规范':book.author+' 著'}</p>
          <StudyProgress ids={chs.flatMap(c=>c.items.map(l=>l.id))}/>
          <a className="pill" href={lessonLink(book.first)}>从头学习<ArrowRight size={17}/></a>
          {t==='compose'?<a className="link" href="#/workbench/compose"><TrackIcon track="compose" size={18}/> 打开工作台</a>:<a className="link" href={readingLink(t,1)}><BookOpen size={16}/> 打开原书对照</a>}
        </div>
        <div className="chapter-stack">{chs.map((c,i)=><ChapterGroup id={c.id} key={c.id+'-'+all} initial={all??(focus?focus===c.id:i===0)}/>)}</div>
      </section>
    })}
  </main>
}
export function Review({id}:{id:string}){
  const ch=chapter(id),b=books[ch.track],next=chapters[chapters.indexOf(ch)+1]
  const list=ch.items.map(l=>byId.get(l.id)!)
  return <main className="narrow pad-page review-page">
    <a className="crumb-link" href={shelfLink(id)}><ChevronLeft size={16}/>{b.name} · {ch.number}</a>
    <h1>{ch.title}</h1><p className="review-lead">{ch.summary}</p>
    <div className="inline-ctas"><a className="pill" href={'#/practice/'+id}><ClipboardList size={17}/>本章自测 · {list.reduce((s,l)=>s+l.quizzes.length,0)} 题</a>
      {ch.track==='compose'?<a className="link" href="#/workbench/compose">进入 Compose 工作台</a>:<a className="link" href={readingLink(ch.track,ch.reviewPage||ch.page)+'/'+ch.items.at(-1)!.id}><BookOpen size={17}/>{ch.reviewPage?'原书小结':'原书本章'}</a>}</div>
    <h2>逐节复盘</h2>
    {list.map(l=><article className="review-q" key={l.id}><a href={lessonLink(l.id)}>{sectionCode(l.id)}　{l.title} <ArrowUpRight size={16}/></a><p><Inline s={l.pitfall}/></p></article>)}
    <div className="end-links"><a href={lessonLink(ch.items.at(-1)!.id)}><ChevronLeft size={16}/>回到最后一节</a>{next&&<a className="link" href={lessonLink(next.items[0].id)}>{next.title}<ChevronRight size={16}/></a>}</div>
  </main>
}
