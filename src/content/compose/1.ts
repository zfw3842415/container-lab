import type { Lesson } from '../../model'

export default [
  {
    id: "c1.1", title: "Compose 如何给一组服务命名", page: 0,
    lead: "两次测试都要启动 web 和 cache，能共用一份 compose.yaml 吗？先从项目名推算它们各自会连到哪张网络。",
    sections: [
      ["先读模型，再数容器","把一个网站拆成 web 和 cache 两项服务。服务写明一类容器要用的镜像、命令、挂载和网络。同一服务可以有多个实例，例如两个 web 进程各占一个容器，仍归在同一个服务下。Compose 还要为这组服务管理网络和卷。把这份模型用项目名 `trial` 实例化，就有了一组可以一起查询、更新和停止的资源。"],
      ["从 compose.yaml 得到有效配置","在项目目录执行 `docker compose config`。CLI 读取文件、替换变量、合并配置并展开简写，先检查输出中的 name 和 services，再用 `docker compose up -d` 创建或更新服务。当前 Compose v5 沿用 `docker compose` 命令和 Compose Specification。旧示例常带的顶层 `version: \"3.8\"` 已过时，写上它会收到警告，也无法锁定解析规则。"],
      ["按顺序寻找项目名","先看命令行的 `-p`，再看 `COMPOSE_PROJECT_NAME`，接着找配置顶层的 `name`。用多个 `-f` 时，以最后一个声明了 name 的文件为准。仍未指定就取项目目录的末级目录名，默认由第一个配置文件定位，可用 `--project-directory` 改变。没有指定配置文件时还可回退到当前目录名。显式项目名要以小写字母或数字开头，其余字符还可用短横线和下划线。"],
      ["检查哪些资源仍会相撞","把同一文件分别交给 `-p ci17` 与 `-p ci18`。两个项目会各建默认网络，服务名都能叫 cache，各自在自己的网络里解析。默认命名的卷也受项目名区分。若两边都要求在同一宿主机上绑定 `127.0.0.1:18080`，第二个项目仍可能失败。检查冲突时逐一核对宿主端口、显式指定的资源名和外部资源。"],
    ],
    example: {
      label: "在同一目录预览两个项目", lang: "yaml",
      code: "name: notes\nservices:\n  web:\n    image: nginx:alpine\n  cache:\n    image: redis:alpine\n    volumes:\n      - entries:/data\nvolumes:\n  entries: {}",
      result: "保存为 compose.yaml。执行 `docker compose -p ci17 config`，应看到项目 ci17、网络 ci17_default 和卷 ci17_entries。把 ci17 改成 ci18 再运行，资源名前缀随之变化。`docker compose -p ci18 config --services` 仍列出 web 和 cache。这些命令只解析配置。",
    },
    pitfall: "用 `-p` 启动后，查询同一项目也要保留相同参数。若 `docker compose ps` 看起来为空，先对比 `docker compose ls` 中的项目名和当前 config 的 name，再检查 Docker 上下文。",
    trace: [
      ["项目目录","lab / compose.yaml","目录 lab 提供一个备用项目名。"],
      ["读取文件","name = notes","文件里的显式名称优先于目录名 lab。"],
      ["读取环境","项目名变量 = ci17","COMPOSE_PROJECT_NAME 已设置为 ci17，覆盖文件中的 notes。"],
      ["命令行","-p ci18","CI 作业显式选择 ci18，优先级最高。"],
      ["解析结果","ci18_default","web 与 cache 使用同一张默认网络。卷 entries 的实际名称也带 ci18 前缀。"],
    ],
    quizzes: [
      ["目录为 demo，文件写了 name: notes，环境变量把项目名设为 ci17。执行 docker compose -p test7 config，最终项目名是什么？",["notes","ci17","test7"],2,"显式参数 -p 优先于项目名环境变量和顶层 name。"],
      ["两次作业已经指定不同项目名，哪一项仍可能相撞？",["都声明服务名 cache","都在同一主机发布 127.0.0.1:18080/tcp","都使用默认命名的卷 entries"],1,"默认网络和卷按项目命名，服务名在各自网络中解析。相同宿主地址上的同一 TCP 端口仍是共享资源。"],
    ],
    refs: [
      ["Compose 应用模型","https://docs.docker.com/compose/intro/compose-application-model/"],
      ["项目名的优先级","https://docs.docker.com/compose/how-tos/project-name/"],
      ["顶层 version 与 name","https://docs.docker.com/reference/compose-file/version-and-name/"],
      ["查看合并后的配置","https://docs.docker.com/reference/cli/docker/compose/config/"],
      ["Compose 版本沿革","https://docs.docker.com/compose/intro/history/"],
    ],
  },
  {
    id: "c1.2", title: "build 和 image 怎样一起工作", page: 0,
    lead: "刚改完首页，启动容器后为何仍看到旧内容？先判断这次用的是现成镜像，还是从本地源码构建的镜像。",
    sections: [
      ["标出三条路径的起点","假设仓库根目录下有 compose.yaml、web/Dockerfile 和 web/site/index.html。`context: ./web` 以项目目录为起点，决定构建器能使用的本地文件范围。`dockerfile: Dockerfile` 相对该上下文定位。Dockerfile 中执行 `COPY site/ /usr/share/nginx/html/`，源路径同样从上下文根开始。若把上下文改为仓库根，就要一起核对 Dockerfile 和 COPY 的路径。"],
      ["区分镜像名称和来源","`image` 写出目标镜像引用，例如 `notes-web:dev`。只写 image 时，Compose 可以复用本机已有镜像，或按策略向仓库拉取。加上 `build` 还提供了一条从源文件生成镜像的途径，构建结果可以打上 image 指定的标签。两者同时出现且省略 `pull_policy` 时，Compose 会先寻找可用镜像，仓库和本机缓存里都找不到才回到源码构建。"],
      ["把希望的行为写进策略","本地开发要检查刚改的源文件，可用 `pull_policy: build` 明确要求执行构建。仅消费成品的服务可选 `always` 每次尝试拉取，或用 `missing` 在本机缺失时才拉取。`latest` 是后者的例外，仍会触发拉取。离线环境仅使用预备好的成品时可选 `never`，本机没有对应镜像就会失败。可变标签不保证两次拉取的内容相同。"],
      ["从构建日志验证改动","要求构建后，BuildKit 仍能复用输入没有变化的步骤。若首页改动后 COPY 一直命中缓存，先确认实际上下文和 `.dockerignore`，再检查编辑的路径是否正好属于 COPY 的输入。`docker compose build --no-cache web` 用于排除步骤缓存影响。想刷新 Dockerfile 的基础镜像需另看构建的 `--pull`，它和服务自身的拉取策略作用在不同位置。"],
    ],
    example: {
      label: "给本地构建结果加上固定的开发标签", lang: "yaml",
      code: "# web/Dockerfile 的两行内容\n# FROM nginx:alpine\n# COPY site/ /usr/share/nginx/html/\nservices:\n  web:\n    image: notes-web:dev\n    pull_policy: build\n    build:\n      context: ./web\n      dockerfile: Dockerfile",
      result: "准备 web/site/index.html，把注释中的两条指令去掉井号后保存到 web/Dockerfile。`docker compose config --images` 列出 notes-web:dev。执行 `docker compose build web`，只改首页再构建一次，观察 COPY 是否重新执行。检查镜像中的文件可用 `docker compose run --rm web cat /usr/share/nginx/html/index.html`。",
    },
    pitfall: "重新构建完镜像，正在运行的旧容器仍引用原来的镜像内容。需要让 Compose 根据新镜像重建相应的服务容器。若路径上还有挂载，挂载内容会遮住镜像中刚复制的文件。",
    trace: [
      ["本地源码","index.html = 第 2 版","仓库已有第 1 版的 dev 标签。只改文件不会更新镜像。"],
      ["策略选择","pull_policy = build","本次明确要求构建，现成的 dev 标签不能替代这一步。"],
      ["上下文","./web → site/","构建器从 web 下读取 COPY 的输入。检查首页是否被忽略。"],
      ["缓存比较","COPY 输入已变","前面的构建步骤可以命中缓存，但第 2 版首页改变了 COPY 的输入。"],
      ["生成镜像","notes-web:dev → 第 2 版","本地标签指向新镜像。已有容器仍在使用创建它时的内容。"],
      ["重新创建","web 读到第 2 版","用新镜像创建 web，在没有同路径挂载时可以看到更新后的首页。"],
    ],
    quizzes: [
      ["上下文是 ./web，Dockerfile 和 site 目录都在 web 下。COPY 的源应怎么写？",["site/","web/site/","Dockerfile/site/"],0,"COPY 在上下文根中查找文件。写 web/site/ 会让它继续寻找第二层 web 目录。"],
      ["本机已有 notes-web:dev，又想让 Compose 按当前源码执行构建，并允许复用没变的步骤，该怎么配置？",["只在服务写 pull_policy: always","把服务的 pull_policy 设为 build 并提供 build 配置","只把镜像标签改成 latest"],1,"build 要求执行构建流程，步骤缓存仍然可用。always 指向拉取行为，latest 也不能证明源码已经参与构建。"],
    ],
    refs: [
      ["Compose 构建规范","https://docs.docker.com/reference/compose-file/build/"],
      ["镜像拉取策略","https://docs.docker.com/reference/compose-file/container-spec/#pull_policy"],
      ["构建上下文和忽略规则","https://docs.docker.com/build/concepts/context/"],
      ["构建命令的选项","https://docs.docker.com/reference/cli/docker/compose/build/"],
    ],
  },
  {
    id: "c1.3", title: "服务 DNS 和端口发布的两条路径", page: 0,
    lead: "浏览器能打开 127.0.0.1:18080，为什么另一个容器访问同一个地址却失败？从请求发出的位置开始画路径。",
    sections: [
      ["为每个请求找出发点","在常见的本地桥接网络中，web 和 probe 都没有显式选择网络，Compose 会把它们接到项目的 default 网络。probe 里的程序可以通过 Docker 提供的 DNS 查询 `web`，得到它在这张网络上的地址。此时访问 `127.0.0.1` 会回到 probe 自己。宿主机浏览器通常也无法通过项目里的 DNS 查到 web。"],
      ["先确认应用监听的地址","假设 web 中的 Nginx 在容器的所有 IPv4 接口上监听 TCP 80。probe 可以直接请求 `http://web:80/`，即使没有 ports 配置也能访问。如果应用只在 web 自己的回环接口上监听，DNS 虽然仍能解析，来自 probe 的连接却无法送到该监听套接字。`expose` 可以记录容器端口，无法代替应用监听或配置访问控制。"],
      ["为宿主机单独开入口","写 `ports` 时用 `target` 标出容器端口，用 `published` 标出宿主机端口。本例把 `host_ip` 限在本机回环地址，让同机浏览器从 18080 转到 web 的 80。若省略 host_ip，默认可能在所有主机接口上发布。服务之间继续走 web:80，宿主机上的映射并没有让 Nginx 多监听一个 18080。"],
      ["更新服务后重新解析","重建 web 时，新容器的地址可能改变，服务名可以保持。已有 TCP 连接仍指向原来的端点，断开后客户端应重新解析名称、重新连接，并限制重试次数。排查时从 probe 内试一次服务名，再从宿主机试一次发布端口。若第一条路径成功而第二条失败，就把注意力放在端口映射、宿主地址和本机访问规则上。"],
    ],
    example: {
      label: "在项目内外请求同一个首页", lang: "yaml",
      code: "services:\n  web:\n    image: nginx:alpine\n    ports:\n      - target: 80\n        published: \"18080\"\n        host_ip: \"127.0.0.1\"\n        protocol: tcp\n  probe:\n    image: busybox:1.38.0\n    command: [\"wget\", \"-qO-\", \"http://web:80/\"]",
      result: "在本地 Docker 环境执行 `docker compose up -d web`，等 Nginx 开始监听后运行 `docker compose run --rm probe`，应看到首页 HTML。`docker compose port web 80` 应显示 127.0.0.1:18080。在宿主机访问 `http://127.0.0.1:18080/` 可以看到同一页面。",
    },
    pitfall: "`docker compose run` 默认不会发布被运行服务声明的端口。临时跑 probe 无需发布端口。若用 run 临时跑 web 并期望宿主机能访问，需考虑 `--service-ports` 和已有端口冲突。",
    trace: [
      ["探针容器","请求 web:80","probe 选择服务名和目标容器端口。"],
      ["项目 DNS","web → 172.20.0.4","假设当前 web 在默认网络上分到了这个地址。"],
      ["容器接口","172.20.0.4:80","Nginx 在 80 上监听，probe 无需绕到宿主机的发布端口。"],
      ["本机浏览器","127.0.0.1:18080","第二个请求来自宿主机，命中了发布规则。"],
      ["转发目标","web → TCP 80","这条规则把宿主机上的请求送往同一个 Nginx。"],
      ["对照实验","省略 ports","重新创建 web 后，宿主机失去该入口。probe 仍能按服务名和 80 端口访问。"],
    ],
    quizzes: [
      ["web 监听容器的 80 端口，宿主机发布 18080。同一默认网络中的 probe 应优先访问哪里？",["127.0.0.1:18080","web:18080","web:80"],2,"服务 DNS 给出 web 的网络地址，目标是 web 正在监听的 80 端口。probe 的回环地址只指向自己。"],
      ["probe 能解析 web，web 内访问自身 127.0.0.1:80 成功，probe 访问 web:80 却被拒绝。先检查哪项？",["web 是否只监听自己的回环地址","是否给 probe 发布了 80 端口","是否为 web 增加了 expose: [80]"],0,"应用只监听回环地址时，来自容器网络接口的连接匹配不到它。给客户端发布端口或补写 expose 都无法改变监听地址。"],
    ],
    refs: [
      ["Compose 网络与服务发现","https://docs.docker.com/compose/how-tos/networking/"],
      ["ports 长格式","https://docs.docker.com/reference/compose-file/workload-spec/#ports"],
      ["查询端口映射","https://docs.docker.com/reference/cli/docker/compose/port/"],
      ["临时运行服务","https://docs.docker.com/reference/cli/docker/compose/run/"],
    ],
  },
  {
    id: "c1.4", title: "用 depends_on 等到服务可用", page: 0,
    lead: "缓存进程已经启动，客户端第一次 PING 仍然失败。怎样让 Compose 等到依赖真正能接请求？",
    sections: [
      ["用时间线区分两个事件","假设缓存进程在第 0 秒开始运行，在第 5 秒才完成数据加载。`depends_on: [cache]` 能约束启动顺序，等价于要求依赖已启动的 `service_started`。如果客户端在第 1 秒就发起连接，仍可能失败。把启动命令改成先睡 5 秒也很脆弱，换一份数据或者一台负载更高的主机就会改变等待时间。"],
      ["让探针验证最小可用能力","给 cache 配置 `healthcheck`，在其容器内执行一次只读 PING 并检查是否收到 PONG。`CMD` 使用参数数组直接执行程序，管道等语法要交给 `CMD-SHELL`。镜像中需有相应程序。退出码 0 表示此次检查成功，连续失败达到 `retries` 次才会标记为 unhealthy。`timeout` 限制单次耗时，`interval` 控制检查结束到下一次开始的间隔。"],
      ["选择能表达依赖的条件","在客户端写 `condition: service_healthy`，Compose 会在创建它前等待 cache 通过健康检查。另一个常见依赖是一次性数据库迁移，这时可用 `service_completed_successfully`，要求迁移任务正常退出。启动慢的服务可以设置 `start_period` 让早期失败暂时不计入连续失败次数。若预热期内已经成功，之后的失败就开始计数。"],
      ["规划启动后的故障处理","`docker compose up -d --wait` 可以让调用方等到有探针的服务健康、其余常驻服务运行，`--wait-timeout` 给这次等待设上限。依赖项中的 `restart: true` 针对显式 Compose 更新或重启依赖的操作。运行期间进程崩溃、引擎自动重启、已有连接中断，仍需要客户端自行重连、超时并做有限重试。"],
    ],
    example: {
      label: "让一次性客户端在缓存健康后才发送 PING", lang: "yaml",
      code: "services:\n  cache:\n    image: redis:alpine\n    healthcheck:\n      test: [\"CMD-SHELL\", \"redis-cli ping | grep -qx PONG\"]\n      interval: 2s\n      timeout: 1s\n      retries: 6\n  client:\n    image: redis:alpine\n    depends_on:\n      cache:\n        condition: service_healthy\n    command: [\"redis-cli\", \"-h\", \"cache\", \"ping\"]",
      result: "执行 `docker compose up -d client`，再用 `docker compose logs client` 看 PONG，`docker compose ps -a` 会显示一次性客户端已成功退出，cache 仍在运行。要单独等待常驻缓存就绪，可执行 `docker compose up -d --wait --wait-timeout 30 cache`。",
    },
    pitfall: "在 cache 内探测回环地址只能证明本地命令执行成功。客户端使用的是跨容器连接，还会受到 DNS、监听地址、认证和网络状态影响。一次 PONG 也无法证明业务需要的数据已经完整。",
    trace: [
      ["进程启动","第 0 秒 · running","假设缓存装载数据需要 5 秒，探针耗时忽略不计。客户端等待 service_healthy。"],
      ["首次检查","第 2 秒 · 失败 1 次","进程已在运行，但还没有返回预期的 PONG。"],
      ["第二次检查","第 4 秒 · 失败 2 次","还没有达到 6 次连续失败阈值，客户端继续等待。"],
      ["装载完成","第 5 秒 · 可以响应","缓存已经能处理请求，健康状态还要等下一次探针确认。"],
      ["第三次检查","第 6 秒 · healthy","这次 PING 返回 PONG，检查命令以 0 退出。"],
      ["客户端","连接 cache · PONG","Compose 观察到健康状态后创建客户端，客户端通过服务名发出自己的 PING。"],
    ],
    quizzes: [
      ["一个迁移任务完成后应退出，API 只能在迁移成功后启动。应选择哪项条件？",["service_started","service_completed_successfully","service_healthy"],1,"完成型任务的成功信号是正常退出。启动顺序无法证明脚本已跑完，常驻服务的健康检查也不适合代替退出状态。"],
      ["探针每 3 秒执行一次，首次在第 3 秒。服务第 7 秒可用，探针耗时可忽略，允许 6 次失败。最早何时能检查到健康？",["第 7 秒","第 12 秒","第 9 秒"],2,"检查时刻是第 3、6、9 秒等。第 7 秒时应用已经可用，仍需等到第 9 秒那次检查。"],
    ],
    refs: [
      ["Compose 启停顺序","https://docs.docker.com/compose/how-tos/startup-order/"],
      ["依赖条件与重启","https://docs.docker.com/reference/compose-file/workload-spec/#depends_on"],
      ["健康检查的时间规则","https://docs.docker.com/reference/dockerfile/#healthcheck"],
      ["up 的等待选项","https://docs.docker.com/reference/cli/docker/compose/up/"],
    ],
  },
] satisfies Lesson[]
