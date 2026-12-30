import {Fragment, useId, useState, type ReactNode} from 'react'
import {BookOpen,CheckCircle2,ChevronRight,Clock3,Copy,ExternalLink,FileText,Microscope} from 'lucide-react'
import {books,chapter,creator,lessonLink,repository,sectionCode,trackOf} from '../catalog'
import {duration} from '../content'
import type {Lesson,Course} from '../model'
import {copy,useStudy} from '../store'
import {Dialog,DialogHeader,DialogDescription,DialogContent,DialogTitle} from './ui/dialog'
export function Logo(){
  return <a className="yardmark" href="#/" aria-label="Dockyard 首页"><svg viewBox="0 0 36 36" width="32" height="32" fill="none" aria-hidden="true"><path fill="#ff965e" d="M18 2 33 9.8l-15 7.7L3 9.8Z"/><path fill="#ff7430" d="M3 12.3 17 19.5V34L3 26.7Z"/><path fill="#dc5112" d="M19 19.5 33 12.3v14.4L19 34Z"/><path stroke="#441806" strokeWidth="1.6" d="M7 17.1v9m3.1-7.4v9m3.2-7.3v9"/></svg><span>Dockyard</span></a>
}
export function Popup({title,description,close,children,cls='',open=true}:{title:string,description:string,close:()=>void,children:ReactNode,cls?:string,open?:boolean}){
  return <Dialog open={open} onOpenChange={on=>{if(!on)close()}}>
    <DialogContent className={'popup '+cls}>
      <DialogHeader className="popup-h">
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      {children}
    </DialogContent>
  </Dialog>
}
export function Inline({s}:{s:string}){
  return <>{s.split(/(\x60[^\x60\n]+\x60)/g).map((part,i)=>i%2?<code key={i}>{part.slice(1,-1)}</code>:<Fragment key={i}>{part}</Fragment>)}</>
}
export function PageTitle({over,title,children}:{over:string,title:string,children?:ReactNode}){
  return <header className="page-title"><div className="kicker">{over}</div><h1>{title}</h1>{children&&<p>{children}</p>}</header>
}
export function TrackIcon({track,size=24}:{track:Course,size?:number}){
  return <svg width={size} height={size} viewBox="0 0 36 36" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
    {track==='compose'?<>
      <path d="m18 3 13 6.3-13 6.4-13-6.4ZM5 9v8l13 6.6L31 17V9M5 21v5l13 6.6L31 26v-5M18 16v7.6m0 5v4"/>
    </>:track==='docker'?<>
      <path d="m2.5 11 20-6.5L33.5 10v15l-20 6.5-11-5.5Zm0 0 11 5.5 20-6.5m-20 6.5v15M6 16v9m4-7.5v9m8-8.5v9m4-10.5v9m4-10.5v9m4-10.5v9"/>
    </>:<><path d="M18 2 31 8l3 14-9 11H11L2 22 5 8Z"/><circle cx="18" cy="18.5" r="9"/><circle cx="18" cy="18.5" r="2.4"/>{Array.from({length:7},(_,i)=><path key={i} d="M18 6v10" transform={'rotate('+(360*i/7)+' 18 18.5)'}/>)}</>}
  </svg>
}
export function TrackName({track}:{track:Course}){
  return <span className={'track-name '+track}><TrackIcon track={track} size={20}/>{books[track].name}</span>
}
export function Row({lesson,meta='',to,detail=false,small=false,active=false,onChoose}:{lesson:Lesson,meta?:string,to?:string,detail?:boolean,small?:boolean,active?:boolean,onChoose?:()=>void}){
  const study=useStudy(),track=trackOf(lesson.id),ch=chapter(lesson.id)
  return <a className={'topic-row '+track+(small?' small':'')} onClick={onChoose} href={to||lessonLink(lesson.id)} aria-current={active?'page':undefined}>
    <span className="topic-key">{sectionCode(lesson.id)}</span>
    <span className="topic-name"><strong>{lesson.title}</strong>{(detail||meta)&&<span>{meta||books[track].name+' · '+ch.title+(lesson.page?' · 第 '+lesson.page+' 页':' · 实战专题')}</span>}</span>
    {!small&&!detail&&<span className="topic-time"><Clock3 size={14}/>{duration(lesson)} 分钟</span>}
    {study.done.includes(lesson.id)?<CheckCircle2 className="pass" size={17} aria-label="已学完"/>:<ChevronRight size={16} aria-hidden="true"/>}
  </a>
}
const tokens=/("(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|#.*$|\/\/ .*$|--?[\w-]+|\b(?:if|in|else|then|fi|for|done|do|return|continue|case|switch|func|package|range|type|const|var|nil|true|false|struct|map|import|from|as|def|print|echo|docker|kubectl|FROM|RUN|WORKDIR|COPY|CMD|LABEL|ENTRYPOINT|EXPOSE|ENV|AS)\b|[a-zA-Z_][.a-zA-Z_\d-]*(?=:\s|:$)|\b\d+(?:\.\d+)?(?:Mi|Gi|m)?\b)/g
export function Code({lang,code,label}:{lang:string,code:string,label:string}){
  const [wrap,setWrap]=useState(false)
  return <div className="codebox">
    <header><span>{label}</span><small>{lang}</small><button onClick={()=>setWrap(w=>!w)} aria-pressed={wrap} type="button">换行</button><button onClick={()=>copy(code)} aria-label="复制代码" title="复制代码" type="button"><Copy size={16}/></button></header>
    <pre className={wrap?'wrapped':''} tabIndex={0} aria-label={label+'代码'}><code>{code.split('\n').map((line,i,lines)=><span key={i} className="code-line" data-line={i+1}>{line.split(tokens).map((t,j)=>j%2===0?t:<span className={/^(#|\/\/)/.test(t)?'ct-c':/^['"]/.test(t)?'ct-s':/^[0-9-]/.test(t)?'ct-n':'ct-k'} key={j}>{t}</span>)}{i<lines.length-1?'\n':''}</span>)}</code></pre>
  </div>
}
export function StudyProgress({ids}:{ids:string[]}){
  const s=useStudy(),read=ids.filter(id=>s.done.includes(id)).length,id=useId()
  return <div className="reader-progress"><span id={id}>已学 {read} / {ids.length} 节</span><progress value={read} max={ids.length||1} aria-labelledby={id}/></div>
}
export function SiteFooter(){
  const offline=typeof document!=='undefined'&&!!document.querySelector('meta[name=course-edition]')
  return <footer className="site-footer"><div className="wrap"><div className="footer-brand"><Logo/><span>项目作者 <a href={creator} target="_blank" rel="noreferrer">George · @zfw3842415</a></span></div>
    <div className="footer-links">
      <a href="#/versions/docker">版本说明</a>
      <a href="#/book/docker/1"><BookOpen size={16}/>原书对照</a>
      {!offline&&<a href="./offline.html" download="Dockyard-从容器到集群.html"><FileText size={16}/>下载离线版</a>}
      <a href={repository+'/blob/main/SOURCES.md'} target="_blank" rel="noreferrer"><Microscope size={16}/>资料与模型</a>
      <a href={repository} target="_blank" rel="noreferrer">项目源码 <ExternalLink size={14}/></a>
    </div>
    <div className="credits"><span>依据《自己动手写 Docker》陈显鹭、王炳燊、秦妤嘉 著，及《深入剖析 Kubernetes》张磊 著编写。Compose 专题参考 Docker 官方文档。</span><span>独立教学项目，实验在浏览器内模拟。</span></div>
  </div></footer>
}
