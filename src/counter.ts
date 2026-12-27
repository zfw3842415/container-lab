export type Mode='local'|'redis'
export type Pod={name:string;visits:number;ready:boolean}
export type Delivery={id:number;instance:string;mode:Mode;status:200|503|0;count:number|null}
export type Counter={
  mode:Mode;pods:Pod[];serial:number;redis:number;connected:boolean;turn:number;history:Delivery[];message:string;flow:Delivery|null
}
export type Event={kind:'request'|'connection'|'reset'}|{kind:'mode';mode:Mode}|{kind:'scale';n:number}|{kind:'replace'|'ready';index:number}
const pod=(i:number):Pod=>({name:'web-'+String(i).padStart(2,'0'),visits:0,ready:true})
export function start(mode:Mode='local'):Counter{
  return {mode,pods:[pod(1),pod(2)],serial:2,redis:0,connected:true,turn:0,history:[],flow:null,
    message:mode==='local'?'先连发三次请求。留意哪个副本接手，以及两次相同的读数来自哪里。':'对比响应中的实例名与计数。接手的副本会变，共享的键保持不变。'}
}
// Deliberately separate endpoint convergence from a single failing request.
// Choosing round robin is for reproducible instruction, not a k8s guarantee.
export function transition(s:Counter,e:Event):Counter{
  const next={...s,flow:null as Delivery|null,pods:s.pods.map(p=>({...p}))}
  if(e.kind==='reset')return start(s.mode)
  if(e.kind==='mode'){
    if(s.mode===e.mode)return s
    next.mode=e.mode;next.turn=0
    next.pods=next.pods.map(()=>pod(++next.serial))
    next.connected=true
    next.message='切换模式相当于更新环境变量并替换全部应用副本。进程内计数清零，Redis 中的键仍在，模拟网络恢复正常。'
  }
  if(!s.connected&&(e.kind==='scale'||e.kind==='ready'||e.kind==='replace'))return s
  if(e.kind==='scale'){
    if(!Number.isInteger(e.n)||e.n<1||e.n>4||s.pods.length===e.n)return s
    if(e.n<s.pods.length)next.pods.length=e.n
    while(next.pods.length<e.n)next.pods.push(pod(++next.serial))
    next.message=e.n<s.pods.length?'缩容完成。被移除副本的进程内计数随进程消失，Redis 的键与应用副本独立。':'新副本已加入服务。它有全新的内存，通过服务名 redis 可以访问已有的共享计数。'
  }
  if(e.kind==='ready'||e.kind==='replace'){
    const p=next.pods[e.index]
    if(!p)return s
    if(e.kind==='ready'){
      p.ready=!p.ready
      next.message=p.ready?p.name+' 再次成为候选后端。':p.name+' 暂时未就绪。更新端点后，下一条新连接会避开它。'
    }else{
      next.pods[e.index]=pod(++next.serial)
      next.message=p.name+' 退出，'+next.pods[e.index].name+' 已就绪。'+(s.mode==='local'?'它从 0 开始计数。':'前一副本写入 Redis 的值不受影响。')
    }
  }
  if(e.kind==='connection'){
    if(s.mode!=='redis')return s
    next.connected=!s.connected
    next.message=next.connected?'恢复了到 Redis 的连接。探针通过后，应用副本重新接收请求。':'模拟 Redis 网络中断，暂时保留上一次端点列表。现在发出请求，观察探针结果传播之前会发生什么。'
    if(next.connected)next.pods.forEach(p=>p.ready=true)
  }
  if(e.kind==='request'){
    const candidates=next.pods.filter(p=>p.ready),p=candidates.length?candidates[next.turn%candidates.length]:undefined
    const item:Delivery={id:(s.history[0]?.id??0)+1,instance:p?.name||'',mode:s.mode,status:0,count:null}
    if(!p){
      next.message='服务没有可用端点。请求未到达应用，因此没有 HTTP 响应，计数也没有变化。'
    }else{
      next.turn++
      if(s.mode==='redis'&&!s.connected){
        item.status=503;next.pods.forEach(x=>x.ready=false)
        next.message='应用访问 Redis 失败，返回 503。此刻探针的失败结果也已传播，所有应用端点退出转发。再试一次观察区别。'
      }else{
        item.status=200;item.count=s.mode==='local'?++p.visits:++next.redis
        next.message=p.name+(s.mode==='local'?' 只把本进程的计数加到了 '+p.visits+'。其他副本有各自的内存。':' 在 Redis 上执行一次 INCR。共享键 counter:visits 变为 '+next.redis+'。')
      }
    }
    next.flow=item;next.history=[item,...s.history].slice(0,8)
  }
  return next
}
