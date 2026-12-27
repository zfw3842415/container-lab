import {parseDocument,stringify} from 'yaml'

export const topicIds=['startup','connect','env','store','profile','expose'] as const
export type Topic=typeof topicIds[number]
export type Draft={source:string;vars:string;tools:boolean}
export type Config={
  project:string
  webHost:string
  webPort:number
  published:number
  target:number
  webNets:string[]
  redisNets:string[]
  mount:string
  gated:boolean
  probes:boolean
  tool:boolean
  preview:string
  vars:Record<string,string>
}
export type Validation={ok:true;config:Config}|{ok:false;reason:string;where:'source'|'vars';line?:number}
export function preset(topic:Topic,solution=false):Draft{
  const is=(s:Topic)=>!solution&&topic===s
  const env=topic==='env'?'$'+'{STORE_HOST:-localhost}':'redis'
  const source=[
    'name: dockyard',
    'services:',
    '  counter:',
    '    image: counter-lab:1.0',
    '    ports:',
    '      - "127.0.0.1:8080:'+(is('expose')?'80':'8080')+'"',
    '    environment:',
    '      COUNTER_MODE: redis',
    '      REDIS_HOST: '+env,
    '      REDIS_PORT: "6379"',
    '    depends_on:',
    '      redis:',
    '        condition: '+(is('startup')?'service_started':'service_healthy'),
    '    networks: '+(is('connect')?'[front]':'[front, data]'),
    '',
    '  redis:',
    '    image: redis:7-alpine',
    '    command: ["redis-server", "--appendonly", "yes", "--appendfsync", "always"]',
    '    healthcheck:',
    '      test: ["CMD", "redis-cli", "ping"]',
    '      interval: 2s',
    '      timeout: 1s',
    '      retries: 5',
    '    networks: [data]',
    ...(!is('store')?['    volumes:','      - visits:/data']:[]),
    ...(topic==='profile'?[
      '',
      '  inspect:',
      '    image: redis:7-alpine',
      '    command: ["redis-cli", "-h", "redis", "ping"]',
      '    profiles: [tools]',
      '    networks: [data]',
      '    depends_on:',
      '      redis:',
      '        condition: service_healthy',
    ]:[]),
    '',
    'networks:',
    '  front: {}',
    '  data:',
    '    internal: true',
    'volumes:',
    '  visits: {}',
  ].join('\n')
  return {source,vars:topic==='env'?is('env')?'# 请设置 Redis 的服务名\nSTORE_HOST=':'STORE_HOST=redis':'# 这里的变量只能被 YAML 显式引用',tools:topic==='profile'&&solution}
}

