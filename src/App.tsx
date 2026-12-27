import {Component,lazy,Suspense,useEffect,useLayoutEffect,useState,type ReactNode} from 'react'
import {Toaster} from 'sonner'
import {ArrowLeft,LoaderCircle} from 'lucide-react'
import {Header} from './components/Header'
import {SiteFooter} from './components/Shared'
import {Courses,Home,Labs,Review} from './components/Courses'
import {Notebook,Practice} from './components/Practice'
import {LessonPage} from './components/LessonPage'
import {books,chapters} from './catalog'
import {byId} from './content'
import {recordSkill} from './store'
import type {Course} from './model'

const Versions=lazy(()=>import('./components/Versions').then(m=>({default:m.Versions})))
const Control=lazy(()=>import('./control/Control'))
const Compose=lazy(()=>import('./compose/Compose'))
const Builder=lazy(()=>import('./builder/Builder'))
const Bridge=lazy(()=>import('./components/Bridge'))
const Reader=lazy(()=>import('./reader/Reader'))
const creditK=(id:string)=>recordSkill('kube/'+id)
const creditC=(id:string)=>recordSkill('compose/'+id)
const creditD=(id:string)=>recordSkill('docker/'+id)
function NotFound(){
  return <main className="narrow empty-state"><h1>没有找到这个页面</h1><p>可能是地址不完整。可以从目录继续阅读。</p><a className="link" href="#/courses"><ArrowLeft size={16}/> 返回目录</a></main>
}
function Waiting(){
  const [long,show]=useState(false)
  useEffect(()=>{const timer=setTimeout(()=>show(true),7500);return()=>clearTimeout(timer)},[])
  return <div role="status" className="chunk-wait"><LoaderCircle size={23}/>正在载入模块…{long&&<button className="link" onClick={()=>location.reload()}>重试</button>}</div>
}
class Boundary extends Component<{children:ReactNode},{failed:boolean}>{
  state={failed:false}
  static getDerivedStateFromError(){return {failed:true}}
  render(){return this.state.failed?<main className="narrow empty-state"><h1>未能打开此页面</h1><p>请检查网络后重试，已保存的进度会保留。</p><div className="inline-ctas"><button className="pill" onClick={()=>location.reload()}>重新打开</button><a className="link" href="#/">返回首页</a></div></main>:this.props.children}
}
function path(){return location.hash.replace(/^#\/?/,'').split('/')}
function Page({parts:[route='',id='',sub='',extra='']}:{parts:string[]}){
  const lesson=byId.get(id),track=id==='kube'?'kube':'docker'
  switch(route){
    case '':case 'home':case 'search':return <Home/>
    case 'courses':return <Courses track={id as Course} focus={sub||undefined}/>
    case 'lesson':return lesson?<LessonPage lesson={lesson} tab={sub}/>:<NotFound/>
    case 'review':return chapters.some(c=>c.id===id)?<Review id={id}/>:<NotFound/>
    case 'practice':return <Practice filter={id}/>
    case 'labs':return <Labs/>
    case 'versions':return <Versions track={id==='compose'?'compose':track}/>
    case 'bridge':return <Bridge/>
    case 'book':{
      if(id!==track)return <NotFound/>
      const page=Math.max(1,Math.min(books[track].last,Number.parseInt(sub,10)||1))
      return <Reader track={track} page={page} back={byId.has(extra)?extra:undefined}/>
    }
    case 'me':return <Notebook/>
    case 'workbench':
      if(id==='kube')return <Control key={sub} preset={sub} onComplete={creditK}/>
      if(id==='compose')return <Compose key={sub} preset={sub} onComplete={creditC}/>
      if(id==='docker')return <Builder key={sub} preset={sub} onComplete={creditD}/>
      return <NotFound/>
    default:return <NotFound/>
  }
}
const titles:Record<string,string>={versions:'版本与实践',courses:'课程目录',labs:'实验室',practice:'随堂练习',me:'我的学习',book:'原书对照',bridge:'从代码到服务',search:'搜索课程',review:'本章回顾'}
export function App(){
  const [parts,update]=useState(path)
  const [route='',id='',sub='']=parts
  const home=route===''||route==='home'
  const screen=route==='workbench'||route==='book'?sub:''
  useLayoutEffect(()=>{
    const onHash=()=>update(path())
    window.addEventListener('hashchange',onHash)
    document.documentElement.classList.add('app-ready')
    window.dispatchEvent(new Event('dock-ready'))
    return ()=>window.removeEventListener('hashchange',onHash)
  },[])
  useLayoutEffect(()=>{
    if(!sub||route!=='lesson')window.scrollTo({top:0,behavior:'instant'})
    const name=route==='lesson'?byId.get(id)?.title:route==='workbench'?(id==='kube'?'Kubernetes':id==='compose'?'Compose':'Docker')+' 工作台':titles[route]
    document.title=home?'Dockyard · 从容器到集群':(name||'课程')+' · Dockyard'
    const theme=document.querySelector('meta[name="theme-color"]')
    theme?.setAttribute('content',home?'#0c0e11':document.documentElement.classList.contains('dark')?'#101216':'#ffffff')
  },[route,id,screen])
  return <>
    <Header route={route}/>
    <div className={'page-surface'+(home?' page-home':'')} key={route+'/'+id}>
      <Boundary><Suspense fallback={<Waiting/>}><Page parts={parts}/></Suspense></Boundary>
    </div>
    {route!=='book'&&<SiteFooter/>}
    <Toaster position="bottom-center" closeButton duration={2500} offset={24} toastOptions={{style:{background:'var(--ink)',color:'var(--panel)',border:'none',fontFamily:'var(--ui)',fontSize:'14px'}}}/>
  </>
}
