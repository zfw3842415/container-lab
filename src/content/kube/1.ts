import type { Lesson } from '../../model'

export default [
  {
    id: "k1.1",
    title: "从 PaaS 托管到镜像交付",
    page: 2,
    lead: "同一份报表程序在笔记本上能生成中文 PDF，交给平台就只剩方框。把代码交出去时，究竟漏掉了什么？",
    sections: [
      ["从租机器到交应用","在虚拟机上发布一个网站，团队先选系统，安装解释器、字体和动态库，再部署代码、配置路由和进程守护。第二台机器要重复这套动作，还得回答两台机器的差异从哪里来。Cloud Foundry 等早期 PaaS 把这组工作收进平台，用户提交应用，平台安排构建、运行实例、分配入口，并在进程退出后尝试恢复服务。容器当时已经能承担隔离工作，开发者很少直接操作它。"],
      ["一次推送背后的构建","以早期 `cf push` 的典型路径为例，平台拿到源文件，用 buildpack 识别语言、准备依赖和启动命令，生成可在配套运行环境中启动的制品。能够安装 Python 包，未必意味着也会安装渲染器需要的系统字体。若两种语言、三个运行时版本、两套系统都有差异，维护者最多面对十二种组合。平台可以统一维护这些约定，代价是特殊依赖也得有人表达和测试。"],
      ["改变交接物","2013 年 dotCloud 开源 Docker，让团队直接制作和分发带用户空间文件的镜像。报表团队可以在构建时装好字体，先用样例文档验收，再交付同一个制品。镜像还能描述工作目录和默认入口。宿主机仍提供内核，真实数据库地址、访问凭据和可写数据目录在部署时决定。今天的 Cloud Native Buildpacks 也能直接生成镜像，自动构建和镜像交付可以同时采用。用 Dockerfile 构建时，在最终运行阶段安装字体，或从构建阶段显式复制过去。只留在构建阶段的字体无法参与上线后的渲染。"]
    ],
    example: {
      label: "纸面实验 · 缩小渲染差异的范围",
      lang: "text",
      code: "输入文件    同一份 invoice.json\n测试样例    标题“季度账单”，4 个汉字\nA 本地      渲染器 2.1  字体包已装  正确 4/4\nB 平台初版  渲染器 2.1  缺字体包    正确 0/4\nC 平台复测  渲染器 2.1  仅补字体包  正确 4/4",
      result: "B 与 C 的差异支持字体缺失这个判断。把字体依赖写进构建定义，加一份包含四个汉字的渲染测试，以后每次构建都能复查。"
    },
    pitfall: "同一镜像若在两台机器上输出仍有差异，检查启动参数、语言区域、挂载目录和 CPU 架构。挂载到字体目录的空卷会遮住原有字体。",
    trace: [
      ["开发机","样例通过 4/4","应用调用系统字体，依赖清单只记录了语言包。"],
      ["构建平台","识别 Python","构建脚本成功安装清单里的包，生成可启动制品。"],
      ["托管实例","进程正常，字形 0/4","健康检查只验证进程，错误直到渲染时才出现。"],
      ["镜像构建","新增 1 个字体包","把遗漏的文件纳入构建，固定测试输入并重新验证。"],
      ["验收环境","同一制品 4/4","复用通过测试的镜像，注入验收环境的服务地址。"]
    ],
    quizzes: [
      ["进程正常但汉字缺失，哪组对照最能检验字体假设？",["同平台只补字体后渲染相同输入","把实例数从 1 调到 3","同时升级库和字体并更换输入"],0,"控制输入、渲染器和环境，只改变字体，才能判断字体对结果的影响。"],
      ["团队用 buildpack 自动生成 OCI 镜像，哪项仍需部署时确定？",["镜像里应用程序的文件路径","目标环境使用的数据库地址","构建时安装的字体包版本"],1,"镜像统一交付文件，环境相关的连接配置仍由部署方提供。"]
    ],
    refs: [
      ["Cloud Native Buildpacks · 构建过程","https://buildpacks.io/docs/for-app-developers/concepts/buildpack/"],
      ["Docker · 多阶段构建","https://docs.docker.com/build/building/multi-stage/"],
      ["Docker · 镜像构建实践","https://docs.docker.com/build/building/best-practices/"]
    ]
  },
  {
    id: "k1.2",
    title: "Docker 如何缩短发布反馈周期",
    page: 6,
    lead: "一台开发机就能完成拉取、运行、检查和重试，这件事为什么会影响整个团队的交付方式？",
    sections: [
      ["开发者能自己做实验","早期 PaaS 的吸引力是把发布流程交给平台。Docker 把其中一个高频动作交给开发者，在本机重建应用所需的用户空间。命令行把镜像、容器和日志直接展示出来。遇到错误时，开发者可以保留原镜像，换一条命令复查，再写进构建文件。原来需要平台管理员协助定位的缺包问题，常常在提交代码前就能复现。"],
      ["把一次成功变成团队证据","镜像可以推送到仓库，其他人按引用拉取。标签便于交流，却可以改指另一个版本。按摘要记录仓库中的制品，再配上平台架构、输入和启动参数，回归测试才能准确指向同一次交付。通过镜像分层，基础环境还可被多次构建复用。上传代码很快却要等半小时重装依赖的场景，由此有机会缩短到只传送变化的层。"],
      ["单机体验和平台需求","dotCloud 改名为 Docker，体现了工具在产品中的地位变化。文档、命令行和共享仓库让不同语言的团队能互换可运行的示例。用户一旦能在本地稳定启动容器，就会继续追问如何让它跨机器运行、坏了谁来替换、服务入口如何不变。Docker 随后发展 Swarm 等集群能力，早期 PaaS 所处理的托管需求再次出现。"]
    ],
    example: {
      label: "Linux 容器环境 · 两次启动同一制品",
      lang: "bash",
      code: "docker pull busybox:1.37.0\nref=$(docker image inspect busybox:1.37.0 \\\n  --format '{{index .RepoDigests 0}}')\nprintf '%s\\n' \"$ref\"\ndocker run --rm \"$ref\" sh -c 'echo ok >/tmp/proof; cat /tmp/proof'\ndocker run --rm \"$ref\" sh -c 'test ! -e /tmp/proof && echo clean'",
      result: "在带 Docker 的 POSIX shell 运行。先看到包含 sha256 的仓库引用，再看到 ok 和 clean。第一次运行的写入只在那个容器中可见，第二次从同一镜像重新启动。"
    },
    pitfall: "本地构建且从未推送的镜像可能没有 RepoDigests。镜像配置 ID 和仓库清单摘要含义不同。多平台索引还要结合所选平台确认具体内容。例如在已拉取 Linux amd64 变体的引擎上，用 `docker image inspect --platform linux/amd64 busybox:1.37.0` 查看该变体的配置。",
    trace: [
      ["镜像仓库","标签 → 摘要 A","开发者拉取标签，记录这次得到的仓库摘要。"],
      ["试验容器甲","写入 /tmp/proof","文件进入容器甲的可写层，程序输出 ok。"],
      ["本地引擎","甲已退出并移除","--rm 回收容器，仓库摘要 A 仍可用于下次启动。"],
      ["试验容器乙","文件数 0，输出 clean","按摘要新建容器，验证测试没有依赖甲的临时文件。"],
      ["协作记录","制品 A，输出 clean","同事取得相同引用和运行命令，可以核对结果。"]
    ],
    quizzes: [
      ["明天复现实验且仓库保留历史制品，哪项最有用？",["只记一个可更新的标签","记录仓库摘要、架构和命令","记录退出容器的进程号"],1,"仓库摘要锁定制品，架构和命令限定执行条件。进程号只是一次运行的标识。"],
      ["第二次运行读不到 proof，最直接的解释是什么？",["引擎重写了原镜像","Docker 总会清空所有 /tmp 目录","新容器没有复用甲的可写层"],2,"两次运行各有可写层，实验也没有挂入共享卷。"]
    ],
    refs: [
      ["Docker · 检查镜像信息","https://docs.docker.com/reference/cli/docker/image/inspect/"],
      ["Docker · 固定基础镜像版本","https://docs.docker.com/build/building/best-practices/"]
    ]
  },
  {
    id: "k1.3",
    title: "Compose、Swarm 与两层调度",
    page: 8,
    lead: "报表站点多了一个缓存和两个后台任务。描述它们的关系、选择机器、故障后补齐实例，这三件事分别由谁处理？",
    sections: [
      ["从命令串到应用清单","命令脚本可以依次启动缓存和报表服务，但维护者要自己记下网络、环境变量和命名规则。Fig 后来发展成 Compose，把多个服务及关联资源写进一份文件。今天使用 Compose v5 的 `docker compose` 子命令。`compose.yaml` 遵循 Compose Specification，顶层无需写 `version`。旧教程把文件格式标成 2 或 3，这个数与 CLI 主版本无关。用户可以先解析并检查配置，再创建服务。依赖关系也能写出启动条件。例如缓存需要预热，单看容器已经启动，不能断言第一条查询现在就能成功。"],
      ["不同的集群入口","CoreOS 曾从操作系统、进程管理和集群工具逐层搭建平台，还推出过 rkt。早期独立 Swarm 的目标是复用熟悉的 Docker API，让用户以操作一台引擎的方式请求多机资源。后来的 Docker Engine 内置 Swarm mode 则有服务和任务模型，管理节点根据副本目标安排任务。阅读历史示例时，先辨认它使用的模型和命令。"],
      ["资源和应用各做一次选择","Mesos 采用两层调度。集群先向框架提供一批可用资源，框架再结合任务需求决定接受哪些资源、运行什么工作。Marathon 可据此托管长期运行的服务，其他框架可以执行批处理。假设集群共空闲四核，分散在两台各剩两核的机器上。要求在同一台机器独占三核的任务仍放不下。汇总数字不能代替逐节点判断，放置成功也不等于应用已经可用。"]
    ],
    example: {
      label: "保存为 compose.yaml，先检查两个服务",
      lang: "yaml",
      code: "services:\n  cache:\n    image: redis:7-alpine\n    healthcheck:\n      test: [\"CMD-SHELL\", \"redis-cli ping | grep -qx PONG\"]\n      interval: 3s\n      timeout: 2s\n      retries: 5\n  reader:\n    image: redis:7-alpine\n    depends_on:\n      cache:\n        condition: service_healthy\n    command: [\"redis-cli\", \"-h\", \"cache\", \"ping\"]",
      result: "在单独的练习目录执行 docker compose version，再运行 docker compose config --services，可见 cache 与 reader。执行 docker compose up --exit-code-from reader，在缓存健康后应看到 reader 输出 PONG，退出码为 0。实验结束可在该独立项目目录执行 docker compose down。"
    },
    pitfall: "Compose 的启动条件只约束该次启动。若依赖服务随后中断，长期运行的客户端仍要实现超时和重连。不要把本地 Compose 文件解析成功当成多节点调度测试。",
    trace: [
      ["配置解析","识别 2 个服务","reader 声明必须等 cache 健康。"],
      ["缓存容器","运行中，健康度未知","Redis 进程已启动，首次检查还没有返回。"],
      ["依赖检查","第 1 次 PING 成功","redis-cli 在缓存容器内得到响应，健康状态变更。"],
      ["读取任务","连接 cache:6379","客户端使用服务名访问同一项目网络中的缓存。"],
      ["任务出口","PONG，退出码 0","读取任务退出，示例命令随后停止项目内的缓存容器。"]
    ],
    quizzes: [
      ["缓存进程启动后要预热，最能表达启动依赖的是哪项？",["固定延迟一秒","只等容器被创建","用能体现预热完成的健康检查并等待健康"],2,"显式检查业务条件才能匹配不同预热时长，普通 PING 只适合验证响应能力。"],
      ["两节点各余两核，单机三核任务为何还在排队？",["没有一个节点能独自满足请求","集群至少要有三个节点","调度框架不能同时接收多台机器的资源"],0,"同一任务需要在一台机器上运行，资源总量不能直接拼成一台大机器。"]
    ],
    refs: [
      ["Docker · Compose 版本与规范","https://docs.docker.com/compose/intro/history/"],
      ["Docker · 启动顺序与健康条件","https://docs.docker.com/compose/how-tos/startup-order/"],
      ["Docker · Compose 服务定义","https://docs.docker.com/reference/compose-file/services/"],
      ["Docker · Swarm 服务和任务","https://docs.docker.com/engine/swarm/key-concepts/"]
    ]
  },
  {
    id: "k1.4",
    title: "OCI 和 CRI 如何衔接容器运行时",
    page: 11,
    lead: "开发者用 Docker 构建的镜像，为什么能在只装了 containerd 的 Kubernetes 节点上运行？",
    sections: [
      ["把兼容性分层","容器工具快速增加后，一家厂商的打包格式、另一家的运行时和第三家的编排器需要协作。2015 年成立的 OCI 推动开放标准。镜像规范定义如何描述文件层、配置和清单，分发规范约定仓库交互，运行时规范描述运行所需的文件目录、配置与生命周期。镜像在仓库中存在，只能说明制品可供获取，启动前还要选择匹配的操作系统和指令架构。"],
      ["把共同需求写成 API","Google 在 2014 年公开 Kubernetes 项目。Borg 等系统的经验体现在 Pod 和控制循环中。例如主程序和本地代理需要一起放置，平台可以先把它们描述为一个 Pod，再决定放到哪台机器。CNCF 提供了跨组织协作的空间，Red Hat 等团队参与开发。各方还可以通过自定义资源和控制器表达数据库备份等业务规则，保留同一套 API 访问方式。"],
      ["沿节点执行路径核对","调度确定节点后，kubelet 通过容器运行时接口 CRI 请求管理 Pod 沙箱、拉取镜像和创建容器。以 containerd 为例，CRI 插件接收请求，常见 Linux 配置最终由 runc 等低层运行时创建进程。Kubernetes 自 1.24 起移除了内置 dockershim。当前 kubelet 要求 CRI v1。可使用已启用 CRI 插件的 containerd 或 CRI-O。若节点必须用 Docker Engine，还需外置适配器 cri-dockerd。引擎内部使用 containerd 以及 Docker 能构建兼容镜像，都不能证明 kubelet 已连到可用的 CRI 端点。"]
    ],
    example: {
      label: "已连接实验集群 · 对照节点和 Pod 的读数",
      lang: "bash",
      code: "kubectl get nodes -o custom-columns=NAME:.metadata.name,RUNTIME:.status.nodeInfo.containerRuntimeVersion,ARCH:.status.nodeInfo.architecture\nkubectl get pods -A -o custom-columns='POD:.metadata.name,NODE:.spec.nodeName,IMAGE:.spec.containers[0].image'",
      result: "需要列举节点及各命名空间 Pod 的权限。在两张表中用节点名关联，可以看到某个 Pod 声明的镜像、该节点的架构和运行时。镜像名称本身不能证明谁构建了它。"
    },
    pitfall: "若提示 no matching manifest，先比对节点架构和镜像清单。若 kubelet 报 CRI 端点不可用，检查运行时进程、插件和套接字。两种故障发生在不同环节。",
    trace: [
      ["构建机","发布 1 个多架构镜像","仓库索引列出 Linux amd64 和 arm64 两种清单。"],
      ["调度器","选中 n2，arm64","本例的节点约束使 Pod 落在 n2。"],
      ["节点代理","CRI v1 请求拉取镜像","kubelet 交给 n2 上配置的 containerd。"],
      ["镜像服务","命中 arm64 清单","运行时选择兼容内容，获取并展开相应层。"],
      ["低层运行时","进程 1 已启动","运行时按配置启动应用，再逐层报告状态。"]
    ],
    quizzes: [
      ["节点改用支持 CRI 的 containerd 后，哪件事通常可保留？",["kubelet 继续依赖内置 dockershim","用 Docker 构建并推送兼容镜像","假定每个节点都有 Docker 套接字"],1,"节点需提供 CRI v1。镜像兼容性与 kubelet 调用哪个运行时接口分属不同层。"],
      ["哪个接口直接承接 kubelet 创建 Pod 沙箱的请求？",["CRI v1","OCI 镜像清单","仓库分发接口"],0,"CRI 是 kubelet 与节点运行时之间的接口。镜像清单描述制品，仓库负责分发。"]
    ],
    refs: [
      ["OCI · 历史与规范","https://opencontainers.org/about/overview/"],
      ["Kubernetes · 十年回顾","https://kubernetes.io/blog/2024/06/06/10-years-of-kubernetes/"],
      ["Kubernetes · CRI 版本和运行时","https://kubernetes.io/docs/setup/production-environment/container-runtimes/"],
      ["Kubernetes · 安装和选择 CRI 适配器","https://kubernetes.io/docs/setup/production-environment/tools/kubeadm/install-kubeadm/"],
      ["Kubernetes · 迁移 dockershim","https://kubernetes.io/docs/tasks/administer-cluster/migrating-from-dockershim/"]
    ]
  }
] satisfies Lesson[]
