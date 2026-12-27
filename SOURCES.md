# 书目、版本和实验边界

[课程首页](https://zfw3842415.github.io/container-lab/)　·　[课程索引](COURSE.md)　·　[版本说明](https://zfw3842415.github.io/container-lab/#/versions/docker)　·　[项目作者 George](https://github.com/zfw3842415)

## 两本书怎样对应课程

课程沿用两本书的知识顺序，重新编写讲解、实验、代码和问题。每一课都附了可以进一步查证的项目文档。公开仓库、在线版和通用离线版不分发原书或扫描页。书籍作品及书名等权利归相应权利人。

| 对照书目 | 课程范围 | 本机阅读器采用的页码 |
| --- | --- | --- |
| 《自己动手写 Docker》，陈显鹭、王炳燊、秦妤嘉 著 | 第 1 至第 7 章，32 节，另列 83 个细目与章末回顾 | 全书 PDF 213 页。印刷第 1 至 195 页对应 PDF 第 17 至 211 页 |
| 《深入剖析 Kubernetes》，张磊 著 | 第 1 至第 12 章及结语，57 节 | 全书 PDF 394 页。印刷第 1 至 383 页对应 PDF 第 11 至 393 页 |

阅读器检查所选文件的页数，按这两个版本的固定偏移跳页。其他排版的同页数文件也可能有偏差。目录和搜索使用印刷页号，封面和前言可用 PDF 页码导航。原书中的旧 API 和历史实现会作为背景出现。Compose 专题独立成篇，依据下列文档编写，不占用两本书的页号。

## 版本与资料

本次校订的核对日期为 2026 年 12 月 27 日。这是一次固定的版本快照，实际环境可以在[版本说明](https://zfw3842415.github.io/container-lab/#/versions/compose)中按命令核对。

### Docker Engine 29.10.2

- 版本基线见 [Engine 29 发布记录](https://docs.docker.com/engine/release-notes/29/#29102) 与 [Engine API 版本表](https://docs.docker.com/reference/api/engine/)。关于存储后端，参阅 [containerd 镜像存储](https://docs.docker.com/engine/storage/containerd/)。
- 进程隔离、挂载及资源控制参考 [Linux namespaces](https://man7.org/linux/man-pages/man7/namespaces.7.html)、[cgroup v2](https://docs.kernel.org/admin-guide/cgroup-v2.html)、[OverlayFS](https://docs.kernel.org/filesystems/overlayfs.html) 和 [OCI Runtime Specification](https://github.com/opencontainers/runtime-spec)。
- 镜像构建参考 [Dockerfile 指令](https://docs.docker.com/reference/dockerfile/)、[缓存失效规则](https://docs.docker.com/build/cache/invalidation/) 和 [多阶段构建](https://docs.docker.com/build/building/multi-stage/)。卷与网络参考 [Docker 存储](https://docs.docker.com/engine/storage/) 和 [Docker 网络](https://docs.docker.com/engine/network/)。

### Docker Compose 5.8.1

- 版本以 [Docker Compose v5.8.1](https://github.com/docker/compose/releases/tag/v5.8.1) 为准。文件依据 [Compose Specification](https://docs.docker.com/reference/compose-file/) 编写，采用 `docker compose` 子命令。[顶层 version 字段](https://docs.docker.com/reference/compose-file/version-and-name/)不能用来选择插件版本。
- 应用启动、寻址和配置分别参考[依赖顺序](https://docs.docker.com/compose/how-tos/startup-order/)、[网络](https://docs.docker.com/compose/how-tos/networking/)、[插值](https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/)和[环境变量优先级](https://docs.docker.com/compose/how-tos/environment-variables/envvars-precedence/)。
- 开发与排障参考[多文件合并](https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/)、[Profiles](https://docs.docker.com/compose/how-tos/profiles/)、[Watch](https://docs.docker.com/compose/how-tos/file-watch/)和 [docker compose config](https://docs.docker.com/reference/cli/docker/compose/config/)。
- 工作台的 6 个初始配置和 6 个修复配置都使用该版 CLI 的 `config` 输出作了对照。比较项涉及项目名、主机与服务端口、服务环境、网络、卷、健康依赖和诊断服务是否启用。`config` 只能检查配置，启动结果还取决于镜像、宿主环境和服务本身。

### Kubernetes 1.38.0

- 版本依据为 [Kubernetes 发布页](https://kubernetes.io/releases/) 和 [1.38 发布说明](https://kubernetes.io/blog/2026/12/16/kubernetes-v1-38-release/)。跨版本环境参阅[版本偏差策略](https://kubernetes.io/docs/setup/release/version-skew-policy/)。
- 工作负载与数据路径参考[控制器](https://kubernetes.io/docs/concepts/architecture/controller/)、[Deployment](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)、[EndpointSlice](https://kubernetes.io/docs/concepts/services-networking/endpoint-slices/)、[持久卷](https://kubernetes.io/docs/concepts/storage/persistent-volumes/)和[网络策略](https://kubernetes.io/docs/concepts/services-networking/network-policies/)。
- 资源分配与扩缩容参考[调度器](https://kubernetes.io/docs/concepts/scheduling-eviction/kube-scheduler/)、[资源管理](https://kubernetes.io/docs/concepts/configuration/manage-resources-containers/)和 [HPA 的 API 定义](https://kubernetes.io/docs/reference/kubernetes-api/autoscaling/horizontal-pod-autoscaler-v2/)。
- 按 [v1.38.0 的 OpenAPI 定义](https://github.com/kubernetes/kubernetes/blob/v1.38.0/api/openapi-spec/swagger.json)检查了含完整标准对象的教学示例、工作台预设与计数器清单，共 44 个对象，含在不同任务中重复出现的 Deployment 与 Service。片段、外部 Gateway API 的 HTTPRoute、教学用 ReportService 和 KubeVela Application 不在这个数字中。后三者需要各自的资源定义和控制器。结构检查不涵盖集群准入、镜像可用性、插件安装和运行时行为。

## 浏览器模型怎样简化真实系统

| 部分 | 可观察的行为 | 适用边界 |
| --- | --- | --- |
| Docker 构建 | 改指令或源码、比较两次构建记录、区分容器写层和数据卷 | 对示例支持的指令建模。不会执行任意 RUN、下载镜像或模拟 BuildKit 的全部并行策略 |
| Compose 工作台 | 解析 YAML 与 .env，比较服务启动、健康状态、寻址和重建结果 | 仅支持工作台所列的字段、变量语法、服务和配置组。实验时刻为演示时间 |
| Kubernetes 工作台 | 观察部署、资源匹配、就绪检查、故障恢复与请求转发 | 使用精简的节点、事件顺序和调度规则。真实控制器可并发重试，数据面也有传播延迟 |
| 计数器 | 对照进程内变量与 Redis 共享计数，模拟就绪端点的增减 | 用固定分配顺序展示副本差异，真实 Service 不保证轮流选中后端。示例使用无持久化的临时 Redis |

[计数器源文件和运行说明](examples/counter/)与网站中可下载的 ZIP 来自同一目录。共享计数使用 [Redis INCR](https://redis.io/docs/latest/commands/incr/)。应用的探针语义参考 [Kubernetes 探针](https://kubernetes.io/docs/concepts/configuration/liveness-readiness-startup-probes/)。示例只用于隔离环境，运行前请阅读其中的数据保留和清理说明。

## 视觉设计与组件

- 首页箱体由代码绘制。投影、遮挡、金属表面、边角、箱门和标记都在 [src/dock](src/dock/) 内生成。切换视图时保留当前角度，弹簧阻尼用于中断后继续运动。系统或站内启用减弱动态效果后会减少过渡。
- 动效和阅读体验参考 [Apple Human Interface Guidelines](https://developer.apple.com/design/human-interface-guidelines/motion)、[Apple 的弹簧动画讲解](https://developer.apple.com/videos/play/wwdc2023/10158/)、[Material Design](https://m3.material.io/)、[Mechanical Watch](https://ciechanow.ski/mechanical-watch/) 与 [Well Kept Secrets](https://well-kept-secrets.vercel.app/)。课程绘图与实验代码独立实现。
- 组件使用 [shadcn/ui](https://ui.shadcn.com/)、[Sonner](https://github.com/emilkowalski/sonner)、[Embla Carousel](https://github.com/davidjerleke/embla-carousel)、[Motion](https://motion.dev/)、[Lucide](https://lucide.dev/) 和 [PDF.js](https://github.com/mozilla/pdf.js)。运行依赖和字体的许可说明见 [第三方声明](THIRD_PARTY_NOTICES.txt)。
