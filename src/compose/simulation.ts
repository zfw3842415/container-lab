import {parse,preset,type Config,type Draft,type Topic} from './config'

export type Activity={label:string;message:string;kind:'normal'|'good'|'warn'}
type State={
  topic:Topic
  config:Config
  applied:Draft
  phase:number  // down, allocated, redis started, healthy, all ready
  disks:Record<string,number>
  value:number
  restored:boolean
  visits:number
  entries:Activity[]
  completed:boolean
}
export type {State}
const disk=(c:Config)=>c.mount?c.project+'_'+c.mount:''
export const address=(c:Config)=>'127.0.0.1:'+c.published
export function facts(s:State){
  const c=s.config
  const redisUp=s.phase>=2,accepts=s.phase>=3
  const canRun=s.phase>=(c.gated?4:2)
  const network=c.webNets.find(n=>c.redisNets.includes(n))
  const toolReady=c.tool&&s.phase===4
  const route=!!network&&c.webHost==='redis'&&c.webPort===6379
  const appReady=canRun&&accepts&&route
  const tunnel=canRun&&c.target===8080
  const reachable=appReady&&tunnel
  const redis=s.phase===0?'已移除':!redisUp?'已创建':!c.probes?'运行中':accepts?'健康':'检查中'
  const web=s.phase===0?'已移除':!canRun?c.gated?'等待健康检查':'已创建':appReady?'可以计数':'进程运行中'
  const error=!canRun?'应用还没有启动。先推进启动步骤。':
    !tunnel?'流量被送到容器的 '+c.target+' 端口，应用实际监听 8080。':
    !accepts?'Redis 进程已启动，但还没有准备好接收连接。':
    !network?'两个服务没有共同网络。counter 不能通过内部 DNS 访问 redis。':
    c.webHost!=='redis'?(c.webHost==='localhost'||c.webHost==='127.0.0.1'?'回环地址指向 counter 自己。设置 REDIS_HOST=redis 以访问另一个容器。':'在共享网络找不到名为 '+(c.webHost||'空字符串')+' 的服务。'):
    c.webPort!==6379?'应用访问的端口与 Redis 监听的 6379 不一致。':''
  return {redisUp,accepts,canRun,network,toolReady,appReady,reachable,tunnel,route,redis,web,error,disk:disk(c)}
}
export type Action={kind:'apply';draft:Draft;config:Config}|{kind:'step'|'request'|'down'|'up'|'purge'}
export function transition(s:State,a:Action):State{
  const next={...s}
  function log(label:string,message:string,kind:Activity['kind']='normal'){
    next.entries=[{label,message,kind},...s.entries].slice(0,24)
    return next
  }
  if(a.kind==='up'||a.kind==='apply'){
    const config=a.kind==='apply'?a.config:s.config
    if(a.kind==='apply')next.applied=a.draft
    const name=disk(config),stored=s.disks[name]??0
    next.config=config
    next.phase=1
    next.visits=0
    next.restored=s.phase===0&&!!name&&stored>0
    next.value=stored
    const command='compose '+(config.tool?'--profile tools ':'')+'up'
    return log(command,'为 '+config.project+' 准备网络与存储。'+(name?(stored?'重新挂载 '+name+'，发现上次保存的计数 '+stored+'。':'挂载具名卷 '+name+'。'):'镜像的 /data 未绑定具名卷，新容器使用新的匿名卷。'))
  }
  if(a.kind==='down'||a.kind==='purge'){
    if(s.phase===0)return s
    next.phase=0;next.value=0;next.restored=false
    const name=disk(s.config)
    if(a.kind==='purge'){
      next.disks={...s.disks}
      delete next.disks[name]
      return log('compose down -v','模拟移除服务、网络和本项目的练习卷。下次创建会从 0 开始。','warn')
    }
    return log('compose down','模拟移除容器与项目网络。'+(name?'卷 '+name+' 仍保留 '+s.value+'。':'匿名卷可能仍在主机上，但新的 up 不会自动找到之前的匿名卷。'))
  }
  const c=s.config
  if(a.kind==='step'){
    if(s.phase===0||s.phase>=4)return s
    next.phase++
    if(next.phase===2)return log('redis · start',c.gated?'Redis 的进程已启动，counter 仍在等健康检查。':'counter 与 Redis 都已启动。现在发送请求，观察服务尚未就绪的窗口。',c.gated?'normal':'warn')
    if(next.phase===3)return log(c.probes?'redis · PONG':'redis · ready','Redis 开始接收请求。'+(c.gated?'健康条件已满足，下一步会启动 counter。':'已运行的应用可在新请求中尝试连接。'))
    const f=facts(next)
    if(f.toolReady&&s.topic==='profile')next.completed=true
    return log('compose · up',f.toolReady?'inspect 返回 PONG 后以 0 退出。其余两个服务仍在运行。':
      f.reachable?'已启动全部选中服务。向 '+address(c)+' 发出请求，检查计数是否增加。':
      '进程已经启动。发一次请求定位失败环节。',f.reachable?'good':'warn')
  }
  const f=facts(s)
  if(!f.reachable)return log(f.tunnel?'HTTP 503':'连接失败',f.error,'warn')
  next.value++;next.visits++
  if(f.disk)next.disks={...s.disks,[f.disk]:next.value}
  if(s.topic==='startup'?c.gated:s.topic==='store'?s.restored:s.topic==='profile'?f.toolReady:
    s.topic==='env'?s.applied.source.includes('$'+'{STORE_HOST')&&c.vars.STORE_HOST==='redis':true)next.completed=true
  return log('HTTP 200','counter 通过 '+f.network+' 网络访问 redis:6379。INCR 返回 '+next.value+'。'+(s.topic==='store'&&f.disk&&!s.restored?'现在执行 down，再 up 并访问一次。':''),'good')
}
export function init(topic:Topic):State{
  const applied=preset(topic),parsed=parse(applied)
  if(!parsed.ok)throw Error(parsed.reason)
  const s:State={topic,applied,config:parsed.config,phase:0,disks:{},value:0,restored:false,visits:0,entries:[],completed:false}
  let out=transition(s,{kind:'up'})
  while(out.phase<(topic==='startup'?2:4))out=transition(out,{kind:'step'})
  return out
}
export const objectives:Record<Topic,string>={
  startup:'让 counter 等到 Redis 健康再启动，然后发出一次成功的请求。',
  connect:'让 counter 和 redis 加入同一个网络，验证服务名可以连通。',
  env:'保持变量表达式，在 .env 中设置 STORE_HOST，让请求到达 redis。',
  store:'把具名卷挂载到 /data。写入一次，执行 down 和 up，再发请求验证旧计数保留。',
  profile:'启用 tools 配置组，让诊断容器 inspect 运行并收到 PONG。',
  expose:'修正主机到容器的端口映射，向应用发送一次成功的请求。',
}
export const hints:Record<Topic,string>={
  startup:'短形式或 service_started 只保证依赖先启动。为 redis 配好探针后，把 condition 改为 service_healthy。',
  connect:'展开两个服务的 networks。redis 在 data 中，counter 只在 front，把 data 加到后者。',
  env:'默认值表达式在变量未定义或为空时使用 localhost。编辑 .env，将 STORE_HOST 设为 redis。',
  store:'写在最外层的 volumes 只声明资源。还要在 redis 服务中加入 volumes 数组，指定 visits:/data。',
  profile:'inspect 只在 tools 配置组启用时参与这个项目的整体启动。选中 tools 并应用。',
  expose:'第三段是容器内部的目标端口。把 127.0.0.1:8080:80 改为 127.0.0.1:8080:8080。',
}
