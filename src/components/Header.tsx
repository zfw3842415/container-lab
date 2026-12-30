import {ReadingMusic} from './ReadingMusic'
import {CourseSwitcher, ShelfLink} from './CourseSwitcher'
import {useEffect,useState} from 'react'
import {ArrowUpRight,Check,ChevronRight,Menu,Monitor,Moon,Search,SlidersHorizontal,Sun,X} from 'lucide-react'
import {search} from '../content'
import {repository} from '../catalog'
import {Logo,Popup,Row} from './Shared'
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from './ui/dropdown-menu'
const menu=[['courses','课程目录'],['labs','实验室'],['practice','练习'],['me','我的学习']]
const options=[['light','浅色',Sun],['dark','深色',Moon],['system','自动',Monitor]] as const
function get(key:string,fallback:string){try{return localStorage.getItem(key)||fallback}catch{return fallback}}
function save(key:string,val:string){try{localStorage.setItem(key,val)}catch{}}
function Settings({close}:{close:()=>void}){
  const [theme,setTheme]=useState(get('dockyard-appearance','light'))
  const [reduce,setReduce]=useState(get('dockyard-motion','normal')==='reduce')
  const [scale,setScale]=useState(Number(get('dockyard-type','17'))||17)
  function update(t:string){setTheme(t);save('dockyard-appearance',t);document.documentElement.classList.toggle('dark',t==='dark'||(t==='system'&&matchMedia('(prefers-color-scheme:dark)').matches))}
  return <Popup title="阅读设置" description="正文、实验和工作台会随选择更新。" close={close} cls="prefs">
    <div className="pref-body"><h3>页面外观</h3><div className="pref-options">{options.map(([v,n,Icon])=>
      <button key={v} aria-pressed={theme===v} onClick={()=>update(v)}><Icon size={22}/>{n}</button>)}</div>
      <p>封面模型采用深色背景。自动模式会跟随系统外观。</p>
      <label className="font-range"><span>正文字号</span><output>{scale} px</output><input type="range" min="15" max="22" value={scale} onChange={e=>{const n=e.currentTarget.value;setScale(+n);save('dockyard-type',n);document.documentElement.style.setProperty('--read',n+'px')}}/></label>
      <div className="specimen">同一个镜像能启动多个独立实例。</div>
      <button className="pref-toggle" role="switch" aria-checked={reduce} onClick={()=>{setReduce(!reduce);save('dockyard-motion',reduce?'normal':'reduce');document.documentElement.classList.toggle('reduce',!reduce)}}>减弱动态效果<span>{reduce&&<Check size={12}/>}</span></button>
      <p>系统开启减弱动态效果时，课程也会减少过渡动画。</p>
    </div>
  </Popup>
}
export function SearchPanel({close}:{close:()=>void}){
  const [text,setText]=useState(''),[track,setTrack]=useState('')
  const items=search(text).filter(l=>l.id.startsWith(track))
  return <Popup title="搜索课程" description="按标题、术语、代码、小节编号或印刷页码搜索。" close={close} cls="search-panel">
    <div className="search-line"><Search size={20}/><input aria-label="搜索课程和术语" placeholder="试试 Compose、Pod、5.14 或 P. 217" type="search" value={text} onChange={e=>setText(e.target.value)} onKeyDown={e=>{
      const first=e.currentTarget.parentElement?.parentElement?.querySelector<HTMLAnchorElement>('.topic-row')
      if(e.key==='Enter'&&!e.nativeEvent.isComposing&&text.trim()&&first)first.click()
      if(e.key==='ArrowDown'&&first){e.preventDefault();first.focus()}
    }}/></div>
    <div className="search-filters"><div className="mini-pick">{[['','全部'],['d','Docker'],['c','Compose'],['k','Kubernetes']].map(([k,label])=><button key={k} aria-pressed={track===k} onClick={()=>setTrack(k)}>{label}</button>)}</div><small>{items.length} 节</small></div>
    {!text&&<div className="popular">{['Compose','cgroup','IPAM','CRI','RBAC','Pod','CSI','HPA'].map(s=><button onClick={()=>setText(s)} key={s}>{s}</button>)}</div>}
    <div className="search-results" key={text+track} onKeyDown={e=>{
      if(!['ArrowUp','ArrowDown'].includes(e.key))return
      e.preventDefault()
      const row=e.target as HTMLElement
      const next=(e.key==='ArrowUp'?row.previousElementSibling:row.nextElementSibling) as HTMLElement|null
      if(next)next.focus()
      else if(e.key==='ArrowUp')row.closest('[role=dialog]')?.querySelector('input')?.focus()
    }}>{items.map(l=><Row lesson={l} detail key={l.id} onChoose={close}/>)}
    {!items.length&&<div className="empty-state"><h3>没有找到相关课程</h3><p>可以缩短关键词或切换到全部课程。</p><button className="link" onClick={()=>{setText('');setTrack('')}}>清除筛选</button></div>}
    </div>
  </Popup>
}
export function Header({route}:{route:string}){
  const [popup,open]=useState(''),[mobile,setMobile]=useState(false)
  const home=!route||route==='home'
  const selected=({lesson:'courses',review:'courses',book:'courses',workbench:'labs'} as Record<string,string>)[route]||route
  const shut=()=>{open('');setMobile(false)}
  useEffect(()=>{
    const shortcuts=(e:KeyboardEvent)=>{
      const editable=e.target instanceof Element&&e.target.closest('input,textarea,select,[contenteditable=true]')
      if(e.defaultPrevented || e.isComposing)return
      if(document.querySelector('[role=dialog],dialog:modal,[data-slot=select-content],[data-slot=dropdown-menu-content]'))return
      if(((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k')||(!editable&&!e.ctrlKey&&!e.metaKey&&e.key==='/')){
        e.preventDefault();setMobile(false);open('search')
      }
    }
    const adjust=()=>{if(get('dockyard-appearance','light')==='system')document.documentElement.classList.toggle('dark',media.matches)}
    const media=matchMedia('(prefers-color-scheme:dark)')
    media.addEventListener('change',adjust)
    const desktop = matchMedia('(min-width: 721px)')
    const closeWideMenu = () => { if (desktop.matches) setMobile(false) }
    const size=Math.min(22,Math.max(15,+get('dockyard-type','17')||17))
    document.documentElement.style.setProperty('--read',size+'px')
    window.addEventListener('keydown',shortcuts)
    window.addEventListener('hashchange',shut)
    desktop.addEventListener('change',closeWideMenu)
    return ()=>{window.removeEventListener('keydown',shortcuts);window.removeEventListener('hashchange',shut);desktop.removeEventListener('change',closeWideMenu);media.removeEventListener('change',adjust)}
  },[])
  return <>
    <header className={'mast'+(home?' mast-home':'')+(mobile?' opened':'')}>
      <div className="header-in">
        <div className="cs-trail"><ShelfLink/><Logo/></div>
        <nav className="wide-menu" aria-label="主导航">{menu.map(([path,n])=><a key={path} href={'#/'+path} aria-current={path===selected?'page':undefined}>{n}</a>)}</nav>
        <div className="bar-tools">
        <ReadingMusic/>
        <CourseSwitcher current="container-lab"/>
          <button onClick={()=>{setMobile(false);open('search')}} aria-label="搜索课程" title="搜索课程 (Ctrl / ⌘ K)"><Search size={21}/></button>
          <button onClick={()=>{setMobile(false);open('prefs')}} aria-label="阅读设置" title="阅读设置"><SlidersHorizontal size={19}/></button>
          <span className="bar-pipe"/>
          <a className="bar-source" href={repository} target="_blank" rel="noreferrer" aria-label="GitHub 项目源码" title="GitHub 项目源码"><svg viewBox="0 0 24 24" width="21" height="21" fill="currentColor" aria-hidden="true"><path d="M12 .6a11.65 11.65 0 0 0-3.68 22.7c.58.11.8-.25.8-.56v-2.15c-3.25.72-3.93-1.39-3.93-1.39-.53-1.35-1.3-1.7-1.3-1.7-1.06-.72.09-.71.09-.71 1.16.08 1.78 1.2 1.78 1.2 1.04 1.8 2.73 1.27 3.4.98.1-.76.4-1.27.73-1.56-2.59-.3-5.31-1.3-5.31-5.77 0-1.28.45-2.32 1.19-3.13-.12-.3-.51-1.5.12-3.09 0 0 .98-.31 3.2 1.2a11.14 11.14 0 0 1 5.84 0c2.22-1.51 3.2-1.2 3.2-1.2.63 1.59.23 2.79.12 3.09.74.81 1.19 1.85 1.19 3.13 0 4.48-2.73 5.47-5.33 5.76.42.36.79 1.07.79 2.17v3.17c0 .31.2.68.8.56A11.65 11.65 0 0 0 12 .6Z"/></svg></a>
          <DropdownMenu open={mobile} onOpenChange={setMobile}>
            <DropdownMenuTrigger className="bar-menu" aria-label={mobile ? '收起导航' : '展开导航'}>
              {mobile ? <X size={22}/> : <Menu size={23}/>}
            </DropdownMenuTrigger>
            <DropdownMenuContent aria-labelledby={undefined} className="mobile-links" align="end" aria-label="手机导航">
              {menu.map(([path, name]) => (
                <DropdownMenuItem asChild key={path}>
                  <a href={'#/'+path} aria-current={path === selected ? 'page' : undefined}>
                    {name}{path === selected ? <Check size={17}/> : <ChevronRight size={16}/>}
                  </a>
                </DropdownMenuItem>
              ))}
              <DropdownMenuSeparator/>
              <DropdownMenuItem asChild>
                <a href={repository} target="_blank" rel="noreferrer">
                  GitHub 项目源码<ArrowUpRight size={17}/>
                </a>
              </DropdownMenuItem>
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      </div>
    </header>
    {popup==='prefs'&&<Settings close={shut}/>}
    {(popup==='search'||route==='search')&&<SearchPanel close={()=>{shut();if(location.hash==='#/search')location.hash='#/'}}/>}
  </>
}
