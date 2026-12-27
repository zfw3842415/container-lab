import type { Lesson } from '../../model'

export default [
  {
    id: 'kx',
    title: '从发布故障看应用 API 的价值',
    page: 382,
    lead: '三个新副本全部可用，用户却打不开报表。试着用一组 API 对象解释这次发布，也检验一个应用平台究竟替开发者解决了什么。',
    sections: [
      ['把结语的观点变成可验证的问题', '原书把 Kubernetes 的吸引力与平台开发者联系起来。云服务通过 API 暴露计算、网络和存储能力，Kubernetes 又提供表达工作负载、依赖与运行状态的一组接口。要理解这种设计的价值，更换应用版本时，能否保留服务入口、替换实例，并让开发者查明失败发生在哪一步？'],
      ['读出多个控制循环之间的关系', '平台根据应用声明生成 Deployment 与 Service。前者通过 ReplicaSet 管理副本，调度器给 Pod 选节点，kubelet 通过运行时启动容器。另一个控制器根据 Service 选择器和 Pod 状态维护 `discovery.k8s.io/v1` 的 EndpointSlice。这些环节独立推进，一个对象已经达到目标，其他对象仍可能处于过渡状态，甚至根本没有选中同一组实例。'],
      ['借一条错误的标签定位故障', '假设新旧版本共用 `app=reports`，Pod 模板另有 `release` 标签。Deployment 的稳定选择器只要求 app，但 Service 被误设为还要求 release=v1。滚动升级期间每离开一个旧副本，就少一个可用服务端点。等三个 v2 副本全部就绪后，工作负载本身健康，入口却找不到任何后端。'],
      ['让排障结果改进平台接口', '先确认产品意图是单入口滚动发布，还是新旧版本分流。前者应使用受控且稳定的应用身份选择成员，后者需要显式的版本流量策略。把这一选择变成可验证的平台参数，再对照可用副本、就绪端点与实际请求进行验收。下一次设计 CRD 或 Operator 时，同样要问谁维护字段、何时报告成功、失败后如何恢复。'],
    ],
    example: {
      label: '结课推演 · 同一命名空间中没有其他 app=reports 的工作负载',
      lang: 'text',
      code: `Deployment 选择器    app=reports
Service 选择器       app=reports, release=v1
入口保持不变         reports:80 → 8080

采样       Ready v1    Ready v2    Service 就绪端点
发布前         3           0               3
发布中         1           2               1
发布后         0           3               0
修正后         0           3               ?`,
      result: '若目的为单入口滚动更新，已确认标签范围无误，把 Service 选择条件修正为稳定的 app=reports 后，等待端点同步，答案应为 3。用 kubectl get endpointslices -l kubernetes.io/service-name=reports -o yaml 查看同命名空间所有切片的就绪条件。最后还要验证 reports:80 的实际响应和版本，不能只拿副本数作为验收依据。',
    },
    pitfall: '选择器中保留版本号有时是有意的蓝绿发布策略。先核对流量意图和标签范围，再决定修正哪一个对象。示例只做纸面诊断，不建议机械地移除真实服务的选择条件。',
    trace: [
      ['发布前', 'v1 就绪 3 · 端点 3', '工作负载和 Service 都能选中旧版实例。'],
      ['版本更新', 'v1 就绪 1 · v2 就绪 2', 'Deployment 看到三个可用副本，Service 只选中一个旧版。'],
      ['更新完成', 'v2 就绪 3 · 端点 0', '最后一个旧版退出，入口不再有符合额外条件的后端。'],
      ['交叉核对', '多出 release=v1', '对照服务选择器与新版 Pod 标签，确认单入口发布的意图。'],
      ['修正声明', '就绪端点 0 → 3', '在这个隔离案例中恢复稳定选择条件，等待端点与转发状态同步。'],
      ['端到端验收', 'reports:80 返回 v2', '同时确认应用响应和版本，将此条件加入平台发布检查。'],
    ],
    quizzes: [
      ['发布后 v2 副本均已就绪，为什么 Service 仍可能没有可用端点？', ['每次发布都必须重建 Service', 'Pod IP 没有固定就无法被选中', 'Service 选择器还要求旧版标签'], 2, 'Deployment 与 Service 有各自的选择规则，副本健康不能证明服务成员关系正确。'],
      ['要把这次经验留在应用平台中，最有价值的改进是什么？', ['固定每个新副本的节点名', '明确流量策略，并联合验证端点与业务响应', '每次发布后重启所有节点'], 1, '把真实意图和验收条件写进接口及控制逻辑，后续发布才能反复验证同一保证。'],
    ],
    refs: [
      ['Kubernetes API 与版本机制', 'https://kubernetes.io/docs/concepts/overview/kubernetes-api/'],
      ['Deployment 的滚动更新和选择器', 'https://kubernetes.io/docs/concepts/workloads/controllers/deployment/'],
      ['EndpointSlice 的地址与条件', 'https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/'],
      ['Service 调试与端点核对', 'https://kubernetes.io/docs/tasks/debug/debug-application/debug-service/'],
    ],
  },
] satisfies Lesson[]
