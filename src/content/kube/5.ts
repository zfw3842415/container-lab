import type { Lesson } from '../../model'

export default [
  {
    id: "k5.1",
    title: "Pod 为什么要整体调度",
    page: 82,
    lead: "主程序要 600m CPU，伴随它的本地代理要 250m。两台节点分别还剩 700m 和 900m，分开安排会有什么风险？",
    sections: [
      ["找出必须在一起的进程","一台旧服务器上可能同时运行报表程序、凭据代理、定时清理和日志采集。拆成容器前先问它们如何通信、谁先启动、能否独立扩缩。只做全机日志汇总的程序适合按节点部署。若每个报表进程都要求一个代理监听本地回环地址，且二者总按一比一配套，就可以组合进同一个 Pod。各自保留镜像、启动命令和容器状态。"],
      ["先合计，再挑节点","假设只有两个常驻容器，未指定 Pod 级 CPU 请求，也不计额外开销，调度请求是 600m 加 250m，共 850m。若先把主程序放到剩 700m 的节点，那里只余 100m，代理就无法跟随。调度器把 Pod 当作整体，直接排除这台节点，检查剩 900m 的另一台。这里比较的是可分配资源扣除已有请求后的余额。普通初始化容器依次运行，计算各阶段所需资源时，要把此前已启动并仍在运行的辅助容器算进去。"],
      ["核算重叠阶段","若先启动 250m 的原生 sidecar，再初始化 1000m，最后运行 600m 的主程序，初始化峰值为 1250m，常驻合计 850m，按较大值 1250m 调度。调换前两步就只需 1000m。v1.38 已稳定支持 Pod 级资源，若显式指定 `spec.resources.requests.cpu`，则用该值替代 CPU 汇总。两种算法最后都要另加 Pod 的额外开销。"],
      ["共享的范围要写清楚","典型 Linux 运行时会先准备 Pod 沙箱，常见实现用 pause 进程维持网络命名空间。容器共享 IP、端口和回环接口，监听同一地址及端口会冲突。文件系统则各有根目录，只有双方挂载的卷才能直接交换文件。普通 init 容器可以先写好材料再成功退出。传统并列容器不能保证启动次序。原生 sidecar 自 v1.33 稳定，写在 `initContainers` 中并单独设 `restartPolicy: Always`。它启动后能继续运行，配置 startupProbe 时要等它通过才启动下一个容器。正常终止时先停止主容器，再按声明的逆序停止这些 sidecar。"]
    ],
    example: {
      label: "同一个 Pod · 先生成文件，再启动只读服务",
      lang: "yaml",
      code: "apiVersion: v1\nkind: Pod\nmetadata: {name: preview}\nspec:\n  automountServiceAccountToken: false\n  resources:\n    requests: {cpu: 100m, memory: 32Mi}\n  volumes:\n    - name: pages\n      emptyDir: {}\n  initContainers:\n    - name: render\n      image: busybox:1.37.0\n      command: [\"sh\", \"-c\", \"echo edition-7 > /out/index.html\"]\n      volumeMounts:\n        - {name: pages, mountPath: /out}\n  containers:\n    - name: serve\n      image: busybox:1.37.0\n      command: [\"httpd\", \"-f\", \"-p\", \"8080\", \"-h\", \"/web\"]\n      volumeMounts:\n        - {name: pages, mountPath: /web, readOnly: true}",
      result: "保存为 preview.yaml，在实验集群用 kubectl apply -f preview.yaml 创建。就绪后运行 kubectl exec preview -c serve -- wget -qO- http://127.0.0.1:8080/，应读出 edition-7。两个挂载路径不同，指向同一卷。"
    },
    pitfall: "普通 init 容器如果一直运行，后面的应用容器就不会启动。卡在 Init 时用 kubectl logs preview -c render 和 kubectl describe pod preview 检查。多个独立 Pod 也不会因为同属一个应用就获得整体调度保证。",
    trace: [
      ["调度输入","主程序 600m，代理 250m","两者要求共享 localhost，声明为一个 Pod 的常驻容器。"],
      ["请求合计","600 + 250 = 850m","本例只设容器请求，没有额外开销和普通初始化容器。"],
      ["候选节点甲","700m，缺 150m","先排除容量不够的节点，避免只放下主程序。"],
      ["候选节点乙","900m，余 50m","其他约束均满足，调度器绑定整个 Pod。"],
      ["节点乙","1 个 IP，2 个进程","运行时准备共享网络，主程序可以访问本地代理的独立端口。"]
    ],
    quizzes: [
      ["普通 init 先独占运行，请求 1 核，随后两个容器请求 600m 和 250m。不设 Pod 级请求且忽略额外开销，有效 CPU 请求是多少？",["850m","1000m","1850m"],1,"普通初始化阶段与常驻阶段不重叠，取 1000m 和 850m 的较大值。"],
      ["250m 的原生 sidecar 已在运行，普通 init 需要 1 核。只算此时的容器请求，共需多少？",["1250m","1000m","250m"],0,"前置 sidecar 不会在后续初始化时退出。这一阶段两者同时占用资源。"],
      ["同一 Pod 中两个容器默认如何直接交换文件？",["在各自根目录创建同名路径即可","把它们都设为 PID 1","显式挂载同一个卷"],2,"共享网络不等于共享根目录，挂载同一卷才能直接读取共同文件。"]
    ],
    refs: [
      ["Kubernetes · Pod 的共享上下文","https://kubernetes.io/docs/concepts/workloads/pods/"],
      ["Kubernetes · 有效请求与初始化阶段","https://kubernetes.io/docs/concepts/resource-management/effective-pod-requests-limits/"],
      ["Kubernetes · Pod 级资源","https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/"],
      ["Kubernetes · 原生 sidecar 容器","https://kubernetes.io/docs/concepts/workloads/pods/sidecar-containers/"]
    ]
  },
  {
    id: "k5.2",
    title: "读懂 Pod 字段与生命周期",
    page: 91,
    lead: "kubectl 的 STATUS 列显示 CrashLoopBackOff，API 里的 phase 却写 Running。怎样把两份读数放在一起理解？",
    sections: [
      ["先分清字段作用范围","`metadata` 提供名称、标签和 UID，`spec` 记录运行要求，`status` 汇报观察结果。nodeSelector 用标签约束可选节点，直接填写 nodeName 则绕过正常调度选择。hostAliases 可由 kubelet 写入容器 hosts 文件，手改文件可能在重建时丢失。共享进程视图要显式启用 shareProcessNamespace。hostNetwork、hostPID 和 hostIPC 进一步涉及宿主范围，只在确有需求并核对权限边界时使用。"],
      ["读到每个容器","在 containers 列表中看镜像、command、args、workingDir、资源和卷挂载。首次创建对象时，未显式指定的镜像拉取策略受镜像引用影响。非 latest 的普通版本标签通常得到 IfNotPresent，无标签或 latest 通常得到 Always。之后只换镜像引用，原先填入的策略不会因此自动改写。PostStart 与入口进程可能并发，不能依赖它先准备文件。正常终止时，PreStop 占用终止宽限期的一部分。"],
      ["终止和重启看不同字段","常规删除的宽限期默认 30 秒。PreStop 若到期仍未结束，kubelet 会请求一次 2 秒延长，应用不应靠这两秒收尾。停止信号通常为 SIGTERM，也可能由镜像的 STOPSIGNAL 指定。v1.38 默认启用 Beta 功能 `lifecycle.stopSignal`，可在声明 `spec.os.name` 后覆盖镜像设置。另一个默认启用的 Beta 功能允许容器单独设置 restartPolicy 和 restartPolicyRules，按退出码决定重试。排错时应同时查看 Pod 和容器策略。"],
      ["从汇总状态下钻","Pod 的 phase 可能为 Pending、Running、Succeeded、Failed 或 Unknown。Running 包含容器正在重启的情形。成功完成且不会重启才进入 Succeeded，所有容器结束且至少一个失败、也不会再重启时可进入 Failed。Unknown 表示无法获得状态。进一步看 conditions 中的 Ready，以及 containerStatuses 中的 state、lastState 和 restartCount。CrashLoopBackOff 描述重复失败后的等待原因，kubectl 会用它突出当前问题。"]
    ],
    example: {
      label: "只读查询 · 使用上一节的 preview Pod",
      lang: "bash",
      code: "kubectl get pod preview -o jsonpath='{.status.phase}{\"\\n\"}'\nkubectl get pod preview -o jsonpath='{range .status.containerStatuses[*]}{.name}{\" ready=\"}{.ready}{\" restarts=\"}{.restartCount}{\"\\n\"}{end}'\nkubectl get pod preview -o jsonpath='{.status.initContainerStatuses[0].state.terminated.exitCode}{\"\\n\"}'\nkubectl describe pod preview",
      result: "正常时常见 Running、serve ready=true restarts=0，初始化退出码为 0。若应用容器曾重启，可进一步运行 kubectl logs preview -c serve --previous 读取上一次实例仍保留的日志。"
    },
    pitfall: "kubectl 显示的 Terminating 也不属于五种 phase。排障时同时检查 deletionTimestamp、事件和最后的退出原因。没有上一次容器实例时，--previous 会报找不到日志。",
    trace: [
      ["对象登记","Pending，UID A","Pod 已保存，等待节点和容器准备。"],
      ["容器启动","Running，尚未就绪","程序正在读取参数，还没有完成探针检查。"],
      ["进程退出","exit 2，重启 1 次","本例采用 Pod 的 Always 且无容器级覆盖，kubelet 在同一节点重新启动失败的容器。"],
      ["重复失败","等待 CrashLoopBackOff","API 中 phase 仍可为 Running，容器 state 指向等待原因。"],
      ["定位证据","上次日志缺少配置项","lastState 的退出码和 previous 日志把故障指向启动参数。"]
    ],
    quizzes: [
      ["需要保证文件先写好再启动业务入口，选哪种方式？",["普通 init 容器成功结束后再启动业务","假定 PostStart 一定先执行","在另一个 Pod 使用同名目录"],0,"普通 init 有顺序和成功条件，PostStart 与入口之间没有该先后保证。"],
      ["CrashLoopBackOff 和 Running 为什么可能同时出现？",["两个值一定来自不同 Pod","前者是节点的调度结果","前者可描述容器等待原因，后者概括 Pod 阶段"],2,"状态来自不同层级，需结合具体容器和重启记录。"]
    ],
    refs: [
      ["Kubernetes · Pod 生命周期","https://kubernetes.io/docs/concepts/workloads/pods/pod-lifecycle/"],
      ["Kubernetes · 镜像拉取策略","https://kubernetes.io/docs/concepts/containers/images/"],
      ["Kubernetes · 终止与自定义停止信号","https://kubernetes.io/docs/concepts/workloads/pods/pod-termination/"],
      ["Kubernetes · 容器生命周期钩子","https://kubernetes.io/docs/concepts/containers/container-lifecycle-hooks/"]
    ]
  },
  {
    id: "k5.3",
    title: "投射卷、服务身份和健康探针",
    page: 96,
    lead: "一份配置已经更新，应用怎么还读到旧值？如果数据库暂时断开，应该停止接流量，还是立即重启进程？",
    sections: [
      ["把不同来源映射成文件","projected 卷把多个来源投射到同一个目录。ConfigMap 提供一般配置，Secret 用于敏感材料，Downward API 可以把本 Pod 的名称、标签或资源信息交给进程。各来源使用不同相对路径，应用只需读取本地文件。Secret 中常见的 Base64 是编码，不能提供保密性。限制读取权限并按需要启用存储加密。卷方式更新通常有延迟，进程还要重新打开文件。通过环境变量注入的值不会随对象更新自动刷新。"],
      ["分开处理身份与配置","当前 kubelet 通过 TokenRequest 取得短期 ServiceAccount 令牌，经投射卷挂载并轮换，客户端应支持重读。创建服务账户后不要再等自动生成长期令牌 Secret。完全不访问 API 的 Pod 可设置 `automountServiceAccountToken: false`。书中的 PodPreset 也属于历史功能，今天可在工作负载模板中显式提供公共配置，或用 MutatingAdmissionPolicy 等变更准入机制统一注入。"],
      ["把检查结果映射到正确动作","startupProbe 为慢启动提供时间，在它成功前暂缓其他探针。readinessProbe 失败会使普通 Service 避开未就绪后端。livenessProbe 连续失败达到阈值后，kubelet 终止对应容器，再按策略决定是否重启。常见 Pod 策略有 Always、OnFailure 和 Never。依赖服务暂时不可达时，先判断进程自身能否恢复。把所有下游故障都算成存活失败，可能使所有副本同时陷入重启。"],
      ["把检查写成明确的判据","HTTP 探针收到 200 至 399 为成功，exec 检查命令退出码是否为 0。设置 `timeoutSeconds` 限定单次探测时间，v1.38 已移除旧 ExecProbeTimeout 开关。连续失败达到 failureThreshold 才触发动作，默认值为 3。启动或存活探针的 successThreshold 必须为 1，就绪探针可要求连续多次成功再恢复接流量。"],
      ["观察恢复发生在哪里","容器重启通常保留原 Pod UID 和节点，emptyDir 内容也还在。节点失效后，如果需要换到其他节点，由上层控制器创建新的 Pod，并重新执行调度。把 UID、重启计数和 Ready 条件放在一起，可以区分应用自行恢复、节点代理重启容器和控制器替换实例。"]
    ],
    example: {
      label: "投射 Pod 名称到只读文件，用它验证就绪",
      lang: "yaml",
      code: "apiVersion: v1\nkind: Pod\nmetadata: {name: badge}\nspec:\n  automountServiceAccountToken: false\n  volumes:\n    - name: info\n      projected:\n        sources:\n          - downwardAPI:\n              items:\n                - path: name\n                  fieldRef: {fieldPath: metadata.name}\n  containers:\n    - name: reader\n      image: busybox:1.37.0\n      command: [\"sleep\", \"3600\"]\n      volumeMounts:\n        - {name: info, mountPath: /info, readOnly: true}\n      readinessProbe:\n        exec:\n          command: [\"sh\", \"-c\", \"test -s /info/name\"]\n        timeoutSeconds: 2\n        periodSeconds: 4\n        failureThreshold: 2",
      result: "保存为 badge.yaml 并在实验集群 apply。运行 kubectl exec badge -- cat /info/name 可读到 badge，稍后 Ready 为 True。这个探针只演示文件可读条件，真实服务还应验证处理请求的能力。"
    },
    pitfall: "通过 subPath 挂载的投射文件不会自动接收来源更新。若新配置已投射而进程仍读旧内容，检查是否一直持有旧文件描述符，或只在启动时读了一次。",
    trace: [
      ["启动阶段","启动检查 0/1","假设一个带三类探针的服务正在加载本地缓存。"],
      ["开始服务","启动通过，Ready=True","业务开始接受请求，存活与就绪检查正常。"],
      ["下游暂断","就绪连续失败 2 次","达到本例的就绪失败阈值，普通服务暂停向它转发新流量。"],
      ["进程仍健康","重启次数 0","存活检查只验证内部事件循环，依赖故障没有杀掉进程。"],
      ["下游恢复","Ready=True，UID 未变","应用重新连接成功，就绪检查通过后恢复流量。"]
    ],
    quizzes: [
      ["配置已更新，哪种注入方式通常必须重建容器才能看到新值？",["整个目录挂载的 ConfigMap 文件","由 ConfigMap 填入的启动环境变量","应用主动重新请求 API"],1,"启动环境由进程继承，修改来源对象不会改写现有进程的环境。"],
      ["进程能自行重连，但此时不能处理请求。优先用哪种检查隔离流量？",["readinessProbe","livenessProbe","检查镜像标签是否最新"],0,"就绪状态决定能否作为普通后端，短暂的外部故障不一定需要重启进程。"]
    ],
    refs: [
      ["Kubernetes · 投射卷","https://kubernetes.io/docs/concepts/storage/projected-volumes/"],
      ["Kubernetes · 工作负载服务账户","https://kubernetes.io/docs/concepts/security/service-accounts/"],
      ["Kubernetes · 探针判据与阈值","https://kubernetes.io/docs/concepts/workloads/pods/probes/"],
      ["Kubernetes · v1.38 已移除的功能开关","https://kubernetes.io/blog/2026/12/16/kubernetes-v1-38-release/"],
      ["Kubernetes · 三种探针","https://kubernetes.io/docs/tasks/configure-pod-container/configure-liveness-readiness-startup-probes/"]
    ]
  },
  {
    id: "k5.4",
    title: "控制器怎样把副本数补齐",
    page: 109,
    lead: "控制器刚请求创建一个 Pod，回复却丢了。下一轮怎样避免把“补一个”误执行两次？",
    sections: [
      ["控制器反复读当前状态","很多脚本把操作写成一个有顺序的列表。中途出错后，人要知道上次执行到了哪一步。控制器保留的是可反复检查的目标。以副本控制为例，API 对象的 spec 记录目标数量和模板，观察结果来自受管 Pod、节点回报以及其他资源。每轮处理一个对象，比较目标和当前情况，做必要的修改，再等新状态出现。状态已经符合要求时应能直接结束这一轮。"],
      ["区分选择、归属和就绪","标签选择器负责筛选候选对象，ownerReferences 中的控制者引用说明由谁管理。使用 `apps/v1` 时，Deployment 通常直接维护 ReplicaSet，后者维护 Pod。匹配标签且没有现任控制者的 Pod 可能被接管。接管不会把旧 Pod 立即改造成新模板，所以独立实验要避开已有控制器的选择器。对简化的 ReplicaSet 来说，目标是三个活动 Pod，当前两个就绪、一个仍在拉镜像，数量已经够了。若误把 Ready 数当成全部活动数，启动较慢时会不停创建多余副本。发布控制器还会另行评估可用性与更新进度。"],
      ["在异步系统中反复执行","控制器看到的缓存可能晚于 API Server，创建请求超时也可能已经写入。真实实现会跟踪待观察的创建、删除等操作，结合重新读取和限速重试，避免在缓存追上前不断发同样的请求。设计自己的控制器时，可为可唯一命名的下级对象选稳定名称，遇到 AlreadyExists 时核对归属与内容。下面只演示已取得可信观测后的数量计算。"]
    ],
    example: {
      label: "可执行 Python · 同一轮计算重复两次",
      lang: "python",
      code: "def plan(want, active):\n    diff = want - active\n    return {\"create\": max(0, diff), \"remove\": max(0, -diff)}\n\nfor want, active in [(3, 2), (3, 3), (3, 3), (2, 3)]:\n    print(want, active, plan(want, active))",
      result: "四行依次要求增加 1、无动作、无动作、减少 1。第二行假设重新观察到创建已生效。若故意把第二行输入改回 3、2，就能看到陈旧读数如何导致重复计划。"
    },
    pitfall: "这个函数没有处理并发、缓存延迟、孤儿接管和优雅删除，只能用来演算差额。实际控制器还要识别已终止或正在删除的对象，并验证所有者 UID。",
    trace: [
      ["读取目标","期望 3，活动 2","确认这两个活动 Pod 归同一 ReplicaSet 管理。"],
      ["提交创建","请求 1 个，响应超时","API 已保存对象，控制器暂时没有收到确认。"],
      ["等待观察","本地仍为 2，待确认 1","避免立刻按旧列表再次创建，等待通知或重新核对。"],
      ["缓存同步","活动 3，就绪 2","第三个 Pod 已被观察到，仍在拉取镜像。"],
      ["再次计算","差额 0，新增 0","数量已满足，等待新 Pod 就绪即可。"],
      ["状态回报","就绪 3/3","节点回报探针通过，控制器可更新可见状态。"]
    ],
    quizzes: [
      ["期望 3，已有 3 个活动 Pod，但只有 2 个 Ready。简化副本控制器还需创建几个？",["1 个","0 个","3 个"],1,"活动数量已经满足，第三个未就绪的原因需要另外调查。"],
      ["创建请求超时后，哪种做法最合适？",["假定一定失败，立即再建两个","把目标副本数暂时调低","重新观察对象及待确认操作，再计算差额"],2,"网络超时不能证明写入失败。重新观察能减少重复执行的风险。"]
    ],
    refs: [
      ["Kubernetes · 控制器工作方式","https://kubernetes.io/docs/concepts/architecture/controller/"],
      ["Kubernetes · ReplicaSet 的归属和选择","https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/"]
    ]
  },
  {
    id: "k5.5",
    title: "算清 Deployment 滚动更新预算",
    page: 112,
    lead: "三个副本、两个默认的 25%。发布时最多能多建几份？第一份新版一直没就绪，旧版会先被删掉吗？",
    sections: [
      ["把扩缩和换版本分开","Deployment 用 ReplicaSet 管理每一版 Pod 模板，ReplicaSet 再维持对应 Pod 数量。模板哈希用于区分不同集合。只改 replicas 通常只改变规模。改模板中的镜像、参数或环境变量会触发新的发布。旧集合可以缩到零并保留，方便以后找到旧模板。直接修改被管理的 Pod 很难保留效果，替换实例仍会依照上层模板生成。"],
      ["两个百分比的舍入方向","滚动策略的 `maxSurge` 表示在目标之外可以额外创建的数量，百分比向上取整。`maxUnavailable` 表示更新允许的不可用数量，百分比向下取整。目标为 3，二者都设为 25% 时，分别得到 1 与 0。因此控制器可先增至 4 个非终止副本，并尽量维持 3 个可用。旧 Pod 若还在终止，实际占用资源的进程可能更多。可查看 `status.terminatingReplicas`，这一 Beta 状态字段默认启用，没显示时可直接核对 Pod 的 deletionTimestamp。节点故障也可能让可用数低于策略目标。"],
      ["就绪与可用的时间差","minReadySeconds 默认为 0。若改成 20，新副本在第 8 秒就绪后，必须连续稳定 20 秒才能计入可用数，最快要到第 28 秒。期间如果容器崩溃，就要等它再次就绪并重新计时。不能只看 READY 就断定还有多少旧版可以撤下。"],
      ["发布卡住后如何决策","新版拉不到镜像或探针失败，先看事件、日志和可用数量。超过 progressDeadlineSeconds 会报告进展失败，默认不会自动回滚。用 rollout history 核对历史，用 rollout undo 恢复保留的模板。revisionHistoryLimit 控制旧集合保留数量。连续更改多个字段时可以 pause 后修改，再 resume 集中发布。若应用还迁移了数据库结构，恢复 Pod 模板无法还原数据库内容。"]
    ],
    example: {
      label: "沿用第 4 章 card 实验 · 扩容并合并两次修改",
      lang: "bash",
      code: "kubectl scale deployment/card --replicas=3\nkubectl rollout status deployment/card --timeout=120s\nkubectl rollout pause deployment/card\nkubectl set env deployment/card EDITION=blue\nkubectl set env deployment/card REGION=west\nkubectl rollout resume deployment/card\nkubectl rollout status deployment/card --timeout=120s\nkubectl get rs -l app=card\nkubectl get deployment card -o custom-columns='READY:.status.readyReplicas,AVAILABLE:.status.availableReplicas,STOPPING:.status.terminatingReplicas'\nkubectl rollout history deployment/card",
      result: "假设卡片应用此前没有这两个环境变量，也没有外部控制器改写它。扩容沿用原模板，暂停期间的两项更改在恢复后一起发布。最新集合达到 3 个副本，旧集合通常保留但目标数为 0。"
    },
    pitfall: "示例添加环境变量是为了观察模板变化，静态首页本身不会因此变色。更新后记得同步维护原清单，否则下次 apply 可能再次改变副本目标。暂停状态下要先恢复才能执行回滚。",
    trace: [
      ["初始版本","旧 3，新 0，可用 3","目标为 3，允许额外 1 个，不允许主动损失可用副本。"],
      ["新建新版","旧 3，新 1，可用 3","第四个 Pod 还在启动，控制器暂时保留全部旧版。"],
      ["首次通过","旧 3，新 1，可用 4","假设 minReadySeconds 为零，新版完成探针后计入可用。"],
      ["缩小旧版","旧 2，新 1，可用 3","释放一个旧副本的目标名额，再推进下一轮。"],
      ["再次替换","旧 1，新 2，可用 3","第二个新版达到可用后再缩小旧集合。"],
      ["完成更新","旧 0，新 3，可用 3","第三个新版接续服务，旧集合的模板可供回滚。"]
    ],
    quizzes: [
      ["目标 5，两个比例都是 25%，额外上限与允许不可用数依次为多少？",["1 和 2","2 和 2","2 和 1"],2,"5 × 25% 为 1.25，额外上限向上取整，不可用数向下取整。"],
      ["新版探针一直失败并超过进展期限，默认会怎样？",["报告进展失败，需要另行处理","必然自动恢复上一个镜像","直接删除全部旧集合"],0,"Deployment 会记录进展条件，是否回滚由操作者或上层发布系统决定。"]
    ],
    refs: [
      ["Kubernetes · 滚动更新与回滚","https://kubernetes.io/docs/concepts/workloads/controllers/deployment/"],
      ["Kubernetes · ReplicaSet","https://kubernetes.io/docs/concepts/workloads/controllers/replicaset/"]
    ]
  },
  {
    id: "k5.6",
    title: "StatefulSet 的序号和稳定域名",
    page: 121,
    lead: "成员 check-1 被替换，IP 从 10.2.1.4 变成 10.2.2.9。它的伙伴应该记住哪个地址？",
    sections: [
      ["先给每个成员稳定身份","有些应用要把分片号、成员名或同步来源写进配置。普通副本可以互换，换掉其中一个很难仅凭新名字知道它原来负责哪个分片。StatefulSet 默认从序号 0 开始给成员编号，也可通过 `spec.ordinals.start` 指定起点。当前控制器会给 Pod 添加 `apps.kubernetes.io/pod-index` 标签，可按序号查找。名为 check 的集合创建两个成员，得到 check-0 和 check-1。替换后序号和主机名可以保持不变，Pod UID 会变化，IP 和所在节点也可能改变。应用应在重连时重新解析地址。"],
      ["把名字发布到 DNS","先建一个 `clusterIP: None` 的无头服务，再把它的名字写到 StatefulSet 的 serviceName。服务选择器要匹配 Pod 标签。无头服务没有统一的虚拟 IP，DNS 可以返回符合条件的后端地址。单个成员在默认命名空间、默认集群域下可使用 `check-1.peers.default.svc.cluster.local`。通常要等实例就绪才发布对应记录，DNS 还可能暂时缓存先前查无此名的结果。"],
      ["顺序带来的约束","默认 OrderedReady 策略下，扩容先等待较小序号成员运行且就绪，再创建后继，缩容时先移除较大序号。Parallel 可以放宽扩缩时的顺序。若第一个成员的就绪检查要求所有成员已经出现，默认策略便可能卡住。要把引导条件与对外服务条件分开。序号可以供应用推导配置，集群不会仅凭它选出数据库主节点。"],
      ["换版本时的顺序","默认 RollingUpdate 从大序号开始逐个替换，partition 可限定更新的起始序号。例如设为 1 时，0 号仍保留旧版。把 maxUnavailable 调高能允许多个成员同时不可用，这个 Beta 字段按百分比向上取整。OnDelete 要等旧 Pod 被删除才用新模板补位。v1.38 新增且默认开启的 Beta 策略 Recreate 会先删除全部旧 Pod，再创建新版，会产生整体停机窗口。"]
    ],
    example: {
      label: "peers.yaml · 无头服务和两个成员",
      lang: "yaml",
      code: "apiVersion: v1\nkind: Service\nmetadata: {name: peers}\nspec:\n  clusterIP: None\n  selector: {app: check}\n  ports: [{name: web, port: 8080}]\n---\napiVersion: apps/v1\nkind: StatefulSet\nmetadata: {name: check}\nspec:\n  serviceName: peers\n  replicas: 2\n  selector:\n    matchLabels: {app: check}\n  template:\n    metadata:\n      labels: {app: check}\n    spec:\n      automountServiceAccountToken: false\n      containers:\n        - name: web\n          image: busybox:1.37.0\n          command: [\"sh\", \"-c\"]\n          args: [\"hostname > /tmp/index.html && exec httpd -f -p 8080 -h /tmp\"]\n          readinessProbe:\n            httpGet: {path: /, port: 8080}",
      result: "在实验集群执行 kubectl apply -f peers.yaml 和 kubectl rollout status sts/check。然后用 kubectl get pods -l app=check -L apps.kubernetes.io/pod-index 查看序号。运行 kubectl exec check-0 -- wget -qO- http://check-1.peers:8080/，在同一命名空间应读到 check-1。"
    },
    pitfall: "如果首个成员卡住，先核对探针和控制策略，再查 Service 的选择器及 EndpointSlice。publishNotReadyAddresses 会改变未就绪地址的发布行为，使用它的发现入口应与普通业务流量分开。",
    trace: [
      ["创建成员","check-0 已就绪","OrderedReady 允许下一位成员开始创建。"],
      ["登记地址","check-1 → 10.2.1.4","第二个成员就绪，无头服务下出现对应的 DNS 记录。"],
      ["旧实例退出","序号 1 暂时缺席","旧 UID 消失，记录在传播期间可能暂时不可用或指向旧地址。"],
      ["替代实例","同名 check-1，新 UID","控制器沿用序号，重新调度的实例拿到另一地址。"],
      ["重新解析","check-1 → 10.2.2.9","DNS 更新和缓存过期后，伙伴用相同稳定域名建立新连接。"]
    ],
    quizzes: [
      ["check-1 正常替换后，哪个标识可以沿用？",["旧 Pod UID","由序号和服务名组成的域名","原节点上的进程号"],1,"稳定身份由名称和序号维持，替代实例属于新的 API 对象。"],
      ["默认策略中 check-0 必须等 check-1 出现才 Ready，会有什么风险？",["两个实例都会自动切换到 Parallel","DNS 自动创建一个虚拟成员","控制器等待 0 就绪，1 却尚未创建"],2,"这是初始化条件与有序扩容相互等待，需要修改引导设计。"]
    ],
    refs: [
      ["Kubernetes · StatefulSet 网络身份和顺序","https://kubernetes.io/docs/concepts/workloads/controllers/statefulset/"],
      ["Kubernetes · 无头服务","https://kubernetes.io/docs/concepts/services-networking/service/"]
    ]
  },
  {
    id: "k5.7",
    title: "用 PVC 把卷绑定到成员序号",
    page: 127,
    lead: "ledger-1 重建后能沿用名字。它如何重新拿到自己写过的账本，同时避开 ledger-0 的那一份？",
    sections: [
      ["从声明到实际存储","PVC 是命名空间内的持久卷申请，写明容量、访问模式和存储类等要求。PV 代表集群中的存储资源。管理员可以预先提供匹配的 PV，或通过 StorageClass 对应的供应器动态创建。绑定后，Pod 通过申请名称引用卷，节点再配合存储驱动完成挂载。若存储类采用 WaitForFirstConsumer，申请可能先保持 Pending，等待使用它的工作负载参与调度以确定拓扑。"],
      ["每个序号对应一份申请","StatefulSet 的 `volumeClaimTemplates` 把一个申请模板展开成多份独立 PVC。模板叫 data，集合叫 ledger，会得到 data-ledger-0 和 data-ledger-1。容器通过 volumeMounts 引用模板名。重建一号成员时，控制器按同一规则寻找原申请。只要原绑定和底层卷可用，新进程就能读到自己的旧文件。这个机制没有在两个成员之间拷贝数据。"],
      ["分两层理解保留与删除","默认情况下，缩容或删除 StatefulSet 会保留由模板生成的 PVC。`persistentVolumeClaimRetentionPolicy` 自 v1.32 已稳定。whenScaled 针对缩容移出的成员，whenDeleted 针对整个集合删除。两者默认都是 Retain，可分别设为 Delete。仅替换一个故障 Pod 不属于这两种情形。PVC 真正删除后，还要看 PV 的回收策略及供应器行为，底层存储也可能被删除。ReadWriteOnce 表示单节点读写，某些情况下同节点多个 Pod 仍可使用。需要限制到一个 Pod 时，应核查 CSI 驱动对 ReadWriteOncePod 的支持。"]
    ],
    example: {
      label: "ledger.yaml · 每个成员申请独立的 1 GiB 存储",
      lang: "yaml",
      code: "apiVersion: v1\nkind: Service\nmetadata: {name: ledgers}\nspec:\n  clusterIP: None\n  selector: {app: ledger}\n  ports: [{port: 8080}]\n---\napiVersion: apps/v1\nkind: StatefulSet\nmetadata: {name: ledger}\nspec:\n  serviceName: ledgers\n  replicas: 2\n  persistentVolumeClaimRetentionPolicy:\n    whenScaled: Retain\n    whenDeleted: Retain\n  selector:\n    matchLabels: {app: ledger}\n  template:\n    metadata:\n      labels: {app: ledger}\n    spec:\n      automountServiceAccountToken: false\n      containers:\n        - name: store\n          image: busybox:1.37.0\n          command: [\"sh\", \"-c\"]\n          args:\n            - |\n              test -f /book/index.html || hostname > /book/index.html\n              exec httpd -f -p 8080 -h /book\n          volumeMounts:\n            - {name: data, mountPath: /book}\n  volumeClaimTemplates:\n    - metadata: {name: data}\n      spec:\n        accessModes: [\"ReadWriteOnce\"]\n        resources:\n          requests: {storage: 1Gi}",
      result: "在有默认动态供应器的独立本地集群中 apply，等待 kubectl rollout status sts/ledger，随后查看 kubectl get pvc。两个申请各自绑定。执行 kubectl exec ledger-1 -- cat /book/index.html 应读到 ledger-1。"
    },
    pitfall: "卷会占用存储并可能产生费用。排查时记录 PVC UID 和 spec.volumeName，再对比替代实例。只读到主机名还不足以证明恢复了旧数据，因为首次启动也会写入相同内容。",
    trace: [
      ["一号申请","data-ledger-1 → PV B","一号申请与 PV B 绑定，零号另有 PV A。"],
      ["写入账本","PV B 记录流水号 731","应用把独有业务数据写入挂载点，记录该卷标识。"],
      ["旧实例退场","旧 UID 消失，PVC 保留","本例为正常 Pod 替换，申请和存储仍存在。"],
      ["重新挂载","新 UID，仍用 PV B","新的一号成员按稳定名称取回同一申请。"],
      ["恢复验证","读到流水号 731","对照卷标识和独有数据，证明恢复了原成员的账本。"]
    ],
    quizzes: [
      ["模板 data、集合 ledger、序号 2，对应哪个 PVC？",["data-ledger-2","ledger-data","data-2-ledger"],0,"命名依次由模板名、集合名和序号构成。"],
      ["Pod 被替换后，怎样更有把握证明原卷复用？",["只有 Pod 名字相同","核对 PVC UID、绑定 PV 和事先写入的独有记录","新 Pod 处于 Running"],1,"同时检查绑定身份和内容，才能区分旧数据恢复与新卷初始化。"]
    ],
    refs: [
      ["Kubernetes · StatefulSet 卷保留策略","https://kubernetes.io/docs/concepts/workloads/controllers/statefulset/"],
      ["Kubernetes · PV、PVC 与访问模式","https://kubernetes.io/docs/concepts/storage/persistent-volumes/"]
    ]
  },
  {
    id: "k5.8",
    title: "MySQL 新副本怎样追上源库",
    page: 133,
    lead: "数据库从两台扩到三台，新的 PVC 一片空白。怎样把存量数据和扩容期间的新事务接起来？",
    sections: [
      ["把数据库操作拆成任务","在教学拓扑中，db-0 是约定的写入源，db-1 和 db-2 是只读副本。StatefulSet 提供固定名称和独立卷，ConfigMap 提供不同角色的配置片段。初始化容器可以根据序号选择片段，并生成互不重复的 server_id。写入客户端只连接既定的写入口，允许延迟的查询走读服务。实际角色仍由数据库配置和协议决定，序号不会自动执行选主。"],
      ["克隆必须带进度","假设 db-2 首次创建。为了分散压力，可以从 db-1 获取一致的物理备份。书中的 XtraBackup 思路是同时保留备份对应的上游复制位置，恢复并准备数据文件，然后让新实例从该位置继续读取源库的二进制日志。从副本取备份时，尤其要区分副本自己的日志坐标与它已经执行到的上游位置。现代部署还可能使用 GTID 表示已经执行的事务集合。"],
      ["让重试和重启有不同处理","初始化容器判断空卷、已验证的恢复结果和中断的半成品。只有空卷才进入首次克隆，半成品需要按备份工具的规则恢复或重新准备。辅助容器等待本地数据库可以接受连接，再按已验证的进度配置复制。反复启动时先检查已有复制状态。只用目录存在或端口可连作为成功标志，会把残缺的数据放入读服务。"],
      ["检验业务条件","抽查新旧记录，检查复制线程、执行位置与延迟，再决定新成员何时接流量。读后立即验证刚提交的内容时，异步副本可能暂时落后。生产部署还需单独设计故障切换、旧写者隔离、备份保留和恢复演练。官方历史示范仍含 MySQL 5.7 镜像，仅供理解拓扑。以 MySQL 8.4 为例，可通过 `SHOW REPLICA STATUS` 查询 Replica_IO_Running、Replica_SQL_Running 和错误字段，还要核对实际数据进度。不要照搬旧复制命令和无认证配置。"]
    ],
    example: {
      label: "纸面复盘 · 用连续事务号简化复制进度",
      lang: "text",
      code: "源库 db-0          已提交 1 … 428\n副本 db-1 的备份   已执行 1 … 420\ndb-2 完成恢复      已包含 1 … 420\n恢复期间源库写入   429、430、431\ndb-2 继续应用      421 … 431\n验收条件           已核对 420 和 431 两条记录",
      result: "本例只有一个连续事务序列。恢复后还差 431 − 420 = 11 笔。若错误地从 429 开始，只会补到最后三笔，中间八笔将缺失。真实日志位点是文件名和偏移量，不能用事务号的算术代替。"
    },
    pitfall: "若源库已清理恢复所需的日志，仅靠重连无法补齐缺口。应先确认可用备份与日志范围，并核对对应数据库版本的恢复方法。不要在已有数据的卷上盲目重复初始化。",
    trace: [
      ["创建成员","db-2，数据卷为空","生成独立 server_id，选取只读角色配置。"],
      ["备份来源","db-1 已执行至 420","保留与该备份一致的上游执行进度。"],
      ["新卷恢复","db-2 已有 1…420","完成备份准备并核验，再交给本地数据库启动。"],
      ["写入继续","db-0 最新为 431","恢复期间又有事务提交，不能只比较备份开始时的进度。"],
      ["增量追赶","补齐 421…431","本例需应用十一笔，随后核查复制状态和业务记录。"],
      ["接入读服务","缺口 11 → 0","验收达到本次目标后允许读流量，仍需持续监测延迟。"]
    ],
    quizzes: [
      ["备份已含 1 至 420，源库现在到 431，还差多少笔？",["3 笔","11 笔","12 笔"],1,"420 已经包含在备份中，补 421 到 431 共十一笔。"],
      ["db-2 的端口可连接，是否已证明复制完成？",["没有，还要核对进度、错误和业务记录","可以，端口由 PVC 控制","可以，序号高的成员一定最新"],0,"数据库可以在未完成追赶时接受连接，端口检查覆盖不到数据新鲜度。"]
    ],
    refs: [
      ["Kubernetes · 历史复制拓扑示例","https://kubernetes.io/docs/tasks/run-application/run-replicated-stateful-application/"],
      ["MySQL · 按日志位置配置复制","https://dev.mysql.com/doc/refman/8.4/en/replication-howto.html"],
      ["MySQL · 核查复制线程与状态","https://dev.mysql.com/doc/refman/8.4/en/show-replica-status.html"],
      ["MySQL · GTID 复制","https://dev.mysql.com/doc/refman/8.4/en/replication-gtids.html"]
    ]
  },
  {
    id: "k5.9",
    title: "DaemonSet 如何覆盖目标节点",
    page: 147,
    lead: "日志采集器希望每台符合条件的机器各有一份。集群有四个副本，为什么仍然可能漏掉一台节点？",
    sections: [
      ["目标是节点集合","Deployment 维护一个副本总数，多个副本可能落到同一节点。DaemonSet 则跟踪每个符合条件的节点，适合日志代理、节点监控或网络组件。新节点加入后，控制器重新计算覆盖范围。它使用模板中的 nodeSelector 和节点亲和性等约束评估候选节点。最外层 selector 匹配的是 Pod 标签，和选择节点的条件分属两层。"],
      ["从候选节点到实际绑定","控制器为目标节点创建 Pod，并把需要匹配的节点名称写入该 Pod 的必要节点亲和性。通常再由默认调度器执行资源等检查并绑定。污点可以阻止不合适的任务进入，容忍只解除相应限制，不保证必然调度成功。DaemonSet 会自动获得若干针对节点状态的容忍，部分还有附加条件。例如使用主机网络的代理可以获得针对网络尚未就绪的特定容忍。"],
      ["逐节点核验和升级","观察 DESIRED、CURRENT、READY、UP-TO-DATE，再用 Pod 的 NODE 列检查具体缺口。RollingUpdate 可限制同时不可用的节点数，OnDelete 则在旧 Pod 被移除后才由新模板补上。DaemonSet 直接管理 Pod，用 ControllerRevision 记录修订信息。查看 rollout history 和当前模板可以判断某台机器是否仍在运行旧版本。默认 maxUnavailable 为 1、maxSurge 为 0，更新期间某节点可能短时没有代理。若设置前者为 0、后者为 1，允许先在一个节点上多起新版，须预留额外资源并排查宿主端口冲突。"]
    ],
    example: {
      label: "仅在小型实验集群运行 · 输出各自节点名",
      lang: "yaml",
      code: "apiVersion: apps/v1\nkind: DaemonSet\nmetadata: {name: node-stamp}\nspec:\n  selector:\n    matchLabels: {app: node-stamp}\n  updateStrategy:\n    type: RollingUpdate\n    rollingUpdate: {maxUnavailable: 1, maxSurge: 0}\n  template:\n    metadata:\n      labels: {app: node-stamp}\n    spec:\n      nodeSelector: {kubernetes.io/os: linux}\n      automountServiceAccountToken: false\n      containers:\n        - name: stamp\n          image: busybox:1.37.0\n          env:\n            - name: NODE\n              valueFrom:\n                fieldRef: {fieldPath: spec.nodeName}\n          command: [\"sh\", \"-c\", \"echo $NODE && exec sleep 3600\"]",
      result: "保存为 stamp.yaml 并 apply。用 kubectl get ds node-stamp、kubectl get pods -l app=node-stamp -o wide 和 kubectl logs -l app=node-stamp 对照节点名。存在控制平面污点时，双节点集群可能只有工作节点符合条件。"
    },
    pitfall: "旧版示例中直接写 nodeName 的调度路径属于历史实现。检查实际 Pod 的 nodeAffinity 和 nodeName，分别判断节点选择和绑定。旧采集器依赖 Docker 私有目录，迁移到其他运行时应重新核实日志路径。示例通过 Downward API 读节点名，无需挂载主机目录或使用特权模式。",
    trace: [
      ["节点清单","Linux 2 台，其他 1 台","假设只有两台 Linux 工作节点符合条件，第三台被选择器排除。"],
      ["首次覆盖","期望 2，就绪 2","每个候选节点各有一个代理。"],
      ["新增节点","期望 2 → 3","第三台符合条件的 Linux 工作节点加入。"],
      ["定向调度","新 Pod 绑定 n4","控制器指定必要亲和性，调度器确认资源满足并绑定。"],
      ["代理就绪","期望 3，就绪 3","对照 NODE 列和日志，检查 n4 也输出自己的名称。"]
    ],
    quizzes: [
      ["哪一个字段直接按节点标签筛选守护进程的目标机器？",["spec.selector.matchLabels","metadata.name","spec.template.spec.nodeSelector"],2,"Pod 模板中的节点选择器约束机器，外层 selector 用于识别受管 Pod。"],
      ["添加了某条污点的容忍，为什么仍可能 Pending？",["其他资源或调度条件仍可能不满足","容忍会自动要求额外一台机器","DaemonSet 不能指定请求量"],0,"容忍只解决匹配的污点限制，调度器还要检查其他条件。"]
    ],
    refs: [
      ["Kubernetes · DaemonSet 调度与容忍","https://kubernetes.io/docs/concepts/workloads/controllers/daemonset/"],
      ["Kubernetes · 守护进程滚动更新","https://kubernetes.io/docs/tasks/manage-daemon/update-daemon-set/"]
    ]
  },
  {
    id: "k5.10",
    title: "Job 的完成次数与 CronJob 的时钟",
    page: 156,
    lead: "每晚有四个分片要处理，机器只允许两个并行。其中一份失败了，应该重试哪个分片，又如何避免重复记账？",
    sections: [
      ["把成功和并发分开","固定完成数的 Job 用 completions 描述需要成功的份数，用 parallelism 表示期望并行度。目标四份、并行两份，当前成功一份、活动一份，忽略终止和退避时，还能新增 min(4−1−1, 2−1) 等于一份。restartPolicy 为 Never 时，失败后通常由 Job 控制器按条件新建 Pod。选 OnFailure 时，同一 Pod 内也可能重启容器。backoffLimit 约束失败重试，activeDeadlineSeconds 可以限制整个作业的活动时间。"],
      ["决定任务怎样分配","每份输入差异很大时，可由外部工具按模板生成多个 Job。输入可编号时，Indexed Job 把每个完成索引交给工作进程。若任务来自消息队列，可以固定成功数并约定一个进程处理一项，或省略 completions、由多个工作进程共同判断队列已真正结束。后者出现成功退出后一般不再补建新的 Pod，因此需要可靠的结束协议。重试可能重复处理同一项，业务结果要按批次和分片去重。"],
      ["按分片重试","例子为每个索引设置 backoffLimitPerIndex，搭配 Never 让失败明确落在 Pod 上。个别分片耗尽重试后，其他分片仍可继续，可从 status.failedIndexes 和 status.completedIndexes 区分结果。podReplacementPolicy 设为 Failed 会等原 Pod 终止再补位，减少新旧进程并存的机会。原生 sidecar 可以伴随 Job 运行，主容器结束后不会因它仍在运行而阻止完成。"],
      ["把日历调度放在外层","CronJob 使用 batch/v1，在 schedule 指定的时间按 jobTemplate 创建 Job。例如 schedule 为 `0 2 * * *` 且 `spec.timeZone` 为 `Asia/Shanghai` 表示北京时间每天两点，时区要单独配置。concurrencyPolicy 的 Allow 允许重叠，Forbid 在前一轮还活跃时暂不启动新任务，待上轮结束后可能在迟到窗口内补跑。Replace 尝试替换旧任务。这些策略只约束同一个 CronJob。startingDeadlineSeconds 限制错过计划后还能多晚启动，和 Job 的执行时限不同。计划可能漏触发或重复触发，仍需业务幂等。"]
    ],
    example: {
      label: "shards.yaml · 可直接验证的四分片任务",
      lang: "yaml",
      code: "apiVersion: batch/v1\nkind: Job\nmetadata: {name: shards}\nspec:\n  completionMode: Indexed\n  completions: 4\n  parallelism: 2\n  backoffLimitPerIndex: 2\n  podReplacementPolicy: Failed\n  activeDeadlineSeconds: 180\n  template:\n    spec:\n      restartPolicy: Never\n      automountServiceAccountToken: false\n      containers:\n        - name: part\n          image: busybox:1.37.0\n          command: [\"sh\", \"-c\"]\n          args: [\"echo part=$JOB_COMPLETION_INDEX && sleep 3\"]",
      result: "执行 kubectl apply -f shards.yaml，再运行 kubectl wait --for=condition=complete job/shards --timeout=200s。用 kubectl get job shards -o yaml 检查 status.completedIndexes。再用 kubectl logs -l batch.kubernetes.io/job-name=shards --prefix 查看分片编号，正常会见到 0、1、2、3，顺序可能变化。"
    },
    pitfall: "示例成功后再次 apply 同名清单不会重新执行已完成的 Job。新的独立批次应使用新名称。索引标识工作项，不能保证某次外部写入只发生一次。",
    trace: [
      ["提交任务","成功 0/4，活动 2","先启动索引 0 和 1，耗尽计划并行名额。"],
      ["首份完成","成功 1/4，活动 1","0 成功，1 仍运行，可以再启动索引 2。"],
      ["出现失败","1 失败，2 仍运行","失败不算成功，控制器按退避规则安排后续尝试。"],
      ["继续处理","0、2 已成功","假设重试索引 1，并为剩下的索引 3 安排任务。"],
      ["核对索引","成功 4/4，尝试 5 次","1 的重试与 3 都成功，四个不同分片全部完成。"]
    ],
    quizzes: [
      ["四份任务、并行两份，已成功一份且有一份活动，忽略退避还能立即新增几份？",["两份","一份","三份"],1,"剩余工作还有两份未开始，但并发额度仅剩一个。"],
      ["限制错过计划后最晚何时可启动，应配置什么？",["Job 的 completions","Job 的 activeDeadlineSeconds","CronJob 的 startingDeadlineSeconds"],2,"一个控制计划迟到窗口，另一个控制作业运行时长。"]
    ],
    refs: [
      ["Kubernetes · Job 与 Indexed 模式","https://kubernetes.io/docs/concepts/workloads/controllers/job/"],
      ["Kubernetes · Job 的替代策略","https://kubernetes.io/docs/reference/kubernetes-api/batch/job-v1/"],
      ["Kubernetes · CronJob 的时区和并发","https://kubernetes.io/docs/concepts/workloads/controllers/cron-jobs/"]
    ]
  },
  {
    id: "k5.11",
    title: "声明式 API 与字段所有权",
    page: 166,
    lead: "发布工具负责配置值，平台工具负责标签。两者都能写同一个对象，怎样避免后来的清单把先前的改动抹掉？",
    sections: [
      ["文件格式不能决定语义","执行 create 需要资源原先不存在，replace 通常要求提交完整的新对象。两者都能读 YAML，却要求操作者知道当前状态并选择动作。apply 则让客户端提交自己要管理的目标字段。传统客户端 apply 参考上次应用的配置、本次清单和在线对象计算补丁。服务端应用 Server-Side Apply 把字段合并和归属判断放到 API Server。即使用程序直接发送请求，也可以表达同样的意图。"],
      ["谁在维护这个字段","使用服务端应用时，一个管理者通过 field-manager 标识自己的写入来源。API 对象的 metadata.managedFields 会记录管理者及相关字段。不同管理者可以分别维护标签和数据。同一字段被别人管理时，试图改成不同的值通常会收到冲突。两方声明相同值则可共享字段。交接时可先由新管理者声明原值，再让原管理者从自己的清单中去掉它，最后由新管理者改值。普通 PATCH 也有多种合并规则，尤其不能假定所有列表都按元素名称合并。"],
      ["从代理注入理解扩展","书中用 Istio 的代理注入解释多个组件参与构造 Pod。传统网格模式中，Envoy 与应用共享 Pod 网络，控制平面可以下发流量策略。书里的 Initializer 已退出使用。现代常见做法是在 Pod 创建的变更准入阶段，由匹配的 Webhook 返回 JSON Patch，API Server 应用补丁并继续校验。注入逻辑应避免重复添加同一代理。若只是根据字段给对象补默认值，还可用已稳定的 MutatingAdmissionPolicy 和绑定，在 API Server 内执行 CEL 规则。两种变更都发生在对象落库前，控制器在落库后持续协调。"]
    ],
    example: {
      label: "空白实验命名空间 · 两个管理者分工写 ConfigMap",
      lang: "bash",
      code: "kubectl apply --server-side --field-manager=release -f - <<'YAML'\napiVersion: v1\nkind: ConfigMap\nmetadata: {name: theme}\ndata: {accent: teal}\nYAML\nkubectl apply --server-side --field-manager=platform -f - <<'YAML'\napiVersion: v1\nkind: ConfigMap\nmetadata:\n  name: theme\n  labels: {team: print}\nYAML\nkubectl get configmap theme -o yaml --show-managed-fields",
      result: "检查输出中的 data.accent、metadata.labels.team 和 managedFields，两类字段应同时存在。若把第一段中的管理者换成 platform，颜色改成 orange 后单独执行该段，通常会看到字段所有权冲突。"
    },
    pitfall: "field-manager 是管理来源的标识，不能代替身份认证和 RBAC。不要把强制覆盖冲突当作默认解决方案。核查线上变更时，也要区分 Pod 上的注入结果和 Deployment 保存的原始模板。",
    trace: [
      ["发布工具","accent = teal","release 声明一个配置键，由服务端记录该字段的管理来源。"],
      ["平台工具","新增 team = print","platform 只维护标签，没有给出配置键，原颜色保留。"],
      ["第二次申请","platform 请求 orange","平台工具试图改写已由另一方管理的颜色字段。"],
      ["冲突返回","冲突 409，仍为 teal","服务端拒绝这次不一致的应用请求，原对象未被这次写入覆盖。"],
      ["确认分工","release 改为 orange","由原管理者更新颜色，平台维护的标签仍为 print。"]
    ],
    quizzes: [
      ["一个命令读取 YAML，它一定是声明式操作吗？",["一定，YAML 会自动检测现状","不一定，还要看 API 动作及目标字段如何合并","一定，只要文件包含 metadata"],1,"输入格式与操作语义是两个问题。create、replace 和 apply 都可使用 YAML。"],
      ["现代代理注入常在什么时点修改新 Pod？",["容器已经退出之后","调度器绑定节点之后","变更准入阶段、持久化之前"],2,"变更 Webhook 可返回补丁，准入流程处理后才保存对象。"]
    ],
    refs: [
      ["Kubernetes · 服务端应用","https://kubernetes.io/docs/reference/using-api/server-side-apply/"],
      ["Kubernetes · CEL 变更准入策略","https://kubernetes.io/docs/reference/access-authn-authz/mutating-admission-policy/"],
      ["Kubernetes · 动态准入控制","https://kubernetes.io/docs/reference/access-authn-authz/extensible-admission-controllers/"],
      ["Istio · Sidecar 注入","https://istio.io/latest/docs/setup/additional-setup/sidecar-injection/"]
    ]
  },
  {
    id: "k5.12",
    title: "从资源路径到 CRD 类型注册",
    page: 175,
    lead: "想让用户提交一份 Report，字段只允许 1 到 8 个分片。怎样让 kubectl 识别它，又由谁真正生成报表？",
    sections: [
      ["区分对象类型与访问路径","清单的 apiVersion 和 kind 描述组、版本和种类，常缩写为 GVK。REST 路径则使用组、版本和资源复数名，即 GVR。核心组的 Pod 走 `/api/v1/namespaces/default/pods`，batch 组的 Job 走 `/apis/batch/v1/namespaces/default/jobs`。客户端从 API 发现信息获得可用资源、作用域和操作。路径是用户访问 API 的约定，不能把它当作 etcd 中实际键名来推导。"],
      ["发现资源和理解字段","v1.38 移除了聚合发现的 apidiscovery.k8s.io/v2beta1 类型，新客户端应使用 v2。发现信息用来找到资源，OpenAPI 描述该资源有哪些字段。现在的 kubectl explain 使用 OpenAPI v3，不再回退到 v2。可以先用 `kubectl api-resources --api-group=batch` 找出 Job，再用 `kubectl explain job.spec.podReplacementPolicy --api-version=batch/v1` 查看替代策略。"],
      ["注册一个新的资源类型","类型定义使用 `apiextensions.k8s.io/v1`。CRD 本身是集群级对象，可以声明其中的实例按命名空间隔离。每个版本可以声明独立的结构化模式。served 决定该版本是否对外提供，storage 标识用于存储的版本，同一时间只能有一个存储版本。写请求经过解码、默认值处理、必要的转换、准入和校验等流程。对外请求版本与实际存储版本可以不同，扩展多个版本时需要设计字段兼容和转换方式。"],
      ["让客户端和控制器理解它","注册 CRD 后可以创建 Report 实例，API Server 负责存取和模式校验。生成真正的报表还要有控制器。Go 强类型客户端通常定义 Report、ReportList 以及 Spec 和 Status，向 Scheme 注册版本和类型，再生成 DeepCopy、Clientset、Lister 和 Informer 等代码。动态客户端也可以按 GVR 操作非结构化对象。分开 status 子资源后，控制器可独立回写观测进度并获得更细的授权。"]
    ],
    example: {
      label: "report-crd.yaml · 先在服务端预检类型定义",
      lang: "yaml",
      code: "apiVersion: apiextensions.k8s.io/v1\nkind: CustomResourceDefinition\nmetadata:\n  name: reports.lab.example.org\nspec:\n  group: lab.example.org\n  scope: Namespaced\n  names:\n    kind: Report\n    plural: reports\n    singular: report\n  versions:\n    - name: v1\n      served: true\n      storage: true\n      subresources:\n        status: {}\n      schema:\n        openAPIV3Schema:\n          type: object\n          required: [spec]\n          properties:\n            spec:\n              type: object\n              required: [shards]\n              properties:\n                shards: {type: integer, minimum: 1, maximum: 8}\n            status:\n              type: object\n              properties:\n                finished: {type: integer, minimum: 0}",
      result: "有相应权限时运行 kubectl apply --dry-run=server -f report-crd.yaml 预检，类型不会保存。仅在独立实验集群实际 apply 并等待 Established 后，kubectl api-resources --api-group=lab.example.org 才能列出 reports。再用 kubectl explain reports.spec.shards --api-version=lab.example.org/v1 确认类型。"
    },
    pitfall: "定义和实例需要分开提交并等待发现信息更新。报 no matches for kind 时先检查组、served 版本和 Established 条件。若只注册了 CRD，实例能够保存但不会自行生成任务。",
    trace: [
      ["类型定义","注册 reports，版本 v1","假设实验集群已经实际安装该 CRD。"],
      ["API 发现","作用域 Namespaced","客户端把 Report 映射到 reports 集合及命名空间路径。"],
      ["第一次写入","shards = 10","请求到达模式校验，指定值超过上限 8。"],
      ["校验失败","返回 422，保存 0 份","未通过校验的对象不会交给后续控制器处理。"],
      ["修正请求","shards = 4，已保存","重新提交合法值，资源可以查询和监听。"],
      ["执行状态","尚无 finished 值","没有配套控制器时，API 只保存用户目标。"]
    ],
    quizzes: [
      ["Report 按命名空间隔离，默认命名空间对应哪个集合路径？",["/apis/lab.example.org/v1/namespaces/default/reports","/api/v1/Report","/apis/reports/v1/default"],0,"自定义组走 /apis，包含组、版本、命名空间和资源复数名。"],
      ["定义中 storage 和 served 的差异是什么？",["storage 指 PVC，served 指 Service","前者选存储版本，后者控制对外提供的版本","只有 status 字段才使用它们"],1,"资源可以同时服务多个版本，但只指定一个当前存储版本。"]
    ],
    refs: [
      ["Kubernetes · API 概念与资源路径","https://kubernetes.io/docs/reference/using-api/api-concepts/"],
      ["Kubernetes · v1.38 发现与 OpenAPI 变化","https://kubernetes.io/blog/2026/12/16/kubernetes-v1-38-release/"],
      ["Kubernetes · 通过 CRD 扩展 API","https://kubernetes.io/docs/tasks/extend-kubernetes/custom-resources/custom-resource-definitions/"],
      ["Kubernetes · 示例控制器与类型生成","https://github.com/kubernetes/sample-controller"]
    ]
  },
  {
    id: "k5.13",
    title: "用 Informer 和工作队列写控制器",
    page: 185,
    lead: "一秒内，Report 的目标分片从 2 改成 4，又改成 6。控制器怎样忽略过时的中间值，又能在失败后安全重试？",
    sections: [
      ["先建本地视图","控制器启动时选择集群外 kubeconfig 或集群内服务账户配置，建立访问自定义资源和内置资源的客户端。经典 client-go 路径中，Reflector 用 List 获取集合和 resourceVersion，再用 Watch 接收后续变化。DeltaFIFO 等组件传递变化，Informer 维护有索引的本地缓存并通知处理函数。多个使用者可以共享 Informer。启动处理线程前，要等所依赖的缓存首次同步成功。"],
      ["也可以用一次流式请求同步","v1.38 将流式列表提升为稳定功能。客户端可在 Watch 中设置 `sendInitialEvents=true` 和 `resourceVersionMatch=NotOlderThan`，并请求 `allowWatchBookmarks=true`。服务端先用合成的 ADDED 事件发送现有对象，再用 BOOKMARK 标出初始视图的同步位置，此后持续推送变化。收到启动时的 ADDED 不能直接推断用户刚新建了资源。"],
      ["把快路径和慢操作分开","新增、修改和删除回调尽快提取命名空间与对象名，把 `default/daily` 这样的键放进工作队列。回调里直接执行耗时的外部请求，会拖慢后续通知。队列可以合并尚未处理的重复键。工作线程取键后，用 Lister 从缓存读取当前对象，再查询实际已完成的分片。缓存对象由多个调用者共享，需要修改时应先 DeepCopy，真正写回通过 API 客户端完成。"],
      ["重试时重新计算","一次协调可以创建缺少的任务、报告进度，也可以发现无需动作。成功后 Forget 清理退避历史，每次取出的键都应 Done。遇到暂时失败再用 AddRateLimited 限速入队。处理期间若又有更新，完成后仍可能再次收到相同键。删除和重建可能复用名字，关联外部数据要核验 UID。涉及外部清理时可用 finalizer 保留对象直到处理完毕，不能凭一次缓存缺失就删除外部资源。"],
      ["监听也会中断","resourceVersion 表示观察进度。对 kube-apiserver 提供的同组同资源类型，可按任意精度十进制整数比较版本顺序。不能跨类型排序，也不要给版本号加一猜下一条事件。扩展 API 若返回非十进制版本，只做相等比较。若断线太久、历史过期，可能收到 410 Gone，需要重新取得完整视图再继续监听。事件流能帮助尽快发现变化，正确性最终依赖重新观察和幂等协调。"]
    ],
    example: {
      label: "Go 片段 · 每次处理一个字符串键",
      lang: "go",
      code: "// 外层循环在返回 false 时停止。\n// workqueue 来自 k8s.io/client-go/util/workqueue。\nfunc processOne(\n    q workqueue.TypedRateLimitingInterface[string],\n    reconcile func(string) error,\n) bool {\n    key, shutdown := q.Get()\n    if shutdown {\n        return false\n    }\n    defer q.Done(key)\n    if err := reconcile(key); err != nil {\n        q.AddRateLimited(key)\n        return true\n    }\n    q.Forget(key)\n    return true\n}",
      result: "对应 k8s.io/client-go v0.38.0 的泛型工作队列。令 reconcile 首次返回暂时错误、第二次返回 nil，同一键会先安排延迟重试，再清除退避历史。整个过程即使提前返回也会调用 Done。"
    },
    pitfall: "本片段把所有错误按暂时故障处理。生产控制器需要区分永久配置错误与可重试错误，记录状态并限制重试。resync 的通知也不代表服务端一定发生了新写入。",
    trace: [
      ["首次同步","daily 目标 2","缓存首次同步完成，已有两个分片任务。"],
      ["更新通知","目标 4，键已入队","回调加入 default/daily，不复制整份旧对象。"],
      ["再次更新","目标 6，仍为同一键","工作线程尚未取出该键，缓存已经保存新的目标。"],
      ["工作线程","现有 2，缺 4","从 Lister 读取目标 6，为缺少的索引安排任务。"],
      ["部分成功","已建 3 个，1 个超时","先限速重试，不能把先前的四个创建动作原样重放。"],
      ["重新观察","已见 5，补 1","本例超时项确实未创建。确认身份后补上缺项并清除退避。"]
    ],
    quizzes: [
      ["为什么把键放入工作队列而不直接重放第一次收到的对象？",["可以免去第一次缓存同步","这样能保证 API 请求永远成功","处理时可读取当前状态并合并过时通知"],2,"缓存可能已经更新，协调目标应由当前视图决定。"],
      ["流式列表刚返回 20 个 ADDED，足以说明用户刚新建了 20 个对象吗？",["能，这就是每个对象的创建时间","不能，可能正在合成已有对象的初始视图","能，服务端会复制这些对象"],1,"流式列表先发送初始事件，后续再跟踪变化。要按对象当前状态处理，不能把初始事件当作刚刚发生的操作。"],
      ["Watch 因历史版本过期返回 410，下一步应做什么？",["重新建立完整视图并从可用版本继续监听","把版本号加一后永久重试","把本地尚未更新的对象全部视作已删除"],0,"已过期历史无法继续补齐，需要重新同步集合。"]
    ],
    refs: [
      ["client-go · Informer 和索引缓存","https://pkg.go.dev/k8s.io/client-go@v0.38.0/tools/cache"],
      ["client-go · 工作队列","https://pkg.go.dev/k8s.io/client-go@v0.38.0/util/workqueue"],
      ["Kubernetes · Watch 与资源版本","https://kubernetes.io/docs/reference/using-api/api-concepts/"]
    ]
  },
  {
    id: "k5.14",
    title: "RBAC 怎样判定一次请求的权限",
    page: 196,
    lead: "报表程序只需要读取 default 中名为 theme 的 ConfigMap。怎样让授权精确到这一个对象，并验证它不能列出所有配置？",
    sections: [
      ["把请求拆成身份、动作和范围","认证先识别调用者，鉴权再判断它能否执行目标操作。RBAC 的主体可以是用户、组或 ServiceAccount。普通用户通常由证书或外部身份系统识别，集群内工作负载常用服务账户。default 命名空间的 palette 账户会以 `system:serviceaccount:default:palette` 身份访问 API。创建账户只是给出身份，Pod 还需通过 serviceAccountName 选择它。"],
      ["用角色描述规则","当前 RBAC 对象使用 `rbac.authorization.k8s.io/v1`。Role 在单个命名空间内声明规则，apiGroups 对核心组写空字符串，resources 写资源复数名，verbs 写 get、list、watch 等动作。resourceNames 可以把按名称读取限制到指定对象。按名称 get 与列举整个集合是不同权限，pods 与 pods/log 也是不同授权目标。RBAC 规则按允许项叠加，一条较窄规则无法抵消其他绑定中已经授予的宽权限。"],
      ["按名称授权有哪些边界","若把 list 或 watch 限定在 resourceNames 中的 theme，客户端也必须提供匹配的 `metadata.name=theme` 字段选择器。普通的全集合请求仍不会获准。这里的角色只授予 get，带上选择器也不能获得 list 权限。顶层 create 和 deletecollection 不能用 resourceNames 来限制对象名。"],
      ["由绑定决定授权范围","RoleBinding 在自身命名空间中关联主体和角色，可以引用本命名空间的 Role，也能引用可复用的 ClusterRole。后者经 RoleBinding 授权时，作用仍限定在绑定所在的命名空间内。ClusterRoleBinding 则在集群范围关联 ClusterRole。排查 403 时，要逐项核对实际身份、请求动词、资源、子资源、命名空间与对象名。预置的 view、edit 和 admin 覆盖面不同，窄需求适合明确列出规则。"]
    ],
    example: {
      label: "palette.yaml · 只允许按名称读取一份配置",
      lang: "yaml",
      code: "apiVersion: v1\nkind: ServiceAccount\nmetadata: {name: palette, namespace: default}\n---\napiVersion: rbac.authorization.k8s.io/v1\nkind: Role\nmetadata: {name: theme-reader, namespace: default}\nrules:\n  - apiGroups: [\"\"]\n    resources: [\"configmaps\"]\n    resourceNames: [\"theme\"]\n    verbs: [\"get\"]\n---\napiVersion: rbac.authorization.k8s.io/v1\nkind: RoleBinding\nmetadata: {name: palette-theme, namespace: default}\nsubjects:\n  - kind: ServiceAccount\n    name: palette\n    namespace: default\nroleRef:\n  apiGroup: rbac.authorization.k8s.io\n  kind: Role\n  name: theme-reader",
      result: "只在可管理 RBAC 的独立实验集群 apply。若有模拟该身份的权限，运行 kubectl auth can-i get configmaps/theme -n default --as=system:serviceaccount:default:palette 应得 yes。分别改为 get configmaps/other 和 list configmaps，在无其他授权时都应得 no。"
    },
    pitfall: "can-i 检查的是许可，无法证明 theme 对象已存在。若命令提示不能 impersonate，说明当前测试者无权模拟身份，不能据此推断应用账户没有读取权限。",
    trace: [
      ["认证结果","default / palette","请求方以名为 palette 的服务账户身份通过认证。"],
      ["查找绑定","命中 palette-theme","default 中的 RoleBinding 将该主体关联到 theme-reader。"],
      ["比对规则","get configmaps/theme","核心组、命名空间、动作和对象名全部吻合。"],
      ["权限判断","允许 get，返回 yes","授权检查通过，对象是否存在由真实读取再决定。"],
      ["改为列举","list configmaps → no","角色只给出 get，且假设不存在其他授权来源。"]
    ],
    quizzes: [
      ["RoleBinding 引用了 ClusterRole，命名空间资源的授权范围如何确定？",["自动扩展到所有命名空间","限于 RoleBinding 所在命名空间","仅限 ClusterRole 创建者所在节点"],1,"ClusterRole 可复用，RoleBinding 的作用范围仍是自己的命名空间。"],
      ["已有一条绑定授予 list，新加一个只含 get 的 Role 会撤销 list 吗？",["不会，RBAC 的允许规则叠加","会，最后创建的角色覆盖旧角色","仅在 Role 同名时一定撤销"],0,"必须检查并调整原来的授权来源，新增窄角色不能抵消已有权限。"]
    ],
    refs: [
      ["Kubernetes · RBAC 规则和绑定","https://kubernetes.io/docs/reference/access-authn-authz/rbac/"],
      ["Kubernetes · kubectl auth can-i","https://kubernetes.io/docs/reference/kubectl/generated/kubectl_auth/kubectl_auth_can-i/"]
    ]
  },
  {
    id: "k5.15",
    title: "用 Operator 管理 etcd 成员",
    page: 204,
    lead: "一个 etcd 集群想从三个投票成员扩到五个。直接把 Pod 数调为五，为什么仍然缺少关键步骤？",
    sections: [
      ["把运维规则写进控制器","Operator 将应用特有的运维知识写入持续运行的控制器，常用 CRD 表达成员数量、版本和备份要求。书中的 CoreOS etcd-operator 监听 EtcdCluster，给每个受管集群建立独立协调逻辑。这里讨论的是作为应用运行的示例 etcd 集群，与 Kubernetes 控制平面自身使用的 etcd 分开。该历史项目已归档。自行实现时可用 `apiextensions.k8s.io/v1` 定义目标，启用 status 子资源汇报健康度，用 `apps/v1` 的 StatefulSet 维护实例，赋予控制器所需的最小 RBAC 权限。"],
      ["引导与加入是两条路径","新建集群时可以从种子成员引导，也可以预先规划成员地址。一个已有集群扩容时，要服从 etcd 自己的成员协议。控制器需要同时查询运行中的 Pod、实际成员表、成员标识和同步健康度。可用稳定的对等通信地址联系新成员。新进程必须按已有集群的信息加入。只给 Pod 取一个有序名字，其他成员并不会因此自动把它算进投票集合。"],
      ["一次只推进一项变化","有 n 个投票成员时，多数派需要向下取整的 n/2 再加一。三个成员要两票，四个就需要三票，五个仍需三票。已有集群可先让新成员以 learner 非投票身份追赶，确认具备提升条件后再改变投票集合。每次动作后重新读取健康度，再决定下一步。控制器重启时也从成员表恢复判断，避免对已经加入的成员重复登记。"],
      ["备份和恢复另有验收条件","成员复制不能代替独立备份，一次错误写入也会被复制。备份控制器可记录快照时间、位置和校验结果，恢复过程则要在隔离环境核对关键数据和服务状态。Operator 也可以管理 StatefulSet，让后者负责序号与卷。高频业务数据留在适合的存储中，CRD 主要记录运维意图和摘要，避免大量写入挤占 API 资源。"]
    ],
    example: {
      label: "离线 Python 演算 · 核对各阶段多数派",
      lang: "python",
      code: "states = [\n    (\"start\", 3, 0),\n    (\"catch-up D\", 3, 1),\n    (\"promote D\", 4, 0),\n    (\"catch-up E\", 4, 1),\n    (\"promote E\", 5, 0),\n]\nfor stage, voters, learners in states:\n    need = voters // 2 + 1\n    print(stage, \"votes\", need, \"tolerated\", voters - need)",
      result: "输出所需票数依次为 2、2、3、3、3。所有投票成员起初均健康时，可容忍的投票成员故障数依次为 1、1、1、1、2。learner 暂不参加投票。这里仅做离线推演。"
    },
    pitfall: "存活的 Pod 数不等于能彼此通信并参与共识的健康投票成员数。若已经失去多数派，应进入经过验证的故障恢复流程。不要对真实控制平面的 etcd 试做成员变更。",
    trace: [
      ["目标变化","投票 3，目标 5","Operator 先查询成员表并确认当前三个投票成员健康。"],
      ["第四位追赶","3 票成员，1 个学习者","D 以 learner 身份同步，所需多数票维持为 2。"],
      ["第四位提升","4 票成员，多数票 3","确认 D 追赶完成并获准提升，再检查新成员集合。"],
      ["第五位追赶","4 票成员，1 个学习者","E 开始同步，当前仍需要三个投票成员形成多数。"],
      ["第五位提升","5 票成员，多数票 3","E 提升成功，控制器再次查询成员身份和健康度。"],
      ["回写状态","健康 5/5，目标达成","确认成员表、实例与目标一致，停止扩容并继续观察。"]
    ],
    quizzes: [
      ["三个投票成员再加一个尚未提升的 learner，需要多少票形成多数派？",["三票","四票","两票"],2,"learner 暂不计入投票集合，三个投票成员仍需两票。"],
      ["为什么 Operator 可以与 StatefulSet 同时使用？",["前者决定应用协议操作，后者维护稳定实例和卷","两者都会自动理解所有数据库的共识机制","只要安装 Operator，所有存储会自动备份"],0,"应用协议与实例管理属于不同职责，控制器可以组合已有的工作负载能力。"]
    ],
    refs: [
      ["Kubernetes · Operator 模式","https://kubernetes.io/docs/concepts/extend-kubernetes/operator/"],
      ["etcd · 成员变更与学习者","https://etcd.io/docs/v3.6/op-guide/runtime-configuration/"],
      ["CoreOS · 已归档的 etcd-operator","https://github.com/coreos/etcd-operator"]
    ]
  }
] satisfies Lesson[]
