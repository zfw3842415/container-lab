import type { Lesson } from '../../model'

export default [
  {
    id: 'c3.1',
    title: '用多份 Compose 文件覆盖配置',
    page: 0,
    lead: '明明在开发配置里把 8080 改成了 9090，为什么两个端口都在工作？先把两份输入合成一份最终模型。',
    sections: [
      ['把文件顺序写在命令里', '在项目根目录运行 `docker compose -f compose.yaml -f env/dev.yaml config`。第一个文件提供基础配置，后一个叠加开发环境的差异。通常也可以让 Compose 自动寻找 compose.yaml 和可选的 compose.override.yaml。显式使用 -f 后，按命令里的清单和顺序推演，不要再把未列出的默认覆盖文件算进去。'],
      ['先插值，再按字段合并', 'Compose 会先在每个文件里处理变量插值。合并映射时，未提到的键保留，冲突的普通标量以后者为准。列表一般追加，但 `command`、`entrypoint`、`healthcheck.test` 采用后一个文件的整条命令。若基础文件用必填变量表达式引用了缺失变量，后一个文件改写同一字段也可能来不及补救。'],
      ['端口与挂载的身份不同', '卷挂载按容器内的 target 区分。把 ./public 和 ./preview 先后挂到同一个 /site，最终只保留一个目标。端口要一起看主机 IP、容器端口、发布端口和协议。把 8080:80 换成 9090:80 时，两项的发布端口不同，默认都会保留。需要清空时可用 `!reset []`，需要整段替换时可用 `!override`。'],
      ['用绝对路径检查推理', '对这里的 -f 叠加，默认以第一份文件的目录解析相对路径。第二份虽然放在 env 里，./preview 仍指项目根下的 preview。显式指定 `--project-directory` 可以改变项目基准目录。提交前先检查 config 展开的端口、环境键和挂载源，再用 config -q 做语法与一致性检查。输出可能包含环境变量的实际值，分享前先脱敏。'],
    ],
    example: {
      label: '把分隔线上下两段分别保存为注释所示文件',
      lang: 'yaml',
      code: `# compose.yaml
services:
  portal:
    image: nginx:alpine
    ports: ["127.0.0.1:8080:80"]
    environment: {SITE: public, TRACE: "1"}
    volumes: ["./public:/usr/share/nginx/html:ro"]
---
# env/dev.yaml
services:
  portal:
    environment:
      SITE: preview
      TRACE: !reset null
    ports: !override ["127.0.0.1:9090:80"]
    volumes: ["./preview:/usr/share/nginx/html:ro"]`,
      result: '在根目录运行 docker compose -f compose.yaml -f env/dev.yaml config。portal 仍使用 nginx:alpine。环境中保留 SITE=preview，删去 TRACE，仅发布 127.0.0.1:9090。删除 !override 再检查，就会同时看到 8080 和 9090。两次检查均无需启动容器。',
    },
    pitfall: '空列表按普通合并规则未必能消除原列表。!reset 和 !override 属于 Compose 的 YAML 标签，通用编辑器可能无法识别。用目标版本的 docker compose config 核对结果。配置通过也无法证明目标端口空闲或挂载源内容正确。',
    trace: [
      ['命令输入', '基础 → env/dev.yaml', '按 -f 顺序装入配置，默认路径基准在基础文件所在目录。'],
      ['映射字段', 'SITE 变为 preview', '后一个文件改写同名键，未提到的 image 保持原值。'],
      ['清除环境键', 'TRACE 已移除', '!reset null 将原键清除，没有把字符串 null 传给进程。'],
      ['端口列表', '只剩 9090 → 80', '!override 要求整段替换，跳过按端口组合追加的规则。'],
      ['挂载目标', 'html ← ./preview', '两个挂载指向同一个容器路径，后一个挂载源生效。'],
      ['最终检查', '1 服务 · 1 个端口', '查看展开后的模型，核对发布 IP、端口和宿主机绝对路径。'],
    ],
    quizzes: [
      ['去掉示例的 !override，其他内容不变，模型里会有什么？', ['只剩 9090', '8080 与 9090 都保留', '两个端口指向相同 target，合并必然报错'], 1, '端口身份还包含 published，两项不同。若想只保留指定列表，需要整段覆盖。'],
      ['根目录为 /demo，覆盖文件在 env 目录，未改项目目录。./preview 指向哪里？', ['/demo/preview', '/demo/env/preview', '由容器的工作目录决定'], 0, '用 -f 叠加时，相对路径默认以基础文件所在目录为准。独立 include 的路径规则另算。'],
    ],
    refs: [
      ['多文件顺序与路径', 'https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/'],
      ['合并规则、!reset 与 !override', 'https://docs.docker.com/reference/compose-file/merge/'],
      ['各文件的插值时机', 'https://docs.docker.com/reference/compose-file/interpolation/'],
    ],
  },
  {
    id: 'c3.2',
    title: '用 profiles 选择服务和临时任务',
    page: 0,
    lead: '网页每天都要运行，检查工具只想偶尔用一次。怎样只启动它需要的依赖，退出后又不留下临时容器？',
    sections: [
      ['先划分默认成员和可选成员', '未声明 profiles 的服务在普通 `docker compose up` 中默认启用。带 profiles 的服务只要有一个名字与已启用的集合相交，就可以加入本次模型。可以重复传 --profile，或设置用逗号分隔的 COMPOSE_PROFILES。它负责选择成员，修改某个服务的端口或命令仍应使用覆盖配置。'],
      ['区分启用一组和点名一个', '假设 site 常驻，probe 和 console 都属于 tools。执行 `docker compose --profile tools up`，整组都参与。若直接点名 `docker compose up probe`，即使没开启 tools，Compose 也可以选中 probe，并启动它声明的 site 依赖。同组的 console 不会因为共享组名而被顺带启动。跨组依赖应检查所需服务是否也可用。'],
      ['run 另起容器，exec 进入已有容器', '`docker compose run --rm probe` 按服务定义新建一次性容器。命令行追加的命令可替换默认 command，原有 entrypoint 仍可能影响参数。run 默认不发布该服务声明的端口，确有需要才加 --service-ports。--rm 在结束后移除这次的容器，依赖服务仍可继续运行。若只想在已经启动的实例内执行检查，用 exec。'],
      ['识别新版本的 jobs 边界', '从 Compose 5.8 起，顶层 `jobs` 能描述手动触发或定时运行的任务。它仍是实验能力，需要 Engine 29.10 或更高版本，并启用 jobs 扩展。任务需要声明 triggers，且不能与服务同名。下面使用普通 services 加 run，适合只需执行一次、读取退出码的场合，无需启用该扩展。'],
    ],
    example: {
      label: '一次性读取首页 · 两个工具共享 tools 组',
      lang: 'yaml',
      code: `services:
  site:
    image: busybox:1.37
    command: ["sh", "-c", "echo ready >/tmp/index.html && exec httpd -f -p 8080 -h /tmp"]
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://127.0.0.1:8080/"]
      interval: 3s
      timeout: 2s
      retries: 4
  probe:
    image: busybox:1.37
    profiles: [tools]
    depends_on:
      site: {condition: service_healthy}
    command: ["wget", "-qO-", "http://site:8080/"]
  console:
    image: busybox:1.37
    profiles: [tools]
    command: ["sleep", "3600"]`,
      result: '在新项目中，docker compose config --services 只列出 site。加 --profile tools 再查能看到三个服务。docker compose run --rm probe 会先等 site 健康，再通过服务名请求首页。预期打印 ready 并以 0 退出，console 没有启动。',
    },
    pitfall: 'run --no-deps 会跳过依赖的启动。不要把它当作通用提速手段。若 site 尚未就绪，probe 很可能直接失败。run --rm 清理一次性容器，不会撤销它对共享卷或数据库的写入。',
    trace: [
      ['普通 up', 'site × 1', 'tools 未启用，默认成员只有网页服务。'],
      ['显式 run', '点名 probe', 'probe 虽属于 tools，直接点名使它本次可用。'],
      ['依赖检查', 'site · starting', '读取 depends_on，等待 site 通过容器内部的 HTTP 检查。'],
      ['网络就绪', 'site · healthy', '探针成功，允许一次性容器开始执行。'],
      ['临时容器', 'GET / → ready', '通过项目网络访问 site:8080，不需要向宿主机发布端口。'],
      ['退出清理', '退出 0 · site 保留', '移除 probe 的一次性容器，同组 console 始终未启动。'],
    ],
    quizzes: [
      ['未开启 tools，直接运行 run --rm probe。谁会参与？', ['只有 probe，依赖总会被忽略', '同组全部工具', 'probe 及它的 site 依赖'], 2, '点名选中目标，Compose 处理它声明的依赖。同组身份不会把 console 也带上。'],
      ['要在已有 site 实例里查看 /tmp/index.html，应优先用什么？', ['docker compose exec site cat /tmp/index.html', 'docker compose run --rm site cat /tmp/index.html', 'docker compose config --profiles'], 0, 'exec 在已有容器里执行。run 新建容器，无法直接看见原实例可写层中的临时文件。'],
    ],
    refs: [
      ['profiles 与显式目标', 'https://docs.docker.com/compose/how-tos/profiles/'],
      ['run 的端口、依赖与清理', 'https://docs.docker.com/reference/cli/docker/compose/run/'],
      ['按健康状态等待依赖', 'https://docs.docker.com/reference/compose-file/workload-spec/'],
      ['实验性的 Compose jobs', 'https://docs.docker.com/reference/compose-file/jobs/'],
    ],
  },
  {
    id: 'c3.3',
    title: '用 Watch 决定同步、重启或重建',
    page: 0,
    lead: '改一行 HTML 后希望立刻看到结果，改启动脚本后希望进程重新读取，改基础镜像后需要重新构建。三类变更应当走哪条路？',
    sections: [
      ['先判断谁会读取这个文件', '在服务里用 `develop.watch` 声明监听规则，运行 `docker compose up --watch` 开始开发。能在每次请求时读取最新文件的静态服务器，通常只需 sync。若程序只在启动时读取配置，则只复制文件还不够。sync+restart 先同步再重启，restart 单独使用时不会复制文件。'],
      ['决定变化要保留到哪一层', 'sync 将宿主机上的改动写入现有容器的目标路径，镜像本身没有变化。sync+exec 还可以在同步后执行应用提供的重载命令。修改 Dockerfile 或依赖清单时，可用 rebuild 重新构建镜像并替换容器。构建上下文和 Dockerfile 必须真的包含相关文件，否则重建完成也拿不到新内容。'],
      ['把监听范围缩到必要的目录', 'path 按项目目录解析，规则内的 ignore 模式按该规则的 path 计算。若 path 是 ./public，要排除 ./public/drafts，就写 drafts/。还应检查构建上下文中的 .dockerignore。不要把宿主系统生成的二进制依赖整体同步进另一个平台构建的容器。已有容器开始新一轮监听时，可用 initial_sync 核对初始内容。'],
      ['从文件和进程两端排查', '同步需要镜像中有 stat、mkdir、rmdir 等工具，容器用户也需要能写入目标目录。可以在构建时通过 COPY --chown 设置恰当所有者。若页面没有变化，先查 Watch 有无检测事件，再看容器内目标内容和应用是否重读，最后排除浏览器缓存。文件已经更新时，无需先改端口配置。'],
    ],
    example: {
      label: '本地静态站点 · 准备 public/index.html、start.sh 与 Dockerfile',
      lang: 'yaml',
      code: `services:
  site:
    build: .
    ports: ["127.0.0.1:8080:8080"]
    develop:
      watch:
        - action: sync
          path: ./public
          target: /site
          initial_sync: true
          ignore: [drafts/]
        - action: sync+restart
          path: ./start.sh
          target: /start.sh
        - action: rebuild
          path: ./Dockerfile`,
      result: '在 public/index.html 写入 hello。start.sh 使用 LF 换行，内容为 exec httpd -f -p 8080 -h /site。Dockerfile 依次写四行，分别是 FROM busybox:1.37、COPY public/ /site/、COPY start.sh /start.sh、CMD ["sh", "/start.sh"]。执行 docker compose up --watch，访问 http://127.0.0.1:8080/。改首页并刷新，看到新内容。再改启动脚本，观察先同步后重启的记录。',
    },
    pitfall: 'ignore 只排除对应监听动作。若构建时 COPY 把 drafts 一起复制进了镜像，文件仍可能存在。私密内容应从构建上下文和同步范围中同时排除。Watch 用于开发，正式发布要把验证过的改动重新构建进镜像。',
    trace: [
      ['初次构建', '镜像 A · 容器 1', '把初始网页与启动脚本装入镜像，容器启动 HTTP 服务。'],
      ['保存首页', 'HTML v1 → v2', '文件位于 public，且不在 drafts 排除范围内。'],
      ['同步文件', '容器 1 · 进程未换', 'sync 更新 /site/index.html，下一次读取返回 v2。'],
      ['修改脚本', '脚本 v2 · 同一容器', '先更新 /start.sh，再重启容器以载入新的启动逻辑。'],
      ['调整构建', '镜像 A → 镜像 B', 'Dockerfile 变化匹配 rebuild，重新执行构建并利用可复用的缓存。'],
      ['替换实例', '容器 2 · 新进程', '本例构建结果已改变，新的服务容器从镜像 B 启动。'],
    ],
    quizzes: [
      ['配置文件在容器可写层里，进程只在启动时读取。哪条规则同时解决两个环节？', ['restart', 'sync', 'sync+restart'], 2, 'restart 本身不复制文件，sync 本身不让进程重读，组合动作按顺序完成两步。'],
      ['规则 path 为 ./public，ignore 为 drafts/。保存 public/drafts/a.html 会怎样？', ['触发整个镜像重建', '该同步规则跳过它', '删除容器里同名文件'], 1, '排除模式相对于监听根目录。跳过本次事件也不会清除先前由镜像带入的文件。'],
    ],
    refs: [
      ['Compose Watch 的开发流程与依赖', 'https://docs.docker.com/compose/how-tos/file-watch/'],
      ['develop.watch 动作和监听范围', 'https://docs.docker.com/reference/compose-file/develop/'],
      ['docker compose watch 命令', 'https://docs.docker.com/reference/cli/docker/compose/watch/'],
    ],
  },
  {
    id: 'c3.4',
    title: '用 scale 增加副本并分配端口',
    page: 0,
    lead: '只有一个实例时服务正常，扩到三个就出现名称冲突或端口占用。什么可以由所有副本共享，什么必须逐个分配？',
    sections: [
      ['分清逻辑服务和实际实例', '一个 service 提供一份容器定义。把 scale 设为 2，Compose 按同一模板创建两个实例，各自拥有进程、网络命名空间和容器可写层。若还配置了 deploy.replicas，两处数量必须一致。命令行 `docker compose up -d --scale worker=3` 可以在本次操作中覆盖文件的默认值，原文件不会随之改写。'],
      ['先检查固定名字', 'Compose 生成的容器名会区分项目、服务和实例序号。若用 `container_name` 把名称锁成同一个 worker-main，一个 Docker 守护进程无法同时登记多个同名容器。Compose 因此不允许把这种服务扩成多个副本。项目网络中的客户端优先使用逻辑服务名，避免依赖具体容器名和临时 IP。'],
      ['再检查宿主机监听地址', '本例使用普通桥接网络。多个容器都监听内部 8080 没有问题。若都要求发布同一个 127.0.0.1:9080/tcp，第二份绑定就会冲突。只供内部服务访问时，完全可以不发布。确实需要逐个调试，可让运行时动态分配主机端口。对外需要单一入口时，更方便的是由独立代理统一接收请求并更新后端列表。'],
      ['扩容后验证业务能否并行', '用 `docker compose ps` 核对运行中的实例数，也可用 `docker compose scale worker=3` 调整服务规模。容器数量增加不等于吞吐量按比例提高。队列消费者需要确认机制和幂等处理，共用卷的多写者需要协调，长连接也可能一直落在同一个实例。单机上的所有副本还共享同一台主机的故障风险。'],
    ],
    example: {
      label: '两个内部 HTTP 副本 · 无固定容器名或宿主端口',
      lang: 'yaml',
      code: `services:
  worker:
    image: busybox:1.37
    scale: 2
    command:
      - sh
      - -c
      - hostname > /tmp/index.html && exec httpd -f -p 8080 -h /tmp
    expose: ["8080"]`,
      result: '在独立练习项目里运行 docker compose up -d --scale worker=3，再查 docker compose ps worker，预期三个实例运行。用 docker compose exec --index 2 worker wget -qO- http://127.0.0.1:8080/ 访问第 2 个容器自己的进程，会返回该容器的主机名。宿主机无需绑定 8080。',
    },
    pitfall: 'expose 只声明容器端口，不发布主机端口，也不负责访问控制。若要限制开发入口的可达范围，明确指定绑定地址。动态发布时用 docker compose port --index 2 worker 8080 查询实际映射，本例没有发布，不能得到这样的映射。',
    trace: [
      ['服务声明', 'worker · scale 2', '共享一个镜像和启动命令，默认需要两个实例。'],
      ['本轮选项', '--scale worker=3', '命令行把目标提高到三个，文件里的默认值不变。'],
      ['分配名称', '实例 1、2、3', '未设置固定 container_name，三个实例可分别登记。'],
      ['网络空间', '三处监听 8080', '每个进程都在自己的容器网络空间内绑定端口。'],
      ['宿主机', '发布端口 0 个', 'expose 不建立主机映射，没有人竞争同一个宿主端口。'],
      ['定向检查', '实例 2 返回主机名', '使用 exec --index 2，确认请求到达预期的容器。'],
    ],
    quizzes: [
      ['去掉固定容器名后仍无法扩成三个实例，清单为每个副本发布 127.0.0.1:9080:8080。原因是什么？', ['内部端口 8080 只能出现一次', '宿主地址与端口组合发生竞争', '一个服务只能使用一个镜像'], 1, '容器内部监听彼此独立，发布到同一个宿主地址、端口和协议才会冲突。'],
      ['文件写 scale: 2，本次 up --scale worker=3 成功。哪项判断成立？', ['文件被永久改成 3', '三个副本一定运行在不同机器上', '当前目标为 3，文件仍保留 2'], 2, '命令行覆盖本次服务规模。普通 Compose 仍在所连接的 Docker 主机上工作。'],
    ],
    refs: [
      ['服务数量与固定容器名', 'https://docs.docker.com/reference/compose-file/services/'],
      ['工作负载的端口发布与 expose', 'https://docs.docker.com/reference/compose-file/workload-spec/'],
      ['up 的命令行覆盖', 'https://docs.docker.com/reference/cli/docker/compose/up/'],
      ['按序号查询发布端口', 'https://docs.docker.com/reference/cli/docker/compose/port/'],
    ],
  },
] satisfies Lesson[]
