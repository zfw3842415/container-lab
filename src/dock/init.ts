import {draw,initial,type Pose} from './render'
import {clearMaterials} from './metal'
const by=(id:string)=>document.getElementById(id)!
const board=by('dock-model') as HTMLCanvasElement
const context=board.getContext('2d')!
const root=document.documentElement
const group=by('mode-control')
const caption=by('dock-caption')
const modes=[...group.querySelectorAll('button')]
const wait=by('launch-wait')
const retry=wait.querySelector('button')!
const status=wait.querySelector('span')!
const still=matchMedia('(prefers-reduced-motion: reduce)')
const reduce=()=>still.matches||root.classList.contains('reduce')
const state:Pose={...initial}
const target:Pose={...initial}
const velocity:Pose={yaw:0,elevation:0,lift:0,phase:0,pair:0}
const labels=[
  '镜像由只读层叠加而成，最上层是应用文件',
  '同一镜像可启动多个容器，各有自己的可写层',
  '应用与 Redis 在同一网络中通过服务名通信',
  '三个 Pod 副本，共同承接一个服务的请求'
]
let timer=0,eviction=0,frame=0,previous=0,visible=true,drag:number|null=null,ox=0,oy=0,startAngle=0,startElev=0,last=0,rate=0
const clamp=(n:number,l:number,r:number)=>Math.max(l,Math.min(r,n))
function choose(i:number){
  modes.forEach((b,n)=>b.setAttribute('aria-pressed',String(n===i)))
  group.style.setProperty('--sel',(i*100)+'%')
  caption.querySelector('span')!.textContent=labels[i]
  caption.querySelector('svg')!.style.display='none'
  target.phase=Math.min(1,i-1)
  if(i>=2)target.pair=i===2?1:0
  board.setAttribute('aria-label',labels[i]+'。左右拖动或使用方向键旋转，双击复位。')
  if(i>=2)target.elevation=i===2?.565:.52
  else target.elevation=initial.elevation
  run()
}
function setY(value:number){target.elevation=clamp(value,.145,.875)}
for(const [i,b] of modes.entries())b.addEventListener('click',()=>choose(i))
function reset(){
  target.yaw=initial.yaw+Math.round((state.yaw-initial.yaw)/(2*Math.PI))*Math.PI*2
  target.elevation=target.phase===1?(target.pair?.565:.52):initial.elevation
  run()
}
board.addEventListener('keydown',e=>{
  if(e.key==='ArrowLeft')target.yaw-=Math.PI/12
  else if(e.key==='ArrowRight')target.yaw+=Math.PI/12
  else if(e.key==='ArrowUp')setY(target.elevation+.085)
  else if(e.key==='ArrowDown')setY(target.elevation-.085)
  else if(e.key==='Home'||e.key==='Enter')reset()
  else return
  e.preventDefault();run()
})
board.addEventListener('pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return
  board.setPointerCapture(e.pointerId)
  drag=e.pointerId;ox=e.clientX;oy=e.clientY;last=e.timeStamp;rate=0
  startAngle=target.yaw=state.yaw;startElev=target.elevation=state.elevation
})
board.addEventListener('pointermove',e=>{
  if(e.pointerId!==drag)return
  const yaw=startAngle-(e.clientX-ox)*5/board.clientWidth
  const elapsed=Math.max(8,e.timeStamp-last)
  rate=rate*.32+.68*clamp((yaw-target.yaw)*1000/elapsed,-6,6);last=e.timeStamp
  target.yaw=yaw
  if(e.pointerType!=='touch')setY(startElev+(e.clientY-oy)*2/board.clientHeight)
  run()
})
function end(e:PointerEvent){
  if(e.pointerId!==drag)return
  if(e.type==='pointerup'&&!reduce()&&e.timeStamp-last<95)target.yaw+=rate*.108
  drag=null;run()
}
for(const ev of ['lostpointercapture','pointercancel','pointerup'] as const)board.addEventListener(ev,end)
board.addEventListener('dblclick',reset);by('dock-reset').addEventListener('click',reset)
function render(time:number){
  frame=0
  if(!visible||document.hidden||root.classList.contains('inside'))return
  const dt=Math.min(.048,(time-previous)/1000||.016)
  previous=time
  let moving=false
  for(const key of Object.keys(state) as (keyof Pose)[]){
    const diff=state[key]-target[key],v=velocity[key]
    // Exact solution of a critically damped spring. Motion can reverse without a jump.
    const omega=key==='phase'||key==='pair'?11.5:drag!==null?45:key==='lift'?9:16
    const e=Math.exp(-omega*dt)
    if(reduce()||Math.abs(diff)+Math.abs(v)/omega<.0006){
      state[key]=target[key];velocity[key]=0
    }else{
      state[key]=target[key]+(diff+(v+omega*diff)*dt)*e
      velocity[key]=(v-omega*(v+omega*diff)*dt)*e
      moving=true
    }
  }
  const rect=board.getBoundingClientRect()
  const pixel=Math.min(Math.max(devicePixelRatio||1,1.75),2.25,1500/Math.max(1,rect.width))
  const width=Math.round(rect.width*pixel),height=Math.round(rect.height*pixel)
  if(!width||!height)return
  if(board.width!==width||board.height!==height){board.width=width;board.height=height}
  draw(context,width,height,state)
  if(moving)run()
}
function run(){
  if(!frame&&visible&&!root.classList.contains('inside'))frame=requestAnimationFrame(render)
}
function stop(){
  if(frame)cancelAnimationFrame(frame)
  frame=0;previous=0
}
function navigate(){
  const inside=!!location.hash&&!['#/','#/home'].includes(location.hash)
  const failed=!!root.dataset.failed
  root.classList.toggle('inside',inside)
  clearTimeout(timer)
  wait.hidden=root.classList.contains('app-ready')||(!failed&&!inside)
  retry.hidden=!failed
  wait.querySelector('a')!.hidden=!inside
  status.textContent=failed?'课程资源加载失败，请检查网络。':'正在打开课程…'
  if(!wait.hidden&&!failed)timer=window.setTimeout(()=>{
    status.textContent='课程仍在加载，可以回到首页或重试。'
    retry.hidden=false
  },12000)
  clearTimeout(eviction)
  if(inside){
    stop()
    eviction=window.setTimeout(clearMaterials,35000)
  }else run()
}
retry.addEventListener('click',()=>location.reload())
new ResizeObserver(run).observe(board)
new IntersectionObserver(entries=>{
  visible=entries[0].isIntersecting
  if(visible)run();else stop()
}).observe(board)
window.addEventListener('hashchange',navigate)
window.addEventListener('dock-ready',navigate)
window.addEventListener('dock-failed',navigate)
document.addEventListener('visibilitychange',()=>document.hidden?stop():run())
still.addEventListener('change',run)
if(!reduce()){state.yaw+=.285;state.lift=.39}
navigate()
