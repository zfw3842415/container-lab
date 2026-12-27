import type {Course} from './model'

export const verified='2026-12-27'
export const releases:Record<Course,{name:string;version:string;date:string;url:string;command:string;explain:string}>={
  docker:{
    name:'Docker Engine',version:'29.10.2',date:'2026-12-10',
    url:'https://docs.docker.com/engine/release-notes/29/#29102',
    command:'docker version\ndocker info --format \'{{json .DriverStatus}}\'\ndocker buildx version',
    explain:'分别读 Client 和 Server 版本。docker --version 只报告客户端，无法据此确定守护进程和镜像存储后端。',
  },
  compose:{
    name:'Docker Compose',version:'5.8.1',date:'2026-11-27',
    url:'https://github.com/docker/compose/releases/tag/v5.8.1',
    command:'docker compose version\ndocker compose config --quiet\ndocker compose config --services',
    explain:'在包含 compose.yaml 的项目目录执行。后两条命令检查最终配置并列出启用的服务，不会启动容器。',
  },
  kube:{
    name:'Kubernetes',version:'1.38.0',date:'2026-12-16',
    url:'https://kubernetes.io/releases/',
    command:'kubectl version --client\nkubectl config current-context\nkubectl version\nkubectl api-versions',
    explain:'先核对上下文，再查询服务端及其实际提供的 API。只装好 kubectl 不能证明集群版本或插件已经满足要求。',
  },
}
export const changes:Record<Course,[title:string,detail:string,lesson:string,ref:string][]>={
  docker:[
    ['找到实际的镜像存储后端','Engine 29 的全新安装默认使用 containerd 镜像存储。由旧版本升级时，已有环境可能继续使用经典的 overlay2 驱动。两者都能借助 OverlayFS，磁盘布局和管理接口却有差别。', 'd2.3','https://docs.docker.com/engine/storage/containerd/'],
    ['构建步骤与文件系统层','课程使用 BuildKit 的缓存思路。优先复制依赖描述，再复制常变的源码。安装依赖的 RUN 可以复用缓存。CMD 只改变镜像配置，不能按 Dockerfile 行数推断新增文件层数。','d4.4','https://docs.docker.com/build/cache/invalidation/'],
    ['先查服务端 API 范围','Engine 29.10 的 API 范围为 1.40 到 1.57。客户端通常会协商双方支持的版本。对接旧示例时先看 docker version，避免把历史 API 路径固定写进程序。','d1.1','https://docs.docker.com/reference/api/engine/'],
    ['用统一层级理解资源控制','在 cgroup v2 上关注 cpu.max、memory.max 和父级约束。教材中分别挂载各子系统、读写 cpu.cfs_quota_us 等做法用于理解 v1。先识别本机层级，再对照参数。','d2.2','https://docs.docker.com/engine/containers/runmetrics/'],
  ],
  compose:[
    ['区分工具版本和文件规范','使用 docker compose 子命令与 Compose Specification。顶层 version 字段已经过时，写 version: "3.8" 不会安装或选择某个版本的 Compose。','c1.1','https://docs.docker.com/reference/compose-file/version-and-name/'],
    ['服务启动不等于依赖就绪','只有启动顺序时，数据库进程可能还在恢复数据。把 healthcheck 和 service_healthy 组合使用，应用本身仍要能应对运行期间的连接故障。','c1.4','https://docs.docker.com/compose/how-tos/startup-order/'],
    ['.env 与环境变量分两步','Compose 先用外部变量展开文件，服务还要明确声明 environment 或 env_file，才能把选定值放进容器。排查时不要把完整含密配置发到公开日志。','c2.1','https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/'],
    ['配置改变后重新应用','restart 只重启已有容器。配置或镜像有变时，用 up 比对并决定哪些实例需要重建。具名卷和临时写层的生命周期不同。','c4.2','https://docs.docker.com/reference/cli/docker/compose/up/'],
  ],
  kube:[
    ['运行时与 CRI','从 Kubernetes 1.24 起，内置 dockershim 已移除。kubelet 通过 CRI 对接兼容运行时，用 Docker 构建的兼容镜像依然可以分发给节点。','k9.1','https://kubernetes.io/docs/setup/production-environment/container-runtimes/'],
    ['Pod 级资源与原地调整','Kubernetes 1.38 在 Linux 节点上把 Pod 级资源和 Pod 级原地调整提升为稳定功能。计算有效请求时先核对显式声明的 Pod 级资源，再考虑容器、初始化顺序与额外开销。','k8.1','https://kubernetes.io/blog/2026/12/16/kubernetes-v1-38-release/'],
    ['用 EndpointSlice 核对服务','排查断流时按 Service 标签查看 EndpointSlice，分清已记录和可转发的端点。旧 Endpoints API 已弃用。Pod 处于 Running 不意味着它可以接流量。','k7.6','https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/'],
    ['对照现代存储接口','用 PVC 声明需求，通过 StorageClass 和 CSI 驱动安排制备与挂载。旧的树内插件流程可帮助阅读历史实现，安装时先确认实际驱动与拓扑能力。','k6.4','https://kubernetes.io/docs/concepts/storage/volumes/'],
    ['使用适配的客户端','kubectl 和 kube-apiserver 通常最多相差一个次版本。高可用集群升级期间还要同时满足所有 API 服务器的版本范围。先确认目标集群再执行操作。','k4.1','https://kubernetes.io/docs/setup/release/version-skew-policy/'],
  ],
}
