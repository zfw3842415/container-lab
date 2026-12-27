import type { Lesson } from '../../model'

export default [
  {
    id: 'k9.1',
    title: 'kubelet 怎样持续校正节点状态',
    page: 335,
    lead: '一个容器退出后，Deployment 没创建新 Pod，原 Pod 却恢复了。谁发现了退出，谁判断应该重启？',
    sections: [
      ['调度结束后，节点接手', '调度器完成绑定，Pod 才有了节点归属。负责节点能力的社区工作组 SIG Node 维护 kubelet、运行时接口等相关机制。以普通 API 创建的 Pod 为例，kubelet 关注分配给本节点的对象，把 PodSpec 当作目标，再从容器运行时获取实际沙箱、容器和退出状态，比较两边的差异。'],
      ['许多事件可以触发同一次校正', 'Pod 配置改变、容器生命周期事件、探针结果、定期同步和清理任务都会影响节点工作。书中的 SyncLoop 负责接收和分派这些信号，耗时操作可以交给后续工作单元。按 Pod 组织处理能减少同一对象上相互冲突的动作，同时避免一块卷挂载慢就挡住所有其他 Pod 的处理。'],
      ['根据当前事实决定动作', '假设没有容器级重启规则，一个普通业务容器退出，Pod 本身仍应存在，沙箱也健康。若重启策略允许，kubelet 会经 CRI 请求运行时重新创建并启动该容器，保留 Pod UID。若退出反复发生，重启可能进入退避。就绪探针失败通常只是让流量暂时避开这个副本，存活探针持续失败达到阈值才会触发相应的容器终止与重启处理。'],
      ['区分两种恢复路径', '容器重启由节点处理，替代 Pod 则通常由工作负载控制器创建，新的对象具有新 UID。容器运行时接口（CRI）使用统一的 gRPC 服务，允许 kubelet 对接 containerd、CRI-O 等实现。书中的内置 dockershim 已于 Kubernetes 1.24 移除，Docker Engine 若要充当节点运行时需外接 CRI 适配器。Docker 构建的标准镜像仍可交给 containerd 等拉取。'],
      ['节点注册失败时核对两层接口', '自 1.26 起，运行时必须支持 CRI v1。Linux 节点优先用 cgroup v2，在 systemd 主机上让运行时与 kubelet 采用一致的 systemd 驱动。当前 kubelet 默认拒绝在 cgroup v1 上启动。支持 `RuntimeConfig` 的运行时可向 kubelet 报告驱动，旧实现的回退逻辑不宜当成长期方案。'],
    ],
    example: {
      label: '只读观察 · 实验 Pod 为 lab/report-0，容器名为 api',
      lang: 'bash',
      code: `kubectl -n lab get pod report-0 -o custom-columns='UID:.metadata.uid,NODE:.spec.nodeName,RESTARTS:.status.containerStatuses[*].restartCount'
kubectl -n lab describe pod report-0
kubectl -n lab logs report-0 -c api --previous --tail=20`,
      result: '对比两次采样。若 UID 没变而重启计数上升，查看 Last State、退出码和上一实例的日志。若同名 Pod 的 UID 改变，则要追溯对象重建事件。没有保留上一实例日志时，最后一条命令可能没有结果。',
    },
    pitfall: 'CrashLoopBackOff 描述重复失败后的等待状态。它既不等于 Pod 的正式 phase，也没有直接说明失败根因。先看前一次终止记录和事件，再判断配置、依赖、探针或资源问题。',
    trace: [
      ['节点缓存', 'UID p7 · 容器 c1', 'Pod 的重启策略为 Always，容器 c1 正在运行。'],
      ['运行时事件', 'c1 退出 · code 1', '运行时记录进程退出，节点收到生命周期变化。'],
      ['同步循环', '期望运行 · 实际停止', 'Pod 仍然存在且沙箱健康，本次只恢复业务容器。'],
      ['运行时接口', '创建并启动 c2', '新容器获得新 ID，继续加入原沙箱。'],
      ['状态更新', 'UID p7 · 重启 1 次', '节点上报最新状态，就绪探针通过后副本重新接流量。'],
    ],
    quizzes: [
      ['同名 Pod 的 UID 未变，重启次数从 2 变成 3，最符合哪种情形？', ['Deployment 创建了全新 Pod', '节点重启了原 Pod 内的容器', '调度器把 Pod 迁移到了其他节点'], 1, 'Pod 仍是同一 API 对象，容器实例可以在内部被替换。'],
      ['只有 readinessProbe 持续失败，其他探针正常，一般先看到什么？', ['Pod 未就绪，通常退出可用后端集合', '调度器立刻换节点', '整个 Pod 被强制删除'], 0, '就绪检查决定是否适合接收流量，单独失败通常不会触发容器重启。'],
    ],
    refs: [
      ['Linux 节点与 cgroup v2', 'https://kubernetes.io/docs/concepts/architecture/cgroups/'],
      ['Pod 生命周期与容器重启', 'https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/'],
      ['容器运行时与 dockershim 变更', 'https://kubernetes.io/docs/setup/production-environment/container-runtimes/'],
      ['kubelet 的同步循环源码', 'https://github.com/kubernetes/kubernetes/blob/v1.38.0/pkg/kubelet/kubelet.go'],
    ],
  },
  {
    id: 'k9.2',
    title: '沿 CRI 调用还原容器启动顺序',
    page: 339,
    lead: '一个 Pod 的状态是 ContainerCreating，节点上已经能看到沙箱。网络、镜像、进程启动分别走到了哪一步？',
    sections: [
      ['接口分成镜像和运行时两组', 'CRI 的 ImageService 提供查询、拉取和移除镜像等操作。RuntimeService 负责 PodSandbox、容器生命周期、状态查询与部分流式操作。kubelet 把 Pod 定义转换成这些请求。以常见 containerd 路径为例，CRI 实现再组织文件系统快照与运行任务，通过底层 OCI 运行时如 runc 配置命名空间、资源限制，启动实际进程。'],
      ['沙箱是 Pod 级的执行环境', '`RunPodSandbox` 建立能让同一 Pod 多个容器加入的环境。普通 Linux Pod 常用基础容器维持共享网络命名空间，运行时还需协调 CNI 配置网络。不同实现也能用虚拟机承载沙箱。后续创建业务容器时要传入沙箱 ID，这样各容器知道应该加入哪个环境。'],
      ['镜像就绪、创建与启动要分别确认', '镜像已存在不等于进程已运行。kubelet 会按拉取策略检查或拉取业务镜像，再发起 `CreateContainer`，在这里交付命令、挂载、日志路径和设备等配置。拿到容器 ID 后还要调用 `StartContainer`。普通初始化容器必须先成功完成，后续应用容器才能开始运行。'],
      ['交互操作还需要数据通道', '查询单个容器状态可以用短请求完成，交互式命令却要持续传递输入和输出。CRI 的 Exec、Attach、PortForward 可以返回用于建立流式会话的 URL，由相关组件继续转发。`kubectl logs` 通常由 kubelet 读取运行时写下的容器日志，排查时要把日志文件路径和交互式流通道分开。1.38 的 kubectl 交互流默认走 WebSocket，旧的切换环境变量已移除。另一个独立变化是 CRI 的列表流式传输进入 Beta，用于分批返回大型节点上的容器或沙箱清单。'],
    ],
    example: {
      label: '节点只读检查 · 需已有授权和配置好运行时端点的 crictl',
      lang: 'bash',
      code: `# 假定已在实验节点配置好 crictl 的 CRI 端点
crictl version
crictl pods --name report-0
crictl ps -a --name api
crictl images
# 分别用前两条输出中的沙箱 ID、容器 ID 替换示例值
crictl inspectp abc123
crictl inspect def456`,
      result: '先确认 RuntimeApiVersion 为 v1，按命名空间和 UID 核对沙箱，再把容器列表的 POD ID 与沙箱对应起来。若沙箱 Ready 但没有业务容器记录，继续查 Pod 的镜像与创建事件。若已有 Exited 记录，则查看退出码、时间和日志。',
    },
    pitfall: 'crictl 连接 CRI 端点，节点上其他容器工具可能连接另一个守护进程或逻辑命名空间。工具列出的对象不同，先核对端点和对象 ID。这里的示例 ID 不对应真实资源。',
    trace: [
      ['运行时服务', 'RunPodSandbox → s7', '建立本例的共享命名空间并完成网络配置。'],
      ['镜像服务', '业务镜像缓存未命中', '拉取策略要求准备缺失镜像，沙箱此时已存在。'],
      ['镜像服务', 'PullImage → 镜像可用', '镜像准备成功，仍没有业务进程。'],
      ['容器创建', 's7 + 配置 → c9', '把命令、挂载等关联到沙箱 s7，返回容器标识。'],
      ['容器启动', 'StartContainer(c9)', '底层运行时开始执行业务进程。'],
      ['状态查询', 'c9 · Running', '节点确认进程已运行，是否就绪还要结合探针。'],
    ],
    quizzes: [
      ['哪个 ID 将多个新容器关联到同一个 Pod 执行环境？', ['镜像摘要', 'Service 的 ClusterIP', 'PodSandbox ID'], 2, 'CreateContainer 引用沙箱 ID，使运行时能正确加入相应的共享环境。'],
      ['为什么 CreateContainer 成功还不能证明应用已运行？', ['还需要 StartContainer 和运行状态确认', '必须先给每个容器分配独立 Pod IP', '镜像服务尚未创建 Service'], 0, '创建和启动是分离的操作。进程启动后还可能立即退出，因此需要观察最终状态。'],
    ],
    refs: [
      ['Kubernetes 容器运行时接口', 'https://kubernetes.io/docs/concepts/containers/cri/'],
      ['CRI v1 的协议定义', 'https://github.com/kubernetes/kubernetes/blob/v1.38.0/staging/src/k8s.io/cri-api/pkg/apis/runtime/v1/api.proto'],
      ['1.38 的 WebSocket 与 CRI 列表变化', 'https://kubernetes.io/blog/2026/12/16/kubernetes-v1-38-release/'],
      ['用 crictl 检查节点运行时', 'https://kubernetes.io/docs/tasks/debug/debug-cluster/crictl/'],
    ],
  },
  {
    id: 'k9.3',
    title: 'Kata 与 gVisor 如何隔离应用',
    page: 343,
    lead: '同一个应用执行一次读取文件的系统调用，普通 Linux 容器、Kata 和 gVisor 分别由谁接住这次调用？',
    sections: [
      ['用系统调用识别隔离边界', '应用通常借助系统调用打开文件、创建线程或发送网络数据。普通 Linux 容器利用命名空间隔离可见资源，通过 cgroup 管理资源消耗，应用的系统调用仍主要由宿主机内核处理。评估其他运行时，先问应用面对的内核接口由谁实现，再看文件、网络和设备访问怎样跨越边界。'],
      ['Kata 在虚拟机里运行容器', '典型 Kata Containers 部署为一个 Pod 沙箱准备一台轻量虚拟机。虚拟机内的代理创建容器环境，应用调用先由客户机 Linux 内核处理，I/O 还要通过虚拟设备、共享文件系统等机制到达宿主机。这样可以单独配置客户机内核，也引入启动、内存和设备传递方面的成本。'],
      ['gVisor 在用户态实现应用内核', 'gVisor 的 Sentry 在用户态实现许多 Linux 内核接口，接收并处理应用发出的系统调用。访问宿主机资源时，Sentry 可以使用受限的宿主接口，部分文件访问可由 Gofer 等组件协助。应用依赖的系统调用、文件系统语义和网络行为需要逐项验证。选择某种执行平台也不意味着自动获得完整的 Linux 功能集。'],
      ['把运行时差异带回调度', '管理员在节点配置运行时处理程序，再用 RuntimeClass 把处理程序映射成可引用的名称。使用 `node.k8s.io/v1` 的 RuntimeClass，`scheduling.nodeSelector` 与 Pod 自身选择条件取交集，`overhead.podFixed` 声明每个沙箱的固定开销。比较方案时，应使用相同镜像、并发量和数据集，分别记录冷启动、常驻内存、文件与网络延迟，最后检查业务结果是否一致。书中早期版本的性能对比不能直接当成今天的容量依据。'],
    ],
    example: {
      label: 'Pod 清单 · 假设管理员已提供名为 lab-sandbox 的 RuntimeClass',
      lang: 'yaml',
      code: `# 前提是管理员已配置 lab-sandbox 和对应运行时
apiVersion: v1
kind: Pod
metadata:
  name: read-once
spec:
  runtimeClassName: lab-sandbox
  restartPolicy: Never
  containers:
    - name: reader
      image: busybox:1.37
      command: ["cat", "/etc/hostname"]
      resources:
        requests: {cpu: 100m, memory: 32Mi}`,
      result: '在已支持该类的实验节点上，容器应输出自己的主机名并退出。假设类额外声明 128Mi 内存开销，且无其他请求，调度需计入 32+128=160Mi。这个例子只检查启动与基础读取，不测量隔离强度。',
    },
    pitfall: '填写 runtimeClassName 不会安装运行时。类不存在、节点缺少对应 handler 和应用依赖的功能不兼容，分别可能出现在准入、沙箱创建与程序执行阶段。先看失败发生在哪一层。',
    trace: [
      ['工作负载', 'reader 请求 32Mi', 'Pod 引用事先定义好的 lab-sandbox。'],
      ['运行时类', '附加开销 128Mi', '本例类映射到已配置的 Kata 处理程序，并声明固定开销。'],
      ['调度器', '内存请求共 160Mi', '在支持该类的节点里选择能承担总请求的机器。'],
      ['Kata 沙箱', '客户机环境就绪', '虚拟机内的代理为 reader 创建进程环境。'],
      ['系统调用', '读取 /etc/hostname', '客户机内核处理读取，应用把得到的主机名写到标准输出。'],
      ['退出状态', 'exit 0 · Succeeded', '一次性任务成功结束，按 Never 策略无需重新启动。'],
    ],
    quizzes: [
      ['典型 Kata 与 gVisor 的重要差别是什么？', ['Kata 使用客户机内核，gVisor 由 Sentry 实现许多接口', '两者都只修改 CPU 份额', '两者都要求每个进程独享一台物理机'], 0, '实现应用所见内核接口的位置不同，因此需要分别评估兼容性和开销。'],
      ['示例容器请求 32Mi，RuntimeClass 增加 128Mi，节点剩 150Mi，其他条件均满足。能放下吗？', ['能，只看 32Mi', '能，两个值取较大者', '不能，需要 160Mi'], 2, '沙箱开销与业务容器同时存在，调度时应相加。'],
    ],
    refs: [
      ['Kata Containers 架构', 'https://github.com/kata-containers/kata-containers/blob/main/docs/design/architecture/README.md'],
      ['gVisor 的应用内核设计', 'https://gvisor.dev/docs/architecture_guide/intro/'],
      ['RuntimeClass 与 Pod 开销', 'https://kubernetes.io/docs/concepts/containers/runtime-class/'],
    ],
  },
] satisfies Lesson[]
