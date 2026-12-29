import {useEffect,useLayoutEffect,useRef,useState} from 'react'
import {ArrowLeft,ArrowRight,ArrowUpRight,Bookmark,BookMarked,BookOpen,Check,CheckCircle2,ChevronDown,ChevronRight,ClipboardList,ExternalLink,FilePenLine,FlaskConical,List,Maximize2,Minimize2,RotateCcw,Share2} from 'lucide-react'
import {toast} from 'sonner'
import {books,chapter,chapters,courses,lastPage,lessonLink,readingLink,sectionCode,shelfLink,trackOf} from '../catalog'
import {byId,byQuestion,duration,lessons} from '../content'
import {topics} from '../content/subtopics'
import type {Lesson} from '../model'
import {releases} from '../releases'
import {copy,toggle,useStudy,visit,writeNote} from '../store'
import {labLink,nextExercise} from '../labs'
import {Code,Inline,Popup,Row,StudyProgress,TrackIcon,TrackName} from './Shared'
import {QuizCard} from './Practice'
import {Trace} from './Trace'
import {Scene} from '../sim/Scene'
function Shelf({lesson,hide}:{lesson:Lesson,hide?:()=>void}){
  const track=trackOf(lesson.id),active=chapter(lesson.id)
  const [expose,expand]=useState(active.id)
  const shell=useRef<HTMLDivElement>(null)
  useLayoutEffect(()=>{
    const root=shell.current,link=root?.querySelector('a[aria-current=page]')
    if(root&&link&&root.clientHeight>0){
      const y=link.getBoundingClientRect().top-root.getBoundingClientRect().top
      if(y>root.clientHeight*.69||y<0)root.scrollTop+=y-root.clientHeight*.42
    }
  },[lesson])
  return <nav className="shelf" aria-label={books[track].name+' 章节导航'}>
    <div className="shelf-intro">
      <a href={shelfLink(lesson.id)}><TrackName track={track}/><ChevronRight size={15}/></a>
      <StudyProgress ids={lessons.filter(l=>trackOf(l.id)===track).map(l=>l.id)}/>
    </div>
    <div className="shelf-scroll" ref={shell}>
      {chapters.filter(c=>c.track===track).map(c=><div key={c.id}>
        <button className={'shelf-toggle'+(active===c?' active':'')} aria-expanded={c.id===expose} onClick={()=>expand(c.id===expose?'':c.id)}>
          <span>{c.id!=='kx'?c.id.slice(1).padStart(2,'0'):'尾'}</span>{c.title}<ChevronDown size={15}/>
        </button>
        {expose===c.id&&<div>{c.items.map(l=><Row lesson={byId.get(l.id)!} key={l.id} active={lesson.id===l.id} small onChoose={hide}/>)}
          {c.id!=='kx'&&<a href={'#/review/'+c.id} className="shelf-review"><ClipboardList size={14}/>本章回顾</a>}</div>}
      </div>)}
      {courses.filter(t=>t!==track).map(t=><a key={t} className="shelf-other" href={'#/courses/'+t}>切换到 {books[t].name} <ArrowRight size={16}/></a>)}
    </div>
  </nav>
}

