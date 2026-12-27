import {useSyncExternalStore} from 'react'
import {toast} from 'sonner'
import {missions} from './labs'
import {byId,byQuestion} from './content'
type Answer = {choice:number;count:number;wrong:number}
export type RecordBook={
  version:1
  visited:string[]
  done:string[]
  stars:string[]
  notes:Record<string,string>
  answers:Record<string,Answer>
  skills:string[]
}
export const blank=():RecordBook=>({version:1,visited:[],done:[],stars:[],notes:{},answers:{},skills:[]})
function object(x:unknown):x is Record<string,unknown>{return typeof x==='object'&&x!==null&&!Array.isArray(x)}
const skills=new Set(missions.map(m=>m.track+'/'+m.id))
const unique=(a:string[])=>[...new Set(a)]
function ids(raw:unknown,special=false):string[]{
  if(!Array.isArray(raw))return []
  return unique(raw.filter(id=>typeof id==='string'&&(special?skills.has(id):byId.has(id)))).slice(0,special?skills.size:byId.size)
}
export function parseStudy(raw:string){
  if(raw.length>3_000_000)throw Error('学习记录文件过大')
  const s:unknown=JSON.parse(raw)
  if(!object(s)||s.version!==1||!object(s.notes)||!object(s.answers)||!Array.isArray(s.visited)||!Array.isArray(s.done)||!Array.isArray(s.stars))throw Error('请使用本站导出的学习记录')
  const next:RecordBook={...blank(),visited:ids(s.visited),done:ids(s.done),stars:ids(s.stars),skills:ids(s.skills,true)}
  for(const [id,note] of Object.entries(s.notes)){
    if(byId.has(id)&&typeof note==='string'&&note.trim())next.notes[id]=note.slice(0,5000)
  }
  for(const [key,x] of Object.entries(s.answers)){
    if(!byQuestion.has(key)||!object(x))continue
    const {choice,count,wrong}=x
    if(typeof choice==='number'&&[0,1,2].includes(choice)&&typeof count==='number'&&Number.isSafeInteger(count)&&count>=1&&typeof wrong==='number'&&Number.isInteger(wrong)&&wrong>=0&&wrong<=count)
      next.answers[key]={choice,count,wrong}
  }
  return next
}
export function mergeStudy(a:RecordBook,b:RecordBook):RecordBook{
  return {version:1,done:unique(a.done.concat(b.done)),stars:unique(a.stars.concat(b.stars)),skills:unique(a.skills.concat(b.skills)),visited:unique(a.visited.concat(b.visited)),
    notes:{...b.notes,...a.notes},answers:{...b.answers,...a.answers}}
}
const key='dockyard-progress-v1'
function read(){
  try{const s=localStorage.getItem(key);if(s)return parseStudy(s)}catch{}
  return blank()
}
let current=read(),failed=false
const listeners=new Set<()=>void>()
const notify=()=>listeners.forEach(cb=>cb())
function commit(fn:(prev:RecordBook)=>RecordBook){
  current=fn(failed?current:read())
  try{localStorage.setItem(key,JSON.stringify(current));failed=false}catch{
    if(!failed)toast.warning('浏览器未能保存记录。离开前请在「我的学习」中导出备份。')
    failed=true
  }
  notify()
}
if(typeof window!=='undefined')window.addEventListener('storage',e=>{
  if(!failed&&(e.key===key||!e.key)){current=read();notify()}
})
function subscribe(cb:()=>void){listeners.add(cb);return ()=>{listeners.delete(cb)}}
export function useStudy(){return useSyncExternalStore(subscribe,()=>current,()=>current)}
export const isCorrect=(s:RecordBook,key:string)=>!!s.answers[key]&&s.answers[key].choice===byQuestion.get(key)?.quiz[2]
export const visit=(id:string)=>{
  if(current.visited[0]===id||!byId.has(id))return
  commit(s=>({...s,visited:unique([id,...s.visited])}))
}
export function recordSkill(id:string){
  if(!current.skills.includes(id))commit(s=>({...s,skills:[...s.skills,id]}))
}
export function toggle(field:'stars'|'done',id:string){
  commit(s=>({...s,[field]:s[field].includes(id)?s[field].filter(v=>v!==id):[id,...s[field]]}))
  const on=current[field].includes(id)
  toast.success(field==='stars'?(on?'已加入收藏':'已取消收藏'):(on?'已标记学完':'已移回学习中'))
}
export function writeNote(id:string,text:string){
  commit(s=>{
    const notes={...s.notes}
    if(text.trim())notes[id]=text.slice(0,5000)
    else delete notes[id]
    return {...s,notes}
  })
}
export function submit(key:string,choice:number){
  const q=byQuestion.get(key)
  if(!q||![0,1,2].includes(choice))return
  commit(s=>{
    const prev=s.answers[key]
    const answer={choice,count:(prev?.count??0)+1,wrong:(prev?.wrong??0)+Number(q.quiz[2]!==choice)}
    return {...s,answers:{...s.answers,[key]:answer}}
  })
}
export function download(name:string,data:string,mime='text/plain'){
  const a=document.createElement('a'),url=URL.createObjectURL(new Blob([data],{type:mime+';charset=utf-8'}))
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),5000)
}
export const exportStudy=()=>download('Dockyard-'+new Date().toISOString().slice(0,10)+'.json',JSON.stringify(current,null,2),'application/json')
export async function importStudy(file:File){
  if(file.size>4_000_000)throw Error('文件太大')
  const backup=parseStudy(await file.text())
  commit(s=>mergeStudy(s,backup))
}
export function copy(text:string){
  if(!navigator.clipboard)return toast.error('此浏览器不支持直接复制，请选中文字复制。')
  navigator.clipboard.writeText(text).then(()=>toast.success('已复制')).catch(()=>toast.error('请选中文字后复制。'))
}
