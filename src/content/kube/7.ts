import type { Lesson } from '../../model'

export default [
  {
    id: 'k7.1',
    title: '跟着一帧数据穿过 veth 和网桥',
    page: 253,
    lead: '同一台机器上两个相互隔离的容器都能监听 8080。一个容器访问另一个时，内核怎样找到正确的端口和网卡？',
    sections: [
      ['先确定网络栈的边界', 'Linux 网络命名空间隔离网卡、路由表、邻居表和套接字等资源。A 和 B 各有自己的回环接口，A 访问 `127.0.0.1:8080` 只能命中自己的网络栈。一个普通 Pod 里的多个容器共享网络命名空间，所以可以走回环互访，也会争用同一个监听地址和端口。使用宿主机网络时，冲突范围还会扩大到节点。'],
      ['用成对的虚拟网卡跨越边界', '在教材的桥接模型中，veth 总是成对出现。从一端发出的以太网帧会被另一端接收。把一端作为容器的 eth0，另一端接到宿主机 Linux 网桥，就给容器接上了一条虚拟网线。A 和 B 各有一对，网桥在两个宿主机端口之间转发二层帧。'],
      ['同一子网怎样找到对方', '假设 A 是 10.42.1.8/24，B 是 10.42.1.9/24。A 查路由发现 B 直连，若尚无邻居记录，就用 ARP 广播询问 B 的 MAC。网桥从帧的源 MAC 学习端口位置，B 的应答又让网桥认识 B。此后 A 发往 B 的单播帧可以直接转给 B 所在端口。'],
      ['跨网段时换掉的是下一跳', '若访问 10.42.2.9，且只有默认路由匹配，A 需要解析网关 MAC，IP 目的地仍是 10.42.2.9。网关收到后再做三层转发。通往外网时还可能涉及源地址转换。先分清直连与经网关两条路径，才知道应当去查哪一张表。'],
    ],
    example: {
      label: 'Linux 只读观察 · 在示例容器 A 的网络空间中运行',
      lang: 'bash',
      code: `ip -br addr show dev eth0
ip route get 10.42.1.9
ip route get 10.42.2.9
ip neigh show dev eth0`,
      result: '在具有 iproute2 且采用上述网段的环境中，第一条路由查询通常显示 dev eth0，第二条还会显示 via 10.42.1.1。查询路由本身不发业务包，通信前邻居表可能为空。',
    },
    pitfall: '容器只监听 127.0.0.1 时，访问它的 Pod IP 仍可能失败。先确认应用监听地址，再看路由和邻居记录。docker0 是 Docker 默认桥接网络的常见设备名。Kubernetes 的普通 Linux Pod 通过运行时配置的 CNI 联网，可采用其他网桥或直接路由 veth，排查时按实际接口查表。',
    trace: [
      ['容器 A', '目标 10.42.1.9', '路由匹配直连网段，下一跳就是 B。'],
      ['邻居表', 'B 的 MAC 未知', 'A 从 eth0 发出 ARP 广播，经过 veth 进入宿主机。'],
      ['Linux 网桥', 'MAC-A → 端口 1', '从源地址学习 A 的位置，再把广播复制到其他适用端口。'],
      ['容器 B', '回应 MAC-B', 'B 经另一对 veth 回应，网桥学到 MAC-B 位于端口 2。'],
      ['容器 A', 'IP-B → MAC-B', '邻居表已有映射，A 可以组装携带 TCP 数据的帧。'],
      ['网桥转发', '端口 1 → 端口 2', '按目的 MAC 单播，B 的网络栈再按目的端口找监听进程。'],
    ],
    quizzes: [
      ['A 要访问不同子网中的 B，路由指定下一跳为网关 G。第一帧通常发给哪个 MAC？', ['B 的 MAC', 'G 的 MAC', 'A 自己的 MAC'], 1, '以太网帧只能先交给当前链路上的下一跳，IP 目的地址仍指向 B。'],
      ['网桥如何获知 A 位于端口 1？', ['读取 TCP 的目的端口', '查询应用的 DNS 记录', '观察从端口 1 进入的帧的源 MAC'], 2, '网桥学习源 MAC 与入端口的对应关系，转发时再查询目的 MAC。'],
    ],
    refs: [
      ['Kubernetes 的 Pod 网络模型', 'https://kubernetes.io/docs/concepts/services-networking/'],
      ['Linux veth 手册', 'https://man7.org/linux/man-pages/man4/veth.4.html'],
      ['Linux 内核的以太网桥', 'https://docs.kernel.org/networking/bridge.html'],
    ],
  },
  {
    id: 'k7.2',
    title: '跨节点的 VXLAN 包怎样寻址',
    page: 260,
    lead: 'Pod 明明在访问 10.42.2.9，为什么物理网络上看见的目的地址却是 192.0.2.12？把两层地址分开就能解释。',
    sections: [
      ['先区分承载网络和覆盖网络', '节点 A、B 的底层地址分别为 192.0.2.11 和 192.0.2.12，各自承载 10.42.1.0/24 和 10.42.2.0/24。底层网络只知道如何到达节点。覆盖网络把发给远端 Pod 的数据装进另一个能在底层转发的包，抵达 B 后再取出原始数据。子网归属必须先约定好，否则发送方无从选择外层目的地址。'],
      ['从用户态转发到内核隧道', '书中早期 Flannel UDP 后端通过 TUN 把 IP 包交给用户态进程，由它封装发走，接收端再写回内核。这样容易理解，却增加了数据拷贝和内核、用户空间之间的往返。Linux VXLAN 则可由内核设备处理常规封装，后台进程主要维护路由和映射。两种办法都能使用 UDP，关键差异在谁处理每一个包。'],
      ['把三个查询连起来', '在书中 Flannel 的 VXLAN 路径里，目的 Pod 所属的网段先命中路由，得到远端隧道端点（VTEP）的下一跳地址。邻居表把该地址映射成端点 MAC，转发表 FDB 再把这个 MAC 映射为 B 的底层 IP。外层 UDP 数据中包含 VXLAN 头与内层帧，VNI 用于标识虚拟网络。'],
      ['用包长验证假设', '若底层三层 MTU 为 1500，外层 IPv4 无选项，额外占用包括外层 IP 20、UDP 8、VXLAN 8、内层以太网 14 字节。内层 IP 包至多约 1450 字节才能直接装下。若小请求成功、大响应停顿，就值得核对全路径 MTU 和分片反馈。'],
    ],
    example: {
      label: '纸面查表 · 典型 Flannel VXLAN 路径，数值为模拟',
      lang: 'text',
      code: `目的 Pod   10.42.2.9
路由       10.42.2.0/24 via 10.42.2.0 dev flannel.1 onlink
邻居       10.42.2.0 → 02:00:00:00:02:01
FDB        02:00:00:00:02:01 → 192.0.2.12
内层 IP    10.42.1.8 → 10.42.2.9
外层 IP    192.0.2.11 → 192.0.2.12`,
      result: '依次用前一行的查询结果去找下一行。若 B 更换底层地址而 FDB 未更新，内层地址和路由可以完全正确，包依然会被送往旧节点地址。',
    },
    pitfall: '1450 只适用于这里给出的开销。外层 IPv6、额外标签或其他隧道会改变预算。Flannel 从 0.29.0 起弃用早期用户态 UDP 后端。改用 vxlan 后，抓包仍能见到 UDP。这里的封装只改变转发路径，不提供加密。',
    trace: [
      ['源 Pod', '10.42.1.8 → 10.42.2.9', '目标不在本子网，交给本地网关。'],
      ['节点路由', '下一跳 10.42.2.0', '远端子网指向 VXLAN 虚拟设备。'],
      ['邻居表', '端点 MAC 尾号 02:01', '查出远端隧道设备的链路层地址。'],
      ['转发表 FDB', '外层目标 192.0.2.12', '用端点 MAC 找到真实承载节点。'],
      ['隧道端点 B', '去掉外层封装', '识别虚拟网络并还原内层帧。'],
      ['目的 Pod', '目的仍为 10.42.2.9', 'B 的本地路由将原始 IP 包送达目标 Pod。'],
    ],
    quizzes: [
      ['在这条 VXLAN 路径中，FDB 完成哪一步？', ['端点 MAC 映射到底层节点 IP', 'Service 名映射到集群 IP', '端口号映射到进程号'], 0, '隧道设备需要知道承载内层帧的外层包应发往哪台主机。'],
      ['底层 MTU 为 1500，按示例开销，内层 1480 字节的 IP 包需要多大外层 IP 包？', ['1480 字节', '1516 字节', '1530 字节'], 2, '1480 加 14、8、8、20 得 1530，超过 1500。只计三层以上的外层头会漏掉内层以太网头。'],
    ],
    refs: [
      ['Linux 内核 VXLAN 文档', 'https://docs.kernel.org/networking/vxlan.html'],
      ['Flannel 后端及适用条件', 'https://github.com/flannel-io/flannel/blob/master/Documentation/backends.md'],
    ],
  },
  {
    id: 'k7.3',
    title: 'CNI 如何给 Pod 接上网络',
    page: 268,
    lead: '一个 Pod 有两个业务容器，只申请到一个 IPv4 地址，这正常吗？从沙箱建立到地址回收，追踪一次网络接入。',
    sections: [
      ['从工作负载看到的结果出发', '在普通单栈 Pod 网络中，一个 Pod 拥有自己的 IP，内部容器共享网络命名空间、端口和回环地址。除显式隔离等情形外，不同节点的 Pod 应能直接用 Pod IP 通信，无需为每个容器分配宿主机端口。访问 Service 虚拟地址或外部网络可能涉及地址转换，不能把直接通信的约定推广到所有路径。'],
      ['谁发起 CNI 调用', 'kubelet 通过 CRI 请求运行时建立 Pod 沙箱。常见 Linux 运行时在准备网络命名空间后，按照本机配置调用容器网络接口（CNI）插件。`ADD` 操作通过环境变量指定沙箱标识、网络命名空间路径和目标接口名，标准输入提供 JSON 配置。插件把接口、地址和路由等结果返回给调用方。'],
      ['插件可以继续委托', '以网桥方案为例，主插件建立 veth，把一端放进沙箱，另一端接到本机网桥。地址管理插件（IPAM）分配 IP 和网关，主插件再把这些信息配置到接口。`host-local` 只记录本节点已用地址，多节点部署要先保证各自的地址池不会重叠。跨主机路由仍需其他机制维护。'],
      ['释放资源也属于接口约定', '业务容器在原沙箱里重启，通常沿用原来的网络。销毁沙箱时，运行时调用 `DEL`，插件清理接口并归还地址，即使网络命名空间已经消失也要尽量回收。CNI 1.1 还定义了 `GC`，支持它的运行时和插件可按有效附件清单回收过期资源。发生地址耗尽时仍需核对活动沙箱、实际租约与 DEL 错误。'],
    ],
    example: {
      label: 'CNI 配置阅读练习 · 单节点网桥与本地地址池',
      lang: 'json',
      code: `{
  "cniVersion": "1.1.0",
  "name": "lab-a",
  "plugins": [{
    "type": "bridge",
    "bridge": "lab0",
    "isGateway": true,
    "hairpinMode": true,
    "ipam": {
      "type": "host-local",
      "ranges": [[{"subnet": "10.42.1.0/24"}]],
      "routes": [{"dst": "0.0.0.0/0"}]
    }
  }]
}`,
      result: '这份示例由运行时读取，不能交给 kubectl。cniVersion 指 CNI 规范版本，与 Kubernetes 版本独立。假设运行时、bridge 和 host-local 都支持 1.1.0，沙箱可从 10.42.1.0/24 获得一个地址。hairpinMode 允许帧经入端口回送，适用于访问 Service 时恰好选中自身的某些桥接路径。',
    },
    pitfall: '书中的 dockershim 属于旧版调用链。Kubernetes 1.24 起已移除 kubelet 内置的 dockershim 及相关 CNI 管理参数。遇到 FailedCreatePodSandBox 时先查事件详情和运行时加载的网络配置，避免直接覆盖集群配置。',
    trace: [
      ['节点 kubelet', '申请沙箱 s-8', '通过 CRI 请求建立两个容器共用的 Pod 环境。'],
      ['容器运行时', 'ADD · s-8 / eth0', '准备网络命名空间，并传入目标接口与配置。'],
      ['网桥插件', 'veth ↔ lab0', '建立跨命名空间的接口对，将宿主机端接到网桥。'],
      ['地址分配器', '租出 10.42.1.8', '在本节点地址池登记占用，主插件配置地址与路由。'],
      ['业务容器', '两个容器 · 一个 IP', '两个进程加入同一网络空间，使用不同监听端口。'],
      ['沙箱回收', 'DEL · 归还 .8', 'Pod 结束后解除网络接入，地址可再次分配。'],
    ],
    quizzes: [
      ['同一个 Pod 的两个普通容器都想监听 0.0.0.0:8080，默认会怎样？', ['IPAM 自动分配第二个地址', '后启动的监听通常失败', 'CNI 自动改成 8081'], 1, '它们通常共享相同的 IP 和端口空间，普通独占监听会发生冲突。'],
      ['两台节点都把相同子网交给独立的 host-local，最大风险是什么？', ['跨节点分配重复 IP', '每个 Pod 都会获得两个网关', '所有数据必然经过用户态'], 0, 'host-local 只追踪本机分配情况，跨节点需要不重叠的地址池或协调分配。'],
    ],
    refs: [
      ['CNI 规范与生命周期', 'https://www.cni.dev/docs/spec/'],
      ['CNI 网桥插件参数', 'https://www.cni.dev/plugins/current/main/bridge/'],
      ['Kubernetes 网络插件职责', 'https://kubernetes.io/docs/concepts/extend-kubernetes/compute-storage-net/network-plugins/'],
    ],
  },
  {
    id: 'k7.4',
    title: '用三层路由连接远端 Pod',
    page: 276,
    lead: '同样从 10.42.1.8 到 10.42.2.9，如果不额外封装一层 IP，物理网络需要知道哪些信息？',
    sections: [
      ['让远端节点成为下一跳', 'Flannel 的 `host-gw` 模式可以在 A 上为 B 的 Pod 网段增加一条路由，下一跳直接写 B 的节点地址。A 发出的帧以 B 的物理网卡为目的 MAC，IP 目的地址仍然是远端 Pod。B 再查本机路由把包送到 Pod。省去了隧道封装，但这个做法要求节点之间二层直达，且底层网络允许转发这些源、目的地址。'],
      ['让主机路由直接指向工作负载', '书中 Calico 的典型路由模型为本机工作负载维护通向 veth 的精确路由，远端则可以按地址块聚合。IPv4 下，Pod 侧还可借助代理 ARP 找到虚拟网关。节点上的转发逻辑决定数据怎么走，控制进程负责在 Pod 创建、迁移和消失时更新路由与策略。'],
      ['用 BGP 传播前缀', 'BGP 在对等体之间通告哪些地址前缀可以经哪个下一跳到达。若有 n 个节点两两建立一条会话，总数是 n×(n−1)/2。100 个节点便有 4950 条。路由反射器可以向客户端转发路由信息，减少会话数量。只要下一跳仍然直达，业务包无需经反射器中转。'],
      ['跨子网时重新检查回程', '若 A 和 B 分属不同二层网络，中间路由器也需要知道 Pod 前缀和返回路径。可以让底层设备参与路由分发，也可在跨子网时选择 IP-in-IP 或 VXLAN。Calico 支持多种配置，判断实际路径时要看封装设置、路由表和下一跳。'],
    ],
    example: {
      label: '纸面路由表 · 节点 A 和 B 位于同一二层网络',
      lang: 'text',
      code: `节点 A  192.0.2.11/24
10.42.1.0/24 dev cni0
10.42.2.0/24 via 192.0.2.12 dev eth0
0.0.0.0/0    via 192.0.2.1  dev eth0

节点 B  192.0.2.12/24
10.42.2.0/24 dev cni0
10.42.1.0/24 via 192.0.2.11 dev eth0`,
      result: '发往 10.42.2.9 的包在 A 上匹配更具体的 /24，绕过默认网关。回包在 B 上匹配指向 A 的 /24。假设去掉 B 上这条回程路由，且默认网关不认识 Pod 网段，请求可以到达而会话仍然失败。',
    },
    pitfall: '底层主机地址相互可达，并不能证明两台主机二层直连，也不能证明网络放行 Pod 源地址。选 host-gw 前需了解底层路由和转发限制。排查 Calico 时先确认 IP 池的 vxlanMode 和 ipipMode。纯 VXLAN 路径可以不靠 BGP 发布 Pod 路由，不能一律以邻居会话数判断通断。',
    trace: [
      ['节点 B', '持有 10.42.2.0/24', '网段归属信息使 A 能建立去往 B 的路由。'],
      ['节点 A', '下一跳 192.0.2.12', '目的 10.42.2.9 命中 /24，比默认路由更具体。'],
      ['节点 A 网卡', '目的 MAC = B', '解析下一跳 MAC，原始目的 IP 不变。'],
      ['节点 B 路由', '目标网段直连 cni0', '本地转发把包交给 10.42.2.9。'],
      ['回程查询', '下一跳 192.0.2.11', 'B 也必须能找到通往源 Pod 所在网段的路由。'],
    ],
    quizzes: [
      ['A 与 B 之间隔着一个不会学习 Pod 前缀的路由器，直接照抄 host-gw 配置缺少什么？', ['源 Pod 的容器端口', '额外的 Service 名称', '直达下一跳或其他可行的路由与封装方案'], 2, 'host-gw 依赖远端节点作为同链路下一跳。跨子网需要重新设计底层路由或采用隧道。'],
      ['20 个节点两两各建一条 BGP 会话，合计多少条？', ['190', '380', '20'], 0, '20×19 除以 2 得到 190。每条会话已经同时连接了两个节点。'],
    ],
    refs: [
      ['Flannel 的 host-gw 条件', 'https://github.com/flannel-io/flannel/blob/master/Documentation/backends.md'],
      ['Calico 对等体与路由反射器', 'https://docs.tigera.io/calico/latest/networking/configuring/bgp'],
      ['Calico 跨子网封装', 'https://docs.tigera.io/calico/latest/networking/configuring/vxlan-ipip'],
    ],
  },
  {
    id: 'k7.5',
    title: '逐条判读 NetworkPolicy',
    page: 285,
    lead: '只想让结算命名空间里的 API 访问账本，为什么给 YAML 多加一个短横线，就可能放行一整组额外的客户端？',
    sections: [
      ['先看规则作用在谁身上', '这里仅分析 `networking.k8s.io/v1` 的 NetworkPolicy，假定没有其他策略层。对象有命名空间。顶层 `podSelector` 选中本命名空间内要保护的 Pod，空选择器选中全部。入站和出站分别判断。对某个方向，如果没有策略选中该 Pod，默认允许该方向流量。一旦进入隔离状态，普通 Pod 间的新连接就需要对应方向的允许规则。变更策略后，既有连接是否中断依实现而定。'],
      ['对一个方向求并集，再检查两端', '多份标准策略允许的连接会合并，创建顺序不影响结果。一份没有任何允许项的入站策略可以建立默认隔离，但无法撤销另一份策略明确放行的流量。对于客户端向服务器发起的新连接，既要满足客户端出站要求，又要满足服务器入站要求。获准连接的响应流量会被隐式允许。'],
      ['把缩进翻译成逻辑表达式', '同一条入站规则中，来源和端口要求必须同时满足。`from` 列表中不同条目表示可任选其一。若同一条目同时含 namespaceSelector 和 podSelector，就要求来源命名空间和 Pod 都匹配。仅写 podSelector 时只考虑策略所在命名空间。还可用 `ipBlock` 表示外部地址段，使用前要确认地址转换发生的位置。'],
      ['区分 API 规则和执行机制', '网络插件观察策略以及 Pod 标签的变化，把允许关系落实到转发路径。书中展示了 iptables 链的实现，其他实现也可以使用不同的内核机制。API 接受清单只能说明对象已保存，仍需确认插件支持策略，并用一组应成功和一组应失败的新连接验证。'],
    ],
    example: {
      label: '入站规则 · 限定来源命名空间、角色与端口',
      lang: 'yaml',
      code: `apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: allow-billing-api
  namespace: ledger
spec:
  podSelector:
    matchLabels: {app: ledger}
  policyTypes: [Ingress]
  ingress:
    - from:
        - namespaceSelector:
            matchLabels: {kubernetes.io/metadata.name: billing}
          podSelector:
            matchLabels: {role: api}
      ports:
        - {protocol: TCP, port: 7070}`,
      result: '假设只有这一份策略，客户端出站未受限，插件已生效。billing 中 role=api 的 Pod 可以发起 TCP 7070 连接，billing 中的 worker 不行。若把 podSelector 挪到与 namespaceSelector 平级的另一个列表项，就会放行 billing 的全部 Pod，以及 ledger 内 role=api 的 Pod。',
    },
    pitfall: '入站字段 ingress 与 HTTP 入口对象 Ingress 用途不同。另设默认出站隔离时，还要按实际 DNS 路径考虑域名解析流量。标准 NetworkPolicy 不按 HTTP 路径过滤。',
    trace: [
      ['保护对象', 'ledger · app=ledger', '顶层选择器使账本 Pod 进入入站隔离。'],
      ['请求一', 'billing / api', '来源命名空间和角色同时满足同一条目。'],
      ['端口检查', 'TCP 7070 · 允许', '来源和端口都匹配，且客户端出站未受限。'],
      ['请求二', 'billing / worker', '保持命名空间与端口不变，仅更改来源角色。'],
      ['匹配结果', '未获准建立新连接', '角色条件不匹配，也没有其他入站策略放行。'],
    ],
    quizzes: [
      ['怎样表达“billing 中的 api Pod”这个交集？', ['分两条策略各允许一个条件', '把两个选择器放在同一个 from 条目', '写成两个独立的 from 条目'], 1, '同一来源条目内同时匹配命名空间和 Pod。拆成两项或两份允许策略会合并可访问范围。'],
      ['账本入站已允许 API，但 API 的出站策略没有放行账本。这次新连接能建立吗？', ['能，服务端允许就够了', '能，返回流量自动获准', '不能，客户端出站也要满足'], 2, '自动允许的响应属于已经获准的连接。发起新连接仍要同时通过两端的方向检查。'],
    ],
    refs: [
      ['Kubernetes 网络策略与选择器语义', 'https://kubernetes.io/docs/concepts/services-networking/network-policies/'],
    ],
  },
  {
    id: 'k7.6',
    title: '用 Service 与 DNS 找到副本',
    page: 293,
    lead: '报表服务更换两次 Pod，调用方仍能使用同一个域名。是谁维护名字，谁掌握最新地址，谁替新连接选择后端？',
    sections: [
      ['固定入口和动态成员各自保存', '普通 ClusterIP Service 在存续期间有稳定的虚拟地址。它的 `selector` 匹配同一命名空间内的 Pod。控制器把匹配结果、端口与就绪条件写入一个或多个 EndpointSlice。就绪检查失败时，端点可以仍在切片中，只是 `ready` 变为 false。默认情况下新流量会避开这类后端。'],
      ['名字先指向服务地址', '假设集群域为 cluster.local，命名空间为 lab，服务名为 reports。集群 DNS 可把 `reports.lab.svc.cluster.local` 解析成 Service 的 ClusterIP。同一命名空间通常直接查询 reports 即可，跨命名空间可以用 reports.lab。DNS 解析成功只能证明找到了入口，没有就绪副本时仍可能连不上。'],
      ['把新连接交给一个后端', 'kube-proxy 或替代实现根据 Service 和端点状态维护转发规则。在 Linux kube-proxy 默认的 iptables 路径里，匹配虚拟地址和服务端口后，默认规则为新连接随机选定后端，做目的地址转换（DNAT），连接跟踪记录映射。一个长连接内的多次 HTTP 请求可能始终到达同一 Pod，副本数相同不保证请求数相同。'],
      ['什么时候需要无头服务', '设置 `clusterIP: None` 的 Headless Service 不分配虚拟 IP。带选择器时，DNS 通常直接返回就绪端点的地址集合，客户端决定连接哪个成员。若还需要按成员名访问，可结合 StatefulSet 与对应的无头服务，例如 `report-0.peers.lab.svc.cluster.local`，并考虑 DNS 缓存与就绪时序。'],
    ],
    example: {
      label: '普通 Service · 示例 Pod 标签为 app=reports，进程监听 8080',
      lang: 'yaml',
      code: `apiVersion: v1
kind: Service
metadata:
  name: reports
  namespace: lab
spec:
  selector: {app: reports}
  ports:
    - name: http
      protocol: TCP
      port: 80
      targetPort: 8080`,
      result: '在已存在的 lab 命名空间中，客户端访问 http://reports:80。用 kubectl -n lab get endpointslices -l kubernetes.io/service-name=reports -o yaml 查看各分片，后端端口应为 8080，再检查每个端点的 conditions.ready。',
    },
    pitfall: '教材用 Endpoints 展示成员列表。该旧 API 自 Kubernetes 1.33 起弃用，单个旧对象超过 1000 个后端会截断。应按 Service 标签列出全部 discovery.k8s.io/v1 EndpointSlice，再汇总端口、地址与就绪条件。选择器匹配到 Pod 也不代表应用已经监听目标端口。',
    trace: [
      ['服务对象', '10.96.0.40:80', '控制面为 reports 分配虚拟入口。'],
      ['端点切片', '.8 与 .9 均 Ready', '两个 Pod 都有匹配标签，目标端口为 8080。'],
      ['集群 DNS', 'reports → 10.96.0.40', '域名解析结果是普通 Service 的地址。'],
      ['新连接 A', '转到 10.42.1.8:8080', '示例转发规则选中第一个就绪后端，并记录连接映射。'],
      ['健康变化', '.8 的 ready = false', '控制器更新端点切片，节点上的规则随后同步。'],
      ['新连接 B', '转到 10.42.2.9:8080', '服务名和虚拟地址都没变，新连接改用剩余就绪后端。'],
    ],
    quizzes: [
      ['普通 ClusterIP 服务的名字能解析，仍出现连接失败，先看什么？', ['给 DNS 多加一条相同记录', '把所有容器端口都改成 80', '检查端点的就绪状态和实际目标端口'], 2, 'DNS 解析面向服务入口。后端成员状态、端口或转发路径仍然可能出错。'],
      ['客户端想直接发现一组就绪成员 IP，应考虑哪种对象？', ['带选择器的 Headless Service', '只有一个 ClusterIP 的普通 Service', '返回外部别名的 ExternalName'], 0, '无头服务没有虚拟入口，DNS 可直接返回成员地址，选择和重连由客户端负责。'],
    ],
    refs: [
      ['Service 类型与端口', 'https://kubernetes.io/docs/concepts/services-networking/service/'],
      ['EndpointSlice 条件', 'https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/'],
      ['服务和 Pod 的 DNS 记录', 'https://kubernetes.io/docs/concepts/services-networking/dns-pod-service/'],
    ],
  },
  {
    id: 'k7.7',
    title: '从 NodePort 追查访问故障',
    page: 299,
    lead: '集群内访问 reports 正常，从外部访问节点 B 成功，访问节点 A 却超时。先排查哪一层，才能少走弯路？',
    sections: [
      ['画出三个端口', 'NodePort 服务可以通过符合配置的节点地址和 `nodePort` 接收外部连接，默认分配范围为 30000 到 32767。服务自身的 `port` 供集群内客户端使用，`targetPort` 对应后端监听端口。它们可以分别是 31080、80、8080。即使节点上没有进程直接监听 31080，内核转发规则也可能已经在处理该入口。'],
      ['分清流量方向和来源地址', 'LoadBalancer 请求基础设施提供负载均衡入口，实际可能先转发到节点，也可能直达后端。`externalTrafficPolicy: Cluster` 允许选择其他节点上的就绪副本，转发过程中可能转换源地址。`Local` 限制外部流量使用本地端点，有助于保留客户端源地址，却要求外部入口能避开没有本地后端的节点。'],
      ['从内到外核对三组证据', '第一组看 Service 的名字、命名空间、端口和 DNS 结果。第二组对照所有 EndpointSlice 的地址、就绪条件和实际 Pod 标签，确认应用监听目标端口。第三组在后端正常时比较各节点的转发实现、外部流量策略以及负载均衡器的健康检查。把失败缩到某一层，再查该层日志。'],
      ['不要混淆 DNS 别名与外部入口', '`ExternalName` 让集群 DNS 对服务名返回指向另一个域名的 CNAME，方便内部消费者引用外部服务。它不创建转发链或外部监听地址。HTTP 客户端仍可能使用原来的 Host，HTTPS 还需核对证书名称。即使别名解析正常，应用层也可能拒绝请求。'],
    ],
    example: {
      label: '只读检查 · 假设 lab 中 reports 已按 NodePort 方式提供',
      lang: 'bash',
      code: `kubectl -n lab get service reports -o yaml
kubectl -n lab get pods -l app=reports -o wide
kubectl -n lab get endpointslices -l kubernetes.io/service-name=reports -o yaml
kubectl -n lab describe service reports`,
      result: '若 externalTrafficPolicy 为 Local，切片中只有 node-b 的一个就绪端点，且 node-a 没有任何本地端点，就能解释外部只访问 B 成功。可让上游根据健康检查选择节点，或重新评估本地流量要求与副本分布。',
    },
    pitfall: '书中的 iptables 链名只适合对应实现。1.38 的 Linux kube-proxy 未指定模式时仍选 iptables。IPVS 模式自 1.35 起弃用，迁移可评估 nftables（内核至少 5.13）。它默认只在节点主地址接收 NodePort，访问辅助地址时先查 nodePortAddresses。替代代理需查各自的实现。',
    trace: [
      ['服务配置', '31080 → reports:80', '记录外部入口端口和集群内端口。'],
      ['端点切片', '仅 B 有 .9:8080', '地址、就绪状态和监听端口都符合预期。'],
      ['集群内客户端', 'ClusterIP:80 成功', '内部流量可以跨节点选中 B，后端能正常应答。'],
      ['外部连接 A', 'A:31080 · 无本地端点', '外部策略 Local 排除了 B，A 没有可转发目标。'],
      ['外部连接 B', 'B:31080 · 成功', '同样的策略在 B 能找到本地就绪副本。'],
      ['上游健康检查', '候选节点 A、B → B', '本例让外部入口只选择有本地后端的节点。'],
    ],
    quizzes: [
      ['NodePort 为 31080，port 为 80，targetPort 为 8080。Pod 进程应监听哪个端口？', ['31080', '8080', '80'], 1, '节点入口和 Service 端口供客户端使用，最终后端端口由 targetPort 指定。'],
      ['希望内部客户端以短服务名访问外部现有域名，且只需要 DNS 别名，用什么？', ['ExternalName', 'NodePort', 'LoadBalancer'], 0, 'ExternalName 返回 CNAME。另两类用于提供可接收流量的入口。'],
    ],
    refs: [
      ['Kubernetes Service 排障步骤', 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/'],
      ['虚拟 IP、代理模式与流量策略', 'https://kubernetes.io/docs/reference/networking/virtual-ips/'],
      ['Service 类型与外部访问', 'https://kubernetes.io/docs/concepts/services-networking/service/'],
    ],
  },
  {
    id: 'k7.8',
    title: 'Ingress 与 HTTPRoute',
    page: 304,
    lead: '同一个域名下，/reports 交给报表服务，其他路径交给首页。谁读懂这份规则，又是谁真正接收 HTTP 请求？',
    sections: [
      ['四层入口看不见 URL 路径', 'Service 能根据地址、协议和端口把连接交给后端。若两个应用共用一个 HTTPS 入口，还要识别主机名与 HTTP 路径，就需要能理解应用协议的代理。Ingress 对象描述这种路由关系，入口控制器监听对象并配置实际的反向代理或负载均衡器。单独创建对象不会自动产生一台代理。'],
      ['把控制器与规则对应起来', '`ingressClassName` 引用一个 IngressClass，它标明由哪种控制器实现。控制器需要能访问规则涉及的 Service 与后端。示例中两个 Service 与 Ingress 都在 lab 命名空间，后端端口填 Service 的 port。控制器可能直接使用端点地址转发，不能假定每个实现都再经过一次 ClusterIP。'],
      ['按路径段推算结果', '请求先匹配 host，再按路径选择规则。`Prefix` 以斜杠分隔的路径段为单位，/reports 会匹配 /reports/2026，却不会匹配 /reports-old。多条路径都命中时优先使用最长匹配，等长时 Exact 优先于 Prefix。没有匹配时，看默认后端和控制器配置。路径匹配本身不会自动移除前缀。'],
      ['给新入口编写等价规则', '新项目优先考虑 Gateway API。先安装或确认集群已有相应 CRD 和控制器，由 GatewayClass 选择实现，Gateway 配置监听器。应用团队在 HTTPRoute 中用 `parentRefs` 指向允许它挂接的 Gateway，把 Ingress 的 Prefix 改为 `PathPrefix`，用 `backendRefs` 指定 Service 和端口。检查路由状态时逐个看父级的 Accepted、ResolvedRefs，并确认 Gateway 的 Programmed。'],
      ['证书与路由分别验证', '启用 TLS 时，入口可根据握手中的服务器名选择证书，然后读取解密后的 HTTP 请求。证书是否覆盖域名、Host 是否命中规则、后端是否有就绪端点，是三项不同检查。若返回 404，先辨别由代理还是应用返回。若入口已匹配但找不到后端，检查 Service 端口和切片状态。'],
    ],
    example: {
      label: '两种等价的 HTTP 入口 · 按已安装的实现选用一份',
      lang: 'yaml',
      code: `# 新入口 · 假设 lab 中已有名为 edge 的 HTTP Gateway
apiVersion: gateway.networking.k8s.io/v1
kind: HTTPRoute
metadata: {name: portal, namespace: lab}
spec:
  parentRefs: [{name: edge}]
  hostnames: [portal.example.test]
  rules:
    - matches:
        - path: {type: PathPrefix, value: /reports}
      backendRefs: [{name: reports, port: 80}]
    - matches:
        - path: {type: PathPrefix, value: /}
      backendRefs: [{name: home, port: 80}]
---
# 既有入口 · 假设已有 lab-edge IngressClass 及控制器
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: portal
  namespace: lab
spec:
  ingressClassName: lab-edge
  rules:
    - host: portal.example.test
      http:
        paths:
          - path: /reports
            pathType: Prefix
            backend:
              service:
                name: reports
                port: {number: 80}
          - path: /
            pathType: Prefix
            backend:
              service:
                name: home
                port: {number: 80}`,
      result: '在入口地址和测试域名已配置、两个 Service 均可用的前提下，/reports/2026 选 reports，/reports-old 选 home。换用其他 Host 时，这组规则都不匹配。可用 kubectl -n lab describe httproute portal 查看新入口的路由条件。',
    },
    pitfall: 'Ingress API 已冻结，既有对象仍可使用。社区 Ingress NGINX 控制器于 2026 年 3 月结束维护，这只涉及特定实现。旧控制器的注解、路径重写及 TLS 设置需逐项转换和复测。只改 apiVersion 无法完成迁移。',
    trace: [
      ['控制器', 'edge 接受 portal', 'HTTPRoute 指向 edge。控制器接受路由、确认两个后端引用并更新代理配置。'],
      ['客户端', 'Host 为入口测试域名', '客户端经已配置的域名解析连接入口，发送 /reports/2026。'],
      ['主机匹配', 'portal.example.test', '请求的 Host 命中该组 HTTP 规则。'],
      ['路径比较', '/ 与 /reports 均命中', '两个前缀都符合分段规则，保留更长的 /reports。'],
      ['服务后端', 'reports:80', '根据 Service 端口找到实际的就绪端点。'],
      ['报表进程', '/reports/2026', '没有额外的重写配置，应用仍需处理完整请求路径。'],
    ],
    quizzes: [
      ['HTTPRoute 的 Accepted 为 True，ResolvedRefs 为 False。应先查哪一项？', ['后端引用的 Service 名称、端口和权限', '容器镜像的压缩率', '把 PathPrefix 改回 Prefix'], 0, '路由已获接纳，引用仍可能失效。检查该父级条件中的 reason，再核对 Service 和跨命名空间授权。'],
      ['相同 Host 下请求 /reports-old，示例应当选谁？', ['reports，因为字符串以 /reports 开头', '两个 Service 轮流接收', 'home，因为只匹配根路径前缀'], 2, 'Prefix 按路径段比较，reports-old 与 reports 不是同一个路径段。'],
      ['Ingress 已成功保存，集群里却没有负责该类的控制器。能否据此认为代理已配置？', ['能，API Server 直接接收业务请求', '不能，还需要控制器实现路由', '能，集群 DNS 会解析路径'], 1, '规则对象保存的是期望行为。需要匹配的控制器把规则同步到流量入口。'],
    ],
    refs: [
      ['Ingress 路径匹配与控制器', 'https://kubernetes.io/docs/concepts/services-networking/ingress/'],
      ['Ingress NGINX 退役公告', 'https://kubernetes.io/blog/2025/11/11/ingress-nginx-retirement/'],
      ['Gateway API 的 HTTP 路由', 'https://gateway-api.sigs.k8s.io/guides/user-guides/http-routing/'],
      ['Gateway API 状态与排查', 'https://gateway-api.sigs.k8s.io/docs/concepts/troubleshooting/'],
    ],
  },
] satisfies Lesson[]