function Note({lesson,close}:{lesson:Lesson,close:()=>void}){
  const s=useStudy(),[draft,set]=useState(s.notes[lesson.id]||'')
  function save(){
    writeNote(lesson.id,draft)
    toast.success(draft.trim()?'已保存到我的学习':'笔记已清空')
    close()
  }
  return <Popup title="本节笔记" description={lesson.title} close={close} cls="jot">
    <textarea maxLength={5000} value={draft} aria-label="笔记内容" placeholder="哪个现象和你的预期不同？记下要再试的参数或命令。" onChange={e=>set(e.target.value)} onKeyDown={e=>{if(e.key==='Enter'&&(e.metaKey||e.ctrlKey))save()}}/>
    <div className="jot-foot"><span>{draft.length} / 5000</span><button className="link" onClick={close}>取消</button><button className="pill" onClick={save}>保存笔记</button></div>
  </Popup>
}
function Experiment({lesson,selected,tab}:{lesson:Lesson;selected:string;tab:string}){
  const [version,reset]=useState(0),[big,resize]=useState(false)
  const box=useRef<HTMLDialogElement>(null)
  const focus=useRef<HTMLButtonElement>(null)
  const exit=useRef<HTMLButtonElement>(null)
  const slot=useRef<HTMLDivElement>(null)
  function switchSize(){
    const dialog=box.current
    if(!dialog)return
    if(big){
      dialog.close()
      dialog.show()
      if(slot.current)slot.current.style.minHeight=''
    }else{
      // Reserve the exact inline height while the dialog is in the top layer.
      if(slot.current)slot.current.style.minHeight=dialog.offsetHeight+'px'
      dialog.close()
      dialog.showModal()
    }
    resize(!big)
  }
  const resized=useRef(false)
  useLayoutEffect(()=>{
    if(!resized.current)return
    ;(big?exit:focus).current?.focus({preventScroll:true})
  },[big])
  function expand(){resized.current=true;switchSize()}
  function resetScene(){
    reset(v=>v+1)
    if(big)box.current?.scrollTo({top:0,behavior:'instant'})
    toast('实验已重置')
  }
  useEffect(()=>{if(!big)return;const old=document.body.style.overflow;document.body.style.overflow='hidden';return()=>{document.body.style.overflow=old}},[big])
  return <>
    <nav className="article-index" aria-label="本节内容">
      {sections.map(([key,name])=>
        <a key={key} href={lessonLink(lesson.id,key)} aria-current={key===selected?'location':undefined} onClick={()=>{if(tab===key)goTo(key)}}>{name}</a>
      )}
      <div className="exp-actions" hidden={selected!=='sim'||big}>
        <button className="small-tool" aria-label="重置实验" title="重置实验" onClick={resetScene}><RotateCcw size={17}/></button>
        <button ref={focus} className="small-tool" aria-label="全屏实验" title="全屏实验" onClick={expand}><Maximize2 size={17}/></button>
      </div>
    </nav>
    <div id="unit-sim" tabIndex={-1} className="experiment-slot" ref={slot}>
    <dialog open ref={box} onCancel={e=>{e.preventDefault();if(big)switchSize()}} className={'unit-experiment'+(big?' full':'')} aria-label={'动手实验 · '+lesson.title}>
      {big&&<div className="exp-head">
        <h2><FlaskConical size={17}/>{lesson.title}</h2>
        <button className="small-tool" aria-label="重置实验" title="重置实验" onClick={resetScene}><RotateCcw size={17}/></button>
        <button ref={exit} className="small-tool" aria-label="退出全屏" title="退出全屏" onClick={switchSize}><Minimize2 size={17}/></button>
      </div>}
      <div className="exp-core"><Scene key={version} lesson={lesson}/></div>
    </dialog>
    </div>
  </>
}
const sections=[['sim','实验'],['read','原理'],['case','案例'],['trace','推演'],['quiz','自测']]
function goTo(id:string){
  const target=document.getElementById('unit-'+id)
  if(!target)return
  // The app's hash contains a route, not an HTML fragment. Move keyboard
  // navigation to the destination as a native in-page anchor would.
  if(document.activeElement?.closest('.article-index'))target.focus({preventScroll:true})
  target.scrollIntoView({block:'start',behavior:'instant'})
}
export function LessonPage({lesson,tab=''}:{lesson:Lesson,tab?:string}){
  const {id}=lesson,track=trackOf(id),book=books[track],chap=chapter(id)
  const study=useStudy(),saved=study.stars.includes(id),done=study.done.includes(id)
  const [popup,show]=useState(tab==='note'?'note':'')
  const [selected,select]=useState(sections.some(([key])=>key===tab)?tab:'sim')
  const n=lessons.indexOf(lesson),prev=lessons[n-1],next=lessons[n+1]
  const m=nextExercise(id),links=topics(id)
  useEffect(()=>visit(id),[id])
  useEffect(()=>{
    const sub=sections.some(s=>s[0]===tab)
    if(sub){
      select(tab)
      const frame=requestAnimationFrame(()=>goTo(tab))
      return ()=>cancelAnimationFrame(frame)
    }
    if(tab==='note')show('note')
  },[tab])
  useEffect(()=>{
    function active(){
      let top='sim'
      for(const [name] of sections){
        const y=document.getElementById('unit-'+name)?.getBoundingClientRect().top
        // Leave room for both sticky headers even on a landscape phone.
        if(y!==undefined&&y<=Math.max(138,Math.min(window.innerHeight*.36,235)))top=name
      }
      select(top)
    }
    window.addEventListener('scroll',active,{passive:true})
    return ()=>window.removeEventListener('scroll',active)
  },[])
  const close=()=>show('')
  return <main className={'lesson-shell '+track}>
    <aside className="wide-shelf"><Shelf lesson={lesson}/></aside>
    <article className="unit">
      <div className="unit-tools">
        <button className="unit-contents" aria-label="课程章节" onClick={()=>show('shelf')}><List size={20}/></button>
        <a className="crumb-link" href={shelfLink(id)}>{chap.number}<span>{chap.title}</span></a>
        <ChevronRight size={14}/><b>{sectionCode(id)}</b>
        <div className="unit-toolset">
          <button className="small-tool" aria-label={saved?'取消收藏':'收藏本节'} title={saved?'取消收藏':'收藏本节'} onClick={()=>toggle('stars',id)} aria-pressed={saved}><Bookmark size={18} fill={saved?'currentColor':'none'}/></button>
          <button className="small-tool" aria-label="本节笔记" title="本节笔记" onClick={()=>show('note')} data-saved={!!study.notes[id]}><FilePenLine size={18}/></button>
          <button className="small-tool" aria-label="复制本节链接" title="复制本节链接" onClick={()=>copy('https://zfw3842415.github.io/container-lab/'+lessonLink(id))}><Share2 size={18}/></button>
        </div>
      </div>
      <h1>{lesson.title}{done&&<CheckCircle2 size={22} className="pass" aria-label="已学完"/>}</h1>
      <p className="unit-lead"><Inline s={lesson.lead}/></p>
      <div className="unit-sys">
        <span>约 {duration(lesson)} 分钟</span><i/>
        <a href={'#/versions/'+track} className="release-link">{books[track].name} {releases[track].version}<ChevronRight size={13}/></a>
        {track!=='compose'&&<a href={readingLink(track,lesson.page)+'/'+id}><BookOpen size={15}/>原书 {lesson.page}{lastPage(id)>lesson.page?'–'+lastPage(id):''} 页 <ArrowUpRight size={13}/></a>}
      </div>
      <Experiment lesson={lesson} selected={selected} tab={tab}/>
      <section id="unit-read" tabIndex={-1} className="prose-block">
        {lesson.sections.map(([title,body],i)=><div className="point" key={i}>
          <h2><Inline s={title}/></h2>
          {body.split(/\n\n+/).map((p,j)=><p key={j}><Inline s={p}/></p>)}
        </div>)}
        {track!=='compose'&&links.length>0&&<details className="topic-strip">
          <summary><BookMarked size={17}/> 原书细目 · {links.length} 项<ChevronDown size={16}/></summary>
          <div>{links.map(t=><a key={t.num} href={readingLink(track,t.page)+'/'+id}><small>{t.num}</small>{t.label}<span>第 {t.page} 页</span></a>)}</div>
        </details>}
      </section>
      <section className="unit-part" id="unit-case" tabIndex={-1}>
        <h2>案例与验证</h2>
        <Code {...lesson.example}/>
        <p className="case-result"><Inline s={lesson.example.result}/></p>
        <aside className="pitfall"><h3>容易忽略的细节</h3><p><Inline s={lesson.pitfall}/></p></aside>
      </section>
      <section className="unit-part" id="unit-trace" tabIndex={-1}>
        <h2>逐步推演</h2>
        <Trace lesson={lesson}/>
        <a href={labLink(m)} className="related-lab"><TrackIcon track={m.track} size={28}/><div><small>{books[m.track].name} 工作台</small><strong>{m.label}</strong><p>{m.objective}</p></div><ArrowUpRight size={20}/></a>
      </section>
      <section className="unit-part" id="unit-quiz" tabIndex={-1}>
        <h2>随堂自测</h2>
        {lesson.quizzes.map((_,i)=><QuizCard item={byQuestion.get(id+'-'+i)!} n={i+1} key={i}/>)}
      </section>
      <section className="unit-refs">
        <h2>延伸阅读</h2>
        {lesson.refs.map(([label,url])=><a key={url+label} href={url} target="_blank" rel="noreferrer"><ExternalLink size={15}/>{label}</a>)}
      </section>
      <div className="unit-done"><button className="pill" onClick={()=>toggle('done',id)} aria-pressed={done}>{done?<><Check size={18}/>已学完，撤销标记</>:<><CheckCircle2 size={18}/>标记本节已学完</>}</button>
        {chap.id!=='kx'&&<a className="link" href={'#/review/'+chap.id}>本章回顾 <ChevronRight size={16}/></a>}
      </div>
      <div className="unit-next">{prev?<a href={lessonLink(prev.id)}><span><ArrowLeft size={15}/>上一节</span>{prev.title}</a>:<div/>}
        {next?<a href={lessonLink(next.id)}><span>下一节<ArrowRight size={15}/></span>{next.title}</a>:<a href="#/bridge"><span>跨书专题<ArrowRight size={15}/></span>从代码到服务</a>}
      </div>
    </article>
    {popup==='shelf'&&<Popup title="章节导航" description={book.title} cls="shelf-pop" close={close}><Shelf lesson={lesson} hide={close}/></Popup>}
    {popup==='note'&&<Note lesson={lesson} close={close}/>}
  </main>
}
