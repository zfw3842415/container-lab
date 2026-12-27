import type { Lesson } from '../../model'

export default [
  {
    id: "c2.1", title: "从 .env 插值到容器环境变量", page: 0,
    lead: "MODE 同时出现在环境文件和服务配置里，临时运行时还能再覆盖一次。将配置解析和启动进程分成两步，就能预判应用会读到哪个值。",
    sections: [
      ["第一步，替换配置中的占位符","先把终端的工作目录切到 compose.yaml 所在目录。假设 `.env` 写了 `TINT=teal`，当前 Shell 又导出了 `TINT=lime`。配置中出现 `${TINT}` 时，Shell 中的值优先。如果没有导出，可让 Compose 自动读取同目录的 .env，或用全局选项 `--env-file ./demo.env` 显式选择插值文件。传入多个 --env-file 时，后面的文件覆盖前面文件的同名项。"],
      ["给空值和缺失值不同含义","`${TINT:-gray}` 在变量未设置或内容为空时都选 gray。改成 `${TINT-gray}`，只有未设置才用默认值，显式空字符串会保留。若缺值就不该继续，可写 `${TINT:?请填写主题色}`。用 `docker compose config` 看替换后的服务配置，`config --environment` 可以查看插值来源里的值。这两种输出都可能包含敏感信息，排查时只用演示数据。"],
      ["第二步，组装容器的进程环境","`.env` 中的 TINT 不会自动出现在容器中。要向应用传值，可以在服务的 `environment` 中把插值结果赋给 MODE。还可以用服务级 `env_file` 读取文件里的键值对，多个文件按顺序读取，后面的同名键胜出。environment 对同名键优先，即使显式赋空也会覆盖 env_file。镜像里的 ENV 给这些来源都没有赋值的变量提供默认值。"],
      ["观察最后一次覆盖发生在哪","`docker compose run --rm -e MODE=gold demo` 会为本次临时容器覆盖 MODE，已有服务和磁盘上的配置均不变。示例的命令中用 `$$MODE` 留下一个美元符号，让容器内的 sh 在真正运行时展开 `$MODE`。若只写一个美元符号，Compose 会先尝试在解析阶段替换它，打印的值可能根本没经过容器的环境变量。"],
    ],
    example: {
      label: "把插值输入和应用变量分成两个名字", lang: "yaml",
      code: "# 可在同目录准备 .env，写入 TINT=teal\n# 可选的 runtime.env 中写入 MODE=blue\nservices:\n  demo:\n    image: busybox:1.38.0\n    env_file:\n      - path: ./runtime.env\n        required: false\n    environment:\n      MODE: \"${TINT:-gray}\"\n    command: [\"sh\", \"-c\", \"echo $$MODE\"]",
      result: "没有 TINT 时执行 `docker compose run --rm demo` 得到 gray。准备注释中的两个文件并确保 Shell 未设置 TINT，此时得到 teal。再执行 `docker compose run --rm -e MODE=gold demo` 得到 gold。删除 environment 段、保留 runtime.env 后，普通 run 才会读到 blue。",
    },
    pitfall: "全局 `--env-file` 选择的是插值输入，服务里的 `env_file` 给容器设置变量。缺少服务环境文件通常会报错，示例特意用 `required: false` 允许文件缺失，因此做对照实验时也要核对文件是否真的存在。",
    trace: [
      ["插值文件",".env → TINT=teal","本次准备了默认主题 teal，同时在 Shell 导出了 TINT=lime。"],
      ["调用环境","Shell → TINT=lime","Shell 中的非空值优先，表达式不会用到默认的 gray。"],
      ["合并配置","MODE=lime","environment 里的占位符已经替换。此时尚未启动任何容器。"],
      ["容器环境","blue → lime","runtime.env 提供的 MODE=blue 被 environment 同名赋值覆盖。"],
      ["临时运行","-e MODE=gold","这一次 run 额外指定了字面值 gold，覆盖服务配置。"],
      ["容器内 sh","输出 gold","$$ 保留了运行时展开的机会。下次不带 -e 运行，MODE 又会是 lime。"],
    ],
    quizzes: [
      ["Shell 显式导出空字符串 TINT，配置使用 ${TINT:-gray}，.env 提供 teal。解析结果是什么？",["空字符串","gray","teal"],1,"Shell 的空值优先于文件，带冒号的默认表达式再把空值转换为 gray。去掉冒号才会保留这个空字符串。"],
      ["镜像中 MODE=base，服务 env_file 中 MODE=blue，environment 中 MODE=lime。怎样只让一次临时命令使用 gold？",["执行 docker compose run --rm -e MODE=gold demo","只把 .env 里的 MODE 改成 gold","在 env_file 末尾再追加 MODE=gold"],0,"临时 run 的显式 -e 能覆盖同名服务环境。题中的 environment 已给定字面值，插值文件和服务环境文件都改不了它。"],
    ],
    refs: [
      ["变量插值与 .env","https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/"],
      ["进程环境变量的优先级","https://docs.docker.com/compose/how-tos/environment-variables/envvars-precedence/"],
      ["转义和默认表达式","https://docs.docker.com/reference/compose-file/interpolation/"],
      ["env_file 和 environment","https://docs.docker.com/reference/compose-file/container-spec/#env_file"],
    ],
  },
  {
    id: "c2.2", title: "分发 configs 与 secrets", page: 0,
    lead: "页面渲染器和后台任务都需要主题配置，只有后台需要令牌。怎样检查文件可见性，又不把令牌输出到日志？",
    sections: [
      ["按用途拆开文件","主题、超时时间等普通配置可以放在 `configs`。配置项可从文件、环境变量、内联 content 或已有的外部配置读取。对令牌一类敏感值，使用 `secrets` 单独声明，常用来源有本地文件或调用 Compose 时的环境变量。把值留在受控来源里，避免写进 Dockerfile、镜像层或受版本控制的配置正文。"],
      ["把来源和授权分开核对","顶层定义只给资源取名，并说明从哪儿读。要让 web 和 worker 都能读到主题，需要在各自服务下引用这项 config。再只给 worker 引用名为 trial 的 secret。Linux 容器使用短写法时，主题配置默认出现在 `/theme`，令牌出现在 `/run/secrets/trial`。长写法可用 source 选择资源、用 target 控制目标路径。示例让 worker 从 `/etc/theme.conf` 读到同一份主题。"],
      ["约定由谁读取文件","应用必须主动打开目标文件。部分镜像支持形如 `PASSWORD_FILE` 的设置，用变量指定凭据文件路径，实际变量名和支持范围由镜像约定。Compose 不会自动把 secret 内容写入同名进程环境变量。实验中让 worker 用 `test -r` 和 `test -s` 检查文件可读且非空，让 web 用 `test ! -e` 验证文件不存在，日志只输出检查结果。"],
      ["核对本地实现的边界","本地 Compose 可以用绑定挂载提供来自文件的 secret，这种来源下 `uid`、`gid` 和 `mode` 设置会被忽略。环境变量来源支持这些属性，但仍要从目标容器实际运行的用户身份验证读取权限。主机上的源文件权限、部署进程能读取哪些变量以及凭据轮换都需要单独管理。给资源加上 secret 名称并不会自动加密本地原件。"],
    ],
    example: {
      label: "用无敏感性的占位值检查最小授权", lang: "yaml",
      code: "services:\n  web:\n    image: busybox:1.38.0\n    configs: [theme]\n    command:\n      - sh\n      - -c\n      - |\n        test -r /theme &&\n        test ! -e /run/secrets/trial &&\n        echo web-ok\n  worker:\n    image: busybox:1.38.0\n    configs:\n      - source: theme\n        target: /etc/theme.conf\n    secrets: [trial]\n    command:\n      - sh\n      - -c\n      - |\n        test -r /etc/theme.conf &&\n        test -r /run/secrets/trial &&\n        test -s /run/secrets/trial &&\n        echo worker-ok\nconfigs:\n  theme:\n    content: \"color=teal\"\nsecrets:\n  trial:\n    environment: DEMO_TOKEN",
      result: "先看 `docker compose config`。web 的简写可能只显示来源 theme，Linux 默认挂到 /theme。worker 则显式挂到 /etc/theme.conf。在 POSIX 终端执行 `export DEMO_TOKEN=sample`，再分别运行 `docker compose run --rm web` 和 `docker compose run --rm worker`，期望看到 web-ok 与 worker-ok。撤销 worker 的 trial 授权后，第二个命令会以非零状态退出。",
    },
    pitfall: "不要用打印文件内容的方式验证访问权限。这里的占位值没有真实用途。若应用需要凭据，必须确认它会在正确路径读取文件，也要考虑轮换后进程何时重新加载。",
    trace: [
      ["顶层声明","theme 与 trial","一个 config 储存主题，另一个 secret 引用 DEMO_TOKEN，声明里没有放令牌值。"],
      ["前端服务","web → theme","web 只获得普通配置。检查 /theme 是否能读。"],
      ["后台服务","worker → 两项授权","同一份 theme 在 worker 中挂到 /etc/theme.conf。worker 还单独获得了 trial。"],
      ["正向验证","worker-ok","worker 检查 /run/secrets/trial 非空，输出成功标记。"],
      ["反向验证","web-ok","web 确认同一路径不存在，证明这次分配没有把 trial 交给 web。"],
    ],
    quizzes: [
      ["只在顶层声明了 trial 这个 secret，怎样让 worker 默认从 /run/secrets/trial 读取？",["给 worker 配置 env_file: trial","给 worker 写 environment: {trial: trial}","在 worker 服务下列出 secrets: [trial]"],2,"顶层声明来源，服务里的 secrets 指定接收者。env_file 和 environment 负责进程环境。"],
      ["本地 Compose 用文件提供 secret，给它写了 uid、gid 和 mode。非特权进程仍读不到，首先检查哪里？",["检查主机源文件权限和容器实际用户","把 secret 的内容复制进普通 config","只把 mode 重复声明在第二份 Compose 文件里"],0,"文件来源使用绑定挂载，Compose 会忽略这里的所有者和权限重映射选项。检查真实文件权限和运行身份能定位问题。"],
    ],
    refs: [
      ["使用 Compose secrets","https://docs.docker.com/compose/how-tos/use-secrets/"],
      ["Secret 来源","https://docs.docker.com/reference/compose-file/secrets/"],
      ["Config 来源","https://docs.docker.com/reference/compose-file/configs/"],
      ["服务授权与文件权限","https://docs.docker.com/reference/compose-file/container-spec/#secrets"],
    ],
  },
  {
    id: "c2.3", title: "选择 bind、volume 和 tmpfs", page: 0,
    lead: "一个导入任务需要原始文件、处理进度和中间文件。任务结束后，哪份数据要保留，谁负责管理它？",
    sections: [
      ["先按生命周期选存储位置","把导入任务拆成三种访问。用户在宿主机上维护原始文件，容器只需读取。导入进度要跨容器重建保留，由引擎管理即可。排序中间文件只在当前任务运行期间有用，最好随任务停止消失。分别使用 bind、命名 volume 和 tmpfs，就能在挂载配置中读出数据归属。三处挂载都会暂时遮住目标路径中原有的镜像内容。"],
      ["用 bind 明确给出主机路径","在本地项目里，`./input` 指向配置旁边的目录。用长格式明确写 `type: bind` 和 `read_only: true`，使进程不能通过这处挂载改写输入。短格式在主机源路径不存在时可能自动创建目录，输错路径反而像是拿到空数据。长格式的 `bind.create_host_path: false` 能把这种情况变成启动错误。"],
      ["用稳定的卷名找回进度","顶层声明 `checkpoints`，在服务里把它挂到 `/state`。同一项目下的新容器再次引用它，就能读回早先写入的文件。常规 `docker compose down` 会保留命名卷，附加 `-v` 会请求删除项目声明的非外部命名卷及所附匿名卷。匿名卷即使幸存，下一次 up 也不会自动找到旧卷。外部卷要事先存在，Compose 不会随项目删除它。"],
      ["给临时数据设容量边界","Linux 容器可在 `/scratch` 上挂载 tmpfs。示例把容量设为 8 MiB，也就是 8 × 1024 × 1024 字节。任务停止后这处挂载会被移除，下次启动得到空目录。写满容量会出现空间不足，主机还可能把内存页换出到交换空间。重要进度要及时落到持久卷，涉及敏感数据时还需评估主机交换策略。"],
    ],
    example: {
      label: "用两次临时运行比较三处挂载", lang: "yaml",
      code: "# 本地 Linux 容器环境，事先创建 ./input 目录\nservices:\n  importer:\n    image: busybox:1.38.0\n    volumes:\n      - type: bind\n        source: ./input\n        target: /input\n        read_only: true\n        bind:\n          create_host_path: false\n      - type: volume\n        source: checkpoints\n        target: /state\n      - type: tmpfs\n        target: /scratch\n        tmpfs:\n          size: 8388608\nvolumes:\n  checkpoints: {}",
      result: "在新项目的 input 里放一个 sample.txt。执行 `docker compose run --rm importer sh -c 'touch /state/p17 /scratch/t17'`。再执行 `docker compose run --rm importer ls /input /state /scratch`，应看到 sample.txt 和 p17，临时文件 t17 已消失。两次都沿用同一项目名。",
    },
    pitfall: "`down -v` 可能移除仍有价值的数据，不要用它做日常验证。项目名变化也会改变默认命名卷的实际名称。找不到进度时，先对比两次 `docker compose config` 中 volumes 下的 name。",
    trace: [
      ["输入目录","input/sample.txt","宿主机提供输入文件，importer 只读挂载到 /input。"],
      ["写进度","/state/p17","第一次运行将标记写到项目命名卷 checkpoints。"],
      ["临时缓冲","/scratch/t17","当前任务同时在容量 8 MiB 的 tmpfs 中写入临时标记。"],
      ["任务退出","容器移除","run --rm 清理临时容器。tmpfs 的 t17 随停止消失，命名卷仍然存在。"],
      ["第二次运行","sample.txt 与 p17","新容器使用同一宿主目录和同一命名卷，/scratch 中没有 t17。"],
    ],
    quizzes: [
      ["新容器必须继续读取导入进度，宿主机用户不需要直接编辑它。哪种方案最合适？",["项目命名卷挂载到 /state","把进度写入 /scratch 的 tmpfs","只写容器的可写层并使用 run --rm"],0,"命名卷能由同一项目的新容器按名复用。tmpfs 随停止清空，临时容器的可写层随移除消失。"],
      ["希望输错 ./input 时立刻失败，避免自动创建空目录。应如何配置？",["使用短格式 ./input:/input:ro","长格式 bind 下指定 create_host_path: false","把 ./input 改成普通命名卷 input"],1,"只读选项限制容器写入。是否自动创建缺失的主机目录由绑定挂载的 create_host_path 控制。"],
    ],
    refs: [
      ["挂载长格式","https://docs.docker.com/reference/compose-file/container-spec/#volumes"],
      ["命名卷与外部卷","https://docs.docker.com/reference/compose-file/volumes/"],
      ["down 的清理范围","https://docs.docker.com/reference/cli/docker/compose/down/"],
      ["Linux tmpfs 的行为","https://docs.docker.com/engine/storage/tmpfs/"],
    ],
  },
  {
    id: "c2.4", title: "多网络连接和外部资源的边界", page: 0,
    lead: "网关需要访问 API，API 需要访问数据库。怎样让网关不能直接通过服务名连到数据库，同时复用已有的入口网络？",
    sections: [
      ["先画出允许的直接连接","把服务名写成三行，网络写成两列。front 只加入入口网络 edge，db 只加入后端网络 private，api 同时加入两张网。默认桥接模式下，front 可向 edge 上的 api 发请求，api 可在 private 上连接 db。front 与 db 之间没有共同网络。配置了显式 networks 的服务不会再自动加入默认网络，需要哪张网就把它列出来。"],
      ["沿每一跳确认地址和协议","每条服务发现记录有网络范围。可以给 api 在 edge 上加别名 `notes-api`，只在这张网使用它。双网络连接让 api 拥有两个网络端点，应用仍需接收前端请求并主动发起数据库连接，Compose 不会自动替业务做转发。即使两条网络路径都通，也要继续核对监听端口、协议和数据库权限。"],
      ["区分内部网络与外部资源","`internal: true` 让 private 成为与外部隔离的网络，适合只需要内部通信的服务。`external: true` 说明 edge 的生命周期由项目之外管理，Compose 会按 name 查找已经存在的网络，缺失就报错，项目停止清理时也不删除它。external 资源除了 name 不应再同时定义 driver 等创建参数。已接入其他项目的外部网络还可能出现同名服务或别名。"],
      ["检查默认出口和绕行路径","api 接入两张网络时，`gw_priority` 较高的网络成为默认网关的选择，未指定时默认为 0。`priority` 影响连接顺序，不能用来指定默认出口或推断网卡名称。还要检查是否给 db 发布了宿主端口、是否有额外网络或代理能转发请求。网络分区只限制部分通信路径，数据库本身仍要认证并按业务授权。"],
    ],
    example: {
      label: "只让 API 同时连接两张网", lang: "yaml",
      code: "services:\n  front:\n    image: nginx:alpine\n    networks: [edge]\n  api:\n    image: nginx:alpine\n    networks:\n      edge:\n        aliases: [notes-api]\n        gw_priority: 1\n      private: {}\n  db:\n    image: redis:alpine\n    networks: [private]\nnetworks:\n  edge:\n    external: true\n    name: notes-entry\n  private:\n    internal: true",
      result: "运行 `docker compose -p notes17 config`，查看 edge 的实际名称 notes-entry 和 private 的项目名 notes17_private。配置校验无需创建网络。实际启动前，Docker 引擎中必须已有 notes-entry，可先用 `docker network inspect notes-entry` 确认。本例用 Nginx 占位，展示网络关系，没有实现读写 Redis 的业务代码。",
    },
    pitfall: "外部网络只是由其他主体管理，并不等于公网。共享网络的其他成员也能访问其上的服务。若只希望单一项目可见，先检查该网络已有的成员，确认是否适合共享。",
    trace: [
      ["解析项目","项目 notes17","edge 明确指定引擎里的实际名称 notes-entry，private 使用项目名前缀。"],
      ["外部资源","查找 notes-entry","假设这张桥接网络已存在。若不存在，部署会在准备资源时失败。"],
      ["入口网络","front 与 api","两者加入 edge。front 可以查询这张网络上的别名 notes-api。"],
      ["后端网络","api 与 db","private 对外隔离，api 可在这张网络上找到 db。"],
      ["直接访问","front 与 db 无交集","不考虑额外网络、发布端口或代理时，front 无法按服务名直接访问 db。"],
      ["默认出口","api 选择 edge","edge 的网关优先级为 1，高于 private 的默认值 0。访问同网段 db 仍走后端网络。"],
    ],
    quizzes: [
      ["front 只接 edge，db 只接 private，api 同时接两张网。未发布端口，也没有额外路由。哪一项成立？",["front 可经 api 的双网卡自动获得 db 的 DNS 记录","api 能在 private 上解析 db，front 不能直接用该服务名访问 db","private 是 internal 网络，因此 api 也不能访问 db"],1,"网络名称解析有范围。同网成员可以通信，同时加入两张网的服务不会自动把一张网的 DNS 和流量转给另一张网。"],
      ["edge 声明 external: true 且 name: notes-entry，引擎中没有这张网络。部署时会发生什么？",["Compose 创建 notes17_edge 作为替代","Compose 临时使用项目默认网络","Compose 报告外部网络不存在"],2,"外部资源由项目外部管理。Compose 按指定的实际名称查找，不会擅自创建替代网络。"],
    ],
    refs: [
      ["网络的 internal、external 与 name","https://docs.docker.com/reference/compose-file/networks/"],
      ["服务网络、别名和网关","https://docs.docker.com/reference/compose-file/container-spec/#networks"],
      ["Compose 多网络通信","https://docs.docker.com/compose/how-tos/networking/"],
      ["外部资源的清理规则","https://docs.docker.com/reference/cli/docker/compose/down/"],
    ],
  },
] satisfies Lesson[]
