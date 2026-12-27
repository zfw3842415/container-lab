import type { Lesson } from '../../model'

export default [
  {
    id: 'k6.1',
    title: '从 PVC 申请追到容器挂载点',
    page: 217,
    lead: '报表服务需要 8 GiB 空间。集群里有一块 12 GiB 的盘，剩下 4 GiB 还能分给谁？',
    sections: [
      ['把需求、资源和使用者分开', '开发者在命名空间里提交持久卷申领（PVC），写明容量下限、访问模式与存储类。集群级的持久卷（PV）记录可供使用的容量、后端卷标识和回收策略。Pod 在 `volumes` 中按名字引用同一命名空间的 PVC，各容器再用 `volumeMounts` 决定把它挂到哪里。容器镜像无需知道云盘编号或存储服务器的地址。'],
      ['一次绑定占用整个卷', '假设只有一个可用 PV 满足存储类、卷模式、访问模式等条件，容量为 12Gi。它能满足 8Gi 申请。绑定控制器让 PVC 的 `spec.volumeName` 指向 PV，PV 的 `spec.claimRef` 指回这份申领。绑定是一对一的，另一份 4Gi 申请不能捡走差额。若后端能切分空间，需要先划出独立的卷。'],
      ['缺盘时谁来创建', '静态供给要事先登记 PV。动态供给时，StorageClass 指定供给器和参数，供给器按需在后端建卷，再创建相应 PV。若要求等待首个消费者，选址还要等 Pod 参与。省略 `storageClassName` 可能采用默认类，显式写空字符串则只匹配无类卷。'],
      ['绑定以后还要经过节点', '以需要挂接的文件系统云盘为例，Pod 选定节点后，存储系统先把设备交给该节点，再由节点侧准备文件系统和目标挂载点，最后容器才看到目录。Pod 重建时保留同一申领即可重新使用这份数据。删除申领涉及另一条流程，`Retain` 要求人工处理遗留卷，`Delete` 可能连后端数据一起删除。对采用删除保护的 CSI 卷，供给器确认后端删除后才移除 PV 的 finalizer。遇到长时间 Terminating，应先检查驱动事件和后端状态。'],
    ],
    example: {
      label: '静态供给练习 · 预设有一个无类 12Gi 文件系统卷',
      lang: 'yaml',
      code: `apiVersion: v1
kind: PersistentVolumeClaim
metadata:
  name: reports
spec:
  storageClassName: ""
  volumeMode: Filesystem
  accessModes: [ReadWriteOnce]
  resources:
    requests:
      storage: 8Gi`,
      result: '假设该卷空闲且支持所需访问模式，绑定后用 kubectl get pvc reports 查看，STATUS 为 Bound，CAPACITY 为 12Gi。没有合适的无类卷时，申领会保持 Pending。',
    },
    pitfall: 'ReadWriteOnce 限制单节点读写，同节点的多个 Pod 仍可能共享卷。需要强制单 Pod 使用时，选用支持 ReadWriteOncePod 的 CSI 驱动和对应辅助容器版本。这一模式从 1.29 起稳定，只适用于 CSI 卷。若已 Bound 却启动失败，查 Pod 事件中的 FailedAttachVolume 和 FailedMount。',
    trace: [
      ['申领 reports', 'Pending · 8Gi', '申请无存储类的文件系统卷，要求单节点读写。'],
      ['持久卷 pv-a', 'Available · 12Gi', '容量足够且模式匹配，进入候选集合。'],
      ['绑定控制器', 'reports ↔ pv-a', '写入双向引用，整个 pv-a 都归这份申领。'],
      ['存储驱动', 'pv-a → node-b', '调度完成后，驱动把本例的块设备挂接到 node-b。'],
      ['节点 kubelet', '目标目录已就绪', '协调驱动完成文件系统挂载，并把挂载信息交给运行时。'],
      ['报表容器', '/reports 可读写', '容器按挂载配置看到同一文件系统。申请容量没有把它再切开。'],
    ],
    quizzes: [
      ['唯一一个 12Gi 的 PV 绑定给 8Gi 的 PVC。另一份 4Gi 申请会怎样？', ['自动得到剩余 4Gi', '等待另一个匹配的卷', '自动与前一份 PVC 合并'], 1, 'PV 与 PVC 独占绑定。容量是匹配下限，差额不会再登记成一个 PV。'],
      ['PVC 已 Bound，Pod 事件显示 FailedMount。下一步查什么？', ['在应用中增加副本数', '改大 PVC 的请求容量', '核对节点驱动、挂载参数和错误事件'], 2, '控制面已经选好卷，症状发生在把卷交给工作负载的环节。先用事件区分设备、文件系统与权限问题。'],
    ],
    refs: [
      ['Kubernetes 持久卷与访问模式', 'https://kubernetes.io/docs/concepts/storage/persistent-volumes/'],
      ['StorageClass 与供给策略', 'https://kubernetes.io/docs/concepts/storage/storage-classes/'],
    ],
  },
  {
    id: 'k6.2',
    title: '让本地 PV 和 Pod 一起选节点',
    page: 226,
    lead: '两台机器上都有 /disk/index，路径相同，数据却各有一份。怎样保证索引服务回到存着自己数据的那台机器？',
    sections: [
      ['把磁盘位置告诉调度器', '本地 SSD 能缩短读写路径，代价是数据留在具体机器上。直接在 Pod 里写 `hostPath` 只指定一条节点路径，另一台机器的同名目录可能完全不同。内置 `local` 卷通过 PV 登记路径，还必须用 PV 的 `nodeAffinity` 声明哪些节点能访问它。应用仍然只引用 PVC。'],
      ['先绑定可能让问题无解', '设 A、B 各有一块满足容量的空闲盘，A 只剩 1 核，B 还剩 4 核。若刚创建 PVC 就绑 A 的盘，后来出现的 Pod 需要 2 核，放 A 缺 CPU，放 B 又读不到盘。集群总资源很充足，符合全部硬条件的节点数却是零。'],
      ['推迟决定，保留更多组合', '给存储类设置 `WaitForFirstConsumer`，使未绑定的申领等使用它的 Pod 出现。调度器对每个候选节点同时检查资源要求、标签约束和可匹配的卷，在选定 B 的方案中推进绑定。以后同一 PVC 已经指向 B，调度器就必须尊重这份既有约束。'],
      ['为故障准备另一份数据', '当前的内置 `local` 卷仍只支持静态供给。示例中的 `kubernetes.io/no-provisioner` 说明没有自动创建磁盘的供给器，可由本地卷管理程序发现预先准备的磁盘并登记 PV。登记过程不会生成跨节点副本。若 B 长期离线，替代 Pod 即使能在 A 申请足够 CPU，也不能直接接手数据。可重建的索引可以由源数据重算，唯一的原始记录则需要独立备份与恢复演练。'],
    ],
    example: {
      label: '延迟绑定的存储类和一块预置本地盘',
      lang: 'yaml',
      code: `apiVersion: storage.k8s.io/v1
kind: StorageClass
metadata:
  name: index-local
provisioner: kubernetes.io/no-provisioner
volumeBindingMode: WaitForFirstConsumer
---
apiVersion: v1
kind: PersistentVolume
metadata:
  name: index-b
spec:
  storageClassName: index-local
  capacity: {storage: 30Gi}
  accessModes: [ReadWriteOnce]
  persistentVolumeReclaimPolicy: Retain
  local:
    path: /disk/index
  nodeAffinity:
    required:
      nodeSelectorTerms:
        - matchExpressions:
            - key: kubernetes.io/hostname
              operator: In
              values: [node-b]`,
      result: '假设 node-b 具有对应主机标签且管理员已准备独立磁盘。申请 index-local 的 20Gi 申领可以先等待，出现满足约束的消费者后才绑定。示例只登记资源，不会在节点上创建目录或磁盘。',
    },
    pitfall: '在这个场景里直接填 Pod 的 nodeName 会绕开调度器，可能使 PVC 一直等待。需要限定节点时使用 nodeSelector 或节点亲和性。已有绑定不会因为修改偏好而自动迁移。',
    trace: [
      ['本地磁盘', 'A、B 各 30Gi', '两份 PV 分别声明各自主机位置。'],
      ['索引申领', '20Gi · Pending', '存储类要求等消费者，此时保留两个选择。'],
      ['索引 Pod', '请求 2 CPU', 'Pod 引用该 PVC，调度器开始联合检查。'],
      ['节点过滤', 'A 余 1 · B 余 4', 'A 的盘虽足够大，CPU 却无法满足要求。'],
      ['卷绑定', '申领 → index-b', '在 B 上选中可用本地卷并完成绑定。'],
      ['工作负载', 'node-b · Running', '节点使用预置磁盘。后续重建仍受这份卷的节点亲和性约束。'],
    ],
    quizzes: [
      ['延迟绑定的主要收益是什么？', ['根据消费者约束选合适的卷', '在每台机器同步一份文件', '按需扩大磁盘容量'], 0, '等待使用者出现，才能把 CPU、标签与磁盘位置放进同一次调度决策。'],
      ['已绑定到 B 的本地盘随 B 离线。A 有同名空目录，怎样判断？', ['路径相同就能接管', '重启调度器会同步数据', '需要恢复 B 或从其他副本恢复数据'], 2, 'PV 的位置约束保护了数据身份。删掉约束不能把磁盘上的字节复制到 A。'],
    ],
    refs: [
      ['Kubernetes 本地卷', 'https://kubernetes.io/docs/concepts/storage/volumes/#local'],
      ['存储类的卷绑定模式', 'https://kubernetes.io/docs/concepts/storage/storage-classes/#volume-binding-mode'],
    ],
  },
  {
    id: 'k6.3',
    title: '从 FlexVolume 到 CSI 服务',
    page: 233,
    lead: '新存储厂商怎样接入集群？沿着一块云盘的生命周期，区分 Kubernetes 组件、通用辅助容器和厂商驱动各自的工作。',
    sections: [
      ['历史上的可执行插件', '把每个供应商的实现编进 Kubernetes，会让存储更新依赖集群发版。书中介绍的 FlexVolume 把动作交给约定路径下的可执行程序，调用方传入操作和参数，读取结构化结果。它允许独立开发，却仍要解决各节点文件分发、宿主机依赖、升级一致性等问题。FlexVolume 自 1.23 起弃用，新驱动使用容器存储接口 CSI。旧的内置卷若有 CSI 迁移支持，仍需装好对应驱动。自定义 FlexVolume 可执行文件没有这样的自动转换。'],
      ['把接口按职责分成三组', 'CSI 用 gRPC 定义服务。Identity 报告驱动名称、能力和健康状况。Controller 管理后端卷，可能包含创建、删除、挂接与快照。Node 在实际使用卷的节点上工作，负责准备设备和发布到目标路径。具体流程取决于驱动声明的能力，某些网络文件系统没有单独的挂接阶段。'],
      ['谁把 API 事件翻译成请求', '供给器 `external-provisioner` 观察申领，调用驱动的 `CreateVolume` 并把返回的卷标识写进 PV。对要求挂接的驱动，Pod 确定节点后，控制面创建 `VolumeAttachment`。`external-attacher` 观察这个对象，调用 `ControllerPublishVolume`，把挂接结果写回状态。辅助容器懂 Kubernetes，驱动懂存储系统。'],
      ['同一个 Publish，两个操作地点', '控制器端发布使后端卷能被指定节点访问。随后 kubelet 通过节点套接字调用 Node 服务，在需要时先做节点级准备，再用 `NodePublishVolume` 交给某个 Pod 的目标路径。两者可能相隔很久。看见挂接成功只能证明第一步完成，仍需确认目标路径和容器挂载。'],
    ],
    example: {
      label: '只读检查 · 已知本例 PV 名为 pv-r7',
      lang: 'bash',
      code: `kubectl get pv pv-r7 -o jsonpath='{.spec.csi.driver}{"\\n"}{.spec.csi.volumeHandle}{"\\n"}'
kubectl get csidriver -o custom-columns=NAME:.metadata.name,ATTACH:.spec.attachRequired
kubectl get csinode node-b -o yaml
kubectl get volumeattachments.storage.k8s.io
kubectl describe pod report-0`,
      result: '在具有相应读取权限的实验集群里，用返回的驱动名和卷标识关联后端记录。在 node-b 的 CSINode 中按驱动名核对节点 ID。若该驱动要求挂接，再按 PV 名和节点核对 ATTACHED，再查 Pod 事件。示例名称需替换为实际对象名。',
    },
    pitfall: '不要仅凭没有 VolumeAttachment 判定异常。先看 CSIDriver 的 attachRequired 和驱动说明。静态卷也可能完全没有本次创建卷的调用记录。',
    trace: [
      ['存储供给器', '请求 reports · 8Gi', '发现匹配驱动的申领，调用 Controller 的创建接口。'],
      ['存储后端', '卷标识 vol-7', '返回后端唯一标识，供给器登记为 pv-r7。'],
      ['挂接控制器', 'pv-r7 → node-b', 'Pod 被分配到 B，控制面生成挂接对象。'],
      ['挂接辅助容器', 'attached = true', '驱动确认目标节点可访问卷，辅助容器更新状态。'],
      ['节点驱动', '目标路径已发布', 'kubelet 调用节点服务，为 report-0 准备挂载点。'],
    ],
    quizzes: [
      ['哪一方通常观察 VolumeAttachment 并发起控制器端挂接？', ['external-provisioner', 'external-attacher', 'node-driver-registrar'], 1, '供给器管卷的创建与删除，注册器协助 kubelet 发现本地驱动，挂接辅助容器负责挂接对象。'],
      ['同节点第二个 Pod 使用已挂接且允许共享的卷，仍需为它准备什么？', ['新建一份同名 PVC', '再次创建后端盘', '该 Pod 对应的发布目标路径'], 2, '节点可以共用已准备的设备，但每个目标都需要正确的发布状态。'],
    ],
    refs: [
      ['卷插件与 FlexVolume 弃用说明', 'https://kubernetes.io/docs/concepts/storage/volumes/#flexvolume'],
      ['CSINode 的驱动与节点 ID', 'https://kubernetes.io/docs/reference/kubernetes-api/storage/csi-node-v1/'],
      ['CSI 供给器', 'https://kubernetes-csi.github.io/docs/external-provisioner.html'],
      ['CSI 挂接辅助容器', 'https://kubernetes-csi.github.io/docs/external-attacher.html'],
    ],
  },
  {
    id: 'k6.4',
    title: '为 CSI 驱动设计可重试的操作',
    page: 242,
    lead: '云盘已经创建，响应却在途中丢失。供给器再发同一条请求，会得到原来的卷，还是多付一块盘的钱？',
    sections: [
      ['从驱动名称追到节点身份', '沿用书中云块存储的情境，把真实云接口换成内存模型。StorageClass 的供给器名称应与 Identity 服务返回的驱动名一致。控制器按后端卷 ID 管理设备，节点端通过 `NodeGetInfo` 提供存储系统认识的节点 ID。云平台的实例编号可能不同于 Kubernetes 节点名，混用两者会让挂接对象看似合理，实际请求却找错主机。'],
      ['让创建操作可以重复', '供给器可能因超时重试。驱动先用请求名查找卷，若同名卷满足容量范围、能力、参数和拓扑要求，返回已有卷 ID。若同名但要求不兼容，返回 `ALREADY_EXISTS`。查找与创建之间还有并发竞争，真实实现要借助后端唯一约束或原子操作，进程重启后仍要识别已经完成的请求。'],
      ['分清节点级和目标级状态', '声明支持分阶段挂载的驱动先通过 `NodeStageVolume` 把设备准备在节点级目录，随后给每个使用者执行 `NodePublishVolume`。卸载时先逐个解除目标，最后一个使用者离开才能撤销节点级准备。重试发布时应核对现有挂载源、只读标志和目标，避免误把另一块卷当作成功结果。'],
      ['从部署形态检查故障', '控制器端常和供给器、挂接器等辅助容器共享本地套接字。节点端通常通过 DaemonSet 覆盖可使用该存储的节点，由注册器告知 kubelet 套接字位置。若驱动容器内能看见挂载而宿主机看不见，检查挂载传播配置。书中的特定部署副本数只是一种实现，不能替代驱动自身的并发控制。'],
    ],
    example: {
      label: 'Go 练习 · 单线程内存模型，只检查最小容量',
      lang: 'go',
      code: `package main

import "fmt"

type volume struct {
    id string
    gib int
}

func main() {
    disks := map[string]volume{}
    create := func(name string, min int) string {
        if v, found := disks[name]; found {
            if v.gib < min { return "ALREADY_EXISTS" }
            return v.id
        }
        v := volume{fmt.Sprintf("vol-%d", len(disks)+1), min}
        disks[name] = v
        return v.id
    }
    for _, n := range []int{8, 8, 12} {
        fmt.Println(create("report-a", n), len(disks))
    }
}`,
      result: '保存为 main.go 后运行 go run main.go。前两行都输出 vol-1 1，第三行输出 ALREADY_EXISTS 1。将最后一个 12 改为 6，已有 8Gi 卷也满足只设下限的请求。',
    },
    pitfall: '这段代码只演示幂等判断，内存表重启就丢失。实际驱动还需校验参数、处理并发、保留后端身份、返回规范的 gRPC 状态码。扩容要核对 StorageClass 的 allowVolumeExpansion 并提高 PVC 的容量请求。若只想调整 IOPS，可在支持修改卷属性的 CSI 驱动上，给 PVC 引用新的 VolumeAttributesClass（storage.k8s.io/v1）。两者都不靠重复创建来完成。',
    trace: [
      ['供给器', 'report-a · 最少 8Gi', '以稳定的请求名调用创建接口。'],
      ['存储系统', 'vol-1 · 8Gi', '后端完成创建，保存名称与卷标识的对应关系。'],
      ['网络响应', '超时 · 结果未知', '调用方没有收到响应，不能据此判断后端失败。'],
      ['驱动重试', '命中 vol-1 · 8Gi', '同名且容量兼容，返回已有卷，后端数量保持为一。'],
      ['冲突请求', '同名 · 最少 12Gi', '已有容量无法满足新要求，驱动报告冲突。'],
    ],
    quizzes: [
      ['首次创建超时，同名同参数请求再次到达，应如何处理？', ['查后端并复用兼容卷', '总是生成新的卷名', '先删除同名卷再创建'], 0, '超时只说明调用者没有确认结果。稳定的名称和后端记录让重试能找回第一次创建的卷。'],
      ['两个目标共用一个已暂存的卷，只有第一个目标退出。应先做什么？', ['撤销整个节点的暂存', '只取消第一个目标的发布', '删除后端卷并重建'], 1, '另一个目标仍在使用节点级资源，必须先按目标解除，最后才撤销暂存。'],
    ],
    refs: [
      ['CSI 规范与错误语义', 'https://github.com/container-storage-interface/spec/blob/master/spec.md'],
      ['VolumeAttributesClass 可修改属性', 'https://kubernetes.io/docs/concepts/storage/volume-attributes-classes/'],
      ['CSI 控制器和节点部署', 'https://kubernetes-csi.github.io/docs/deploying.html'],
    ],
  },
] satisfies Lesson[]