type Obj=Record<string,unknown>
function ok(test:unknown,message:string):asserts test {
  if(!test)throw Error(message)
}
function map(x:unknown,path:string):Obj{
  ok(x!==null&&typeof x==='object'&&!Array.isArray(x),path+' 应为字段映射，请检查缩进。')
  return x as Obj
}
function fields(obj:Obj,allowed:string[],at:string){
  for(const k of Object.keys(obj))ok(allowed.includes(k),at+' 中的 '+k+' 超出此实验的范围。')
}
function safe(x:unknown,depth=0){
  if(x===null||typeof x!=='object')return
  ok(depth<9,'请减少 YAML 嵌套层级。')
  for(const [key,value] of Object.entries(x)){
    ok(!['__proto__','constructor','prototype','<<'].includes(key),'请使用简单的字段名。')
    safe(value,depth+1)
  }
}
function varsOf(text:string){
  ok(text.length<=1800,'请将 .env 限制在 1800 字符。')
  const data=Object.create(null) as Record<string,string>
  for(const [i,s] of text.split(/\r?\n/).entries()){
    if(!s.trim()||s.trim().startsWith('#'))continue
    const parts=s.trim().match(/^([A-Za-z_]\w*)\s*=\s*(\S*)$/)
    ok(parts&&/^[\w.:-]*$/.test(parts[2]),'.env 第 '+(i+1)+' 行请输入 NAME=value，值使用简单的未加引号字符串。')
    data[parts[1]]=parts[2]
  }
  return data
}
export function interpolate(s:string,vars:Record<string,string>){
  const result=s.replace(/\$\{([A-Za-z_]\w*)(?:(:-|-)([\w.:-]*))?\}/g,(_match,k:string,op:string|undefined,fallback:string)=>{
    const v=Object.hasOwn(vars,k)?vars[k]:undefined
    if(!op)return v??''
    return op===':-'?v||fallback:v??fallback
  })
  ok(!result.includes('$'),'只支持带花括号的单层变量、- 和 :- 默认值写法。')
  return result
}
function list(x:unknown,where:string):string[]{
  ok(Array.isArray(x)&&x.length&&x.every(n=>typeof n==='string'),where+' 应为非空的字符串列表。')
  return x as string[]
}
function port(n:unknown){
  ok(/^\d+$/.test(String(n))&&Number(n)>=1&&Number(n)<=65535,'端口范围是 1 到 65535。')
  return Number(n)
}
function resolveConfig(root:Obj,draft:Draft,vars:Record<string,string>):Config{
  fields(root,['name','services','networks','volumes'],'顶层')
  const project=String(root.name??'dockyard')
  ok(/^[a-z0-9][a-z0-9_-]{0,55}$/.test(project),'项目名应以小写字母或数字开头，只使用小写字母、数字、下划线和短横线。')
  const services=map(root.services,'services'),networks=map(root.networks,'networks'),volumes=map(root.volumes??{},'volumes')
  fields(services,['counter','redis','inspect'],'services')
  ok(Object.keys(networks).length<=6&&Object.keys(volumes).length<=6,'教学模型最多支持六个网络和六个卷。')
  for(const [name,spec] of Object.entries(networks)){
    const details=map(spec??{},'networks.'+name)
    fields(details,['internal'],'networks.'+name)
    ok(spec===null||details.internal===undefined||typeof details.internal==='boolean','internal 需要布尔值。')
  }
  for(const [name,spec] of Object.entries(volumes)){
    ok(/^[a-zA-Z0-9_][\w.-]*$/.test(name),'请使用简单的卷名。')
    fields(map(spec??{},'volumes.'+name),[],'volumes.'+name)
  }
  function nets(v:unknown,where:string){
    const names=list(v,where+'.networks')
    for(const n of names)ok(Object.hasOwn(networks,n),'没有声明网络 '+n+'。请在顶层 networks 中声明。')
    return [...new Set(names)]
  }
  const web=map(services.counter,'services.counter'),redis=map(services.redis,'services.redis')
  fields(web,['image','ports','environment','networks','depends_on'],'counter')
  fields(redis,['image','command','healthcheck','networks','volumes'],'redis')
  ok(web.image==='counter-lab:1.0'&&redis.image==='redis:7-alpine','本实验只识别示例中的 counter 和 redis 镜像。')
  ok(list(redis.command,'redis.command').join(' ')==='redis-server --appendonly yes --appendfsync always','请保留示例的 Redis 持久化启动参数。')
  const links=list(web.ports,'counter.ports')
  const binding=links[0].match(/^127\.0\.0\.1:(\d+):(\d+)$/)
  ok(links.length===1&&binding,'本实验只发布一个回环端口，示例为 "127.0.0.1:8080:8080"。')
  const environment=map(web.environment,'counter.environment')
  fields(environment,['REDIS_HOST','REDIS_PORT','COUNTER_MODE'],'counter.environment')
  ok(environment.COUNTER_MODE==='redis','请保留共享 Redis 模式。')
  const webHost=String(environment.REDIS_HOST??'redis')
  ok(/^[\w.-]*$/.test(webHost),'REDIS_HOST 应为服务名或主机名。')
  const webPort=port(environment.REDIS_PORT??6379)
  function condition(x:unknown){
    if(x===undefined)return false
    if(Array.isArray(x)){
      ok(x.length===1&&x[0]==='redis','示例只接受 depends_on: [redis] 或等效的长形式。')
      return false
    }
    const dependencies=map(x,'depends_on')
    fields(dependencies,['redis'],'depends_on')
    const target=map(dependencies.redis,'depends_on.redis')
    fields(target,['condition'],'depends_on.redis')
    ok(['service_healthy','service_started'].includes(String(target.condition)),'请使用 service_started 或 service_healthy。')
    return target.condition==='service_healthy'
  }
  const gated=condition(web.depends_on),probes=redis.healthcheck!==undefined
  if(probes){
    const health=map(redis.healthcheck,'redis.healthcheck')
    fields(health,['test','interval','timeout','retries'],'healthcheck')
    ok(list(health.test,'healthcheck.test').join(' ')==='CMD redis-cli ping','只模拟 ["CMD", "redis-cli", "ping"] 这条检查。')
    for(const key of ['interval','timeout'])if(key in health)ok(/^[1-9]\d*(ms|s|m)$/.test(String(health[key])),'请用 2s 这样的时间间隔。')
    if('retries' in health)ok(Number.isInteger(health.retries)&&Number(health.retries)>0,'retries 必须是正整数。')
  }
  const webNets=nets(web.networks,'counter'),redisNets=nets(redis.networks,'redis')
  let mount=''
  if(redis.volumes!==undefined){
    const mounted=list(redis.volumes,'redis.volumes'),match=mounted[0].match(/^([\w.-]+):\/data$/)
    ok(mounted.length===1&&match,'请用卷名挂载到 /data，例如 visits:/data。')
    mount=match[1]
    ok(Object.hasOwn(volumes,mount),'请在顶层 volumes 中声明 '+mount+'。')
  }
  let tool=false
  if(services.inspect!==undefined){
    const client=map(services.inspect,'inspect')
    fields(client,['image','profiles','networks','command','depends_on'],'inspect')
    ok(client.image===redis.image&&list(client.command,'inspect.command').join(' ')==='redis-cli -h redis ping','请保留示例诊断服务的镜像和命令。')
    ok(list(client.profiles,'inspect.profiles').join(' ')==='tools','只模拟 tools 配置组。')
    ok(condition(client.depends_on),'诊断服务在 Redis 健康后才会运行。')
    ok(nets(client.networks,'inspect').some(n=>redisNets.includes(n)),'诊断服务与 Redis 需要共享网络。')
    tool=draft.tools
    if(!tool)delete services.inspect
  }
  ok(probes||(!gated&&!tool),'service_healthy 依赖 Redis 的健康检查。请先补回 healthcheck。')
  return {project,webHost,webPort,webNets,redisNets,mount,gated,probes,tool,published:port(binding[1]),target:port(binding[2]),preview:stringify(root,{lineWidth:0}),vars}
}
export function parse(draft:Draft):Validation{
  let where:'source'|'vars'='vars'
  try{
    const vars=varsOf(draft.vars)
    where='source'
    ok(draft.source.length<=9000&&draft.source.split('\n').length<=180,'请将清单限制在 9000 字符、180 行内。')
    const doc=parseDocument(draft.source,{schema:'core',uniqueKeys:true,prettyErrors:false})
    const problem=doc.errors[0]||doc.warnings[0]
    if(problem)return {ok:false,where,line:draft.source.slice(0,problem.pos[0]).split('\n').length,reason:'无法解析 YAML，请检查缩进、引号、标签与重复字段。'}
    const data:unknown=doc.toJS({maxAliasCount:0})
    safe(data)
    function expand(x:unknown):unknown{
      if(typeof x==='string')return interpolate(x,vars)
      if(x&&typeof x==='object'){
        if(Array.isArray(x))return x.map(expand)
        return Object.fromEntries(Object.entries(x).map(([key,val])=>[key,expand(val)]))
      }
      return x
    }
    return {ok:true,config:resolveConfig(map(expand(data),'根节点'),draft,vars)}
  }catch(e){
    return {ok:false,where,reason:e instanceof Error&&!/alias|tag|stack/i.test(e.message)?e.message:'请使用无别名、无自定义标签的简单 YAML。'}
  }
}
