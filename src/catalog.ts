import type {Course,Track} from './model'
export const repository='https://github.com/zfw3842415/container-lab'
export const creator='https://github.com/zfw3842415'
export const tracks:Track[]=['docker','kube']
export const courses:Course[]=['docker','compose','kube']
export const books={
  compose:{name:'Compose',author:'Dockyard',title:'多容器应用实战',desc:'编写 compose.yaml，串起应用与数据库，排查启动、网络和数据持久化问题。',offset:0,total:0,last:0,chapters:4,first:'c1.1',count:16},
  docker:{name:'Docker',author:'陈显鹭、王炳燊、秦妤嘉',title:'自己动手写 Docker',desc:'从 Linux 进程隔离到镜像、存储与网络，跟着 Go 代码拆开容器运行时。',offset:16,total:213,last:195,chapters:7,first:'d1.1',count:32},
  kube:{name:'Kubernetes',author:'张磊',title:'深入剖析 Kubernetes',desc:'从 Pod 与控制循环到网络、调度与可观测性，追踪一个应用如何在集群中运行。',offset:10,total:394,last:383,chapters:12,first:'k1.1',count:57}
} as const
export const trackOf=(id:string):Course=>id.startsWith('d')?'docker':id.startsWith('c')?'compose':'kube'
export const indexOf=(id:string)=>id.split('.')[0]
export const toPdf=(track:Track,printed:number)=>printed+books[track].offset
export function toPaper(track:Track,pdf:number){
  const p=pdf-books[track].offset
  return p<1||p>books[track].last?null:p
}
type ChapterSeed=[id:string,title:string,pages:number[],summary:string,reviewPage?:number]
const seeds:ChapterSeed[]=[
  ['d1','容器与开发语言',[1,5],'镜像记录程序的运行环境。验证可复现性时，分别确认依赖、构建平台和外部服务，再用两个独立实例检查哪些文件会随镜像分发。',7],
  ['d2','基础技术',[8,20,26],'沿着三条线检查一个容器。它看到了哪些系统对象，最多能使用多少资源，读取和修改文件时访问了哪一层？这三个答案分别涉及命名空间、cgroup 和联合文件系统。',37],
  ['d3','构造容器',[38,45,53],'启动过程有先后约束。父进程创建子进程，完成资源分组和必要配置，再放行子进程执行工作负载。若先执行再限额，最早的工作可能在限制之外完成。',58],
  ['d4','构造镜像',[59,63,67,75],'跟踪同一个路径。切换根目录决定从哪里开始查找，联合挂载合并文件层，挂入数据卷会遮住原位置的内容。打包前先界定哪些文件属于镜像。',77],
  ['d5','构建容器进阶',[78,82,90,93,100,104,105,117],'容器管理需要把进程、元数据、日志和文件系统的生命周期分开。停止留下记录，删除回收对象，保存镜像则要区分写层和挂载的业务数据。',121],
  ['d6','容器网络',[122,128,137,144,149,159],'用一条请求验证网络。先确认地址分配和接口归属，再追踪邻居解析、桥接、路由与必要的地址转换。连接建立还依赖回复能沿有效路径返回。',163],
  ['d7','高级实践',[164,169,177,182,186,189],'从两个进程组成的应用逆向检查职责。应用依赖服务发现，运行时管理容器与镜像，OCI 描述运行边界，CRI 让 kubelet 能与兼容运行时通信。',195],
  ['c1','从单个镜像到多个服务',[0,0,0,0],'从项目名开始追踪一个 Compose 应用。构建和拉取决定用哪份镜像，服务名负责内部寻址，发布端口负责主机访问。依赖关系只有配合恰当的健康检查，才能表示应用什么时候可以启动。'],
  ['c2','变量、存储与网络边界',[0,0,0,0],'先把变量替换后的模型与容器真正收到的环境分开。再判断哪些数据随容器一起消失、哪些应由卷保管，以及哪些服务必须能在同一网络中发现彼此。'],
  ['c3','在开发和部署之间切换',[0,0,0,0],'用文件叠加描述环境差异，用 profiles 控制可选服务。区分代码同步和镜像重建。增加副本之前，先查找固定的容器名、主机端口以及无法共享的状态。'],
  ['c4','排障、维护与集群迁移',[0,0,0,0],'结合容器状态、日志与事件还原故障顺序。确定某次操作会保留哪些容器、配置与卷，再选择更新动作。迁移到集群时，要重新设计就绪条件、服务发现、存储和恢复策略。'],
  ['k1','背景回顾与云原生发展',[2,6,8,11],'把云原生历史看作一组协作边界的变化。构建产物的分发、容器运行、服务调度和平台扩展逐渐有了各自的实现与接口。'],
  ['k2','容器技术基础',[17,21,27,36],'容器内部观察到的进程树、文件和资源读数来自不同内核机制。区分它们，才能解释为何修改一个环境变量无法改变真实的内存限额。'],
  ['k3','Kubernetes 设计与架构',[47,51],'把写入 API 的目标状态和节点上真正发生的动作分开。控制器、调度器与 kubelet 通过对象协作，观察差异，各自推进下一步。'],
  ['k4','集群搭建与配置',[56,63,73],'按层确认控制面、容器运行时、节点网络与 DNS，再部署第一个应用。节点 Ready 和服务能响应请求是两次不同的验证。'],
  ['k5','应用编排原理',[82,91,96,109,112,121,127,133,147,156,166,175,185,196,204],'先确定要维持的约束。可替换实例、有序身份、每节点一份与批处理完成次数，需要不同控制器。再沿对象关系追踪 API、控制循环、权限和扩展。'],
  ['k6','持久化存储',[217,226,233,242],'按申请、绑定、调度、附加、挂载、回收追踪数据卷。PVC 描述需求，PV 代表存储，拓扑会反过来约束 Pod 可以落在哪台机器。'],
  ['k7','网络原理与服务发现',[253,260,268,276,285,293,299,304],'从一个请求的目的地址开始。DNS 解析、Service 转发、端点就绪、网络策略和跨节点路由都可能影响连通性。逐跳验证可以把原因缩到一层。'],
  ['k8','调度与资源管理',[312,317,321,326,330],'调度先排除不满足硬约束的节点，再给候选打分。资源请求参与可行性判断，限制主要在运行期发挥作用。抢占也无法消除所有约束。'],
  ['k9','容器运行时',[335,339,343],'沿着 kubelet 发出的请求看 CRI 的职责，再比较共享内核、用户态内核和轻量虚拟机的不同边界。镜像兼容并不要求集群节点安装 Docker Engine。'],
  ['k10','监控、扩缩容与日志',[349,353,358],'指标帮助判断变化幅度，日志保留事件细节。将信号接入自动扩缩容前，需要核对采集时延、目标值单位和副本变化的反馈时间。'],
  ['k11','应用管理进阶',[366,368,370,374],'用资源对象表达应用，把环境差异作为独立变更管理。可追踪的期望状态、有边界的控制器和可观察的反馈，才让声明式管理可以持续运转。'],
  ['k12','Kubernetes 开源社区',[378],'提出一个可复现的问题，再选择合适的 SIG、议题和提案渠道。功能落地还需要兼容性、测试、文档与维护责任。'],
  ['kx','结语 · 开发者与平台',[382],'把应用作者的需求落到可以验证的 API 契约中。稳定的资源语义和控制器扩展机制，使平台与业务能以不同节奏演进。']
]
export const chapters=seeds.map(([id,title,pages,summary,reviewPage])=>{
  const track=trackOf(id)
  return {id,track,title,summary,reviewPage,page:pages[0],number:id==='kx'?'结语':'第 '+id.slice(1)+' 章',items:pages.map((page,i)=>({id:pages.length===1?id:id+'.'+(i+1),page}))}
})
export const chapter=(id:string)=>chapters.find(c=>c.id===indexOf(id))!
export const entries=chapters.flatMap(c=>c.items)
export function lastPage(id:string){
  if(trackOf(id)==='compose')return 0
  const chap=chapter(id)
  const next=entries[entries.findIndex(l=>l.id===id)+1]
  const end=chap.reviewPage&&chap.items.at(-1)!.id===id?chap.reviewPage:next&&trackOf(next.id)===chap.track?next.page-1:books[chap.track].last
  // Part separators in the second volume have a printed number but no instructional text.
  return id==='k4.3'||id==='k10.3'?end-1:end
}
export const sectionCode=(id:string)=>id==='kx'?'结语':id.slice(1)
export const lessonLink=(id:string,tab='')=>'#/lesson/'+id+(tab?'/'+tab:'')
export const shelfLink=(id:string)=>'#/courses/'+trackOf(id)+'/'+indexOf(id)
export const readingLink=(track:Track,page:number)=>'#/book/'+track+'/'+page
export const trackColor=(track:Course)=>track==='docker'?'var(--orange)':track==='compose'?'var(--green)':'var(--blue)'
