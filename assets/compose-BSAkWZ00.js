const e=[{id:"c1.1",title:"Compose 如何给一组服务命名",page:0,lead:"两次测试都要启动 web 和 cache，能共用一份 compose.yaml 吗？先从项目名推算它们各自会连到哪张网络。",sections:[["先读模型，再数容器","把一个网站拆成 web 和 cache 两项服务。服务写明一类容器要用的镜像、命令、挂载和网络。同一服务可以有多个实例，例如两个 web 进程各占一个容器，仍归在同一个服务下。Compose 还要为这组服务管理网络和卷。把这份模型用项目名 `trial` 实例化，就有了一组可以一起查询、更新和停止的资源。"],["从 compose.yaml 得到有效配置",'在项目目录执行 `docker compose config`。CLI 读取文件、替换变量、合并配置并展开简写，先检查输出中的 name 和 services，再用 `docker compose up -d` 创建或更新服务。当前 Compose v5 沿用 `docker compose` 命令和 Compose Specification。旧示例常带的顶层 `version: "3.8"` 已过时，写上它会收到警告，也无法锁定解析规则。'],["按顺序寻找项目名","先看命令行的 `-p`，再看 `COMPOSE_PROJECT_NAME`，接着找配置顶层的 `name`。用多个 `-f` 时，以最后一个声明了 name 的文件为准。仍未指定就取项目目录的末级目录名，默认由第一个配置文件定位，可用 `--project-directory` 改变。没有指定配置文件时还可回退到当前目录名。显式项目名要以小写字母或数字开头，其余字符还可用短横线和下划线。"],["检查哪些资源仍会相撞","把同一文件分别交给 `-p ci17` 与 `-p ci18`。两个项目会各建默认网络，服务名都能叫 cache，各自在自己的网络里解析。默认命名的卷也受项目名区分。若两边都要求在同一宿主机上绑定 `127.0.0.1:18080`，第二个项目仍可能失败。检查冲突时逐一核对宿主端口、显式指定的资源名和外部资源。"]],example:{label:"在同一目录预览两个项目",lang:"yaml",code:`name: notes
services:
  web:
    image: nginx:alpine
  cache:
    image: redis:alpine
    volumes:
      - entries:/data
volumes:
  entries: {}`,result:"保存为 compose.yaml。执行 `docker compose -p ci17 config`，应看到项目 ci17、网络 ci17_default 和卷 ci17_entries。把 ci17 改成 ci18 再运行，资源名前缀随之变化。`docker compose -p ci18 config --services` 仍列出 web 和 cache。这些命令只解析配置。"},pitfall:"用 `-p` 启动后，查询同一项目也要保留相同参数。若 `docker compose ps` 看起来为空，先对比 `docker compose ls` 中的项目名和当前 config 的 name，再检查 Docker 上下文。",trace:[["项目目录","lab / compose.yaml","目录 lab 提供一个备用项目名。"],["读取文件","name = notes","文件里的显式名称优先于目录名 lab。"],["读取环境","项目名变量 = ci17","COMPOSE_PROJECT_NAME 已设置为 ci17，覆盖文件中的 notes。"],["命令行","-p ci18","CI 作业显式选择 ci18，优先级最高。"],["解析结果","ci18_default","web 与 cache 使用同一张默认网络。卷 entries 的实际名称也带 ci18 前缀。"]],quizzes:[["目录为 demo，文件写了 name: notes，环境变量把项目名设为 ci17。执行 docker compose -p test7 config，最终项目名是什么？",["notes","ci17","test7"],2,"显式参数 -p 优先于项目名环境变量和顶层 name。"],["两次作业已经指定不同项目名，哪一项仍可能相撞？",["都声明服务名 cache","都在同一主机发布 127.0.0.1:18080/tcp","都使用默认命名的卷 entries"],1,"默认网络和卷按项目命名，服务名在各自网络中解析。相同宿主地址上的同一 TCP 端口仍是共享资源。"]],refs:[["Compose 应用模型","https://docs.docker.com/compose/intro/compose-application-model/"],["项目名的优先级","https://docs.docker.com/compose/how-tos/project-name/"],["顶层 version 与 name","https://docs.docker.com/reference/compose-file/version-and-name/"],["查看合并后的配置","https://docs.docker.com/reference/cli/docker/compose/config/"],["Compose 版本沿革","https://docs.docker.com/compose/intro/history/"]]},{id:"c1.2",title:"build 和 image 怎样一起工作",page:0,lead:"刚改完首页，启动容器后为何仍看到旧内容？先判断这次用的是现成镜像，还是从本地源码构建的镜像。",sections:[["标出三条路径的起点","假设仓库根目录下有 compose.yaml、web/Dockerfile 和 web/site/index.html。`context: ./web` 以项目目录为起点，决定构建器能使用的本地文件范围。`dockerfile: Dockerfile` 相对该上下文定位。Dockerfile 中执行 `COPY site/ /usr/share/nginx/html/`，源路径同样从上下文根开始。若把上下文改为仓库根，就要一起核对 Dockerfile 和 COPY 的路径。"],["区分镜像名称和来源","`image` 写出目标镜像引用，例如 `notes-web:dev`。只写 image 时，Compose 可以复用本机已有镜像，或按策略向仓库拉取。加上 `build` 还提供了一条从源文件生成镜像的途径，构建结果可以打上 image 指定的标签。两者同时出现且省略 `pull_policy` 时，Compose 会先寻找可用镜像，仓库和本机缓存里都找不到才回到源码构建。"],["把希望的行为写进策略","本地开发要检查刚改的源文件，可用 `pull_policy: build` 明确要求执行构建。仅消费成品的服务可选 `always` 每次尝试拉取，或用 `missing` 在本机缺失时才拉取。`latest` 是后者的例外，仍会触发拉取。离线环境仅使用预备好的成品时可选 `never`，本机没有对应镜像就会失败。可变标签不保证两次拉取的内容相同。"],["从构建日志验证改动","要求构建后，BuildKit 仍能复用输入没有变化的步骤。若首页改动后 COPY 一直命中缓存，先确认实际上下文和 `.dockerignore`，再检查编辑的路径是否正好属于 COPY 的输入。`docker compose build --no-cache web` 用于排除步骤缓存影响。想刷新 Dockerfile 的基础镜像需另看构建的 `--pull`，它和服务自身的拉取策略作用在不同位置。"]],example:{label:"给本地构建结果加上固定的开发标签",lang:"yaml",code:`# web/Dockerfile 的两行内容
# FROM nginx:alpine
# COPY site/ /usr/share/nginx/html/
services:
  web:
    image: notes-web:dev
    pull_policy: build
    build:
      context: ./web
      dockerfile: Dockerfile`,result:"准备 web/site/index.html，把注释中的两条指令去掉井号后保存到 web/Dockerfile。`docker compose config --images` 列出 notes-web:dev。执行 `docker compose build web`，只改首页再构建一次，观察 COPY 是否重新执行。检查镜像中的文件可用 `docker compose run --rm web cat /usr/share/nginx/html/index.html`。"},pitfall:"重新构建完镜像，正在运行的旧容器仍引用原来的镜像内容。需要让 Compose 根据新镜像重建相应的服务容器。若路径上还有挂载，挂载内容会遮住镜像中刚复制的文件。",trace:[["本地源码","index.html = 第 2 版","仓库已有第 1 版的 dev 标签。只改文件不会更新镜像。"],["策略选择","pull_policy = build","本次明确要求构建，现成的 dev 标签不能替代这一步。"],["上下文","./web → site/","构建器从 web 下读取 COPY 的输入。检查首页是否被忽略。"],["缓存比较","COPY 输入已变","前面的构建步骤可以命中缓存，但第 2 版首页改变了 COPY 的输入。"],["生成镜像","notes-web:dev → 第 2 版","本地标签指向新镜像。已有容器仍在使用创建它时的内容。"],["重新创建","web 读到第 2 版","用新镜像创建 web，在没有同路径挂载时可以看到更新后的首页。"]],quizzes:[["上下文是 ./web，Dockerfile 和 site 目录都在 web 下。COPY 的源应怎么写？",["site/","web/site/","Dockerfile/site/"],0,"COPY 在上下文根中查找文件。写 web/site/ 会让它继续寻找第二层 web 目录。"],["本机已有 notes-web:dev，又想让 Compose 按当前源码执行构建，并允许复用没变的步骤，该怎么配置？",["只在服务写 pull_policy: always","把服务的 pull_policy 设为 build 并提供 build 配置","只把镜像标签改成 latest"],1,"build 要求执行构建流程，步骤缓存仍然可用。always 指向拉取行为，latest 也不能证明源码已经参与构建。"]],refs:[["Compose 构建规范","https://docs.docker.com/reference/compose-file/build/"],["镜像拉取策略","https://docs.docker.com/reference/compose-file/container-spec/#pull_policy"],["构建上下文和忽略规则","https://docs.docker.com/build/concepts/context/"],["构建命令的选项","https://docs.docker.com/reference/cli/docker/compose/build/"]]},{id:"c1.3",title:"服务 DNS 和端口发布的两条路径",page:0,lead:"浏览器能打开 127.0.0.1:18080，为什么另一个容器访问同一个地址却失败？从请求发出的位置开始画路径。",sections:[["为每个请求找出发点","在常见的本地桥接网络中，web 和 probe 都没有显式选择网络，Compose 会把它们接到项目的 default 网络。probe 里的程序可以通过 Docker 提供的 DNS 查询 `web`，得到它在这张网络上的地址。此时访问 `127.0.0.1` 会回到 probe 自己。宿主机浏览器通常也无法通过项目里的 DNS 查到 web。"],["先确认应用监听的地址","假设 web 中的 Nginx 在容器的所有 IPv4 接口上监听 TCP 80。probe 可以直接请求 `http://web:80/`，即使没有 ports 配置也能访问。如果应用只在 web 自己的回环接口上监听，DNS 虽然仍能解析，来自 probe 的连接却无法送到该监听套接字。`expose` 可以记录容器端口，无法代替应用监听或配置访问控制。"],["为宿主机单独开入口","写 `ports` 时用 `target` 标出容器端口，用 `published` 标出宿主机端口。本例把 `host_ip` 限在本机回环地址，让同机浏览器从 18080 转到 web 的 80。若省略 host_ip，默认可能在所有主机接口上发布。服务之间继续走 web:80，宿主机上的映射并没有让 Nginx 多监听一个 18080。"],["更新服务后重新解析","重建 web 时，新容器的地址可能改变，服务名可以保持。已有 TCP 连接仍指向原来的端点，断开后客户端应重新解析名称、重新连接，并限制重试次数。排查时从 probe 内试一次服务名，再从宿主机试一次发布端口。若第一条路径成功而第二条失败，就把注意力放在端口映射、宿主地址和本机访问规则上。"]],example:{label:"在项目内外请求同一个首页",lang:"yaml",code:`services:
  web:
    image: nginx:alpine
    ports:
      - target: 80
        published: "18080"
        host_ip: "127.0.0.1"
        protocol: tcp
  probe:
    image: busybox:1.38.0
    command: ["wget", "-qO-", "http://web:80/"]`,result:"在本地 Docker 环境执行 `docker compose up -d web`，等 Nginx 开始监听后运行 `docker compose run --rm probe`，应看到首页 HTML。`docker compose port web 80` 应显示 127.0.0.1:18080。在宿主机访问 `http://127.0.0.1:18080/` 可以看到同一页面。"},pitfall:"`docker compose run` 默认不会发布被运行服务声明的端口。临时跑 probe 无需发布端口。若用 run 临时跑 web 并期望宿主机能访问，需考虑 `--service-ports` 和已有端口冲突。",trace:[["探针容器","请求 web:80","probe 选择服务名和目标容器端口。"],["项目 DNS","web → 172.20.0.4","假设当前 web 在默认网络上分到了这个地址。"],["容器接口","172.20.0.4:80","Nginx 在 80 上监听，probe 无需绕到宿主机的发布端口。"],["本机浏览器","127.0.0.1:18080","第二个请求来自宿主机，命中了发布规则。"],["转发目标","web → TCP 80","这条规则把宿主机上的请求送往同一个 Nginx。"],["对照实验","省略 ports","重新创建 web 后，宿主机失去该入口。probe 仍能按服务名和 80 端口访问。"]],quizzes:[["web 监听容器的 80 端口，宿主机发布 18080。同一默认网络中的 probe 应优先访问哪里？",["127.0.0.1:18080","web:18080","web:80"],2,"服务 DNS 给出 web 的网络地址，目标是 web 正在监听的 80 端口。probe 的回环地址只指向自己。"],["probe 能解析 web，web 内访问自身 127.0.0.1:80 成功，probe 访问 web:80 却被拒绝。先检查哪项？",["web 是否只监听自己的回环地址","是否给 probe 发布了 80 端口","是否为 web 增加了 expose: [80]"],0,"应用只监听回环地址时，来自容器网络接口的连接匹配不到它。给客户端发布端口或补写 expose 都无法改变监听地址。"]],refs:[["Compose 网络与服务发现","https://docs.docker.com/compose/how-tos/networking/"],["ports 长格式","https://docs.docker.com/reference/compose-file/workload-spec/#ports"],["查询端口映射","https://docs.docker.com/reference/cli/docker/compose/port/"],["临时运行服务","https://docs.docker.com/reference/cli/docker/compose/run/"]]},{id:"c1.4",title:"用 depends_on 等到服务可用",page:0,lead:"缓存进程已经启动，客户端第一次 PING 仍然失败。怎样让 Compose 等到依赖真正能接请求？",sections:[["用时间线区分两个事件","假设缓存进程在第 0 秒开始运行，在第 5 秒才完成数据加载。`depends_on: [cache]` 能约束启动顺序，等价于要求依赖已启动的 `service_started`。如果客户端在第 1 秒就发起连接，仍可能失败。把启动命令改成先睡 5 秒也很脆弱，换一份数据或者一台负载更高的主机就会改变等待时间。"],["让探针验证最小可用能力","给 cache 配置 `healthcheck`，在其容器内执行一次只读 PING 并检查是否收到 PONG。`CMD` 使用参数数组直接执行程序，管道等语法要交给 `CMD-SHELL`。镜像中需有相应程序。退出码 0 表示此次检查成功，连续失败达到 `retries` 次才会标记为 unhealthy。`timeout` 限制单次耗时，`interval` 控制检查结束到下一次开始的间隔。"],["选择能表达依赖的条件","在客户端写 `condition: service_healthy`，Compose 会在创建它前等待 cache 通过健康检查。另一个常见依赖是一次性数据库迁移，这时可用 `service_completed_successfully`，要求迁移任务正常退出。启动慢的服务可以设置 `start_period` 让早期失败暂时不计入连续失败次数。若预热期内已经成功，之后的失败就开始计数。"],["规划启动后的故障处理","`docker compose up -d --wait` 可以让调用方等到有探针的服务健康、其余常驻服务运行，`--wait-timeout` 给这次等待设上限。依赖项中的 `restart: true` 针对显式 Compose 更新或重启依赖的操作。运行期间进程崩溃、引擎自动重启、已有连接中断，仍需要客户端自行重连、超时并做有限重试。"]],example:{label:"让一次性客户端在缓存健康后才发送 PING",lang:"yaml",code:`services:
  cache:
    image: redis:alpine
    healthcheck:
      test: ["CMD-SHELL", "redis-cli ping | grep -qx PONG"]
      interval: 2s
      timeout: 1s
      retries: 6
  client:
    image: redis:alpine
    depends_on:
      cache:
        condition: service_healthy
    command: ["redis-cli", "-h", "cache", "ping"]`,result:"执行 `docker compose up -d client`，再用 `docker compose logs client` 看 PONG，`docker compose ps -a` 会显示一次性客户端已成功退出，cache 仍在运行。要单独等待常驻缓存就绪，可执行 `docker compose up -d --wait --wait-timeout 30 cache`。"},pitfall:"在 cache 内探测回环地址只能证明本地命令执行成功。客户端使用的是跨容器连接，还会受到 DNS、监听地址、认证和网络状态影响。一次 PONG 也无法证明业务需要的数据已经完整。",trace:[["进程启动","第 0 秒 · running","假设缓存装载数据需要 5 秒，探针耗时忽略不计。客户端等待 service_healthy。"],["首次检查","第 2 秒 · 失败 1 次","进程已在运行，但还没有返回预期的 PONG。"],["第二次检查","第 4 秒 · 失败 2 次","还没有达到 6 次连续失败阈值，客户端继续等待。"],["装载完成","第 5 秒 · 可以响应","缓存已经能处理请求，健康状态还要等下一次探针确认。"],["第三次检查","第 6 秒 · healthy","这次 PING 返回 PONG，检查命令以 0 退出。"],["客户端","连接 cache · PONG","Compose 观察到健康状态后创建客户端，客户端通过服务名发出自己的 PING。"]],quizzes:[["一个迁移任务完成后应退出，API 只能在迁移成功后启动。应选择哪项条件？",["service_started","service_completed_successfully","service_healthy"],1,"完成型任务的成功信号是正常退出。启动顺序无法证明脚本已跑完，常驻服务的健康检查也不适合代替退出状态。"],["探针每 3 秒执行一次，首次在第 3 秒。服务第 7 秒可用，探针耗时可忽略，允许 6 次失败。最早何时能检查到健康？",["第 7 秒","第 12 秒","第 9 秒"],2,"检查时刻是第 3、6、9 秒等。第 7 秒时应用已经可用，仍需等到第 9 秒那次检查。"]],refs:[["Compose 启停顺序","https://docs.docker.com/compose/how-tos/startup-order/"],["依赖条件与重启","https://docs.docker.com/reference/compose-file/workload-spec/#depends_on"],["健康检查的时间规则","https://docs.docker.com/reference/dockerfile/#healthcheck"],["up 的等待选项","https://docs.docker.com/reference/cli/docker/compose/up/"]]}],o=[{id:"c2.1",title:"从 .env 插值到容器环境变量",page:0,lead:"MODE 同时出现在环境文件和服务配置里，临时运行时还能再覆盖一次。将配置解析和启动进程分成两步，就能预判应用会读到哪个值。",sections:[["第一步，替换配置中的占位符","先把终端的工作目录切到 compose.yaml 所在目录。假设 `.env` 写了 `TINT=teal`，当前 Shell 又导出了 `TINT=lime`。配置中出现 `${TINT}` 时，Shell 中的值优先。如果没有导出，可让 Compose 自动读取同目录的 .env，或用全局选项 `--env-file ./demo.env` 显式选择插值文件。传入多个 --env-file 时，后面的文件覆盖前面文件的同名项。"],["给空值和缺失值不同含义","`${TINT:-gray}` 在变量未设置或内容为空时都选 gray。改成 `${TINT-gray}`，只有未设置才用默认值，显式空字符串会保留。若缺值就不该继续，可写 `${TINT:?请填写主题色}`。用 `docker compose config` 看替换后的服务配置，`config --environment` 可以查看插值来源里的值。这两种输出都可能包含敏感信息，排查时只用演示数据。"],["第二步，组装容器的进程环境","`.env` 中的 TINT 不会自动出现在容器中。要向应用传值，可以在服务的 `environment` 中把插值结果赋给 MODE。还可以用服务级 `env_file` 读取文件里的键值对，多个文件按顺序读取，后面的同名键胜出。environment 对同名键优先，即使显式赋空也会覆盖 env_file。镜像里的 ENV 给这些来源都没有赋值的变量提供默认值。"],["观察最后一次覆盖发生在哪","`docker compose run --rm -e MODE=gold demo` 会为本次临时容器覆盖 MODE，已有服务和磁盘上的配置均不变。示例的命令中用 `$$MODE` 留下一个美元符号，让容器内的 sh 在真正运行时展开 `$MODE`。若只写一个美元符号，Compose 会先尝试在解析阶段替换它，打印的值可能根本没经过容器的环境变量。"]],example:{label:"把插值输入和应用变量分成两个名字",lang:"yaml",code:`# 可在同目录准备 .env，写入 TINT=teal
# 可选的 runtime.env 中写入 MODE=blue
services:
  demo:
    image: busybox:1.38.0
    env_file:
      - path: ./runtime.env
        required: false
    environment:
      MODE: "\${TINT:-gray}"
    command: ["sh", "-c", "echo $$MODE"]`,result:"没有 TINT 时执行 `docker compose run --rm demo` 得到 gray。准备注释中的两个文件并确保 Shell 未设置 TINT，此时得到 teal。再执行 `docker compose run --rm -e MODE=gold demo` 得到 gold。删除 environment 段、保留 runtime.env 后，普通 run 才会读到 blue。"},pitfall:"全局 `--env-file` 选择的是插值输入，服务里的 `env_file` 给容器设置变量。缺少服务环境文件通常会报错，示例特意用 `required: false` 允许文件缺失，因此做对照实验时也要核对文件是否真的存在。",trace:[["插值文件",".env → TINT=teal","本次准备了默认主题 teal，同时在 Shell 导出了 TINT=lime。"],["调用环境","Shell → TINT=lime","Shell 中的非空值优先，表达式不会用到默认的 gray。"],["合并配置","MODE=lime","environment 里的占位符已经替换。此时尚未启动任何容器。"],["容器环境","blue → lime","runtime.env 提供的 MODE=blue 被 environment 同名赋值覆盖。"],["临时运行","-e MODE=gold","这一次 run 额外指定了字面值 gold，覆盖服务配置。"],["容器内 sh","输出 gold","$$ 保留了运行时展开的机会。下次不带 -e 运行，MODE 又会是 lime。"]],quizzes:[["Shell 显式导出空字符串 TINT，配置使用 ${TINT:-gray}，.env 提供 teal。解析结果是什么？",["空字符串","gray","teal"],1,"Shell 的空值优先于文件，带冒号的默认表达式再把空值转换为 gray。去掉冒号才会保留这个空字符串。"],["镜像中 MODE=base，服务 env_file 中 MODE=blue，environment 中 MODE=lime。怎样只让一次临时命令使用 gold？",["执行 docker compose run --rm -e MODE=gold demo","只把 .env 里的 MODE 改成 gold","在 env_file 末尾再追加 MODE=gold"],0,"临时 run 的显式 -e 能覆盖同名服务环境。题中的 environment 已给定字面值，插值文件和服务环境文件都改不了它。"]],refs:[["变量插值与 .env","https://docs.docker.com/compose/how-tos/environment-variables/variable-interpolation/"],["进程环境变量的优先级","https://docs.docker.com/compose/how-tos/environment-variables/envvars-precedence/"],["转义和默认表达式","https://docs.docker.com/reference/compose-file/interpolation/"],["env_file 和 environment","https://docs.docker.com/reference/compose-file/container-spec/#env_file"]]},{id:"c2.2",title:"分发 configs 与 secrets",page:0,lead:"页面渲染器和后台任务都需要主题配置，只有后台需要令牌。怎样检查文件可见性，又不把令牌输出到日志？",sections:[["按用途拆开文件","主题、超时时间等普通配置可以放在 `configs`。配置项可从文件、环境变量、内联 content 或已有的外部配置读取。对令牌一类敏感值，使用 `secrets` 单独声明，常用来源有本地文件或调用 Compose 时的环境变量。把值留在受控来源里，避免写进 Dockerfile、镜像层或受版本控制的配置正文。"],["把来源和授权分开核对","顶层定义只给资源取名，并说明从哪儿读。要让 web 和 worker 都能读到主题，需要在各自服务下引用这项 config。再只给 worker 引用名为 trial 的 secret。Linux 容器使用短写法时，主题配置默认出现在 `/theme`，令牌出现在 `/run/secrets/trial`。长写法可用 source 选择资源、用 target 控制目标路径。示例让 worker 从 `/etc/theme.conf` 读到同一份主题。"],["约定由谁读取文件","应用必须主动打开目标文件。部分镜像支持形如 `PASSWORD_FILE` 的设置，用变量指定凭据文件路径，实际变量名和支持范围由镜像约定。Compose 不会自动把 secret 内容写入同名进程环境变量。实验中让 worker 用 `test -r` 和 `test -s` 检查文件可读且非空，让 web 用 `test ! -e` 验证文件不存在，日志只输出检查结果。"],["核对本地实现的边界","本地 Compose 可以用绑定挂载提供来自文件的 secret，这种来源下 `uid`、`gid` 和 `mode` 设置会被忽略。环境变量来源支持这些属性，但仍要从目标容器实际运行的用户身份验证读取权限。主机上的源文件权限、部署进程能读取哪些变量以及凭据轮换都需要单独管理。给资源加上 secret 名称并不会自动加密本地原件。"]],example:{label:"用无敏感性的占位值检查最小授权",lang:"yaml",code:`services:
  web:
    image: busybox:1.38.0
    configs: [theme]
    command:
      - sh
      - -c
      - |
        test -r /theme &&
        test ! -e /run/secrets/trial &&
        echo web-ok
  worker:
    image: busybox:1.38.0
    configs:
      - source: theme
        target: /etc/theme.conf
    secrets: [trial]
    command:
      - sh
      - -c
      - |
        test -r /etc/theme.conf &&
        test -r /run/secrets/trial &&
        test -s /run/secrets/trial &&
        echo worker-ok
configs:
  theme:
    content: "color=teal"
secrets:
  trial:
    environment: DEMO_TOKEN`,result:"先看 `docker compose config`。web 的简写可能只显示来源 theme，Linux 默认挂到 /theme。worker 则显式挂到 /etc/theme.conf。在 POSIX 终端执行 `export DEMO_TOKEN=sample`，再分别运行 `docker compose run --rm web` 和 `docker compose run --rm worker`，期望看到 web-ok 与 worker-ok。撤销 worker 的 trial 授权后，第二个命令会以非零状态退出。"},pitfall:"不要用打印文件内容的方式验证访问权限。这里的占位值没有真实用途。若应用需要凭据，必须确认它会在正确路径读取文件，也要考虑轮换后进程何时重新加载。",trace:[["顶层声明","theme 与 trial","一个 config 储存主题，另一个 secret 引用 DEMO_TOKEN，声明里没有放令牌值。"],["前端服务","web → theme","web 只获得普通配置。检查 /theme 是否能读。"],["后台服务","worker → 两项授权","同一份 theme 在 worker 中挂到 /etc/theme.conf。worker 还单独获得了 trial。"],["正向验证","worker-ok","worker 检查 /run/secrets/trial 非空，输出成功标记。"],["反向验证","web-ok","web 确认同一路径不存在，证明这次分配没有把 trial 交给 web。"]],quizzes:[["只在顶层声明了 trial 这个 secret，怎样让 worker 默认从 /run/secrets/trial 读取？",["给 worker 配置 env_file: trial","给 worker 写 environment: {trial: trial}","在 worker 服务下列出 secrets: [trial]"],2,"顶层声明来源，服务里的 secrets 指定接收者。env_file 和 environment 负责进程环境。"],["本地 Compose 用文件提供 secret，给它写了 uid、gid 和 mode。非特权进程仍读不到，首先检查哪里？",["检查主机源文件权限和容器实际用户","把 secret 的内容复制进普通 config","只把 mode 重复声明在第二份 Compose 文件里"],0,"文件来源使用绑定挂载，Compose 会忽略这里的所有者和权限重映射选项。检查真实文件权限和运行身份能定位问题。"]],refs:[["使用 Compose secrets","https://docs.docker.com/compose/how-tos/use-secrets/"],["Secret 来源","https://docs.docker.com/reference/compose-file/secrets/"],["Config 来源","https://docs.docker.com/reference/compose-file/configs/"],["服务授权与文件权限","https://docs.docker.com/reference/compose-file/container-spec/#secrets"]]},{id:"c2.3",title:"选择 bind、volume 和 tmpfs",page:0,lead:"一个导入任务需要原始文件、处理进度和中间文件。任务结束后，哪份数据要保留，谁负责管理它？",sections:[["先按生命周期选存储位置","把导入任务拆成三种访问。用户在宿主机上维护原始文件，容器只需读取。导入进度要跨容器重建保留，由引擎管理即可。排序中间文件只在当前任务运行期间有用，最好随任务停止消失。分别使用 bind、命名 volume 和 tmpfs，就能在挂载配置中读出数据归属。三处挂载都会暂时遮住目标路径中原有的镜像内容。"],["用 bind 明确给出主机路径","在本地项目里，`./input` 指向配置旁边的目录。用长格式明确写 `type: bind` 和 `read_only: true`，使进程不能通过这处挂载改写输入。短格式在主机源路径不存在时可能自动创建目录，输错路径反而像是拿到空数据。长格式的 `bind.create_host_path: false` 能把这种情况变成启动错误。"],["用稳定的卷名找回进度","顶层声明 `checkpoints`，在服务里把它挂到 `/state`。同一项目下的新容器再次引用它，就能读回早先写入的文件。常规 `docker compose down` 会保留命名卷，附加 `-v` 会请求删除项目声明的非外部命名卷及所附匿名卷。匿名卷即使幸存，下一次 up 也不会自动找到旧卷。外部卷要事先存在，Compose 不会随项目删除它。"],["给临时数据设容量边界","Linux 容器可在 `/scratch` 上挂载 tmpfs。示例把容量设为 8 MiB，也就是 8 × 1024 × 1024 字节。任务停止后这处挂载会被移除，下次启动得到空目录。写满容量会出现空间不足，主机还可能把内存页换出到交换空间。重要进度要及时落到持久卷，涉及敏感数据时还需评估主机交换策略。"]],example:{label:"用两次临时运行比较三处挂载",lang:"yaml",code:`# 本地 Linux 容器环境，事先创建 ./input 目录
services:
  importer:
    image: busybox:1.38.0
    volumes:
      - type: bind
        source: ./input
        target: /input
        read_only: true
        bind:
          create_host_path: false
      - type: volume
        source: checkpoints
        target: /state
      - type: tmpfs
        target: /scratch
        tmpfs:
          size: 8388608
volumes:
  checkpoints: {}`,result:"在新项目的 input 里放一个 sample.txt。执行 `docker compose run --rm importer sh -c 'touch /state/p17 /scratch/t17'`。再执行 `docker compose run --rm importer ls /input /state /scratch`，应看到 sample.txt 和 p17，临时文件 t17 已消失。两次都沿用同一项目名。"},pitfall:"`down -v` 可能移除仍有价值的数据，不要用它做日常验证。项目名变化也会改变默认命名卷的实际名称。找不到进度时，先对比两次 `docker compose config` 中 volumes 下的 name。",trace:[["输入目录","input/sample.txt","宿主机提供输入文件，importer 只读挂载到 /input。"],["写进度","/state/p17","第一次运行将标记写到项目命名卷 checkpoints。"],["临时缓冲","/scratch/t17","当前任务同时在容量 8 MiB 的 tmpfs 中写入临时标记。"],["任务退出","容器移除","run --rm 清理临时容器。tmpfs 的 t17 随停止消失，命名卷仍然存在。"],["第二次运行","sample.txt 与 p17","新容器使用同一宿主目录和同一命名卷，/scratch 中没有 t17。"]],quizzes:[["新容器必须继续读取导入进度，宿主机用户不需要直接编辑它。哪种方案最合适？",["项目命名卷挂载到 /state","把进度写入 /scratch 的 tmpfs","只写容器的可写层并使用 run --rm"],0,"命名卷能由同一项目的新容器按名复用。tmpfs 随停止清空，临时容器的可写层随移除消失。"],["希望输错 ./input 时立刻失败，避免自动创建空目录。应如何配置？",["使用短格式 ./input:/input:ro","长格式 bind 下指定 create_host_path: false","把 ./input 改成普通命名卷 input"],1,"只读选项限制容器写入。是否自动创建缺失的主机目录由绑定挂载的 create_host_path 控制。"]],refs:[["挂载长格式","https://docs.docker.com/reference/compose-file/container-spec/#volumes"],["命名卷与外部卷","https://docs.docker.com/reference/compose-file/volumes/"],["down 的清理范围","https://docs.docker.com/reference/cli/docker/compose/down/"],["Linux tmpfs 的行为","https://docs.docker.com/engine/storage/tmpfs/"]]},{id:"c2.4",title:"多网络连接和外部资源的边界",page:0,lead:"网关需要访问 API，API 需要访问数据库。怎样让网关不能直接通过服务名连到数据库，同时复用已有的入口网络？",sections:[["先画出允许的直接连接","把服务名写成三行，网络写成两列。front 只加入入口网络 edge，db 只加入后端网络 private，api 同时加入两张网。默认桥接模式下，front 可向 edge 上的 api 发请求，api 可在 private 上连接 db。front 与 db 之间没有共同网络。配置了显式 networks 的服务不会再自动加入默认网络，需要哪张网就把它列出来。"],["沿每一跳确认地址和协议","每条服务发现记录有网络范围。可以给 api 在 edge 上加别名 `notes-api`，只在这张网使用它。双网络连接让 api 拥有两个网络端点，应用仍需接收前端请求并主动发起数据库连接，Compose 不会自动替业务做转发。即使两条网络路径都通，也要继续核对监听端口、协议和数据库权限。"],["区分内部网络与外部资源","`internal: true` 让 private 成为与外部隔离的网络，适合只需要内部通信的服务。`external: true` 说明 edge 的生命周期由项目之外管理，Compose 会按 name 查找已经存在的网络，缺失就报错，项目停止清理时也不删除它。external 资源除了 name 不应再同时定义 driver 等创建参数。已接入其他项目的外部网络还可能出现同名服务或别名。"],["检查默认出口和绕行路径","api 接入两张网络时，`gw_priority` 较高的网络成为默认网关的选择，未指定时默认为 0。`priority` 影响连接顺序，不能用来指定默认出口或推断网卡名称。还要检查是否给 db 发布了宿主端口、是否有额外网络或代理能转发请求。网络分区只限制部分通信路径，数据库本身仍要认证并按业务授权。"]],example:{label:"只让 API 同时连接两张网",lang:"yaml",code:`services:
  front:
    image: nginx:alpine
    networks: [edge]
  api:
    image: nginx:alpine
    networks:
      edge:
        aliases: [notes-api]
        gw_priority: 1
      private: {}
  db:
    image: redis:alpine
    networks: [private]
networks:
  edge:
    external: true
    name: notes-entry
  private:
    internal: true`,result:"运行 `docker compose -p notes17 config`，查看 edge 的实际名称 notes-entry 和 private 的项目名 notes17_private。配置校验无需创建网络。实际启动前，Docker 引擎中必须已有 notes-entry，可先用 `docker network inspect notes-entry` 确认。本例用 Nginx 占位，展示网络关系，没有实现读写 Redis 的业务代码。"},pitfall:"外部网络只是由其他主体管理，并不等于公网。共享网络的其他成员也能访问其上的服务。若只希望单一项目可见，先检查该网络已有的成员，确认是否适合共享。",trace:[["解析项目","项目 notes17","edge 明确指定引擎里的实际名称 notes-entry，private 使用项目名前缀。"],["外部资源","查找 notes-entry","假设这张桥接网络已存在。若不存在，部署会在准备资源时失败。"],["入口网络","front 与 api","两者加入 edge。front 可以查询这张网络上的别名 notes-api。"],["后端网络","api 与 db","private 对外隔离，api 可在这张网络上找到 db。"],["直接访问","front 与 db 无交集","不考虑额外网络、发布端口或代理时，front 无法按服务名直接访问 db。"],["默认出口","api 选择 edge","edge 的网关优先级为 1，高于 private 的默认值 0。访问同网段 db 仍走后端网络。"]],quizzes:[["front 只接 edge，db 只接 private，api 同时接两张网。未发布端口，也没有额外路由。哪一项成立？",["front 可经 api 的双网卡自动获得 db 的 DNS 记录","api 能在 private 上解析 db，front 不能直接用该服务名访问 db","private 是 internal 网络，因此 api 也不能访问 db"],1,"网络名称解析有范围。同网成员可以通信，同时加入两张网的服务不会自动把一张网的 DNS 和流量转给另一张网。"],["edge 声明 external: true 且 name: notes-entry，引擎中没有这张网络。部署时会发生什么？",["Compose 创建 notes17_edge 作为替代","Compose 临时使用项目默认网络","Compose 报告外部网络不存在"],2,"外部资源由项目外部管理。Compose 按指定的实际名称查找，不会擅自创建替代网络。"]],refs:[["网络的 internal、external 与 name","https://docs.docker.com/reference/compose-file/networks/"],["服务网络、别名和网关","https://docs.docker.com/reference/compose-file/container-spec/#networks"],["Compose 多网络通信","https://docs.docker.com/compose/how-tos/networking/"],["外部资源的清理规则","https://docs.docker.com/reference/cli/docker/compose/down/"]]}],s=[{id:"c3.1",title:"用多份 Compose 文件覆盖配置",page:0,lead:"明明在开发配置里把 8080 改成了 9090，为什么两个端口都在工作？先把两份输入合成一份最终模型。",sections:[["把文件顺序写在命令里","在项目根目录运行 `docker compose -f compose.yaml -f env/dev.yaml config`。第一个文件提供基础配置，后一个叠加开发环境的差异。通常也可以让 Compose 自动寻找 compose.yaml 和可选的 compose.override.yaml。显式使用 -f 后，按命令里的清单和顺序推演，不要再把未列出的默认覆盖文件算进去。"],["先插值，再按字段合并","Compose 会先在每个文件里处理变量插值。合并映射时，未提到的键保留，冲突的普通标量以后者为准。列表一般追加，但 `command`、`entrypoint`、`healthcheck.test` 采用后一个文件的整条命令。若基础文件用必填变量表达式引用了缺失变量，后一个文件改写同一字段也可能来不及补救。"],["端口与挂载的身份不同","卷挂载按容器内的 target 区分。把 ./public 和 ./preview 先后挂到同一个 /site，最终只保留一个目标。端口要一起看主机 IP、容器端口、发布端口和协议。把 8080:80 换成 9090:80 时，两项的发布端口不同，默认都会保留。需要清空时可用 `!reset []`，需要整段替换时可用 `!override`。"],["用绝对路径检查推理","对这里的 -f 叠加，默认以第一份文件的目录解析相对路径。第二份虽然放在 env 里，./preview 仍指项目根下的 preview。显式指定 `--project-directory` 可以改变项目基准目录。提交前先检查 config 展开的端口、环境键和挂载源，再用 config -q 做语法与一致性检查。输出可能包含环境变量的实际值，分享前先脱敏。"]],example:{label:"把分隔线上下两段分别保存为注释所示文件",lang:"yaml",code:`# compose.yaml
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
    volumes: ["./preview:/usr/share/nginx/html:ro"]`,result:"在根目录运行 docker compose -f compose.yaml -f env/dev.yaml config。portal 仍使用 nginx:alpine。环境中保留 SITE=preview，删去 TRACE，仅发布 127.0.0.1:9090。删除 !override 再检查，就会同时看到 8080 和 9090。两次检查均无需启动容器。"},pitfall:"空列表按普通合并规则未必能消除原列表。!reset 和 !override 属于 Compose 的 YAML 标签，通用编辑器可能无法识别。用目标版本的 docker compose config 核对结果。配置通过也无法证明目标端口空闲或挂载源内容正确。",trace:[["命令输入","基础 → env/dev.yaml","按 -f 顺序装入配置，默认路径基准在基础文件所在目录。"],["映射字段","SITE 变为 preview","后一个文件改写同名键，未提到的 image 保持原值。"],["清除环境键","TRACE 已移除","!reset null 将原键清除，没有把字符串 null 传给进程。"],["端口列表","只剩 9090 → 80","!override 要求整段替换，跳过按端口组合追加的规则。"],["挂载目标","html ← ./preview","两个挂载指向同一个容器路径，后一个挂载源生效。"],["最终检查","1 服务 · 1 个端口","查看展开后的模型，核对发布 IP、端口和宿主机绝对路径。"]],quizzes:[["去掉示例的 !override，其他内容不变，模型里会有什么？",["只剩 9090","8080 与 9090 都保留","两个端口指向相同 target，合并必然报错"],1,"端口身份还包含 published，两项不同。若想只保留指定列表，需要整段覆盖。"],["根目录为 /demo，覆盖文件在 env 目录，未改项目目录。./preview 指向哪里？",["/demo/preview","/demo/env/preview","由容器的工作目录决定"],0,"用 -f 叠加时，相对路径默认以基础文件所在目录为准。独立 include 的路径规则另算。"]],refs:[["多文件顺序与路径","https://docs.docker.com/compose/how-tos/multiple-compose-files/merge/"],["合并规则、!reset 与 !override","https://docs.docker.com/reference/compose-file/merge/"],["各文件的插值时机","https://docs.docker.com/reference/compose-file/interpolation/"]]},{id:"c3.2",title:"用 profiles 选择服务和临时任务",page:0,lead:"网页每天都要运行，检查工具只想偶尔用一次。怎样只启动它需要的依赖，退出后又不留下临时容器？",sections:[["先划分默认成员和可选成员","未声明 profiles 的服务在普通 `docker compose up` 中默认启用。带 profiles 的服务只要有一个名字与已启用的集合相交，就可以加入本次模型。可以重复传 --profile，或设置用逗号分隔的 COMPOSE_PROFILES。它负责选择成员，修改某个服务的端口或命令仍应使用覆盖配置。"],["区分启用一组和点名一个","假设 site 常驻，probe 和 console 都属于 tools。执行 `docker compose --profile tools up`，整组都参与。若直接点名 `docker compose up probe`，即使没开启 tools，Compose 也可以选中 probe，并启动它声明的 site 依赖。同组的 console 不会因为共享组名而被顺带启动。跨组依赖应检查所需服务是否也可用。"],["run 另起容器，exec 进入已有容器","`docker compose run --rm probe` 按服务定义新建一次性容器。命令行追加的命令可替换默认 command，原有 entrypoint 仍可能影响参数。run 默认不发布该服务声明的端口，确有需要才加 --service-ports。--rm 在结束后移除这次的容器，依赖服务仍可继续运行。若只想在已经启动的实例内执行检查，用 exec。"],["识别新版本的 jobs 边界","从 Compose 5.8 起，顶层 `jobs` 能描述手动触发或定时运行的任务。它仍是实验能力，需要 Engine 29.10 或更高版本，并启用 jobs 扩展。任务需要声明 triggers，且不能与服务同名。下面使用普通 services 加 run，适合只需执行一次、读取退出码的场合，无需启用该扩展。"]],example:{label:"一次性读取首页 · 两个工具共享 tools 组",lang:"yaml",code:`services:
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
    command: ["sleep", "3600"]`,result:"在新项目中，docker compose config --services 只列出 site。加 --profile tools 再查能看到三个服务。docker compose run --rm probe 会先等 site 健康，再通过服务名请求首页。预期打印 ready 并以 0 退出，console 没有启动。"},pitfall:"run --no-deps 会跳过依赖的启动。不要把它当作通用提速手段。若 site 尚未就绪，probe 很可能直接失败。run --rm 清理一次性容器，不会撤销它对共享卷或数据库的写入。",trace:[["普通 up","site × 1","tools 未启用，默认成员只有网页服务。"],["显式 run","点名 probe","probe 虽属于 tools，直接点名使它本次可用。"],["依赖检查","site · starting","读取 depends_on，等待 site 通过容器内部的 HTTP 检查。"],["网络就绪","site · healthy","探针成功，允许一次性容器开始执行。"],["临时容器","GET / → ready","通过项目网络访问 site:8080，不需要向宿主机发布端口。"],["退出清理","退出 0 · site 保留","移除 probe 的一次性容器，同组 console 始终未启动。"]],quizzes:[["未开启 tools，直接运行 run --rm probe。谁会参与？",["只有 probe，依赖总会被忽略","同组全部工具","probe 及它的 site 依赖"],2,"点名选中目标，Compose 处理它声明的依赖。同组身份不会把 console 也带上。"],["要在已有 site 实例里查看 /tmp/index.html，应优先用什么？",["docker compose exec site cat /tmp/index.html","docker compose run --rm site cat /tmp/index.html","docker compose config --profiles"],0,"exec 在已有容器里执行。run 新建容器，无法直接看见原实例可写层中的临时文件。"]],refs:[["profiles 与显式目标","https://docs.docker.com/compose/how-tos/profiles/"],["run 的端口、依赖与清理","https://docs.docker.com/reference/cli/docker/compose/run/"],["按健康状态等待依赖","https://docs.docker.com/reference/compose-file/workload-spec/"],["实验性的 Compose jobs","https://docs.docker.com/reference/compose-file/jobs/"]]},{id:"c3.3",title:"用 Watch 决定同步、重启或重建",page:0,lead:"改一行 HTML 后希望立刻看到结果，改启动脚本后希望进程重新读取，改基础镜像后需要重新构建。三类变更应当走哪条路？",sections:[["先判断谁会读取这个文件","在服务里用 `develop.watch` 声明监听规则，运行 `docker compose up --watch` 开始开发。能在每次请求时读取最新文件的静态服务器，通常只需 sync。若程序只在启动时读取配置，则只复制文件还不够。sync+restart 先同步再重启，restart 单独使用时不会复制文件。"],["决定变化要保留到哪一层","sync 将宿主机上的改动写入现有容器的目标路径，镜像本身没有变化。sync+exec 还可以在同步后执行应用提供的重载命令。修改 Dockerfile 或依赖清单时，可用 rebuild 重新构建镜像并替换容器。构建上下文和 Dockerfile 必须真的包含相关文件，否则重建完成也拿不到新内容。"],["把监听范围缩到必要的目录","path 按项目目录解析，规则内的 ignore 模式按该规则的 path 计算。若 path 是 ./public，要排除 ./public/drafts，就写 drafts/。还应检查构建上下文中的 .dockerignore。不要把宿主系统生成的二进制依赖整体同步进另一个平台构建的容器。已有容器开始新一轮监听时，可用 initial_sync 核对初始内容。"],["从文件和进程两端排查","同步需要镜像中有 stat、mkdir、rmdir 等工具，容器用户也需要能写入目标目录。可以在构建时通过 COPY --chown 设置恰当所有者。若页面没有变化，先查 Watch 有无检测事件，再看容器内目标内容和应用是否重读，最后排除浏览器缓存。文件已经更新时，无需先改端口配置。"]],example:{label:"本地静态站点 · 准备 public/index.html、start.sh 与 Dockerfile",lang:"yaml",code:`services:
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
          path: ./Dockerfile`,result:'在 public/index.html 写入 hello。start.sh 使用 LF 换行，内容为 exec httpd -f -p 8080 -h /site。Dockerfile 依次写四行，分别是 FROM busybox:1.37、COPY public/ /site/、COPY start.sh /start.sh、CMD ["sh", "/start.sh"]。执行 docker compose up --watch，访问 http://127.0.0.1:8080/。改首页并刷新，看到新内容。再改启动脚本，观察先同步后重启的记录。'},pitfall:"ignore 只排除对应监听动作。若构建时 COPY 把 drafts 一起复制进了镜像，文件仍可能存在。私密内容应从构建上下文和同步范围中同时排除。Watch 用于开发，正式发布要把验证过的改动重新构建进镜像。",trace:[["初次构建","镜像 A · 容器 1","把初始网页与启动脚本装入镜像，容器启动 HTTP 服务。"],["保存首页","HTML v1 → v2","文件位于 public，且不在 drafts 排除范围内。"],["同步文件","容器 1 · 进程未换","sync 更新 /site/index.html，下一次读取返回 v2。"],["修改脚本","脚本 v2 · 同一容器","先更新 /start.sh，再重启容器以载入新的启动逻辑。"],["调整构建","镜像 A → 镜像 B","Dockerfile 变化匹配 rebuild，重新执行构建并利用可复用的缓存。"],["替换实例","容器 2 · 新进程","本例构建结果已改变，新的服务容器从镜像 B 启动。"]],quizzes:[["配置文件在容器可写层里，进程只在启动时读取。哪条规则同时解决两个环节？",["restart","sync","sync+restart"],2,"restart 本身不复制文件，sync 本身不让进程重读，组合动作按顺序完成两步。"],["规则 path 为 ./public，ignore 为 drafts/。保存 public/drafts/a.html 会怎样？",["触发整个镜像重建","该同步规则跳过它","删除容器里同名文件"],1,"排除模式相对于监听根目录。跳过本次事件也不会清除先前由镜像带入的文件。"]],refs:[["Compose Watch 的开发流程与依赖","https://docs.docker.com/compose/how-tos/file-watch/"],["develop.watch 动作和监听范围","https://docs.docker.com/reference/compose-file/develop/"],["docker compose watch 命令","https://docs.docker.com/reference/cli/docker/compose/watch/"]]},{id:"c3.4",title:"用 scale 增加副本并分配端口",page:0,lead:"只有一个实例时服务正常，扩到三个就出现名称冲突或端口占用。什么可以由所有副本共享，什么必须逐个分配？",sections:[["分清逻辑服务和实际实例","一个 service 提供一份容器定义。把 scale 设为 2，Compose 按同一模板创建两个实例，各自拥有进程、网络命名空间和容器可写层。若还配置了 deploy.replicas，两处数量必须一致。命令行 `docker compose up -d --scale worker=3` 可以在本次操作中覆盖文件的默认值，原文件不会随之改写。"],["先检查固定名字","Compose 生成的容器名会区分项目、服务和实例序号。若用 `container_name` 把名称锁成同一个 worker-main，一个 Docker 守护进程无法同时登记多个同名容器。Compose 因此不允许把这种服务扩成多个副本。项目网络中的客户端优先使用逻辑服务名，避免依赖具体容器名和临时 IP。"],["再检查宿主机监听地址","本例使用普通桥接网络。多个容器都监听内部 8080 没有问题。若都要求发布同一个 127.0.0.1:9080/tcp，第二份绑定就会冲突。只供内部服务访问时，完全可以不发布。确实需要逐个调试，可让运行时动态分配主机端口。对外需要单一入口时，更方便的是由独立代理统一接收请求并更新后端列表。"],["扩容后验证业务能否并行","用 `docker compose ps` 核对运行中的实例数，也可用 `docker compose scale worker=3` 调整服务规模。容器数量增加不等于吞吐量按比例提高。队列消费者需要确认机制和幂等处理，共用卷的多写者需要协调，长连接也可能一直落在同一个实例。单机上的所有副本还共享同一台主机的故障风险。"]],example:{label:"两个内部 HTTP 副本 · 无固定容器名或宿主端口",lang:"yaml",code:`services:
  worker:
    image: busybox:1.37
    scale: 2
    command:
      - sh
      - -c
      - hostname > /tmp/index.html && exec httpd -f -p 8080 -h /tmp
    expose: ["8080"]`,result:"在独立练习项目里运行 docker compose up -d --scale worker=3，再查 docker compose ps worker，预期三个实例运行。用 docker compose exec --index 2 worker wget -qO- http://127.0.0.1:8080/ 访问第 2 个容器自己的进程，会返回该容器的主机名。宿主机无需绑定 8080。"},pitfall:"expose 只声明容器端口，不发布主机端口，也不负责访问控制。若要限制开发入口的可达范围，明确指定绑定地址。动态发布时用 docker compose port --index 2 worker 8080 查询实际映射，本例没有发布，不能得到这样的映射。",trace:[["服务声明","worker · scale 2","共享一个镜像和启动命令，默认需要两个实例。"],["本轮选项","--scale worker=3","命令行把目标提高到三个，文件里的默认值不变。"],["分配名称","实例 1、2、3","未设置固定 container_name，三个实例可分别登记。"],["网络空间","三处监听 8080","每个进程都在自己的容器网络空间内绑定端口。"],["宿主机","发布端口 0 个","expose 不建立主机映射，没有人竞争同一个宿主端口。"],["定向检查","实例 2 返回主机名","使用 exec --index 2，确认请求到达预期的容器。"]],quizzes:[["去掉固定容器名后仍无法扩成三个实例，清单为每个副本发布 127.0.0.1:9080:8080。原因是什么？",["内部端口 8080 只能出现一次","宿主地址与端口组合发生竞争","一个服务只能使用一个镜像"],1,"容器内部监听彼此独立，发布到同一个宿主地址、端口和协议才会冲突。"],["文件写 scale: 2，本次 up --scale worker=3 成功。哪项判断成立？",["文件被永久改成 3","三个副本一定运行在不同机器上","当前目标为 3，文件仍保留 2"],2,"命令行覆盖本次服务规模。普通 Compose 仍在所连接的 Docker 主机上工作。"]],refs:[["服务数量与固定容器名","https://docs.docker.com/reference/compose-file/services/"],["工作负载的端口发布与 expose","https://docs.docker.com/reference/compose-file/workload-spec/"],["up 的命令行覆盖","https://docs.docker.com/reference/cli/docker/compose/up/"],["按序号查询发布端口","https://docs.docker.com/reference/cli/docker/compose/port/"]]}],r=[{id:"c4.1",title:"结合 ps、日志与事件查启动失败",page:0,lead:"网页容器显示 Running，依赖它的检查程序却迟迟没有开始。怎样判断故障在主进程、健康检查，还是服务间的连接？",sections:[["先确认正在看哪一个项目","进入项目目录，用与启动时相同的 -p、-f 和 profile 参数检查。先跑 `docker compose config -q`，排除模型错误，再用 `docker compose ps -a` 查看包含已停止实例的状态。列表中没有目标时查服务选择和启动输出。若容器已退出，看退出码。若进程仍在运行，则继续看 Health 字段。"],["把一段时间内的信号排到一起","用 `docker compose logs --timestamps --since 10m --tail 80 origin` 取得应用标准输出和标准错误。另一个终端运行 `docker compose events --json`，在复现前开始记录创建、启动、健康状态变化与退出事件。同名服务重建后容器 ID 会变，应按时间和具体实例对应日志。事件帮助还原顺序，应用日志用来解释原因。"],["检查命令在容器内部运行","healthcheck 的 CMD 形式直接执行参数数组，CMD-SHELL 通过容器里的 shell 解释。镜像必须有探测工具。容器内的 127.0.0.1 指向它自己，探测时使用进程实际监听的容器端口。start_period 为慢启动保留宽限，之后连续失败达到 retries 会标记 unhealthy。一次成功可以把状态恢复为 healthy。"],["判断谁在等待","短写 depends_on 表达启动依赖。需要等服务可用时，长写条件 `service_healthy` 会在启动依赖方之前等待检查通过。有限任务可按 service_completed_successfully 等待成功退出。健康状态本身不会让普通单机 Compose 自动重启仍在运行的进程，启动后的依赖中断还要靠客户端重连等机制处理。"]],example:{label:"故障练习 · 有意让健康检查访问错误的容器端口",lang:"yaml",code:`services:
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
    command: ["wget", "-qO-", "http://origin:8080/"]`,result:"在独立练习项目执行 docker compose up -d，等待检查结束，预期依赖失败。对照 ps -a 和 origin 日志，再执行 docker compose exec origin wget -qO- http://127.0.0.1:8080/，应得到 ok。只把 test 的 8081 改为 8080，重新 up -d 后 reader 应读到 ok 并正常退出。用 ps -a 查看它的退出码。"},pitfall:'应用日志可能没有健康检查的输出。先用 docker compose ps -q origin 找到运行中的容器 ID，再用 docker inspect --format "{{json .State.Health}}" 加上该 ID 查看探测记录。这里的 reader 只执行一次，退出 0 是成功信号。',trace:[["进程启动","origin · running","标准输出显示 listening-8080，主进程尚未退出。"],["第一次探测","8081 · 失败 1 次","健康检查访问了无人监听的端口，尚未达到失败阈值。"],["第二次探测","unhealthy · 失败 2 次","检查连续失败，状态发生变化。主进程仍在 8080 上运行。"],["依赖条件","reader 未启动","service_healthy 没有满足，不能用 reader 的空日志推断它执行失败。"],["对照检查","8080 返回 ok","在同一个容器内改查实际端口，确认主进程可以响应。"],["修正配置","healthy · reader 退出 0","用 up 应用新的检查配置，依赖通过，读取任务完成。"]],quizzes:[["origin 正在运行且 unhealthy，应用日志没有异常。最有用的下一条证据是什么？",["主机剩余镜像数量","健康检查的实际命令和最近输出","Compose 文件有多少行"],1,"探测程序可能不存在或访问了错误端口。应用自己的日志未必能记录尚未到达它的请求。"],["普通 ps 没显示 reader，ps -a 显示退出 0，日志有 ok。怎样判断？",["按此例任务已经成功","所有退出都应设为自动重启","必须给 reader 映射一个主机端口"],0,"reader 是一次性读取任务，预期完成后退出。正常退出和持续运行要按服务职责区分。"]],refs:[["ps 的状态与已退出实例","https://docs.docker.com/reference/cli/docker/compose/ps/"],["日志时间与截取范围","https://docs.docker.com/reference/cli/docker/compose/logs/"],["项目事件流","https://docs.docker.com/reference/cli/docker/compose/events/"],["依赖条件与健康检查","https://docs.docker.com/reference/compose-file/workload-spec/"],["HEALTHCHECK 的失败阈值和宽限期","https://docs.docker.com/reference/dockerfile/#healthcheck"]]},{id:"c4.2",title:"分清重启、更新与卷的生命周期",page:0,lead:"把环境变量从 blue 改成 green 后，restart 仍然读到 blue。怎样让配置生效，同时保住容器积累的数据？",sections:[["退出以后谁来重启","服务级 restart 把进程退出后的策略交给 Docker Engine。默认 no 不自动重启，on-failure 只对非零退出生效，可限制重试次数。always 和 unless-stopped 都会尝试恢复退出的容器。两者在手动停止后的守护进程重启时有区别，always 会再次启动，unless-stopped 会尊重先前的停止意图。"],["区分旧实例与新定义","`docker compose restart` 重新启动已有容器，创建时写入的环境变量仍是原值。用 `docker compose up -d` 让 Compose 对照当前模型，发现服务配置或所用镜像发生变化时，可以替换容器并保留已挂载的卷。改了本地构建输入时还要重建镜像，例如 up -d --build。上游同名镜像更新也要核对实际拉取策略和镜像 ID。"],["把四种数据分开记账","容器可写层随该容器删除而消失。具名卷由卷名标识，普通 down 默认保留，可在项目名和卷名保持一致时重新接上。匿名卷默认也可能留在磁盘上，但下次 up 缺少稳定名字去自动复用。绑定挂载直接引用宿主路径，数据寿命由宿主文件系统决定。外部卷的生命周期由项目以外的管理者负责。"],["先预测操作影响，再验证恢复","`docker compose stop` 只停止容器，之后可用 start 恢复，旧容器身份和可写层都还在。普通 down 会移除项目服务容器及其管理的网络。附带 -v 还会移除项目声明管理的具名卷和附着的匿名卷，外部卷不由它移除。持久化只解决容器替换问题，重要数据仍需备份和恢复演练。"]],example:{label:"在独立项目里对照临时文件与具名卷",lang:"yaml",code:`services:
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
  records: {}`,result:"首次 up -d 记录 blue。把清单改成 green 后执行 docker compose restart recorder，仍追加 blue。再执行 docker compose up -d，容器因配置变化被替换。用 docker compose exec recorder cat /records/colors 查看三行 blue、blue、green，新容器的 /tmp/current 只有 green。这里假设使用空白卷且没有额外重启。"},pitfall:"示例用两个美元符号让 Compose 保留一个给容器内的 shell 展开。项目名变化也可能让你挂到另一份具名卷。排查时先核对容器 ID、卷名和挂载点，避免为了尝试恢复而删除旧卷。实验中的移除卷操作只在浏览器内模拟。",trace:[["首次创建","容器 A · 环境 blue","启动命令追加一条记录，项目具名卷共有一行。"],["编辑清单","目标改为 green","文件内容变了，容器 A 的创建配置尚未改变。"],["重启实例","容器 A · 卷 2 行","旧实例重新执行原命令，第二行仍是 blue。"],["应用更新","容器 B · 卷 3 行","up 发现环境值不同，重建实例，挂回相同具名卷并写入 green。"],["普通 stop","B 停止 · 卷 3 行","进程停止，容器可写层与卷都还在。"],["普通 down","容器 0 · 卷 3 行","移除项目容器后可写层消失，具名卷仍保留已有记录。"]],quizzes:[["只修改环境变量，然后执行 restart，为什么仍然得到旧值？",["restart 沿用已有容器的创建配置","环境变量只能写入 Dockerfile","具名卷禁止变更环境变量"],0,"要对照新模型替换实例，应使用 up 应用变化。卷是否存在与环境变量的创建时机无关。"],["普通 down 后，使用相同项目名和清单再次 up。哪份数据最适合跨容器复用？",["旧容器的 /tmp 文件","没有稳定名称的匿名卷","项目声明的 records 具名卷"],2,"普通 down 保留具名卷，下次按稳定名称复用。匿名卷即便仍在，也不会自动重新挂接。"]],refs:[["Engine 重启策略与手动停止","https://docs.docker.com/engine/containers/start-containers-automatically/"],["restart 的配置边界","https://docs.docker.com/reference/cli/docker/compose/restart/"],["up 如何替换已有实例","https://docs.docker.com/reference/cli/docker/compose/up/"],["stop 与再次启动","https://docs.docker.com/reference/cli/docker/compose/stop/"],["down 对容器、网络和卷的影响","https://docs.docker.com/reference/cli/docker/compose/down/"]]},{id:"c4.3",title:"锚点、extends 与 include",page:0,lead:"两项服务共享环境变量，另一个小组又维护了一整套缓存组件。哪一种复用方式能把需要的内容带过来，又不会意外多出一个服务？",sections:[["只复用几行映射","以 x- 开头的扩展字段可以存放可复用的配置片段。YAML 用 & 定义锚点，用 * 引用，`<<` 把引用的映射合并到当前映射。当前显式写出的同名键优先。锚点的作用范围是同一个 YAML 文档，不能靠另一个 -f 文件引用前一个文档里的锚点。扩展字段本身不会启动服务。"],["把合并放在真正需要的层级","YAML 映射合并只处理这一层的键。如果模板中有完整 environment，而使用者在服务层合并模板后又给出新的 environment，原来的整张环境表可能被替掉。想只重写一个变量，就像下面一样把锚点放在环境表上。列表不能用同样的 `<<` 语法逐项拼接，环境变量应采用键值映射。"],["继承一个已有服务","`extends` 按服务名引用同一文件或外部文件的服务配置，允许按 Compose 的规则覆盖或合并字段。示例中的 inspector 继承 base 的镜像与环境键。base 也写在当前 services 里，所以它本身仍是一个服务。若改从外部模板文件继承，只会复用目标定义。其依赖的具名卷、网络和其他服务需要在当前模型中补齐。"],["接入一整个子项目","用顶层 `include: [./cache/compose.yaml]` 可以装入另一个应用模型，其中的服务、卷、网络都会进入当前模型。子项目按自己的项目目录解析相对路径，例如 ./data 默认落在 cache/data。include 在当前 -f 文件合并之后处理，遇到同名资源不要指望自动合并。先协调命名，再通过 config 检查展开后的引用。"]],example:{label:"环境字段使用 YAML 合并，检查服务继承 base 的其余配置",lang:"yaml",code:`x-env: &common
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
    command: ["printenv", "ROLE"]`,result:"运行 docker compose config，base 的 LEVEL 是 info，inspector 的 LEVEL 是 debug。两者都有 LANG=C 和相同镜像。inspector 的命令只保留 printenv ROLE。用 docker compose config --services 核对会列出 base 和 inspector，没有名为 x-env 的服务。"},pitfall:"同文件的 base 是实际服务。若只是为了保存参数而不希望产生容器，优先使用 x- 扩展配合锚点。extends 不能循环引用。include 会引入完整配置，接入外部文件前要核对构建来源、宿主路径和权限。",trace:[["解析锚点","common · 2 个键","记录 LANG 和 LEVEL 这份映射，暂时没有创建任何服务。"],["展开 base","环境键 2 → 3","把公共映射合入 environment，再增加 ROLE=main。"],["继承服务","inspector ← base","extends 找到同文件的 base，带入镜像和环境映射等字段。"],["覆盖字段","LEVEL=debug","检查服务改写 LEVEL 和 ROLE，未提到的 LANG 仍为 C。"],["替换命令","printenv ROLE","新命令取代 sleep，不会把两组参数串起来。"],["查看模型","2 个服务 · 1 种镜像","同文件 base 仍存在，x-env 只作为复用片段。"]],quizzes:[["只想在一份 YAML 里复用环境变量，不希望为模板启动实例，怎样做？",["把模板写成默认启用的服务","使用 x- 扩展和映射锚点","用 include 引入整套依赖"],1,"扩展字段不会成为服务。把映射合并放在 environment 内，可以逐键覆盖。"],["外部服务模板引用了名为 cache 的卷，只通过 extends 复用服务。还要检查什么？",["当前模型是否声明所需卷","是否已经给卷配置主机端口","两个文件的锚点名字是否相同"],0,"extends 复用目标服务配置，引用资源仍要单独满足。include 才会整体引入子项目的资源。"]],refs:[["YAML 片段与映射合并","https://docs.docker.com/reference/compose-file/fragments/"],["x- 扩展字段","https://docs.docker.com/reference/compose-file/extension/"],["extends 的继承与引用范围","https://docs.docker.com/reference/compose-file/workload-spec/#extends"],["include 与子项目目录","https://docs.docker.com/reference/compose-file/include/"]]},{id:"c4.4",title:"Compose 到 Kubernetes",page:0,lead:"一份能启动两个网页副本的 Compose 清单，到了集群里怎样获得稳定入口、正确的就绪判断和可验证的更新过程？",sections:[["先写迁移验收条件","Compose 可以用于单机部署。若服务需要跨节点替换、滚动发布或精细的权限边界，先把这些目标写成可检查的行为。单机上的三个副本共用主机故障域。Docker Swarm 用服务和任务做集群编排，`docker stack deploy` 使用旧版 Compose v3 文件格式，不能假定最新 Compose 规范中的每项能力都适用。"],["按运行职责拆分对象","先用 docker compose config 检查最终模型并保护其中的敏感值。构建步骤移到交付流水线，发布集群可拉取的镜像。无状态长驻服务可用 apps/v1 Deployment 管理副本，Service 用标签选择后端。有限任务可评估 batch/v1 Job，周期任务用 CronJob。完成条件、重试次数与并发策略都要另外核对。"],["重新定义启动和入口","Compose 的 depends_on 没有一一对应的跨 Deployment 启动顺序。应用要能在依赖离线时重试。readinessProbe 决定常规服务流量能否使用该副本，startupProbe 可保护慢启动，livenessProbe 只应在重启有助于恢复时使用。默认 ClusterIP 限定在集群网络内，对外 HTTP 入口还需已有的 Gateway 与 HTTPRoute 等设施。"],["先演练数据和故障，再切换","宿主目录不能直接等同于可跨节点使用的存储。逐项确认 PVC、存储类、访问模式和数据复制方案，在隔离环境验证恢复。Kompose 的 `kompose convert` 可生成初稿，必须复查不支持的字段、选择器、资源请求、凭据处理和就绪条件。切换前记录旧入口与数据回退方案，并验证某副本失效后客户端的实际响应。"]],example:{label:"Kubernetes 目标清单 · 将内部网页服务拆成副本控制和服务发现",lang:"yaml",code:`apiVersion: apps/v1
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
  ports: [{port: 8080, targetPort: http}]`,result:"假设源服务有两个副本，进程监听 80，目标是集群内访问 portal:8080。这里的 Service 通过命名端口 http 找到 80。两个副本就绪后，预期关联的 EndpointSlice 合计有两个就绪地址。用 kubectl get endpointslices -l kubernetes.io/service-name=portal -o yaml 核对。清单没有配置公网入口。"},pitfall:"该最小示例只覆盖无状态 HTTP 服务。演练用的镜像标签可变，生产交付应记录验证过的镜像摘要。两个副本未必分布在两台机器上，若验收要求跨节点容错，还需评估拓扑分布约束、可用容量与故障演练。",trace:[["原始需求","portal · 副本 2","整理进程监听端口、健康检查和内部访问地址，先定义可观察结果。"],["工作负载","Deployment · 2","为两个无状态副本提供统一模板，标签保持 app=portal。"],["发现服务","8080 → http → 80","Service 以稳定名称接收连接，按命名端口定位容器。"],["就绪探测","已就绪 1 / 2","第一个副本能响应首页，第二个仍在启动。"],["端点核对","可用地址 1 → 2","第二个副本也通过检查，等待关联切片与转发规则同步。"],["迁移验收","内部请求成功","从同命名空间访问 portal:8080，再按原需求单独验证外部入口与故障恢复。"]],quizzes:[["Kompose 生成的清单里没有原来的 depends_on。应怎样处理？",["按 YAML 文件顺序保证服务始终可用","把所有服务都放进同一容器","核对依赖语义，设计就绪检查与客户端重试"],2,"不同工作负载会独立推进。即使启动顺序正确，依赖也可能在运行期间失效。"],["此例两个 Pod 都已就绪，但公网仍无法访问，最直接的原因是什么？",["Service 默认采用 ClusterIP，尚未提供外部入口","Deployment 只能创建一个可用副本","targetPort 不支持命名端口"],0,"ClusterIP 提供集群内的稳定入口。对外发布还要按环境配置网关或负载均衡等能力。"]],refs:[["Compose 的生产部署边界","https://docs.docker.com/compose/how-tos/production/"],["Swarm stack 使用的文件格式","https://docs.docker.com/engine/swarm/stack-deploy/"],["Kompose 转换支持表","https://kompose.io/conversion/"],["Kubernetes 迁移示例","https://kubernetes.io/docs/tasks/configure-pod-container/translate-compose-kubernetes/"],["Service 的发现和端口映射","https://kubernetes.io/docs/concepts/services-networking/service/"],["Kubernetes 启动、就绪与存活探针","https://kubernetes.io/docs/concepts/workloads/pods/probes/"]]}];export{o as a,s as b,e as c,r as d};
