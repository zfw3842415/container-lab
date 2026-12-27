import { Choice } from '@/components/Choice'
import {useState} from 'react'
import {ArrowRight,Bookmark,Check,CheckCircle2,ChevronLeft,ChevronRight,Download,FilePenLine,History,RotateCcw,Shuffle,Target,Upload,X} from 'lucide-react'
import {toast} from 'sonner'
import {books,chapter,chapters,lessonLink,sectionCode,trackOf} from '../catalog'
import {byId,questions,type Question} from '../content'
import {labLink,missions} from '../labs'
import {exportStudy,importStudy,isCorrect,submit,useStudy} from '../store'
import {Inline,PageTitle,Popup,Row,TrackName} from './Shared'

export function QuizCard({item,n,fromBank=false,answer,onPick}:{item:Question,n:number,fromBank?:boolean,answer?:number,onPick?:(n:number)=>void}){
  const study=useStudy(),[retry,setRetry]=useState(false)
  const {lesson,key,quiz:[prompt,choices,correct,why]}=item
  const choice=fromBank?answer:retry?undefined:study.answers[key]?.choice
  const answered=choice!==undefined,ok=choice===correct
  function pick(i:number){if(answered)return;submit(key,i);setRetry(false);onPick?.(i)}
  return <article className="question">
    <div className="q-over"><span>第 {n} 题</span>{fromBank&&<a href={lessonLink(lesson.id)}><TrackName track={trackOf(lesson.id)}/>{sectionCode(lesson.id)} <ChevronRight size={15}/></a>}</div>
    <h3><Inline s={prompt}/></h3>
    <div className="q-choices">{choices.map((label,i)=><button
      key={i} aria-pressed={i===choice} disabled={answered} onClick={()=>pick(i)}
      className={answered&&i===correct?'answer-ok':i===choice?'answer-bad':''}>
      <span>{'ABC'[i]}</span><span><Inline s={label}/></span>
      {answered&&i===correct?<Check size={19}/>:i===choice?<X size={19}/>:null}
    </button>)}</div>
    {answered&&<div className={'q-feedback'+(ok?'':' missed')} role="status">
      <strong>{ok?'回答正确':'正确选项是 '+ 'ABC'[correct]}</strong>
      <p><Inline s={why}/></p>
      {!fromBank&&<button onClick={()=>setRetry(true)}><RotateCcw size={15}/>再答一次</button>}
    </div>}
  </article>
}
function randomSet(list:Question[]){
  const bank=list.slice()
  for(let i=bank.length-1;i>0;i--){
    const j=Math.floor(Math.random()*(i+1)); [bank[i],bank[j]]=[bank[j],bank[i]]
  }
  return bank.slice(0,10)
}
export function Practice({filter}:{filter?:string}){
  const initial=chapters.find(c=>c.id===filter)
  const study=useStudy()
  const [track,setTrack]=useState<string>(initial?.track||''),[part,setPart]=useState(initial?.id||'')
  const [bank,load]=useState<Question[]>(()=>initial?questions.filter(q=>q.lesson.id.split('.')[0]===initial.id):[])
  const [idx,go]=useState(0),[choices,pick]=useState<Record<string,number>>({})
  const selection=questions.filter(q=>(!track||trackOf(q.lesson.id)===track)&&(!part||chapter(q.lesson.id).id===part))
  const answered=selection.filter(q=>study.answers[q.key])
  const wrong=answered.filter(q=>!isCorrect(study,q.key))
  const fresh=selection.filter(q=>!study.answers[q.key])
  function start(qs:Question[]){pick({});load(qs);go(0);window.scrollTo(0,0)}
  const missed=bank.filter(q=>choices[q.key]!==undefined&&choices[q.key]!==q.quiz[2])
  const q=bank[idx]
  return <main className="narrow pad-page practice">
  {!bank.length?<>
    <PageTitle over="PRACTICE" title="随堂练习">从 {questions.length} 道原创题里选择范围。作答后立即查看推导，再回到相应实验验证。</PageTitle>
    <div className="practice-select">
      <div className="mini-pick">{[['','全部'],['docker','Docker'],['compose','Compose'],['kube','Kubernetes']].map(([id,name])=><button key={id} aria-pressed={track===id} onClick={()=>{setTrack(id);setPart('')}}>{name}</button>)}</div>
      <Choice label="按章筛选" value={part || 'all'} align="end"
        onChange={id => setPart(id === 'all' ? '' : id)}
        options={[
          { value: 'all', label: '全部章节' },
          ...chapters.filter(c => !track || c.track === track).map(c => ({
            value: c.id,
            label: (track ? '' : books[c.track].name+' · ')+(c.id === 'kx' ? c.title : c.number.replaceAll(' ', '\u00a0')+' '+c.title),
          })),
        ]}/>
    </div>
    <div className="practice-counts">
      <div><strong>{selection.length}</strong><span>范围内题数</span></div>
      <div><strong>{answered.length-wrong.length}</strong><span>已答对</span></div>
      <div><strong>{wrong.length}</strong><span>待订正</span></div>
      <div><strong>{fresh.length}</strong><span>还没练</span></div>
    </div>
    <div className="practice-modes">
      <button onClick={()=>start(randomSet(selection))}><Shuffle size={22}/><span>随机练习<small>随机抽取 {Math.min(10,selection.length)} 题</small></span><ChevronRight size={19}/></button>
      <button onClick={()=>start(selection)}><Target size={22}/><span>按顺序练习<small>从这一范围的第一道题开始</small></span><ChevronRight size={19}/></button>
      <button onClick={()=>start(fresh)} disabled={!fresh.length}><History size={22}/><span>只练新题<small>{fresh.length?'还有 '+fresh.length+' 道未作答':'这个范围的题都已作答'}</small></span><ChevronRight size={19}/></button>
      <button onClick={()=>start(wrong)} disabled={!wrong.length}><RotateCcw size={22}/><span>错题重练<small>{wrong.length?'再试 '+wrong.length+' 道错题':'当前范围没有错题'}</small></span><ChevronRight size={19}/></button>
    </div>
    {wrong.length>0&&<><h2>待订正的题目</h2>{wrong.map(item=><button key={item.key} className="mistake" onClick={()=>start([item])}><small>{books[trackOf(item.lesson.id)].name} · {sectionCode(item.lesson.id)}</small><Inline s={item.quiz[0]}/><ChevronRight size={17}/></button>)}</>}
  </>:<>
    <div className="drill-top"><button onClick={()=>start([])}><ChevronLeft size={17}/>更换练习</button><span>已作答 {Object.keys(choices).length} / {bank.length}</span></div>
    <progress value={Object.keys(choices).length} max={bank.length}/>
    {q?<><h1 className="sr-only">第 {idx+1} 题</h1>
      <QuizCard key={q.key} item={q} n={idx+1} fromBank answer={choices[q.key]} onPick={v=>pick({...choices,[q.key]:v})}/>
      <div className="drill-foot"><button disabled={idx===0} className="link" onClick={()=>{go(idx-1);window.scrollTo(0,0)}}><ChevronLeft size={17}/>上一题</button>
        <button className="pill" disabled={choices[q.key]===undefined} onClick={()=>{go(idx+1);window.scrollTo(0,0)}}>{idx===bank.length-1?'查看结果':'下一题'}<ArrowRight size={17}/></button>
      </div>
    </>:<div className="report"><CheckCircle2 size={42}/><h1>本轮答对 {bank.length-missed.length} / {bank.length} 题</h1><p>{missed.length?'错题已保存。可以立即重练，或回到实验中再试一次。':'本轮全部答对。学习记录已更新。'}</p><div className="inline-ctas">{!!missed.length&&<button className="pill" onClick={()=>start(missed)}>订正 {missed.length} 题</button>}<button className="link" onClick={()=>start([])}>选择新练习</button></div></div>}
  </>}
  </main>
}

