import type {Course} from './model'
import type {Scheme} from './components/Blueprint'
export type Mission={track:Course,id:string,label:string,objective:string,scheme:Scheme,lesson:string}
const d=(id:string,label:string,objective:string,scheme:Scheme,lesson:string):Mission=>({track:'docker',id,label,objective,scheme,lesson})
const c=(id:string,label:string,objective:string,scheme:Scheme,lesson:string):Mission=>({track:'compose',id,label,objective,scheme,lesson})
const k=(id:string,label:string,objective:string,scheme:Scheme,lesson:string):Mission=>({track:'kube',id,label,objective,scheme,lesson})
export const missions=[
  d('cache','构建缓存','改动一份源文件，观察哪些镜像层可以复用。','layers','d4.4'),
  c('startup','启动与就绪','让应用等到 Redis 通过健康检查后再启动。','heal','c1.4'),
  k('rollout','滚动更新','更新镜像版本，跟踪新旧 Pod 怎么交替接手。','rollout','k5.5'),
  k('selector','排查服务断流','修复 Service 的选择器，让请求找到就绪的 Pod。','packet','k7.6'),
  c('connect','找回服务网络','修复两个服务的网络配置，让应用能访问数据库。','packet','c2.4'),
  d('volume','数据卷与写层','重建容器，找出哪些文件能保留下来。','disk','d4.3'),
  k('capacity','CPU 调度','改变一个资源请求，让等待中的副本顺利落到节点。','quota','k8.2'),
  k('heal','副本自愈','删除一个副本，观察控制器如何补齐实例。','heal','k5.4'),
  c('env','变量与服务发现','编辑 .env，观察插值如何改变目标服务名。','quota','c2.1'),
  d('order','缩小重建范围','把变化频率不同的文件拆开复制，保住依赖层缓存。','layers','d2.3'),
  c('store','保存访问计数','挂载具名卷，验证重新创建服务后计数是否保留。','disk','c2.3'),
  d('multi','多阶段构建','将产物复制到最终阶段，把编译环境留在构建阶段。','rollout','d7.1'),
  d('runtime','实例隔离','让 A 和 B 使用相同镜像，再分别读写同一个路径。','disk','d1.1'),
  c('profile','按需启动诊断服务','用 profiles 控制 inspect 是否参与本次启动。','layers','c3.2'),
  k('deploy','部署与访问','逐步推进部署，等待三个后端就绪，再发送请求。','rollout','k4.3'),
  c('expose','映射应用端口','追踪从主机到容器的连接，修复错误的目标端口。','packet','c1.3'),
  k('port','端口错配','服务有端点，访问却失败。顺着端口映射查找原因。','packet','k7.7'),
]
export const labLink=(m:Mission)=>'#/workbench/'+m.track+'/'+m.id
export function nextExercise(id:string){
  const direct=missions.find(m=>m.lesson===id)
  if(direct)return direct
  const mapping:Record<string,string>={d1:'runtime',d2:'order',d3:'runtime',d4:'volume',d5:'cache',d6:'port',d7:'multi',c1:'startup',c2:'store',c3:'profile',c4:'connect',k1:'deploy',k2:'cache',k3:'heal',k4:'deploy',k5:'rollout',k6:'volume',k7:'selector',k8:'capacity',k9:'runtime',k10:'heal',k11:'rollout',k12:'deploy',kx:'deploy'}
  return missions.find(m=>m.id===mapping[id.split('.')[0]])||missions[0]
}
