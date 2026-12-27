import type { Lesson } from '../../model'

export default [
  {
    id: 'c4.1',
    title: '结合 ps、日志与事件查启动失败',
    page: 0,
    lead: '网页容器显示 Running，依赖它的检查程序却迟迟没有开始。怎样判断故障在主进程、健康检查，还是服务间的连接？',
    sections: [
      ['先确认正在看哪一个项目', '进入项目目录，用与启动时相同的 -p、-f 和 profile 参数检查。先跑 `docker compose config -q`，排除模型错误，再用 `docker compose ps -a` 查看包含已停止实例的状态。列表中没有目标时查服务选择和启动输出。若容器已退出，看退出码。若进程仍在运行，则继续看 Health 字段。'],
      ['把一段时间内的信号排到一起', '用 `docker compose logs --timestamps --since 10m --tail 80 origin` 取得应用标准输出和标准错误。另一个终端运行 `docker compose events --json`，在复现前开始记录创建、启动、健康状态变化与退出事件。同名服务重建后容器 ID 会变，应按时间和具体实例对应日志。事件帮助还原顺序，应用日志用来解释原因。'],
      ['检查命令在容器内部运行', 'healthcheck 的 CMD 形式直接执行参数数组，CMD-SHELL 通过容器里的 shell 解释。镜像必须有探测工具。容器内的 127.0.0.1 指向它自己，探测时使用进程实际监听的容器端口。start_period 为慢启动保留宽限，之后连续失败达到 retries 会标记 unhealthy。一次成功可以把状态恢复为 healthy。'],
      ['判断谁在等待', '短写 depends_on 表达启动依赖。需要等服务可用时，长写条件 `service_healthy` 会在启动依赖方之前等待检查通过。有限任务可按 service_completed_successfully 等待成功退出。健康状态本身不会让普通单机 Compose 自动重启仍在运行的进程，启动后的依赖中断还要靠客户端重连等机制处理。'],
    ],
    example: {
      label: '故障练习 · 有意让健康检查访问错误的容器端口',
      lang: 'yaml',
      code: `services:
  origin:
    image: busybox:1.37
    command:
      - sh
      - -c
      - echo ok >/tmp/index.html && echo listening-8080 && exec httpd -f -p 8080 -h /tmp
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://127.0.0.1:8081/"]
      interval: 3s
      timeout: 2s
      retries: 2
  reader:
    image: busybox:1.37
    depends_on:
      origin: {condition: service_healthy}
    command: ["wget", "-qO-", "http://origin:8080/"]`,
      result: '在独立练习项目执行 docker compose up -d，等待检查结束，预期依赖失败。对照 ps -a 和 origin 日志，再执行 docker compose exec origin wget -qO- http://127.0.0.1:8080/，应得到 ok。只把 test 的 8081 改为 8080，重新 up -d 后 reader 应读到 ok 并正常退出。用 ps -a 查看它的退出码。',
    },
    pitfall: '应用日志可能没有健康检查的输出。先用 docker compose ps -q origin 找到运行中的容器 ID，再用 docker inspect --format "{{json .State.Health}}" 加上该 ID 查看探测记录。这里的 reader 只执行一次，退出 0 是成功信号。',
    trace: [
      ['进程启动', 'origin · running', '标准输出显示 listening-8080，主进程尚未退出。'],
      ['第一次探测', '8081 · 失败 1 次', '健康检查访问了无人监听的端口，尚未达到失败阈值。'],
      ['第二次探测', 'unhealthy · 失败 2 次', '检查连续失败，状态发生变化。主进程仍在 8080 上运行。'],
      ['依赖条件', 'reader 未启动', 'service_healthy 没有满足，不能用 reader 的空日志推断它执行失败。'],
      ['对照检查', '8080 返回 ok', '在同一个容器内改查实际端口，确认主进程可以响应。'],
      ['修正配置', 'healthy · reader 退出 0', '用 up 应用新的检查配置，依赖通过，读取任务完成。'],
    ],
    quizzes: [
      ['origin 正在运行且 unhealthy，应用日志没有异常。最有用的下一条证据是什么？', ['主机剩余镜像数量', '健康检查的实际命令和最近输出', 'Compose 文件有多少行'], 1, '探测程序可能不存在或访问了错误端口。应用自己的日志未必能记录尚未到达它的请求。'],
      ['普通 ps 没显示 reader，ps -a 显示退出 0，日志有 ok。怎样判断？', ['按此例任务已经成功', '所有退出都应设为自动重启', '必须给 reader 映射一个主机端口'], 0, 'reader 是一次性读取任务，预期完成后退出。正常退出和持续运行要按服务职责区分。'],
    ],
    refs: [
      ['ps 的状态与已退出实例', 'https://docs.docker.com/reference/cli/docker/compose/ps/'],
      ['日志时间与截取范围', 'https://docs.docker.com/reference/cli/docker/compose/logs/'],
      ['项目事件流', 'https://docs.docker.com/reference/cli/docker/compose/events/'],
      ['依赖条件与健康检查', 'https://docs.docker.com/reference/compose-file/workload-spec/'],
      ['HEALTHCHECK 的失败阈值和宽限期', 'https://docs.docker.com/reference/dockerfile/#healthcheck'],
    ],
  },
  {
    id: 'c4.2',
    title: '分清重启、更新与卷的生命周期',
    page: 0,
    lead: '把环境变量从 blue 改成 green 后，restart 仍然读到 blue。怎样让配置生效，同时保住容器积累的数据？',
    sections: [
      ['退出以后谁来重启', '服务级 restart 把进程退出后的策略交给 Docker Engine。默认 no 不自动重启，on-failure 只对非零退出生效，可限制重试次数。always 和 unless-stopped 都会尝试恢复退出的容器。两者在手动停止后的守护进程重启时有区别，always 会再次启动，unless-stopped 会尊重先前的停止意图。'],
      ['区分旧实例与新定义', '`docker compose restart` 重新启动已有容器，创建时写入的环境变量仍是原值。用 `docker compose up -d` 让 Compose 对照当前模型，发现服务配置或所用镜像发生变化时，可以替换容器并保留已挂载的卷。改了本地构建输入时还要重建镜像，例如 up -d --build。上游同名镜像更新也要核对实际拉取策略和镜像 ID。'],
      ['把四种数据分开记账', '容器可写层随该容器删除而消失。具名卷由卷名标识，普通 down 默认保留，可在项目名和卷名保持一致时重新接上。匿名卷默认也可能留在磁盘上，但下次 up 缺少稳定名字去自动复用。绑定挂载直接引用宿主路径，数据寿命由宿主文件系统决定。外部卷的生命周期由项目以外的管理者负责。'],
      ['先预测操作影响，再验证恢复', '`docker compose stop` 只停止容器，之后可用 start 恢复，旧容器身份和可写层都还在。普通 down 会移除项目服务容器及其管理的网络。附带 -v 还会移除项目声明管理的具名卷和附着的匿名卷，外部卷不由它移除。持久化只解决容器替换问题，重要数据仍需备份和恢复演练。'],
    ],
    example: {
      label: '在独立项目里对照临时文件与具名卷',
      lang: 'yaml',
      code: `services:
  recorder:
    image: busybox:1.37
    environment: {COLOR: blue}
    restart: "on-failure:3"
    volumes: ["records:/records"]
    command:
      - sh
      - -c
      - |
        echo "$$COLOR" >> /records/colors
        echo "$$COLOR" > /tmp/current
        exec sleep 3600
volumes:
  records: {}`,
      result: '首次 up -d 记录 blue。把清单改成 green 后执行 docker compose restart recorder，仍追加 blue。再执行 docker compose up -d，容器因配置变化被替换。用 docker compose exec recorder cat /records/colors 查看三行 blue、blue、green，新容器的 /tmp/current 只有 green。这里假设使用空白卷且没有额外重启。',
    },
    pitfall: '示例用两个美元符号让 Compose 保留一个给容器内的 shell 展开。项目名变化也可能让你挂到另一份具名卷。排查时先核对容器 ID、卷名和挂载点，避免为了尝试恢复而删除旧卷。实验中的移除卷操作只在浏览器内模拟。',
    trace: [
      ['首次创建', '容器 A · 环境 blue', '启动命令追加一条记录，项目具名卷共有一行。'],
      ['编辑清单', '目标改为 green', '文件内容变了，容器 A 的创建配置尚未改变。'],
      ['重启实例', '容器 A · 卷 2 行', '旧实例重新执行原命令，第二行仍是 blue。'],
      ['应用更新', '容器 B · 卷 3 行', 'up 发现环境值不同，重建实例，挂回相同具名卷并写入 green。'],
      ['普通 stop', 'B 停止 · 卷 3 行', '进程停止，容器可写层与卷都还在。'],
      ['普通 down', '容器 0 · 卷 3 行', '移除项目容器后可写层消失，具名卷仍保留已有记录。'],
    ],
    quizzes: [
      ['只修改环境变量，然后执行 restart，为什么仍然得到旧值？', ['restart 沿用已有容器的创建配置', '环境变量只能写入 Dockerfile', '具名卷禁止变更环境变量'], 0, '要对照新模型替换实例，应使用 up 应用变化。卷是否存在与环境变量的创建时机无关。'],
      ['普通 down 后，使用相同项目名和清单再次 up。哪份数据最适合跨容器复用？', ['旧容器的 /tmp 文件', '没有稳定名称的匿名卷', '项目声明的 records 具名卷'], 2, '普通 down 保留具名卷，下次按稳定名称复用。匿名卷即便仍在，也不会自动重新挂接。'],
    ],
    refs: [
      ['Engine 重启策略与手动停止', 'https://docs.docker.com/engine/containers/start-containers-automatically/'],
      ['restart 的配置边界', 'https://docs.docker.com/reference/cli/docker/compose/restart/'],
      ['up 如何替换已有实例', 'https://docs.docker.com/reference/cli/docker/compose/up/'],
      ['stop 与再次启动', 'https://docs.docker.com/reference/cli/docker/compose/stop/'],
      ['down 对容器、网络和卷的影响', 'https://docs.docker.com/reference/cli/docker/compose/down/'],
    ],
  },
  {
    id: 'c4.3',
    title: '锚点、extends 与 include',
    page: 0,
    lead: '两项服务共享环境变量，另一个小组又维护了一整套缓存组件。哪一种复用方式能把需要的内容带过来，又不会意外多出一个服务？',
    sections: [
      ['只复用几行映射', '以 x- 开头的扩展字段可以存放可复用的配置片段。YAML 用 & 定义锚点，用 * 引用，`<<` 把引用的映射合并到当前映射。当前显式写出的同名键优先。锚点的作用范围是同一个 YAML 文档，不能靠另一个 -f 文件引用前一个文档里的锚点。扩展字段本身不会启动服务。'],
      ['把合并放在真正需要的层级', 'YAML 映射合并只处理这一层的键。如果模板中有完整 environment，而使用者在服务层合并模板后又给出新的 environment，原来的整张环境表可能被替掉。想只重写一个变量，就像下面一样把锚点放在环境表上。列表不能用同样的 `<<` 语法逐项拼接，环境变量应采用键值映射。'],
      ['继承一个已有服务', '`extends` 按服务名引用同一文件或外部文件的服务配置，允许按 Compose 的规则覆盖或合并字段。示例中的 inspector 继承 base 的镜像与环境键。base 也写在当前 services 里，所以它本身仍是一个服务。若改从外部模板文件继承，只会复用目标定义。其依赖的具名卷、网络和其他服务需要在当前模型中补齐。'],
      ['接入一整个子项目', '用顶层 `include: [./cache/compose.yaml]` 可以装入另一个应用模型，其中的服务、卷、网络都会进入当前模型。子项目按自己的项目目录解析相对路径，例如 ./data 默认落在 cache/data。include 在当前 -f 文件合并之后处理，遇到同名资源不要指望自动合并。先协调命名，再通过 config 检查展开后的引用。'],
    ],
    example: {
      label: '环境字段使用 YAML 合并，检查服务继承 base 的其余配置',
      lang: 'yaml',
      code: `x-env: &common
  LANG: C
  LEVEL: info
services:
  base:
    image: busybox:1.37
    environment:
      <<: *common
      ROLE: main
    command: ["sleep", "600"]
  inspector:
    extends: {service: base}
    environment:
      ROLE: inspect
      LEVEL: debug
    command: ["printenv", "ROLE"]`,
      result: '运行 docker compose config，base 的 LEVEL 是 info，inspector 的 LEVEL 是 debug。两者都有 LANG=C 和相同镜像。inspector 的命令只保留 printenv ROLE。用 docker compose config --services 核对会列出 base 和 inspector，没有名为 x-env 的服务。',
    },
    pitfall: '同文件的 base 是实际服务。若只是为了保存参数而不希望产生容器，优先使用 x- 扩展配合锚点。extends 不能循环引用。include 会引入完整配置，接入外部文件前要核对构建来源、宿主路径和权限。',
    trace: [
      ['解析锚点', 'common · 2 个键', '记录 LANG 和 LEVEL 这份映射，暂时没有创建任何服务。'],
      ['展开 base', '环境键 2 → 3', '把公共映射合入 environment，再增加 ROLE=main。'],
      ['继承服务', 'inspector ← base', 'extends 找到同文件的 base，带入镜像和环境映射等字段。'],
      ['覆盖字段', 'LEVEL=debug', '检查服务改写 LEVEL 和 ROLE，未提到的 LANG 仍为 C。'],
      ['替换命令', 'printenv ROLE', '新命令取代 sleep，不会把两组参数串起来。'],
      ['查看模型', '2 个服务 · 1 种镜像', '同文件 base 仍存在，x-env 只作为复用片段。'],
    ],
    quizzes: [
      ['只想在一份 YAML 里复用环境变量，不希望为模板启动实例，怎样做？', ['把模板写成默认启用的服务', '使用 x- 扩展和映射锚点', '用 include 引入整套依赖'], 1, '扩展字段不会成为服务。把映射合并放在 environment 内，可以逐键覆盖。'],
      ['外部服务模板引用了名为 cache 的卷，只通过 extends 复用服务。还要检查什么？', ['当前模型是否声明所需卷', '是否已经给卷配置主机端口', '两个文件的锚点名字是否相同'], 0, 'extends 复用目标服务配置，引用资源仍要单独满足。include 才会整体引入子项目的资源。'],
    ],
    refs: [
      ['YAML 片段与映射合并', 'https://docs.docker.com/reference/compose-file/fragments/'],
      ['x- 扩展字段', 'https://docs.docker.com/reference/compose-file/extension/'],
      ['extends 的继承与引用范围', 'https://docs.docker.com/reference/compose-file/workload-spec/#extends'],
      ['include 与子项目目录', 'https://docs.docker.com/reference/compose-file/include/'],
    ],
  },
  {
    id: 'c4.4',
    title: 'Compose 到 Kubernetes',
    page: 0,
    lead: '一份能启动两个网页副本的 Compose 清单，到了集群里怎样获得稳定入口、正确的就绪判断和可验证的更新过程？',
    sections: [
      ['先写迁移验收条件', 'Compose 可以用于单机部署。若服务需要跨节点替换、滚动发布或精细的权限边界，先把这些目标写成可检查的行为。单机上的三个副本共用主机故障域。Docker Swarm 用服务和任务做集群编排，`docker stack deploy` 使用旧版 Compose v3 文件格式，不能假定最新 Compose 规范中的每项能力都适用。'],
      ['按运行职责拆分对象', '先用 docker compose config 检查最终模型并保护其中的敏感值。构建步骤移到交付流水线，发布集群可拉取的镜像。无状态长驻服务可用 apps/v1 Deployment 管理副本，Service 用标签选择后端。有限任务可评估 batch/v1 Job，周期任务用 CronJob。完成条件、重试次数与并发策略都要另外核对。'],
      ['重新定义启动和入口', 'Compose 的 depends_on 没有一一对应的跨 Deployment 启动顺序。应用要能在依赖离线时重试。readinessProbe 决定常规服务流量能否使用该副本，startupProbe 可保护慢启动，livenessProbe 只应在重启有助于恢复时使用。默认 ClusterIP 限定在集群网络内，对外 HTTP 入口还需已有的 Gateway 与 HTTPRoute 等设施。'],
      ['先演练数据和故障，再切换', '宿主目录不能直接等同于可跨节点使用的存储。逐项确认 PVC、存储类、访问模式和数据复制方案，在隔离环境验证恢复。Kompose 的 `kompose convert` 可生成初稿，必须复查不支持的字段、选择器、资源请求、凭据处理和就绪条件。切换前记录旧入口与数据回退方案，并验证某副本失效后客户端的实际响应。'],
    ],
    example: {
      label: 'Kubernetes 目标清单 · 将内部网页服务拆成副本控制和服务发现',
      lang: 'yaml',
      code: `apiVersion: apps/v1
kind: Deployment
metadata: {name: portal}
spec:
  replicas: 2
  selector:
    matchLabels: {app: portal}
  template:
    metadata:
      labels: {app: portal}
    spec:
      containers:
        - name: web
          image: nginx:alpine
          ports: [{name: http, containerPort: 80}]
          readinessProbe:
            httpGet: {path: /, port: http}
          resources:
            requests: {cpu: 100m, memory: 64Mi}
---
apiVersion: v1
kind: Service
metadata: {name: portal}
spec:
  selector: {app: portal}
  ports: [{port: 8080, targetPort: http}]`,
      result: '假设源服务有两个副本，进程监听 80，目标是集群内访问 portal:8080。这里的 Service 通过命名端口 http 找到 80。两个副本就绪后，预期关联的 EndpointSlice 合计有两个就绪地址。用 kubectl get endpointslices -l kubernetes.io/service-name=portal -o yaml 核对。清单没有配置公网入口。',
    },
    pitfall: '该最小示例只覆盖无状态 HTTP 服务。演练用的镜像标签可变，生产交付应记录验证过的镜像摘要。两个副本未必分布在两台机器上，若验收要求跨节点容错，还需评估拓扑分布约束、可用容量与故障演练。',
    trace: [
      ['原始需求', 'portal · 副本 2', '整理进程监听端口、健康检查和内部访问地址，先定义可观察结果。'],
      ['工作负载', 'Deployment · 2', '为两个无状态副本提供统一模板，标签保持 app=portal。'],
      ['发现服务', '8080 → http → 80', 'Service 以稳定名称接收连接，按命名端口定位容器。'],
      ['就绪探测', '已就绪 1 / 2', '第一个副本能响应首页，第二个仍在启动。'],
      ['端点核对', '可用地址 1 → 2', '第二个副本也通过检查，等待关联切片与转发规则同步。'],
      ['迁移验收', '内部请求成功', '从同命名空间访问 portal:8080，再按原需求单独验证外部入口与故障恢复。'],
    ],
    quizzes: [
      ['Kompose 生成的清单里没有原来的 depends_on。应怎样处理？', ['按 YAML 文件顺序保证服务始终可用', '把所有服务都放进同一容器', '核对依赖语义，设计就绪检查与客户端重试'], 2, '不同工作负载会独立推进。即使启动顺序正确，依赖也可能在运行期间失效。'],
      ['此例两个 Pod 都已就绪，但公网仍无法访问，最直接的原因是什么？', ['Service 默认采用 ClusterIP，尚未提供外部入口', 'Deployment 只能创建一个可用副本', 'targetPort 不支持命名端口'], 0, 'ClusterIP 提供集群内的稳定入口。对外发布还要按环境配置网关或负载均衡等能力。'],
    ],
    refs: [
      ['Compose 的生产部署边界', 'https://docs.docker.com/compose/how-tos/production/'],
      ['Swarm stack 使用的文件格式', 'https://docs.docker.com/engine/swarm/stack-deploy/'],
      ['Kompose 转换支持表', 'https://kompose.io/conversion/'],
      ['Kubernetes 迁移示例', 'https://kubernetes.io/docs/tasks/configure-pod-container/translate-compose-kubernetes/'],
      ['Service 的发现和端口映射', 'https://kubernetes.io/docs/concepts/services-networking/service/'],
      ['Kubernetes 启动、就绪与存活探针', 'https://kubernetes.io/docs/concepts/workloads/pods/probes/'],
    ],
  },
] satisfies Lesson[]
