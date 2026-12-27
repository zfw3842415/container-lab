import type { Lesson } from '../../model'

export default [
  {
    id: 'k10.1',
    title: '从 Metrics Server 到时序监控',
    page: 349,
    lead: 'kubectl top 能看到 CPU，却回答不了昨晚九点为什么变慢。先选对数据来源，再用时间窗口把指标变成可比较的证据。',
    sections: [
      ['把故障问题拆成几种观测', '节点的磁盘、网络和 CPU 可由 Node Exporter 等组件提供。API Server、kubelet 等自身暴露的指标能反映请求时延和内部工作状态。容器资源用量可来自 kubelet 汇集的 cAdvisor 或运行时统计。Deployment 希望有几个副本、实际可用几个，则是 API 对象状态，可由 kube-state-metrics 转成指标。'],
      ['近期资源数据怎样被读取', 'Metrics Server 从各节点 kubelet 的 `/metrics/resource` 获取 CPU、内存用量，借助 API 聚合层提供 `metrics.k8s.io`。`kubectl top` 与按资源伸缩的控制器可从这里读取近期采样。APIService 把相应 API 组和版本关联到扩展服务。若 Pod 正常却无法 top，检查聚合服务可用性、采集链路和采样时间。'],
      ['先发现集群实际提供的版本', '资源指标 `metrics.k8s.io/v1` 自 1.37 稳定，1.38 已移除 v1alpha1。提供方也有独立发布周期，Metrics Server 0.9.x 的兼容表仍列 v1beta1。用 `kubectl api-versions` 找到实际版本，再用 `kubectl get apiservice` 检查对应项的 AVAILABLE。若只有 v1beta1，直接拼接 /apis/metrics.k8s.io/v1 可能返回 404。'],
      ['历史问题需要连续样本', 'Prometheus 发现目标后周期性拉取指标，按指标名和标签集合保存时间序列。短生命周期的服务级批任务也可以把结果暂交 Pushgateway，再让 Prometheus 采集。查询用 PromQL，告警规则根据样本计算，Alertmanager 负责分组和通知。标签应选择可控制的维度，逐请求的唯一 ID 更适合留在日志中。'],
      ['把资源与请求放到同一时间轴', '对资源可以观察 USE，即利用率、饱和程度和错误，例如 CPU 占用、等待队列和磁盘错误。对服务则看 RED，即请求速率、错误和耗时。若请求耗时上升而 CPU 没有打满，继续查排队、外部依赖和 I/O，结合时间先后验证假设。'],
    ],
    example: {
      label: 'PromQL · 假设报表应用暴露累计请求数并带有 namespace 和 pod 标签',
      lang: 'promql',
      code: `sum by (namespace, pod) (
  rate(report_requests_total{namespace="lab"}[2m])
)`,
      result: '对每条计数器时间序列先算最近两分钟的每秒速率，再按 Pod 汇总。连续均匀采样且无重启时，某副本累计值约从 1200 增至 4800，平均约为每秒 30 次。rate 还会处理计数器重置和窗口边缘的估算。',
    },
    pitfall: '空图不能当成零请求。先看目标是否被发现、抓取是否成功、标签是否匹配，以及窗口里是否有足够样本。先把所有计数器相加可能掩盖单个副本重启造成的重置。',
    trace: [
      ['应用计数器', '起始累计 1200', '第一个样本给出累计总数，单独看无法得知当前吞吐。'],
      ['Prometheus', '连续采集 120 秒', '按时间记录同一 Pod 的多个样本。'],
      ['窗口末端', '累计 4800', '无重置的简化例子中，新增 3600 个请求。'],
      ['速率计算', '3600 ÷ 120 ≈ 30/s', '把计数变化换成每秒请求数。'],
      ['联合诊断', '30/s · 延迟升高', '把同一时间段的时延、错误和资源等待指标一起放到图上。'],
    ],
    quizzes: [
      ['要回顾昨晚两小时的请求速率变化，前提是什么？', ['现在执行一次 kubectl top', '提前连续采集并保留相关时间序列', '读取 Pod 的 requests.cpu'], 1, '资源快照无法补出过去的业务量，需要当时已经采集并保存计数器样本。'],
      ['按副本累计的请求计数器可能独立归零，怎样计算整体速率更合适？', ['先逐条 rate，再求和', '用最后一个累计值除以副本数', '对内存工作集求 rate'], 0, '先对各条计数器处理重置，再加总各自的速率，避免其他副本的增长遮住重置。'],
    ],
    refs: [
      ['Metrics Server 版本兼容表', 'https://github.com/kubernetes-sigs/metrics-server#compatibility-matrix'],
      ['1.38 移除的资源指标版本', 'https://kubernetes.io/blog/2026/12/16/kubernetes-v1-38-release/'],
      ['Kubernetes 资源指标链路', 'https://kubernetes.io/docs/tasks/debug/debug-cluster/resource-metrics-pipeline/'],
      ['Prometheus 架构', 'https://prometheus.io/docs/introduction/overview/'],
      ['PromQL 的 rate 函数', 'https://prometheus.io/docs/prometheus/latest/querying/functions/#rate'],
    ],
  },
  {
    id: 'k10.2',
    title: '按每个 Pod 的请求速率驱动 HPA',
    page: 353,
    lead: '三个副本每秒合计收到 210 次请求，压测表明每个副本在每秒 50 次以内表现最好。控制器为什么会建议五个副本？',
    sections: [
      ['先挑选会随副本数变化的信号', '服务请求大部分时间在等远端数据库，CPU 使用率低也可能排队。若流量能分散到新增副本，可用每个就绪 Pod 的请求速率作为指标。先通过压测为单副本确定目标值，并验证增加副本真的能摊薄负载。若瓶颈是共享数据库，盲目扩容可能只会增加数据库连接。'],
      ['从计数器到可查询的 Pod 指标', '应用暴露累计请求数。在采用 Prometheus Operator 的集群里，ServiceMonitor 可用标签选择 Service，再按端口找到抓取目标。Prometheus Adapter 根据规则把时间序列与命名空间、Pod 关联，把每秒速率发布到 `custom.metrics.k8s.io`。HPA 使用适配后的指标名。若消费集群外部队列的总体信号，也可评估 External 指标。'],
      ['手算一次期望副本数', '假设三个副本都有完整有效样本，速率为 60、70、80，平均值为 70。按目标 50 计算，当前副本数乘以当前值与目标值之比并向上取整，得到 `ceil(3×70÷50)=5`。HPA 通过目标工作负载的 scale 子资源调整副本数，之后仍需 Deployment 等控制器完成创建。'],
      ['理解控制回路的延迟', '抓取窗口、适配器查询、HPA 同步和 Pod 就绪都要时间。容差、伸缩步长、稳定窗口和缺失样本还会改变最终动作。从 1.37 起，`behavior.scaleUp.tolerance` 和缩容方向的容差均已稳定。目标为 50，实际均值 53，偏高 6%。未改集群默认 10% 时保持不变，示例把扩容容差降至 5%，才会建议从 3 增至 4。配置多个指标时通常取各自建议的较大值。若部分指标不可用而其他指标建议缩容，控制器可能跳过本轮缩容，避免在信息不足时过快减少容量。'],
    ],
    example: {
      label: 'autoscaling/v2 · 假设 lab 中已存在 reports Deployment 与自定义指标',
      lang: 'yaml',
      code: `apiVersion: autoscaling/v2
kind: HorizontalPodAutoscaler
metadata:
  name: reports
  namespace: lab
spec:
  scaleTargetRef:
    apiVersion: apps/v1
    kind: Deployment
    name: reports
  minReplicas: 2
  maxReplicas: 8
  behavior:
    scaleUp:
      tolerance: "0.05"
    scaleDown:
      stabilizationWindowSeconds: 300
  metrics:
    - type: Pods
      pods:
        metric:
          name: report_requests_per_second
        target:
          type: AverageValue
          averageValue: "50"`,
      result: '示例得到的 5 在允许范围内。缩容时取近 300 秒内的最高建议值，避免短暂低谷导致副本频繁增减。假设流量仍为每秒 210 次且分布均匀，五个就绪副本各承担约 42 次。若 kubectl -n lab describe hpa reports 显示指标未知，依次核对抓取目标、适配器映射和聚合 API。',
    },
    pitfall: 'Metrics Server 默认只提供资源指标。这个 HPA 不会自行创建名为 report_requests_per_second 的指标。还要让适配器按 Pod 返回正确单位的速率，不能把全服务总量复制给每个 Pod。',
    trace: [
      ['抓取结果', '60 / 70 / 80 次每秒', '适配器为三个 Pod 分别返回短窗口速率。'],
      ['当前均值', '210 ÷ 3 = 70', '三个副本都已就绪且样本齐全。'],
      ['目标比值', '70 ÷ 50 = 1.4', '当前单副本平均负载比目标高四成。'],
      ['副本建议', '向上取整 4.2 → 5', '假设本轮无其他缩放限制，结果位于 2 到 8 之间。'],
      ['工作负载', '期望 3 → 5', 'HPA 更新 scale，工作负载控制器补两个 Pod。'],
      ['重新采样', '210 ÷ 5 ≈ 42', '新副本就绪并分流后，再根据新窗口评估。'],
    ],
    quizzes: [
      ['4 个副本平均每秒 65 次，目标 50，忽略容差和步长限制时建议多少？', ['5 个', '4 个', '6 个'], 2, '4×65÷50 等于 5.2，公式要求向上取整。'],
      ['Prometheus 已有曲线，HPA 却读不到相应 Pods 指标，优先核对什么？', ['把 Service 改成 NodePort', '适配器的资源映射、指标名与聚合 API', '把容器镜像改为更小的版本'], 1, 'HPA 通过 Kubernetes 指标 API 查询，需要适配器明确把序列关联到对应 Pod。'],
    ],
    refs: [
      ['HPA 算法与稳定窗口', 'https://kubernetes.io/docs/concepts/workloads/autoscaling/horizontal-pod-autoscale/'],
      ['Prometheus Adapter 自定义指标', 'https://github.com/kubernetes-sigs/prometheus-adapter'],
      ['Prometheus Operator 的抓取目标', 'https://prometheus-operator.dev/docs/developer/getting-started/'],
    ],
  },
  {
    id: 'k10.3',
    title: '让容器日志在 Pod 离开后可查',
    page: 358,
    lead: '应用说已经写了日志，kubectl logs 却是空的。先找出它到底写到了标准输出、容器文件，还是远端日志系统。',
    sections: [
      ['区分节点可读与长期保存', '应用写到 stdout、stderr 后，容器运行时按约定在节点记录输出，kubelet 通过日志接口提供读取并管理轮转。`kubectl logs` 通常只能读取当前日志文件里的内容，`--previous` 针对同一 Pod 内上一个仍有记录的容器实例。Pod 被清理或节点丢失后，这条读取路径可能随之消失。1.38 的 Pod 日志 API 按输出流单独读取仍属 Alpha，需要启用 `PodLogsQuerySplitStreams`。本例按默认合并输出验证。'],
      ['优先考虑统一的节点采集', '常见做法是用 DaemonSet 让每个相关节点运行采集代理，读取容器日志，补上命名空间、Pod UID、容器名和时间等信息，发送到独立后端。应用统一输出结构化记录，可以减轻解析负担。同一实例的多行异常若没有关联信息，集中查询时可能被其他副本的消息穿插。'],
      ['旧程序只写文件时的选择', '把日志目录挂到共享卷，辅助容器可跟踪文件并把内容转到自己的标准输出，此时要查辅助容器的日志。另一种方式是在 Pod 内运行带解析和上传能力的专用代理，直接发送到日志后端。后者能适配专用格式，却增加每个副本的资源消耗。应用自己直接上报时，还要考虑后端故障会不会阻塞业务。'],
      ['设计轮转、积压和查询', '估算每秒写入量乘以可接受的采集中断时长，给磁盘和队列留足空间。代理要保存读取位置，跟踪轮转后的文件，并决定重试是否可能产生重复。高频调试信息需要限量，日志里避免出现密钥和用户敏感数据。验收时可以追踪一条无敏感信息的事件编号，核对它是否已到独立后端。'],
    ],
    example: {
      label: '一次性 Pod · 将两条事件分别写到标准输出和标准错误',
      lang: 'yaml',
      code: `apiVersion: v1
kind: Pod
metadata:
  name: log-sample
spec:
  restartPolicy: Never
  containers:
    - name: writer
      image: busybox:1.37
      command: ["sh", "-c"]
      args:
        - |
          echo '{"event":"started","job":"r17"}'
          echo '{"event":"retry","job":"r17"}' >&2`,
      result: '在实验命名空间运行后，用 kubectl logs log-sample -c writer --timestamps 可看到两条记录。写入标准错误本身不表示执行失败。若已部署集中采集，检查后端能否按 job=r17 和 Pod UID 找到同一组记录。',
    },
    pitfall: 'kubelet 的 containerLogMaxSize 和 containerLogMaxFiles 控制本地日志轮转。轮转可以限制本地占用，无法保证远端已经收到每条记录。代理停机时，如果待采文件先被轮转清除，就会产生缺口。共享卷使用 emptyDir 时也要考虑 Pod 删除后的文件寿命。',
    trace: [
      ['应用进程', '事件 r17 · started', '把结构化的一行消息写到标准输出。'],
      ['容器运行时', '追加时间和输出流标识', '将消息写到节点侧容器日志，kubelet 可按容器读取。'],
      ['节点代理', '补齐 UID 和容器名', '读取新增内容并记录采集位置，使同名 Pod 可区分。'],
      ['日志后端', '已接收 r17 两条记录', '启动和重试事件都已传送并进入独立存储。'],
      ['Pod 生命周期', '原 Pod 已清理', '节点日志不再可靠，用户改按历史 UID 与事件编号查询。'],
      ['历史查询', '命中 started、retry', '只要仍在后端保留期内，原容器离开不影响这次查询。'],
    ],
    quizzes: [
      ['旧应用把日志写到共享卷，辅助容器负责转到自身 stdout。用 kubectl logs 应看谁？', ['负责转发的辅助容器', '只看主容器', '只看调度器'], 0, '日志接口读取指定容器的标准流。文件内容是在辅助容器里变成标准输出的。'],
      ['每秒写入 2MiB，采集暂停 5 分钟，暂不考虑压缩和其他开销，至少积压多少？', ['10MiB', '600MiB', '120MiB'], 1, '5 分钟是 300 秒，按 2MiB/s 计算得到 600MiB，实际还要为元数据和突发量留余地。'],
    ],
    refs: [
      ['Kubernetes 日志架构与轮转', 'https://kubernetes.io/docs/concepts/cluster-administration/logging/'],
    ],
  },
] satisfies Lesson[]
