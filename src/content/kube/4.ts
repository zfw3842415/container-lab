import type { Lesson } from '../../model'

export default [
  {
    id: "k4.1",
    title: "kubeadm 如何引导控制平面",
    page: 56,
    lead: "API Server 本身作为 Pod 运行。集群刚启动时连 API 都没有，谁会让第一个 Pod 跑起来？",
    sections: [
      ["先有节点上的执行者","在准备好的 Linux 主机上，容器运行时与 kubelet 可以先于集群存在。`kubeadm init` 在初始化时执行预检，检查端口、运行时、主机环境等条件，并根据配置准备证书和访问 API 的 kubeconfig。证书说明连接双方可以信任谁，kubeconfig 还描述联系哪个地址、使用何种身份。控制平面地址需要从其他节点可达，并与服务端证书覆盖的名称或地址一致。"],
      ["分清三种版本","当前初始化文件使用 `kubeadm.k8s.io/v1beta4`。InitConfiguration 配置本节点引导，ClusterConfiguration 配置整个集群，其中 `kubernetesVersion` 才决定要部署的版本。kubelet 的组件配置另用 `kubelet.config.k8s.io/v1beta1`。升级旧配置要先确认源版本仍可读取，用 `kubeadm config migrate --old-config old.yaml --new-config new.yaml` 生成新文件再审查。例如 v1beta4 的组件 extraArgs 是由 name、value 组成的列表。"],
      ["让本地清单先运行","默认本地 etcd 的部署中，kubeadm 将 etcd、API Server、控制器管理器和调度器的静态 Pod 清单写入 `/etc/kubernetes/manifests`。本机 kubelet 监听目录，经运行时启动这些组件。它们使用主机网络，可以先于普通 Pod 网络就绪。API 可访问后，kubelet 会尝试创建对应的镜像 Pod，供用户查看。删除 API 里这份记录，不能改变本地文件规定的目标。"],
      ["工作节点怎样建立信任","初始化还会设置引导所需的资源，并默认部署 CoreDNS 和 kube-proxy。工作节点执行 `kubeadm join` 时，常用令牌配合集群 CA 公钥摘要验证发现的集群信息，再通过 TLS 引导申请节点客户端证书。之后 kubelet 使用自己的凭据注册和回报状态。引导令牌有有效期，管理员配置和令牌都应单独保管。`admin.conf` 拥有管理员权限，`super-admin.conf` 供应急使用并绕过 RBAC，两者都不可作为工作节点凭据。"]
    ],
    example: {
      label: "装有 kubeadm 的 Linux 实验机 · 先检查配置",
      lang: "bash",
      code: "kubeadm version -o short\ncfg=$(mktemp)\nkubeadm config print init-defaults | grep '^apiVersion:'\ncat > \"$cfg\" <<'YAML'\napiVersion: kubeadm.k8s.io/v1beta4\nkind: ClusterConfiguration\nkubernetesVersion: v1.38.0\nimageRepository: registry.k8s.io\nYAML\nkubeadm config validate --config \"$cfg\"\nkubeadm config images list --config \"$cfg\"",
      result: "使用同次版本的 kubeadm，只校验临时文件并列出镜像，不会创建集群。应看到 kube-apiserver:v1.38.0 等控制平面镜像。CoreDNS 和 etcd 各有自己的版本。默认示例中的地址、名称和令牌不能直接用来初始化真实主机。"
    },
    pitfall: "配置通过校验，只能说明当前工具能识别它。若控制平面仍起不来，查看 journalctl -u kubelet 和正确配置后的 crictl ps -a。若配置旧到 migrate 无法识别，可用能读取它的中间版本逐步迁移，或从当前默认值重新整理所需参数。",
    trace: [
      ["空白主机","API 端口尚未监听","本机已有可用的运行时与 kubelet，但还没有控制平面。"],
      ["初始化工具","生成证书和连接配置","预检通过后准备访问地址和组件所需的身份文件。"],
      ["本地目录","写入 4 份静态清单","此例使用本地 etcd，清单包含它和三个控制平面组件。"],
      ["节点代理","API 端口 6443 可用","kubelet 直接读取文件并启动组件，无需先调用调度器。"],
      ["工作节点","申请 1 份节点证书","新节点通过发现和 TLS 引导取得自身凭据。"],
      ["节点列表","注册 2 个节点","控制平面和工作节点均已登记，仍需检查网络与 Ready 条件。"]
    ],
    quizzes: [
      ["API 还不可用，谁启动静态 Pod 中的 API Server？",["默认调度器","本机 kubelet","CoreDNS"],1,"kubelet 直接监听本地清单路径，打破了对已有 API 的依赖。"],
      ["join 参数中的 CA 公钥摘要主要用于什么？",["确认发现的集群符合预期的信任根","为 Pod 指定 IP 地址","给节点分配管理员权限"],0,"摘要用于校验集群身份，节点自身的证书还要通过引导流程获得。"]
    ],
    refs: [
      ["Kubernetes · kubeadm 实现细节","https://kubernetes.io/docs/reference/setup-tools/kubeadm/implementation-details/"],
      ["Kubernetes · kubeadm v1beta4 配置字段","https://kubernetes.io/docs/reference/config-api/kubeadm-config.v1beta4/"],
      ["Kubernetes · 引导与管理员凭据","https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/create-cluster-kubeadm/"],
      ["Kubernetes · 检查和迁移配置","https://kubernetes.io/docs/reference/setup-tools/kubeadm/kubeadm-config/"]
    ]
  },
  {
    id: "k4.2",
    title: "搭建双节点集群并验证 DNS",
    page: 63,
    lead: "控制平面可以响应，CoreDNS 却一直没有就绪。如何从机器准备一直验收到 Pod 里的域名解析？",
    sections: [
      ["规划两台节点","手动搭建时，先准备主机名和地址各异、网络互通的两台 Linux 实验机。核对端口与时钟。用 `stat -fc %T /sys/fs/cgroup` 确认返回 cgroup2fs。kubelet 默认拒绝开启 swap 的节点，练习选用未启用 swap 的主机。若明确要保留 swap，`failSwapOn: false` 允许 kubelet 启动，工作负载默认仍受 NoSwap 限制。规划节点网段、Pod 网段和 Service 网段时避免相互重叠，还要避开宿主机使用的其他路由。"],
      ["选对仓库和运行时","手动安装使用按次版本划分的 `https://pkgs.k8s.io/core:/stable:/v1.38/` 仓库，在官方步骤中按发行版选择 deb 或 rpm 并核验签名。练习让 kubeadm、kubelet、kubectl 保持 1.38 同次版本。以 containerd 2.x 为例，需启用 CRI v1，检查 `/run/containerd/containerd.sock` 和 runc 的 `SystemdCgroup = true`。运行时提供 RuntimeConfig 时，kubelet 能自动探测 cgroup 驱动。"],
      ["把节点连接成集群","在控制平面节点用核对后的配置执行 `kubeadm init --config cluster.yaml`。用受保护的 kubeconfig 访问 API，再按选定网络插件的要求部署一套兼容 CNI，网段应与初始化参数匹配。新工作节点用初始化输出的 join 命令加入。控制平面默认通常带有阻止普通工作负载进入的污点，双节点实验能把应用放到工作节点，无需为此修改控制平面。"],
      ["分层验收并记录缺项","下面改用独立的 kind 练习，无需再手动执行上面的 init 和 join。kind 在节点容器里引导 Kubernetes，并提供默认网络。kind 版本与 Kubernetes 版本独立，先用发布包构建指定版本的节点镜像。先确认两节点 Ready，再检查系统 Pod 和 CoreDNS，最后让普通 Pod 解析集群服务名。持久卷还需要独立核验 StorageClass、驱动和实际读写。旧 Kubernetes Dashboard 已归档，验收用 kubectl 即可。模拟节点共享同一宿主，无法验证真正的物理机容灾。"]
    ],
    example: {
      label: "本机已有 kind、Docker Buildx、kubectl · 在同一个 POSIX shell 运行",
      lang: "bash",
      code: "kind version\ndocker buildx version\nkind get clusters\nlab=$(mktemp -d)\nexport KUBECONFIG=\"$lab/config\"\nkind build node-image --type release --image kbook-node:v1.38.0 v1.38.0 &&\nkind create cluster --name kbook --image kbook-node:v1.38.0 --wait 180s --config=- <<'YAML'\nkind: Cluster\napiVersion: kind.x-k8s.io/v1alpha4\nnodes:\n  - role: control-plane\n  - role: worker\nYAML\nkubectl config current-context\nkubectl version\nkubectl wait --for=condition=Ready nodes --all --timeout=120s\nkubectl -n kube-system rollout status deployment/coredns --timeout=120s\nkubectl run dns-check --image=busybox:1.37.0 --restart=Never --command \\\n  --rm -i -- nslookup kubernetes.default.svc.cluster.local\nkubectl get storageclass",
      result: "先确认本机没有同名集群和镜像。首次构建需要网络和磁盘空间。检查上下文 kind-kbook、服务端 v1.38.0、就绪节点 2 个。DNS 应返回 kubernetes 服务的集群地址。保留当前 shell 继续练习。仅在完成所有练习并核实该集群可丢弃后，用 kind delete cluster --name kbook 收尾。"
    },
    pitfall: "旧仓库 apt.kubernetes.io、yum.kubernetes.io 已停止提供新版安装包。kind 的 kind.x-k8s.io/v1alpha4 描述节点布局，不能替换为 kubeadm 的配置版本。若报 NetworkPluginNotReady，检查插件 Pod 与节点事件。若创建命令失败，先停止后续操作并确认上下文，避免把实验应用到其他集群。",
    trace: [
      ["本地引擎","节点容器 0 → 2","kind 准备控制平面和工作节点两个隔离环境。"],
      ["控制平面","API 可达，节点注册中","API 已能保存对象，普通 Pod 网络还在配置。"],
      ["网络插件","Ready 节点 2/2","默认插件完成节点网络准备，节点条件变为就绪。"],
      ["域名服务","CoreDNS 完成发布","DNS 工作负载可接收集群内解析请求。"],
      ["测试容器","得到 1 个服务地址","单栈实验中查到 kubernetes 服务的 IP，验证从 Pod 到 DNS 的路径。"],
      ["存储检查","列举 StorageClass","记录默认类及供应器，后续还要通过 PVC 实际验证。"]
    ],
    quizzes: [
      ["刚执行完 init，API 可用但普通 Pod 报网络未初始化。先查什么？",["Dashboard 是否安装","控制平面标识是否含连字符","CNI 是否安装且网段匹配"],2,"普通 Pod 需要可用的网络实现。控制平面静态 Pod 通常可以先用主机网络运行。"],
      ["两节点都 Ready 还能补做哪项验收？",["从普通 Pod 查询集群服务域名","只核对宿主主机名长度","再初始化一次控制平面"],0,"真实查询能验证普通 Pod 到集群 DNS 的路径和服务记录。"]
    ],
    refs: [
      ["Kubernetes · 安装 kubeadm","https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/install-kubeadm/"],
      ["Kubernetes · 使用 kubeadm 建群","https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/create-cluster-kubeadm/"],
      ["Kubernetes · 运行时与 cgroup 驱动","https://kubernetes.io/docs/setup/production-environment/container-runtimes/"],
      ["Kubernetes · Dashboard 已归档","https://kubernetes.io/docs/tasks/access-application-cluster/web-ui-dashboard/"],
      ["kind · 按发布版本构建节点镜像","https://kind.sigs.k8s.io/docs/user/quick-start/#building-images"],
      ["kind · 双节点配置","https://kind.sigs.k8s.io/docs/user/configuration/"]
    ]
  },
  {
    id: "k4.3",
    title: "用 Deployment 发布第一份应用",
    page: 73,
    lead: "提交两个副本之后，怎样证明它们已经提供正确内容，又怎样确认修改模板确实替换了旧版？",
    sections: [
      ["把清单看成嵌套对象","先用 `kubectl config current-context` 确认连到实验集群。保存下面的清单为 card.yaml。最外层的 apiVersion 和 kind 决定使用哪个 API，metadata.name 标识这个 Deployment。spec 里的 replicas 描述目标数量，selector 用于关联受管理的工作负载，template 是将来 Pod 的蓝图。选择器要匹配模板中的标签。Deployment 自己的名字不需要和容器名相同。"],
      ["从接收到验证","先用 `kubectl apply --dry-run=server -f card.yaml` 让服务端校验清单。执行 `kubectl apply -f card.yaml` 后，用 `kubectl rollout status deployment/card --timeout=120s` 等待发布，再用 `kubectl get rs,pods -l app=card -o wide` 查看中间的 ReplicaSet 和两个 Pod。若卡住，`kubectl describe pods -l app=card` 中的事件说明调度、拉取或启动到哪一步。日志要结合对应容器查看。最后按实际协议发出请求，才能验证返回内容。"],
      ["修改哪一层会替换 Pod","把模板命令里的 card-v1 改成 card-v2 后再次 apply，观察 ReplicaSet 和 Pod 名称变化。模板变化会触发新修订，单独修改 replicas 通常只调整数量。例子在每个 Pod 各自的 emptyDir 里生成首页，容器重启后同一 Pod 可以继续使用这个目录。Pod 被替换时，新实例需要重新生成内容。若用 hostPath 则会依赖节点路径，跨节点发布时文件可能不同。"]
    ],
    example: {
      label: "card.yaml · 两个自带首页的 HTTP 副本",
      lang: "yaml",
      code: "apiVersion: apps/v1\nkind: Deployment\nmetadata:\n  name: card\nspec:\n  replicas: 2\n  selector:\n    matchLabels: {app: card}\n  template:\n    metadata:\n      labels: {app: card}\n    spec:\n      automountServiceAccountToken: false\n      volumes:\n        - name: site\n          emptyDir: {}\n      containers:\n        - name: web\n          image: busybox:1.37.0\n          command: [\"sh\", \"-c\"]\n          args: [\"echo card-v1 > /site/index.html && exec httpd -f -p 8080 -h /site\"]\n          volumeMounts:\n            - {name: site, mountPath: /site}\n          readinessProbe:\n            httpGet: {path: /, port: 8080}\n            periodSeconds: 3\n            timeoutSeconds: 2",
      result: "发布完成后运行 kubectl exec deploy/card -- wget -qO- http://127.0.0.1:8080/，应返回 card-v1。此命令抽查一个副本。要验证两个副本，分别将 deploy/card 换成列出的两个 Pod 名。"
    },
    pitfall: "只看到 Running 仍可能是 Ready 为 0/1。若首页检查失败，先核对 httpd 是否以前台模式监听 8080、目录是否可写。这里的回环请求没有验证 Service 和跨节点网络。",
    trace: [
      ["提交对象","card 目标 2","API 接受模板和副本数，控制器开始处理。"],
      ["副本集合","旧版 Pod 0 → 2","创建两份独立 Pod，各自获得一个临时目录。"],
      ["验收首页","v1 就绪 2/2","两个探针都收到成功响应，抽查正文为 card-v1。"],
      ["改动模板","新版本 v2，目标仍为 2","重新 apply 后出现新的 ReplicaSet。"],
      ["滚动替换","可用 v1 × 1，v2 × 1","新版实例就绪后，旧集合逐步缩小。"],
      ["发布完成","v2 就绪 2/2","逐个检查新 Pod 的首页，旧集合已缩至零。"]
    ],
    quizzes: [
      ["只把 replicas 从 2 改到 3，模板未变化，通常会怎样？",["原集合增加一个 Pod","必然创建新修订并替换所有 Pod","在每个 Pod 增加一个容器"],0,"副本目标变化不改变 Pod 模板，通常直接对现有集合扩缩。"],
      ["kubectl exec deploy/card 返回预期正文，能直接证明什么？",["两个副本均通过外网访问","所有服务路由都生效","被选中的副本能在本地返回该正文"],2,"命令从单个 Pod 内发起本地请求，覆盖范围有限。"]
    ],
    refs: [
      ["Kubernetes · Deployment 发布","https://kubernetes.io/docs/concepts/workloads/controllers/deployment/"],
      ["Kubernetes · 应用清单与服务端预检","https://kubernetes.io/docs/reference/kubectl/generated/kubectl_apply/"],
      ["Kubernetes · 调试运行中的 Pod","https://kubernetes.io/docs/tasks/debug/debug-application/debug-running-pod/"]
    ]
  }
] satisfies Lesson[]