export function Notebook(){
  const study=useStudy()
  const [mode,choose]=useState<'visited'|'stars'|'notes'|'done'|'lab'>('visited')
  const [file,selectFile]=useState<File>()
  const answered=questions.filter(q=>study.answers[q.key])
  const ids=mode==='notes'?Object.keys(study.notes):mode==='lab'?[]:study[mode]
  const completed=missions.filter(m=>study.skills.includes(m.track+'/'+m.id))
  const last=byId.get(study.visited[0])
  return <main className="wrap pad-page me-page">
    <PageTitle title="我的学习" over="MY LIBRARY">你的进度、笔记和练习保存在当前浏览器。换设备或切换离线版前，请先导出备份。</PageTitle>
    <div className="library-grid">
      <div className="library-main">
        {last&&<a className="resume-card" href={lessonLink(last.id)}><div><small>继续学习　·　{books[trackOf(last.id)].name} {sectionCode(last.id)}</small><h2>{last.title}</h2></div><ArrowRight size={24}/></a>}
        <div className="notebook-picks">{([['visited','最近浏览'],['stars','收藏'],['notes','笔记'],['done','已学完'],['lab','实验任务']] as const).map(([id,label])=><button key={id} aria-pressed={id===mode} onClick={()=>choose(id)}>{label}</button>)}</div>
        {mode==='lab'?missions.map(m=><a className="skill-row" href={labLink(m)} key={m.id}>{completed.includes(m)?<CheckCircle2 size={19} className="pass"/>:<span/>}<strong>{m.label}</strong><small>{books[m.track].name} · {completed.includes(m)?'已完成':'待完成'}</small><ChevronRight size={16}/></a>):
        ids.length?ids.map(id=>{
          const item=byId.get(id)
          if(!item)return null
          return <div key={id} className="notebook-row"><Row lesson={item} detail to={lessonLink(id,mode==='notes'?'note':'')}/>{mode==='notes'&&<p>{study.notes[id]}</p>}</div>
        }):<div className="empty-state">{mode==='notes'?<FilePenLine size={29}/>:<Bookmark size={29}/>}<h3>{({visited:'还没有浏览过课程',stars:'还没有收藏',notes:'还没有笔记',done:'还没有标记学完的课程'})[mode]}</h3><p>在课程页可以收藏、记笔记，或标记学习进度。</p><a className="link" href="#/courses">前往课程目录 <ArrowRight size={17}/></a></div>}
      </div>
      <aside className="notebook-stats">
        <h2>学习进度</h2>
        <div><span>已学完</span><strong>{study.done.length} / {byId.size} 节</strong></div>
        <progress value={study.done.length} max={byId.size}/>
        <div><span>已答对</span><strong>{answered.filter(q=>isCorrect(study,q.key)).length} / {questions.length} 题</strong></div>
        <div><span>实验任务</span><strong>{completed.length} / {missions.length}</strong></div>
        <div className="backup-controls">
          <button onClick={exportStudy}><Download size={16}/> 导出记录</button>
          <label><Upload size={16}/> 导入记录<input type="file" accept=".json,application/json" aria-label="导入记录" onChange={e=>{const f=e.target.files?.[0];if(f)selectFile(f);e.target.value=''}}/></label>
        </div>
      </aside>
    </div>
    {file&&<Popup title="合并学习记录" description="合并进度与收藏。同一节有多份笔记或答题记录时，保留本机版本。" close={()=>selectFile(undefined)} cls="import-dialog">
      <p>{file.name}</p><div className="inline-ctas"><button className="pill" onClick={async()=>{
        try{await importStudy(file);toast.success('已合并学习记录')}catch{toast.error('无法读取，请选用 Dockyard 导出的 JSON 文件')}
        selectFile(undefined)
      }}>确认合并</button><button className="link" onClick={()=>selectFile(undefined)}>取消</button></div>
    </Popup>}
  </main>
}
