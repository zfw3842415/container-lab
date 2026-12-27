import type { Lesson } from '../../model'

export default [
  {
    id: "k3.1",
    title: "从 API 请求到 kubelet 启动容器",
    page: 47,
    lead: "kubectl 已返回 created，为什么节点上还没有进程？沿一个 Pod 的状态变化找出负责下一步的组件。",
    sections: [
      ["控制平面记录目标","Borg 的集群管理经验给 Kubernetes 提供了设计参照，尤其是把全局决策与每台机器的执行分开。创建一个普通 Pod 时，客户端向 kube-apiserver 发送对象。请求经过身份认证、鉴权、准入和校验等处理，成功后集群数据通常持久化到 etcd。客户端收到成功答复，说明对象已被接受。若此时调度器暂时离线，仍可能查到一个没有节点名的 Pod。"],
      ["通过对象协作","控制平面组件通常经 API 读取和更新状态。kube-controller-manager 运行多种控制器，例如按 ReplicaSet 的要求补建 Pod。kube-scheduler 关注尚未绑定的 Pod，过滤资源不足或不满足约束的节点，再对候选者打分并通过 API 提交绑定。选定节点后，Pod 的 `spec.nodeName` 就提供了明确的排查分界。直接创建单个 Pod 时，无需先经过副本控制器。"],
      ["节点把计划变成进程","目标节点上的 kubelet 观察到分配结果，协调卷准备，通过 CRI v1 让运行时建立沙箱、获取镜像、启动容器。常见 Linux 配置由运行时借助 CNI 接入网络，持久卷可借助 CSI 驱动挂载，GPU 等专用设备可用设备插件提供，也可由支持动态资源分配（DRA）的驱动按资源申请提供。kubelet 随后回报容器状态和探针结果。服务流量另由 kube-proxy 或替代网络实现处理，调度流程本身不会为应用开放公网入口。"]
    ],
    example: {
      label: "现有实验集群 · 只读定位 Pod 所处阶段",
      lang: "bash",
      code: "kubectl get pods -o wide\nkubectl get pods -o custom-columns='NAME:.metadata.name,NODE:.spec.nodeName,PHASE:.status.phase,IP:.status.podIP'\nkubectl events --types=Warning,Normal",
      result: "在有 Pod 的当前命名空间执行。对照同一个名称的 NODE、IP 和事件。已知 Pod 名时可以用 kubectl events --for pod/receipt 单独追踪它。如果先看到 Scheduled，接着是 FailedMount，就把检查范围转到卷和节点，调度已产生结果。"
    },
    pitfall: "事件有保留期限，也可能被合并，无法替代审计记录。一个 Pending 的 Pod 既可能还没选到节点，也可能已经绑定、正在拉镜像。先看 nodeName 和具体等待原因。",
    trace: [
      ["API 服务","receipt，节点未定","接受直接创建的 Pod，保存目标配置。"],
      ["调度器","候选 n1、n2 → n2","n1 仅余 200m CPU，低于请求的 300m，绑定 n2。"],
      ["节点代理","n2，卷已就绪","kubelet 看到分配给自己的对象，准备运行条件。"],
      ["容器运行时","沙箱 IP 10.2.0.9","配置网络后按镜像和入口创建应用容器。"],
      ["状态回报","Running，Ready=False","进程已经启动，业务探针尚未成功。"],
      ["就绪检查","Ready=True","探针检查通过，kubelet 将新的条件写回 API。"]
    ],
    quizzes: [
      ["指定 Pod 已有 nodeName，事件显示 FailedMount。优先调查哪一步？",["调度器的打分插件","客户端 YAML 缩进","节点挂载流程和存储驱动"],2,"绑定已经发生，应检查节点和卷的实际准备情况。"],
      ["只看到创建成功，是否能判断服务已可用？",["可以，etcd 会同步执行启动命令","不能，还需检查调度、启动和就绪状态","可以，只要镜像曾在本地运行"],1,"对象写入和节点执行异步发生，服务可用还需要网络和就绪条件。"]
    ],
    refs: [
      ["Kubernetes · 集群架构","https://kubernetes.io/docs/concepts/architecture/"],
      ["Kubernetes · 按对象查看事件","https://kubernetes.io/docs/reference/kubectl/generated/kubectl_events/"],
      ["Kubernetes · 动态资源分配","https://kubernetes.io/docs/concepts/resource-management/dynamic-resource-allocation/"],
      ["Kubernetes · 各组件的职责","https://kubernetes.io/docs/concepts/overview/components/"]
    ]
  },
  {
    id: "k3.2",
    title: "用 API 对象组合应用关系",
    page: 51,
    lead: "处理报表的进程要和本地转换器配合，又要访问远端存储。哪些关系应该靠同一个 Pod，哪些要靠稳定服务名？",
    sections: [
      ["先画通信和生命周期","如果两个进程每次都要用本地套接字或临时文件合作，必须随同一个副本创建和销毁，可以放进同一 Pod。它们可通过 localhost 通信，也能显式挂载同一个卷。反过来，报表 API 需要三个副本，数据库有自己独立的备份和升级计划。把数据库和每个 API 副本绑在一起会多出三份互不协调的数据。两者更适合分开管理，通过服务名称联系。"],
      ["让依赖跟上实例变化","旧式脚本可能把后端 IP 在启动时写入环境变量。后端一替换，已运行的客户端就可能保留旧值。普通 ClusterIP Service 提供稳定访问地址，标签选择器找到符合条件的 Pod，`discovery.k8s.io/v1` 的 EndpointSlice 记录实际后端及就绪条件。旧 Endpoints API 自 v1.33 起弃用。查后端时应按服务标签列出全部切片，避免只查看一张。客户端使用集群 DNS 名称。数据库凭据可通过 Secret 单独注入，非敏感参数由 ConfigMap 提供。服务端点、凭据和业务代码能按各自节奏更新。"],
      ["再选择工作负载形态","Deployment 适合维持可替换的常驻副本，Job 跟踪成功完成的任务，CronJob 按计划创建 Job，DaemonSet 让符合条件的每个节点都运行一个实例。HPA 可借助指标调节目标规模。旧应用可继续用 `networking.k8s.io/v1` 的 Ingress 和配套控制器，Ingress API 已冻结。新建 HTTP 入口推荐评估 Gateway API，先安装相应资源定义与控制器，再通过 Gateway 和 HTTPRoute 分别表达监听入口和路由规则。平台团队可以把这些对象组合成应用发布流程。集群能不断维护对象声明的关系，业务重试、数据一致性和备份验证仍要按应用设计。"]
    ],
    example: {
      label: "独立实验命名空间 · 将同标签的报表实例接到服务",
      lang: "yaml",
      code: "apiVersion: v1\nkind: Service\nmetadata:\n  name: reports\nspec:\n  selector:\n    app: report-api\n  ports:\n    - name: http\n      port: 80\n      targetPort: 8080",
      result: "保存为 reports.yaml，用 kubectl apply -f reports.yaml 创建。执行 kubectl get endpointslices.discovery.k8s.io -l kubernetes.io/service-name=reports -o yaml 查看后端。没有符合标签的 Pod 时，服务地址仍可存在，实际可用端点为零。"
    },
    pitfall: "选择器匹配同命名空间的 Pod 标签。Deployment 自己 metadata 上的标签不会自动复制到 Pod。即使已有端点，也要核实应用实际监听 8080，且就绪探针可信。",
    trace: [
      ["创建服务","reports:80，后端 0","先建立服务，暂时没有符合条件的 Pod。"],
      ["实例甲","10.2.1.8，Ready","甲带有 app=report-api，端点记录将它加入可用集合。"],
      ["实例乙","10.2.1.9，未就绪","乙标签正确，但尚未通过探针，普通服务仍只有一个可用后端。"],
      ["健康变化","可用后端 1 → 2","乙预热完成，控制器更新 EndpointSlice。"],
      ["替换实例","甲退场，服务名不变","旧端点退出常规流量，客户端仍可使用 reports 访问乙。"]
    ],
    quizzes: [
      ["一个转换器必须读取对应 API 实例的同一临时目录，最佳组合是什么？",["同 Pod，并为双方挂载同一 emptyDir","同命名空间的任意两个 Pod","两个不同节点上的同名目录"],0,"同 Pod 保证共同放置，显式挂载让两个进程访问同一组文件。"],
      ["服务存在，后端却为空，应先比较什么？",["服务和 Deployment 的对象名","Service 的选择器和 Pod 的实际标签","镜像标签与命名空间名称"],1,"默认的选择器服务根据 Pod 标签匹配，再结合端点条件决定可用性。"]
    ],
    refs: [
      ["Kubernetes · 对象与声明","https://kubernetes.io/docs/concepts/overview/working-with-objects/"],
      ["Kubernetes · Ingress 与新建入口选型","https://kubernetes.io/docs/concepts/services-networking/ingress/"],
      ["Kubernetes · Service 与后端","https://kubernetes.io/docs/concepts/services-networking/service/"]
    ]
  }
] satisfies Lesson[]
