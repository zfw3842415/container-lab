import type { Lesson } from '../../model'

export default [
  {
    id: 'k8.1',
    title: '算清 Pod 的请求、限额与驱逐',
    page: 312,
    lead: '监控上只用了半个核，调度器却说 CPU 不够。把承诺给 Pod 的资源和进程真正用掉的资源分开计算。',
    sections: [
      ['先读单位，再看两本账', 'CPU 的 1000m 等于一个逻辑 CPU 的算力，500m 约为半个。内存 1Gi 等于 1024Mi。调度器主要比较节点 `Allocatable` 与已安排 Pod 的有效 requests，判断新的承诺能否兑现。实时用量描述当前负载，即使现有进程都在等待 I/O，它们声明的请求量也不会因此自动释放。'],
      ['按同时运行的阶段求峰值', '先限定为按容器配置资源、没有常驻初始化容器和额外开销的普通 Pod。多个业务容器会并行运行，按资源种类分别求和。传统 init 容器顺序执行，每一项资源取所有 init 中的最大请求，再与业务容器总请求取较大者。CPU 和内存峰值可以来自不同阶段。若在 prepare 前加入 `restartPolicy: Always` 的原生 sidecar，它也在准备阶段运行，计算该阶段时必须把它加进去。'],
      ['超过限额时会发生什么', 'Linux 节点通过 cgroup v2 实施限制。CPU 可在时间上分摊，用完一段时间的配额可能被节流。内存需要回收实际页面，回收不足时进程可能因内存不足被终止。容器被 OOM 终止与 kubelet 因整个节点出现内存或磁盘压力而驱逐 Pod，应分别从容器退出状态和节点事件查起。'],
      ['用 QoS 辅助判断风险', '在上述容器级模型中，各容器 CPU 和内存请求与限额都相等且大于零，可达到 Guaranteed。两类资源都未设置则为 BestEffort，其余常见组合为 Burstable。内存压力下，kubelet 会考虑使用量是否超过请求、优先级和超出程度。软阈值还可设持续时间，硬阈值则没有对应的等待期。'],
      ['Pod 级预算怎样算', '1.38 中 Pod 级资源和相应的原地调整已稳定。若另在 `spec.resources.requests` 声明 CPU 为 1200m，则以这份 Pod 预算取代 CPU 的容器汇总，未指定的内存仍按阶段计算。最后再加 RuntimeClass 开销。原地调整还要看运行时是否实现 `UpdatePodSandboxResources`，并核对节点实际分配结果。'],
    ],
    example: {
      label: '资源计算 · Pod spec 节选，两阶段顺序执行',
      lang: 'yaml',
      code: `initContainers:
  - name: prepare
    image: busybox:1.37
    command: ["sh", "-c", "echo preparing"]
    resources:
      requests: {cpu: 900m, memory: 64Mi}
containers:
  - name: api
    image: nginx:alpine
    resources:
      requests: {cpu: 400m, memory: 256Mi}
      limits: {cpu: 800m, memory: 512Mi}
  - name: helper
    image: busybox:1.37
    command: ["sleep", "3600"]
    resources:
      requests: {cpu: 100m, memory: 128Mi}`,
      result: '假设没有额外默认值，业务阶段请求 500m 和 384Mi，初始化需要 900m 和 64Mi。有效请求为 900m、384Mi，QoS 为 Burstable。某节点还可承诺 800m、1Gi 时依然放不下。',
    },
    pitfall: '不能只凭整数 CPU 请求认定已绑核。传统独占 CPU 分配还要求节点启用 CPU Manager 的 static 策略并满足相应 QoS 等条件。常驻 sidecar 要按实际并发阶段计算。若指定了 Pod 级资源，先按相应字段覆盖汇总，再加运行时开销。',
    trace: [
      ['初始化阶段', '900m · 64Mi', '准备进程先单独运行，记录两种资源的请求量。'],
      ['业务阶段', '500m · 384Mi', '两个普通容器并行，分别相加 CPU 和内存。'],
      ['有效请求', '900m · 384Mi', '逐项取两个阶段的较大值。'],
      ['节点 A', '余 800m · 1Gi', '内存够，CPU 仍缺 100m，不能调度。'],
      ['节点 B', '余 1200m · 512Mi', '两项资源都足够，假设其他条件通过，选择 B。'],
      ['节点 B 记账', '余 300m · 128Mi', '扣除新承诺。运行时实际用量随阶段变化。'],
    ],
    quizzes: [
      ['示例另设 Pod 级 CPU 请求 1200m，未设 Pod 级内存，无额外开销。有效请求是多少？', ['2100m 和 384Mi', '1200m 和 64Mi', '1200m 和 384Mi'], 2, '覆盖的是 CPU 这项资源的汇总。内存仍按两个阶段取较大的 384Mi。'],
      ['示例中的有效 CPU 请求为什么没有把 900m 与 500m 相加？', ['init 不需要参加调度', '两个阶段按设定不会并发', '调度只看 limits'], 1, '传统 init 结束后才启动业务容器，只需按这项资源的阶段峰值预留。'],
      ['Pod 的请求与限额完全满足 Guaranteed 条件，能否由此确定容器独占 CPU？', ['不能，还看节点策略和整数 CPU 等条件', '能，所有 Guaranteed 都独占', '能，只要节点当前空闲'], 0, 'QoS 类别与物理 CPU 分配是两套机制。独占还取决于 kubelet 的 CPU 管理配置。'],
    ],
    refs: [
      ['Pod 资源与原地调整正式稳定', 'https://kubernetes.io/blog/2026/12/16/kubernetes-v1-38-release/'],
      ['容器资源请求和限制', 'https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/'],
      ['Pod 的有效资源计算', 'https://kubernetes.io/docs/concepts/resource-management/effective-pod-requests-limits/'],
      ['节点压力与驱逐顺序', 'https://kubernetes.io/docs/concepts/scheduling-eviction/node-pressure-eviction/'],
      ['节点资源管理器', 'https://kubernetes.io/docs/concepts/resource-management/resource-managers/'],
    ],
  },
  {
    id: 'k8.2',
    title: '跟踪调度队列、缓存与绑定',
    page: 317,
    lead: '节点只剩一个核，两个 Pod 各申请一核。第一次绑定还没写回 API Server 时，下一轮调度怎样避免把同一个核又分一次？',
    sections: [
      ['从未指定节点的 Pod 开始', '调度器监听分配给自己的待调度 Pod，也缓存节点、已分配 Pod 和相关存储信息。队列决定先处理谁，调度循环从中取出一个 Pod，依据当时的集群快照计算候选节点。缓存减少了对 API Server 的重复查询，但写入和事件回传都需要时间。'],
      ['把决策过程拆成可插入的阶段', '书中介绍的调度框架已经形成可配置的扩展点。PreFilter 可以提前汇总本轮要用的数据，Filter 排除不满足约束的节点，Score 给可行节点打分。全都无法放置时，可以进入 PostFilter 尝试抢占等处理。调度阶段按轮推进，不同 Pod 的绑定阶段则可以并发。'],
      ['先在本地记账，再完成绑定', '选出节点后，调度器会先在自己的缓存中假定该 Pod 已占用资源，使后续计算看见这笔承诺。框架的 Reserve 还允许有状态插件预留各自管理的资源，Permit 可决定批准、拒绝或等待。通过 PreBind 等检查后，Bind 把节点归属提交给 API Server，目标节点的 kubelet 才开始后续工作。'],
      ['失败必须有返回路径', '如果预留后的一步失败，框架可按相反顺序调用相关插件的 Unreserve 清理状态，调度器也需撤销不成立的缓存假定。插件可用 `QueueingHint` 判断事件是否值得重试，调度器再将 Pod 放入活跃队列或退避队列。例如此前缺少本地卷，合适的 PV 出现就可能改变过滤结果。反复重试并不会自动改变一条矛盾的硬约束。'],
    ],
    example: {
      label: '纸面时间线 · 只有一个可用节点，两个 Pod 均请求 1000m',
      lang: 'text',
      code: `时刻   事件                     可承诺 CPU
t0     A、B 先后进入队列          1000m
t1     A 选中 node-1                1000m
t2     缓存假定 A 占用 node-1          0m
t3     A 等待绑定，B 开始过滤           0m
t4     A 的绑定明确失败，撤销假定    1000m
t5     B 获得重试机会并通过过滤      1000m`,
      result: 't3 时 API 中可能还看不到 A 的最终节点，但同一调度器已经按 A 占用资源计算。t5 只说明 B 有资格竞争，仍要经过选择、预留和绑定。若 A 成功，原来的假定会被已确认状态接替。',
    },
    pitfall: 'Pending 既可能出现在调度前，也可能发生在节点拉镜像或准备卷期间。先检查 spec.nodeName、PodScheduled 条件和事件。已分配节点后，再去查 kubelet 与运行时。',
    trace: [
      ['调度队列', 'A 在前，B 在后', '两份请求各需 1000m，节点恰好只剩 1000m。'],
      ['调度循环 A', '选定 node-1', '过滤、评分成功，缓存先登记 A 的占用。'],
      ['绑定循环 A', '等待 API 确认', '绑定与后续调度可以重叠，A 仍占缓存中的容量。'],
      ['调度循环 B', '可承诺 0m', '看到 A 的占用，B 不能通过资源过滤。'],
      ['失败回滚', '恢复 1000m', '本例假设 A 明确绑定失败，调度器释放相关状态。'],
      ['队列重试', 'B 重新进入过滤', '资源条件改变后，B 可以重新参与选择。'],
    ],
    quizzes: [
      ['为什么需要在绑定结果返回前更新调度器缓存？', ['让容器提前在节点运行', '永久跳过 API 写入', '防止后续轮次重复承诺同一份资源'], 2, '本地假定缩短了决策和 API 确认之间的空窗，真正的节点分配仍需绑定。'],
      ['插件在 Reserve 记录了占用，之后 PreBind 失败，应靠哪一阶段清理插件状态？', ['Unreserve', 'Score', 'PostBind'], 0, 'Unreserve 用来撤销已经做出的预留，且要能安全地被重复调用。'],
    ],
    refs: [
      ['调度框架的扩展点', 'https://kubernetes.io/docs/concepts/scheduling-eviction/scheduling-framework/'],
      ['调度器配置与插件', 'https://kubernetes.io/docs/reference/scheduling/config/'],
    ],
  },
  {
    id: 'k8.3',
    title: '用过滤和加权评分选出节点',
    page: 321,
    lead: '节点 A 缓存了大镜像，却没有业务要求的磁盘。它能靠镜像分数胜出吗？先确定哪些节点有资格被比较。',
    sections: [
      ['先列出所有不可妥协的条件', '资源请求必须能放入节点，声明的宿主机端口不能冲突，卷的位置与挂接限制必须满足。`nodeSelector` 和强制节点亲和性可以要求节点具备特定标签。未被容忍的 NoSchedule 污点还会排除节点。容忍只让 Pod 通过相应检查，如果必须进入某一类节点，还应写明正向选择条件。'],
      ['约束也可以来自其他 Pod', 'Pod 亲和性可以要求目标拓扑域内已有匹配的同伴，反亲和性可让同类副本避开同一台机器。`topologyKey` 取主机名与取可用区会得到不同范围。若只有两个可用区，却要求三个副本在区级别两两互斥，第三个副本只能等待。软偏好在资源紧张时则允许折中。'],
      ['给可行节点分配权重', '书中的 Predicates、Priorities 大致对应今天的 Filter、Score。现在使用 `kubescheduler.config.k8s.io/v1` 的 KubeSchedulerConfiguration，在 profiles 中调整插件和权重，Pod 的 schedulerName 要与使用的配置名对应。资源评分可以鼓励保留更多空闲资源，也可倾向集中使用节点。均衡度关心 CPU、内存等使用比例之间的差距，镜像本地性考虑已有镜像带来的启动收益。例如 NodeResourcesFit 可配置 LeastAllocated 或 MostAllocated。各插件得到分数并按需要归一化后，乘以权重，再汇总比较。'],
      ['把偏好与持续约束区分开', '`requiredDuringSchedulingIgnoredDuringExecution` 在安排时是硬要求，安排完成后节点标签改变通常不会因此驱逐现有 Pod。若排查为何某个正在运行的副本看起来不符合条件，需要核对调度时的标签与事件，还要区分 NoSchedule 和可能影响现有 Pod 的 NoExecute 污点。'],
    ],
    example: {
      label: '纸面评分 · 假设只启用下列两项分数，非默认权重',
      lang: 'text',
      code: `硬条件   磁盘标签为 ssd，至少还有 1 CPU
计分法   资源分 × 2 + 镜像分 × 1

节点   磁盘   余量    资源分   镜像分
A      hdd    4 核      90      100
B      ssd    2 核      80       20
C      ssd    1 核      60       80`,
      result: 'A 先被过滤。B 得 80×2+20=180，C 得 60×2+80=200，选 C。把资源权重调到 4，B 得 340，C 得 320，首选变为 B。调整权重始终无法让 A 进入候选集。',
    },
    pitfall: '这里给出的是两项已经归一化的假设分数。真实集群还可能考虑拓扑分布、亲和、卷等插件。旧版算法名称、分值上限和示例权重都不能当成当前集群的固定配置。',
    trace: [
      ['输入条件', 'ssd 且 CPU ≥ 1', '三个节点的 CPU 都足够，还要检查磁盘标签。'],
      ['过滤阶段', 'A 淘汰 · B、C 通过', 'A 只有 hdd，镜像命中也不能弥补硬约束。'],
      ['资源评分', 'B 160 · C 120', '本轮资源分权重为 2，B 暂时领先 40 分。'],
      ['镜像评分', 'B 加 20 · C 加 80', 'C 缓存镜像带来的评分优势为 60。'],
      ['最终排序', 'C 200 > B 180', '对可行节点汇总，C 在这组权重下胜出。'],
    ],
    quizzes: [
      ['只给 Pod 增加对某类 NoSchedule 污点的容忍，能保证它一定去这类节点吗？', ['能，容忍就是强制选择', '不能，容忍只是消除对应的排斥条件', '能，容忍会自动改写节点标签'], 1, '要锁定目标节点集合，需要 nodeSelector 或强制亲和性等正向条件。'],
      ['按例中算法，把资源权重改为 4、镜像权重保持 1，谁胜出？', ['A', 'C', 'B'], 2, 'A 已被过滤。B 的 340 分超过 C 的 320 分。'],
    ],
    refs: [
      ['节点与 Pod 亲和性', 'https://kubernetes.io/docs/concepts/scheduling-eviction/assign-pod-node/'],
      ['污点与容忍', 'https://kubernetes.io/docs/concepts/scheduling-eviction/taint-and-toleration/'],
      ['调度插件与评分策略', 'https://kubernetes.io/docs/reference/scheduling/config/'],
    ],
  },
  {
    id: 'k8.4',
    title: '优先级、抢占与提名节点',
    page: 326,
    lead: '紧急作业排在了队首，却没有马上运行。已有作业还要退出多久？提名的节点是否已经归它所有？',
    sections: [
      ['优先排队和抢占是两种能力', 'PriorityClass 是集群级对象，名称对应一个整数优先级，Pod 用 `priorityClassName` 引用它。高优先级通常能更早获得调度机会。默认允许抢占时，无可行节点的高优先级 Pod 还有机会让部分低优先级 Pod 退出。设置 `preemptionPolicy: Never` 可以保留排队优势，同时禁止它主动抢占其他 Pod。'],
      ['先在候选节点上做假设', '调度器先判断一个节点上即使移除低优先级 Pod，新的 Pod 能否满足全部硬条件。若仍然缺少指定 GPU、节点标签或本地卷，抢占就无济于事。对有希望的节点，再尝试保留尽量多的原有工作负载，比较需要让位的对象和影响。这个评估先在模拟状态中完成。'],
      ['终止和再次调度之间有时间差', '决定抢占后，原 Pod 可以有优雅终止时间。等待者的 `status.nominatedNodeName` 记录候选节点，供调度器后续判断。当实际资源可用时还需重新检查。期间若有更高优先级的请求到达，或别处出现更好的可用节点，最终 `spec.nodeName` 可以和最初的提名不同。'],
      ['把业务损失算进去', 'PodDisruptionBudget（PDB）表达一组副本能接受的中断范围。默认抢占会尽量选择不违反预算的对象，却不能保证每次都满足。被控制器重建的低优先级 Pod 还要再次排队。对长时间运行的批处理任务，周期性保存进度能减少中断损失。'],
      ['当几个 Pod 必须一起开工', '下面只模拟单个 Pod。四个训练进程若缺一就要互相等待，只给三个进程让位反而会占住资源。1.38 中 Job 的 `spec.scheduling` 集成进入 Beta，可在启用相关能力时声明成组调度要求。组级抢占可按 PodGroup 的优先级和中断策略评估整组，相关功能开关已并入 GenericWorkload。'],
    ],
    example: {
      label: '非抢占优先级 · 仅用于理解配置，需由集群管理员规划',
      lang: 'yaml',
      code: `apiVersion: scheduling.k8s.io/v1
kind: PriorityClass
metadata:
  name: reports-first
value: 5000
globalDefault: false
preemptionPolicy: Never
description: "Prefer queued reports without evicting running work"`,
      result: '引用 reports-first 的 Pod 可优先于普通低优先级 Pod 被尝试。若唯一节点还剩 1 核而它需要 3 核，仍会等待。下面的推演改用允许抢占的优先级，便于比较两种结果。',
    },
    pitfall: 'Never 约束该 Pod 主动抢占别人，它自身仍可能被更高优先级 Pod 抢占。调度抢占与 kubelet 为缓解节点压力主动驱逐也有不同的触发条件。',
    trace: [
      ['紧急 Pod', '优先级 5000 · 要 3 核', '本轮允许抢占。节点 A 只余 1 核，正常过滤失败。'],
      ['节点 A 模拟', '1 + 2 = 3 核', '假设移除占 2 核的低优先级批任务，其余硬条件均满足。'],
      ['候选比较', '节点 B 缺必要标签', '即使释放 B 的全部 CPU 也无法满足要求，只保留 A。'],
      ['提名阶段', '提名 A · 尚未绑定', '低优先级任务收到终止请求，正在保存进度。'],
      ['重新过滤', 'A 可用 3 核', '任务退出后重新检查，假设没有其他高优先级竞争者。'],
      ['绑定结果', 'spec.nodeName = A', '绑定完成，紧急 Pod 才真正获得节点归属。'],
    ],
    quizzes: [
      ['希望批任务优先排队，却不打断正在运行的任务，如何配置？', ['较高优先级并设 Never', '只把 CPU limit 调高', '只给其他任务设置 PDB'], 0, '非抢占优先级可以影响排队，仍需等待足够的资源自然释放。'],
      ['Pod 已提名 A，但 spec.nodeName 为空。可以确认什么？', ['已经绑定 A', 'A 是候选，仍需等待确认', 'A 上所有低优先级 Pod 都会退出'], 1, '提名表达当前意向，资源释放和重新调度都可能改变结果。'],
    ],
    refs: [
      ['1.38 工作负载感知调度', 'https://kubernetes.io/blog/2026/12/17/kubernetes-v1-38-workload-aware-scheduling/'],
      ['Pod 优先级、抢占与中断预算', 'https://kubernetes.io/docs/concepts/scheduling-eviction/pod-priority-preemption/'],
    ],
  },
  {
    id: 'k8.5',
    title: 'GPU 从设备上报到容器分配',
    page: 330,
    lead: '节点明明安装了两张 GPU，为什么任务只能申请一张？沿着 Device Plugin 的注册、健康上报和分配流程检查。',
    sections: [
      ['把设备变成可计数的资源', '安装驱动后，集群还要知道这类硬件叫什么、共有多少可用单元。设备插件通常以 DaemonSet 运行在相关节点，通过本地套接字向 kubelet 注册厂商限定的资源名。插件的 `ListAndWatch` 持续报告设备 ID 与健康状态，kubelet 据此更新 Node 的资源信息。'],
      ['容量、可分配量与空闲量', '示例采用一张物理卡对应一个资源单位的模型。两张卡中一张故障时，Capacity 仍可为 2，Allocatable 降到 1。若健康卡已被其他容器申请，留给新 Pod 的数量就是零。只看 Allocatable 会漏掉已承诺的份额，查看 GPU 利用率也无法判断它是否已经分配。'],
      ['谁决定使用哪一张卡', '传统扩展资源按整数申请。GPU 只写 limits 时，Kubernetes 会把该值作为请求，若同时写两者就必须相等。调度器先找数量足够的节点。节点上的设备管理器选出具体 ID，调用插件 `Allocate`，得到设备、挂载、环境变量或 CDI 设备标识等配置，再由运行时创建容器。'],
      ['仅有数量还表达不了什么', '同样是一张 GPU，显存、型号和设备互联能力可能相差很大。按节点区分型号时，可以结合管理员维护的标签与亲和性。需要更精细的设备属性选择时，可在驱动支持的集群中评估动态资源分配（DRA），其核心 API 为 `resource.k8s.io/v1`。驱动用 ResourceSlice 报告可用设备，DeviceClass 定义设备类别，ResourceClaim 声明请求，Pod 引用申领。1.38 的可分区设备能力已稳定，仍要有对应驱动和硬件支持。传统 GPU 的整数 limits 不能直接换成 0.5。'],
    ],
    example: {
      label: '容器 resources 节选 · 假设插件公布 nvidia.com/gpu',
      lang: 'yaml',
      code: `resources:
  requests:
    cpu: "1"
    memory: 2Gi
  limits:
    cpu: "2"
    memory: 4Gi
    nvidia.com/gpu: 1`,
      result: '这个容器对 GPU 的有效请求也是 1。若出现 Insufficient nvidia.com/gpu，先在 kubectl describe node 的 Capacity、Allocatable 与 Allocated resources 中对照同名资源，再看插件健康状态和节点选择条件。',
    },
    pitfall: '声明 GPU 数量不会替你安装宿主机驱动、容器运行时支持或应用依赖。分区和共享模式可能改变一个资源单位的含义，不能把任意插件公布的 1 都解释为独占一张整卡。',
    trace: [
      ['设备插件', '注册 2 个设备 ID', '初始 GPU-0 和 GPU-1 都健康，公布两个资源单位。'],
      ['健康上报', 'GPU-1 不健康', '插件发送设备列表更新，节点可分配量降到一。'],
      ['任务请求', 'GPU × 1', '只有 GPU 限额，默认推导出同样的请求。'],
      ['调度器', '选择有 1 个余量的节点', '假设 GPU-0 未被占用，CPU 和内存也足够。'],
      ['节点设备管理器', '选中 GPU-0', '按本机设备列表选择健康 ID，并请求插件分配。'],
      ['容器运行时', '设备配置已交付', '运行时使用分配结果创建容器，新任务可申请的余量降为零。'],
    ],
    quizzes: [
      ['Capacity=2，Allocatable=1，已有 Pod 申请 1 个健康设备。还能再分配几个？', ['2 个', '1 个', '0 个'], 2, 'Allocatable 表示总共可被调度的数量，还需要减去已经承诺的请求。'],
      ['在传统 Device Plugin 路径里，谁依据具体设备 ID 调用 Allocate？', ['集群 DNS 服务', '节点的 kubelet 设备管理器', 'Deployment 控制器'], 1, '调度器先完成节点选择，节点侧才负责设备 ID 和容器启动配置。'],
    ],
    refs: [
      ['设备插件注册、上报与分配', 'https://kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/device-plugins/'],
      ['Kubernetes GPU 调度规则', 'https://kubernetes.io/docs/tasks/manage-gpus/scheduling-gpus/'],
      ['动态资源分配的核心对象', 'https://kubernetes.io/docs/concepts/resource-management/dynamic-resource-allocation/dra-api/'],
      ['DRA 可分区设备进入稳定版', 'https://kubernetes.io/blog/2026/12/16/kubernetes-v1-38-release/'],
    ],
  },
] satisfies Lesson[]
