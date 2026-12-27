import type { Lesson } from '../../model'

export default [
  {
    id: 'k11.1',
    title: '把共用能力交给云原生平台',
    page: 366,
    lead: '报表系统要增加一个 Python worker，已有服务却用 Go 开发。服务发现、存储接入和故障恢复，哪些工作可以让它们共用？',
    sections: [
      ['先写下应用真正需要的结果', '假设两个服务都要通过稳定名字找到账本，worker 需要临时计算空间，报表结果要在 Pod 重建后保留。把这些结果作为验收条件，就能分别考察地址变化、节点故障和数据保留。一个镜像可以解决打包问题，交付整套应用还需要对依赖、弹性和故障处理作出约定。'],
      ['从各语言的接入库到共用接口', '过去团队可能给每种语言维护服务注册、地址更新和负载均衡库。采用 Service 与集群 DNS 后，两个客户端都能通过普通解析器和网络连接寻找服务。存储也能经 PVC 申请，由环境选择供给器。代码里仍要正确设置超时、处理连接失效，并保证重要操作的重试不会重复记账。'],
      ['将领域经验写进控制循环', '如果要把数据库备份、扩容与恢复变成共用能力，平台可以通过自定义资源定义（CRD）规定参数，由 Operator 实现具体操作。数据库专家要说明何时快照一致、失败时如何重试、恢复后怎样验证。Kubernetes 提供对象存取和观察机制，实际备份仍取决于控制器与后端服务。'],
      ['平台也要给使用者足够的反馈', '基础设施承担更多细节后，使用者需要看见结果和失败原因。服务是否有可用后端、卷是否已绑定、备份最后一次成功时间，都应该能查到。判断抽象是否有用，可以让同一应用换一个环境交付，观察需要修改多少业务代码，以及出了问题是否还能定位负责的组件。'],
    ],
    example: {
      label: '设计练习 · 将报表系统的需求映射到平台与应用的职责',
      lang: 'text',
      code: `应用需求         平台可提供                 应用仍需负责
找到 ledger      Service、DNS、就绪端点       超时和重新连接
保留成品报表     PVC、卷驱动、备份服务         完整写入和恢复校验
并行消费队列     Deployment、HPA             消息确认、重复处理保护
观察请求状态     抓取、查询、通知               定义成功与失败的业务指标`,
      result: '纸面演练一次后端 Pod 更换。平台根据就绪条件更新 EndpointSlice，客户端的新连接可以选到新副本，旧连接仍可能中断。客户端需要重新连接并确认上一次请求的业务结果。若平台只替换地址却没有处理重复提交的设计，账本仍可能出错。',
    },
    pitfall: '统一接口不能保证所有后端有相同的性能、可用性和数据语义。特别是存储访问模式、快照一致性和故障恢复时间，需要由具体实现和演练结果来确认。',
    trace: [
      ['报表程序', '依赖名 ledger', 'Go 与 Python 客户端都保存稳定服务名，不内置后端 Pod IP。'],
      ['原副本', '端点 .8 退出', '正在处理的连接可能中断，客户端记录请求编号 r17。'],
      ['控制器', '补充副本 .12', '工作负载控制器恢复副本数，新 Pod 通过就绪检查。'],
      ['服务发现', '可用端点 .8 → .12', '平台更新端点与转发状态，服务名保持不变。'],
      ['应用重连', '核对 r17 的处理结果', '通过新连接确认此前操作是否生效，再决定是否重试。'],
    ],
    quizzes: [
      ['平台已经通过 Service 更新后端，应用还要处理什么？', ['为每个新 Pod 重编译客户端', '旧连接中断与业务重试语义', '手工同步所有节点的转发表'], 1, '服务发现解决地址变化，原来的连接状态和事务是否完成仍由应用确认。'],
      ['只注册一个名为 Backup 的 CRD，是否已经能自动备份数据库？', ['能，API Server 会调用数据库', '能，调度器会创建快照', '还需控制器实现备份并验证结果'], 2, 'CRD 定义可存储的数据结构，执行领域操作的逻辑必须由相应实现提供。'],
    ],
    refs: [
      ['Service 后端的就绪条件', 'https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/'],
      ['控制器如何维持期望状态', 'https://kubernetes.io/docs/concepts/architecture/controller/'],
      ['Operator 模式与领域知识', 'https://kubernetes.io/docs/concepts/extend-kubernetes/operator/'],
    ],
  },
  {
    id: 'k11.2',
    title: '从结构化数据到持续调谐',
    page: 368,
    lead: '一次提交成功，为什么一小时后应用依然可以自动补齐副本？用同一份目标数据区分保存、执行和验证。',
    sections: [
      ['描述可以重复判断的目标', '“增加两个副本”依赖执行前的数量，重放两次就可能多增加一轮。“保持三个副本”则能反复与现状比较。Infrastructure as Data（IaD）强调把期望状态表达成结构化数据，让命令行、网页、生成器或其他程序都能读写同一种对象。YAML 只是其中一种便于人编写的表示形式。'],
      ['用模式检查哪些表达有效', '对象的 API 组、版本和 kind 确定资源语义，metadata 提供名称等身份信息。许多对象用 spec 保存期望，用 status 发布观察结果。`apiextensions.k8s.io/v1` 的 CRD 要提供结构化 schema，可以约束字段类型和范围，例如副本数只能是非负整数。1.38 起 kubectl explain 读取 OpenAPI v3，不再回退到 v2。合法的声明仍可能因为集群资源不足而暂时无法实现。'],
      ['调谐要能承受重复事件', '控制器被事件唤醒时重新读取对象与受管资源，计算差距，执行必要变更，再观察结果。一次创建请求超时后，重新检查已有对象能避免重复创建。真实控制器还需要记录尚未被缓存观察到的操作。达到目标时不做多余写入，下次出现变化仍能重新判断。'],
      ['声明的版本和观测的版本', '以 Deployment 为例，修改期望通常会提高 `metadata.generation`。`status.observedGeneration` 可以帮助判断控制器最近处理了哪一代目标。即使两者已经一致，也要核对 updatedReplicas、availableReplicas 与条件，因为看见了新版配置和所有新副本都已可用之间仍有时间差。'],
    ],
    example: {
      label: '只读观察 · 对照已有 Deployment 的目标、观测代次和可用数',
      lang: 'bash',
      code: `kubectl explain deployment.status.observedGeneration
kubectl -n lab get deployment reports -o custom-columns='GEN:.metadata.generation,SEEN:.status.observedGeneration,GOAL:.spec.replicas,UPDATED:.status.updatedReplicas,AVAILABLE:.status.availableReplicas'
kubectl -n lab describe deployment reports`,
      result: '若 GEN=7、SEEN=6，先等待控制器处理新一代。若 GEN=SEEN=7、GOAL=3、UPDATED=3、AVAILABLE=2，说明仍需查副本就绪与可用条件。滚动升级期间可用数还可能包含旧版副本。',
    },
    pitfall: '提交工具退出码为零，只说明这次请求成功。控制器不会替你修复所有业务逻辑错误，也不会自动把 API 对象还原到本地文件内容。要持续对照 Git 中的声明，需要另有负责这层同步的机制。',
    trace: [
      ['声明变更', 'generation 6 → 7', '目标副本从两个增加到三个，API 已保存。'],
      ['控制器观察', 'observedGeneration = 7', '控制器读到新目标，发现现有数量不足。'],
      ['副本协调', '期望 3 · 实际 2', '对应 ReplicaSet 补建一个 Pod。'],
      ['状态回报', '已更新 3 · 可用 2', '新实例已经存在，尚未通过就绪和可用性检查。'],
      ['目标达成', '已更新 3 · 可用 3', '检查通过后，此轮不再创建额外副本。'],
      ['稍后故障', '实际 3 → 2', '即使目标代次没再改变，副本消失也会触发下一轮恢复。'],
    ],
    quizzes: [
      ['哪一种表达可以在失败重试后再次判断是否达成？', ['让可用副本保持为 3', '在原基础上增加 2', '把当前数量再翻倍'], 0, '确定的目标可以直接与现状比较，相对操作重放可能改变含义。'],
      ['Deployment 的 observedGeneration 等于 generation，说明什么？', ['全部 Pod 一定已就绪', '控制器已观察到这一代目标', '本地 YAML 一定与集群完全相同'], 1, '代次一致只反映处理进度，仍需查看可用副本和具体条件。'],
    ],
    refs: [
      ['Kubernetes 对象的 spec 与 status', 'https://kubernetes.io/docs/concepts/overview/working-with-objects/'],
      ['自定义资源与声明式 API', 'https://kubernetes.io/docs/concepts/extend-kubernetes/api-extension/custom-resources/'],
      ['CRD 的结构化 schema', 'https://kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/'],
      ['kubectl 的 OpenAPI v3 变化', 'https://kubernetes.io/blog/2026/12/16/kubernetes-v1-38-release/'],
      ['控制循环', 'https://kubernetes.io/docs/concepts/architecture/controller/'],
    ],
  },
  {
    id: 'k11.3',
    title: '为开发者设计应用资源与字段边界',
    page: 370,
    lead: '开发者只想发布一个 HTTP 进程，为什么要反复填写选择器、端口映射和发布策略？试着把这些细节分给合适的维护者。',
    sections: [
      ['从重复出现的错误找抽象边界', '一个简单服务常常需要 Deployment 的选择器、Pod 模板标签和 Service 的选择器彼此吻合。复制文件后只改其中一处，就可能产生运行正常却没有服务端点的 Pod。还有一些字段涉及平台统一约束，另一些由自动伸缩控制器持续修改。把所有字段放进同一张表单，会让使用者承担本可由平台保证的一致性。'],
      ['按决策者分组，而非按文件分组', '在本例的团队约定里，开发者负责镜像、监听端口和健康检查路径。平台给组件分配稳定身份，统一生成标签、选择器、端口映射与运行约束。运维人员提供伸缩范围与发布策略。划分时应让维护者拥有做决定所需的信息，例如只有应用开发者知道哪条路径真正代表能接收新请求。'],
      ['从一个对象生成一组相关对象', '为无状态 HTTP 服务设计一个小型自定义资源。控制器按对象身份确定受管对象名，以稳定标签连接 Deployment 和 Service，更新镜像时保持选择器不变。schema 校验端口范围，控制器检查已有对象是否属于自己，避免误接管同名资源。最后汇总已观察版本、可用副本和端点情况，供用户判断交付结果。'],
      ['避免两个控制器反复改同一字段', 'HPA 如果在维护副本数，应用控制器每次又写回固定值，就可能产生持续抖动。可以约定自动伸缩模式只管理 HPA 的目标和上下限，明确移交 Deployment 的副本字段。Server-Side Apply 可追踪字段管理者并暴露部分冲突。用 `kubectl -n lab get deploy monthly -o yaml --show-managed-fields` 查看 metadata.managedFields 中的管理者和字段路径，再规划移交顺序。'],
    ],
    example: {
      label: '接口设计草案 · 自拟的 ReportService，需要自建 CRD 和控制器',
      lang: 'yaml',
      code: `apiVersion: platform.example.org/v1alpha1
kind: ReportService
metadata:
  name: monthly
  namespace: lab
spec:
  image: registry.example.org/reports:2.1
  listenPort: 8080
  readyPath: /ready`,
      result: '纸面展开后，Pod 带有稳定标签 app=monthly，Service 使用相同选择器并把 80 转到 8080，就绪探针请求 /ready。把镜像改为 2.2 时应只更新相关模板，服务名和选择器保持稳定。platform.example.org/v1alpha1 是虚构的团队接口版本，示例域名与镜像仅用于设计讨论。',
    },
    pitfall: '仅安装 CRD 可以让 API Server 接受资源，却不会自动生成 Deployment。若把所有原生字段原样透传给使用者，还会重新引入跨对象不一致和字段归属问题。',
    trace: [
      ['应用声明', 'monthly · 2.1 · 8080', '开发者填写镜像、监听端口和就绪路径。'],
      ['模式检查', '8080 位于合法端口范围', '验证数据类型和取值，接受应用对象。'],
      ['应用控制器', '稳定标签 app=monthly', '同时用于 Pod 模板与两个选择器，减少手工重复。'],
      ['服务映射', '80 → 8080', '把平台入口映射到业务进程端口，并设置就绪检查。'],
      ['发布更新', '镜像 2.1 → 2.2', '只滚动更新工作负载，Service 的稳定身份不变。'],
      ['状态汇总', '新副本已就绪', '控制器根据子资源状态确认新版本已能通过入口提供服务。'],
    ],
    quizzes: [
      ['为了避免每次更新镜像都改变成员关系，应优先保持什么稳定？', ['Pod 的临时 IP', '容器实例 ID', '服务选择器与工作负载身份标签'], 2, '地址和容器实例会变化，稳定标签让新副本就绪后仍能加入原服务。'],
      ['HPA 已接管伸缩，应用控制器每轮都把 replicas 写回 2，容易出现什么？', ['两个控制器反复改动期望数量', '两个数会自动取平均', 'HPA 自动接管镜像版本'], 0, '同一字段存在相互矛盾的目标，需要明确负责方并设计字段移交。'],
    ],
    refs: [
      ['自定义资源与控制器', 'https://kubernetes.io/docs/concepts/extend-kubernetes/api-extension/custom-resources/'],
      ['Server-Side Apply 字段归属', 'https://kubernetes.io/docs/reference/using-api/server-side-apply/'],
    ],
  },
  {
    id: 'k11.4',
    title: '用 OAM 与 KubeVela 组合应用',
    page: 374,
    lead: '如果每类应用都自创一个接口，如何让扩缩容、发布、路由这些能力在多个团队间复用？从组件和运维特征的组合开始。',
    sections: [
      ['把应用结构和交付行为分开', '开放应用模型 OAM 提供描述应用的共同概念，KubeVela 则是在 Kubernetes 上实践这些概念的项目。一个 Application 可以包含多个组件。组件说明交付什么，例如 Web 服务、后台进程或外部依赖。运维特征（Trait）附着到具体组件上，表达该组件需要怎样运行，例如维持几个副本。'],
      ['名字背后有可执行的定义', '`ComponentDefinition` 规定某个组件类型接收哪些参数、怎样产生目标工作负载。`TraitDefinition` 规定某项运维能力的参数、适用范围和处理方式。平台可以用 CUE 等方式编写定义。使用者填写的 type 是对平台中已注册能力的引用，同一应用清单能否在另一环境运行，取决于两边是否有兼容的定义和底层能力。'],
      ['从一个组件推导实际资源', '示例把镜像和端口交给 webservice 组件，把副本数交给 scaler 特征。控制器解析定义，把参数转换为工作负载及相关资源。若需要从测试环境逐步推广到生产，还可使用应用层策略描述目标环境和覆盖项，用工作流明确部署、验证等步骤。组件、特征和交付步骤分别解决不同问题。'],
      ['从应用状态反查底层结果', '假设 Application 报告无法交付，先确认组件和特征类型是否存在、属性是否符合当前定义。若已经生成资源，再看 Deployment 的可用副本、Pod 事件及 Service 端点。最后从入口发起符合业务预期的请求。这样既能让使用者在应用层定位问题，也保留了对底层资源的可追查性。'],
    ],
    example: {
      label: 'KubeVela 示例 · 需要预装相应 API、webservice 与 scaler 定义',
      lang: 'yaml',
      code: `apiVersion: core.oam.dev/v1beta1
kind: Application
metadata:
  name: report-portal
spec:
  components:
    - name: landing
      type: webservice
      properties:
        image: nginx:alpine
        ports:
          - port: 80
            expose: true
      traits:
        - type: scaler
          properties:
            replicas: 2`,
      result: '按支持这些参数的定义，landing 组件应拥有两个副本，并按端口配置生成相应服务。可用 vela status report-portal 核对应用状态，再看底层资源。把 replicas 改为 3 时，组件镜像和端口无需重复调整。',
    },
    pitfall: '书中早期示例使用 core.oam.dev/v1alpha2 和 settings。这里按 KubeVela 文档采用 v1beta1 与 properties。这是扩展 API 自己的版本。先用 kubectl api-resources --api-group=core.oam.dev 确认提供 Application，再核对组件定义。expose 的效果取决于组件定义，不能据此假定公网域名和 TLS 证书已就绪。',
    trace: [
      ['应用对象', 'report-portal · 1 组件', '提交组件 landing 和它附带的 scaler 特征。'],
      ['组件定义', 'webservice · 端口 80', '解析镜像和端口属性，生成基础工作负载。'],
      ['特征定义', 'scaler · 副本 2', '按该环境的定义把数量应用到目标工作负载。'],
      ['原生控制器', '可用 0 → 1 → 2', 'Deployment 等控制器创建副本，节点陆续报告就绪。'],
      ['应用状态', 'landing 达到目标', '应用控制器汇总底层状态，用户继续验证服务入口。'],
    ],
    quizzes: [
      ['希望同一个组件在不同环境采用不同的固定副本数，应先调整哪一项？', ['镜像入口命令', 'scaler 特征及环境覆盖', '把组件名称改成副本数'], 1, '伸缩属于附着于组件的运维行为，可以独立于镜像参数表达。'],
      ['另一集群能识别 Application，却找不到 webservice 类型，先查什么？', ['是否给所有 Pod 固定 IP', 'DNS 是否存在公网解析', '对应 ComponentDefinition 是否已安装且兼容'], 2, 'Application API 只定义外层结构，组件名称还要匹配平台提供的实现。'],
    ],
    refs: [
      ['开放应用模型规范', 'https://github.com/oam-dev/spec'],
      ['KubeVela 应用概念', 'https://kubevela.io/docs/getting-started/core-concept/'],
      ['组件与特征定义协议', 'https://kubevela.io/docs/platform-engineers/oam/x-definition/'],
      ['KubeVela 应用示例', 'https://kubevela.io/docs/quick-start/'],
    ],
  },
] satisfies Lesson[]
