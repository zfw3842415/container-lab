import type { Lesson } from '../../model'

export default [
  {
    id: "k2.1",
    title: "PID 命名空间里的进程一号",
    page: 17,
    lead: "容器内看到 PID 1，宿主机却把同一个程序标成 4182。哪一个进程号才是真的？",
    sections: [
      ["先区分文件和进程","磁盘上的可执行文件保存指令和静态数据。运行一次，内核便要管理一份执行状态，包括进程号、虚拟地址空间、寄存器现场、打开的文件和调度信息。同一个文件启动两次，可以分别处理两份输入。普通 Linux 容器里的程序也由运行节点的内核调度，给它换一个根目录并不会额外启动一套内核。"],
      ["一个任务可以有多套编号","Linux 将一部分系统资源按命名空间划分。通过带 `CLONE_NEWPID` 标志的 clone 创建子进程时，子进程会成为新 PID 命名空间中的第一个进程。外层仍能给它分配一个普通编号。父空间可以观察子空间中的进程，反方向则受限。容器通常还会挂载与该 PID 空间匹配的 procfs，这样 `ps` 根据 `/proc` 看到的列表才与局部编号一致。"],
      ["一号进程为何特殊","新空间的 PID 1 承担初始化职责，需要妥善处理信号、回收被交给它的孤儿进程。它一旦退出，内核会终止这个 PID 空间内其余进程。只把服务放到后台再让入口脚本结束，容器可能立刻退出。可以让入口脚本最后用 `exec` 把自己替换成服务，或选用合适的 init 进程。容器完全可以有多个工作进程，重点在谁代表服务的生命周期。"]
    ],
    example: {
      label: "Linux Docker · 默认 PID 隔离 · 同时观察内外编号",
      lang: "bash",
      code: "id=$(docker run -d --rm busybox:1.37.0 sleep 45)\ndocker container inspect -f '{{.State.Pid}}' \"$id\"\ndocker exec \"$id\" sh -c 'cat /proc/1/comm; echo \"shell=$$\"; ps'\ndocker wait \"$id\"",
      result: "在 POSIX shell 中连续执行。引擎侧显示宿主 PID，容器内 PID 1 的名称是 sleep，临时 shell 另有编号。约 45 秒后 sleep 正常完成，wait 通常打印 0，容器自动移除。"
    },
    pitfall: "如果 Docker 引擎运行在虚拟机或远端，外层 PID 属于那台 Linux 主机。启用了 --init 时 PID 1 可能是辅助进程，使用宿主 PID 模式也会改变结果。",
    trace: [
      ["引擎主机","分配 PID 4182","运行时为 sleep 建立新的 PID 命名空间，外层编号仅为示例。"],
      ["容器视角","sleep = PID 1","同一进程在自己的空间中是首个成员。"],
      ["诊断命令","shell = PID 7","exec 在现有容器中启动新进程，可以读取一号进程的名称。"],
      ["诊断结束","PID 7 退出","sleep 仍运行，临时 shell 的退出没有结束容器。"],
      ["计时完成","PID 1 退出，状态 0","主进程结束，运行时报告退出状态并按选项清理。"]
    ],
    quizzes: [
      ["宿主 PID 4182 和容器 PID 1 可能指向什么？",["运行在两个内核的两个副本","同一任务在两层 PID 空间中的编号","两个碰巧同名的镜像层"],1,"PID 的解释依赖观察者所在的命名空间。"],
      ["入口脚本把服务放到后台后立即退出，容器也随即退出。优先检查什么？",["仓库标签是否过期","容器分配的 IP 是否变动","谁是 PID 1，是否仍在等待服务"],2,"独立 PID 空间的初始化进程一旦退出，其余进程会被终止。"]
    ],
    refs: [
      ["Docker · 容器启动与 PID 模式","https://docs.docker.com/reference/cli/docker/container/run/"],
      ["Linux 手册 · PID 命名空间","https://man7.org/linux/man-pages/man7/pid_namespaces.7.html"],
      ["Linux 手册 · 各类命名空间","https://man7.org/linux/man-pages/man7/namespaces.7.html"]
    ]
  },
  {
    id: "k2.2",
    title: "用 cgroup 计算 CPU 时间配额",
    page: 21,
    lead: "机器有八核，容器里也能看到八核。为什么任务的总吞吐量却只相当于半个核？",
    sections: [
      ["资源视图和使用预算","PID 命名空间限制进程查找范围，网络命名空间提供独立接口和端口视图。即使彼此看不见，两个程序仍可能竞争物理 CPU。普通容器共享宿主内核，虚拟机通常有各自的客户机内核。两者的隔离层次不同。Linux 用控制组 cgroup 汇总组内进程的使用量，并按层级施加限制，子组即使没有显式上限，也可能受祖先组的预算约束。"],
      ["把微秒换成核数","在 cgroup v2 中，`cpu.max` 的两个字段分别是组在一个周期可用的 CPU 时间和周期长度，单位均为微秒。读到 `50000 100000` 时，持续负载平均最多约用半核。若两个线程在两个核上同时执行，理想化计算只需 25 毫秒墙钟时间就耗尽 50 毫秒的合计预算。用完后可能被限流，直到下一周期补足。CPU 权重则影响竞争时的相对份额，语义不同。"],
      ["让读数互相印证","检查 `cpu.stat` 中的 nr_periods、nr_throttled 与 throttled_usec 在负载前后的增量，再对照响应时间。单次累计值不能解释刚发生的延迟。内存同样有自己的控制器，`memory.current` 展示当前用量，`memory.max` 给出硬限制，回收失败时有可能引发组内 OOM。只根据通用监控工具展示的宿主总内存来配置应用堆大小，容易超过真正可用的预算。"]
    ],
    example: {
      label: "Linux Docker · 仅读取实验容器的 v2 配置",
      lang: "bash",
      code: "docker run --rm --cpus=0.5 --memory=128m busybox:1.37.0 sh -c '\n  cd /sys/fs/cgroup || exit 1\n  stat -fc %T .\n  if test -r cpu.max && test -r memory.max; then\n    cat cpu.max memory.max cpu.stat\n  else\n    echo \"Check cgroup version and controllers\"\n  fi\n'",
      result: "在支持相应控制器、使用私有 cgroup 命名空间的常见 v2 环境，首先读到 cgroup2fs，随后可见 50000 100000 和 134217728。后者为 128 × 1024 × 1024 字节。一次短读取没有触发限流也符合预期。"
    },
    pitfall: "书中 cgroup v1 常把配额与周期分别放在 cpu.cfs_quota_us 和 cpu.cfs_period_us。v2 合并为 cpu.max，第一项 max 表示本级未设配额。Kubernetes 自 v1.35 弃用 cgroup v1，默认 kubelet 在这类节点上拒绝启动。新实验机请选启用 cgroup v2 的 Linux 发行版，使用 systemd 管理控制组。",
    trace: [
      ["周期起点","0 ms，预算 50 ms","两个始终可运行的线程各占一个核，暂不计调度开销。"],
      ["并发计算","10 ms，余额 30 ms","两个线程合计消耗 20 毫秒 CPU 时间。"],
      ["配额耗尽","25 ms，余额 0 ms","两个核同时执行 25 毫秒，累计达到 50 毫秒。"],
      ["限流等待","80 ms，仍待运行","即使机器有空闲核，本组也可能被暂停到周期结束。"],
      ["周期刷新","100 ms，预算 50 ms","下一轮获得配额，长期平均上限约为半核。"]
    ],
    quizzes: [
      ["cpu.max 为 20000 100000，持续负载的平均上限约为多少？",["0.2 核","整机算力的 20%","2 核"],0,"时间预算与周期的比值是等效核数，不能再乘宿主机核数。"],
      ["怎样判断刚才的请求变慢是否与 CPU 限流有关？",["观察 ps 能看到多少进程","比较请求前后 cpu.stat 限流计数和延迟","只读一次宿主总内存"],1,"累计限流计数的增量与时间窗口对应，结合延迟才有诊断意义。"]
    ],
    refs: [
      ["Kubernetes · cgroup v2 检测及迁移","https://kubernetes.io/docs/concepts/architecture/cgroups/"],
      ["Linux 内核 · cgroup v2","https://docs.kernel.org/admin-guide/cgroup-v2.html"],
      ["Docker · 容器资源限制","https://docs.docker.com/engine/containers/resource_constraints/"]
    ]
  },
  {
    id: "k2.3",
    title: "rootfs、联合挂载与写时复制",
    page: 27,
    lead: "两个容器都从同一镜像读取配置。甲改完再删掉文件，为什么乙还能读到最初的内容？",
    sections: [
      ["隔离挂载再选择根目录","新建挂载命名空间时，初始挂载表通常继承自原空间。单做这一步，进程仍可能看到相同文件。运行时还要准备新的根文件系统 rootfs，调整挂载传播，切换进程所见的根，再按需挂上 `/proc` 等虚拟文件系统。`chroot` 能改变绝对路径的解析起点，单独使用无法完成这套隔离。一个动态链接的程序还依赖加载器和共享库，只有可执行文件时可能连入口都进不去。"],
      ["多层如何拼成一个目录","镜像把文件系统变更组织为有序的层。Docker Engine 29 全新安装默认使用 containerd 镜像存储和快照器。旧版升级而来的节点可能仍用 overlay2 驱动。以下用 Linux OverlayFS 建模。只读下层保存基础文件，容器有自己的可写上层，应用从合并视图访问。上下层都有同名普通文件时，应用看到上层内容。多个容器可以复用同一组下层，按需保存差异。镜像的默认命令、环境变量等配置也属于制品信息，不能靠列出根目录推断出来。"],
      ["沿一次改写追踪字节","甲首次以写方式打开只在下层的普通文件，通常会触发 copy-up，把文件复制到上层再改。甲删除它时，文件系统还需用 whiteout 遮挡下层同名文件，否则旧文件又会显现。乙有自己的上层，仍能读原文。大文件即使只改几个字节，也可能产生显著复制开销。频繁写入的数据适合评估独立卷，并用实际工作负载测量。"]
    ],
    example: {
      label: "本地 Docker · 比较文件变化和镜像原文",
      lang: "bash",
      code: "docker info --format '{{json .DriverStatus}}'\ndocker pull alpine:3.25.1\nid=$(docker create alpine:3.25.1 sh -c '\n  echo lab >> /etc/alpine-release\n  tail -n 1 /etc/alpine-release\n  rm /etc/alpine-release\n  test ! -e /etc/alpine-release\n')\ndocker start -a \"$id\"\ndocker diff \"$id\"\ndocker run --rm alpine:3.25.1 cat /etc/alpine-release\ndocker rm \"$id\"",
      result: "首行若包含 io.containerd.snapshotter.v1，表示使用 containerd 快照器。只在新建实验容器里改动版本文件，输出 lab，diff 应出现 D /etc/alpine-release，另一容器仍读出原始 Alpine 版本。diff 反映最终变化，不保留每次写入的历史。"
    },
    pitfall: "书中 AUFS 目录和初始化层属于历史实现。现代快照器保存 whiteout 的方式也可能不同。用 docker diff 观察语义即可，无需修改引擎内部目录。",
    trace: [
      ["共享下层","release = 3.25.1","两个实验容器的初始视图都来自相同基础文件。"],
      ["容器甲","上层新增 1 个副本","追加操作触发写时复制，原文件继续保留在下层。"],
      ["甲的视图","末行 = lab","上层文件覆盖同路径下层文件的显示。"],
      ["甲的删除","diff 显示 D","合并视图隐藏原路径，上层保存删除语义。"],
      ["容器乙","release = 3.25.1","乙不读取甲的上层，仍能打开原文件。"]
    ],
    quizzes: [
      ["只创建新的挂载命名空间，为什么还能看到原系统的文件？",["新空间的初始挂载表可能从原空间复制","所有镜像的根目录都指向同一个目录","PID 命名空间会恢复这些文件"],0,"还要准备根文件系统并切换视图，挂载命名空间本身不生成新文件。"],
      ["下层有 a，甲删除 a 后为何不会重新看见下层的 a？",["删除动作修改了所有镜像副本","镜像被自动重建","上层记录了对下层同名条目的遮挡"],2,"合并时要识别删除标记，乙没有这条标记。"]
    ],
    refs: [
      ["Docker · containerd 镜像存储与升级差异","https://docs.docker.com/engine/storage/containerd/"],
      ["Linux 内核 · OverlayFS","https://docs.kernel.org/filesystems/overlayfs.html"],
      ["Linux 手册 · 命名空间","https://man7.org/linux/man-pages/man7/namespaces.7.html"]
    ]
  },
  {
    id: "k2.4",
    title: "Dockerfile、exec 与卷的边界",
    page: 36,
    lead: "构建时写的文件、主进程启动后写的文件、诊断命令读到的文件，分别属于谁？",
    sections: [
      ["构建阶段留下什么","当前 Linux 引擎默认使用 BuildKit 构建。先用 `docker buildx version` 确认 CLI 插件可用。从 `FROM` 选择基础镜像开始，`WORKDIR` 为后面的相对路径指定目录，`COPY` 把构建上下文中的文件带进去，`RUN` 在构建阶段执行并留下文件变化。`ENTRYPOINT` 和 `CMD` 还可以只更新镜像配置。使用 JSON 数组形式时，入口程序与默认参数会组合执行。运行镜像时追加的参数通常会替换 CMD。需要变量展开或管道时才显式调用 shell，并注意信号能否到达应用。"],
      ["进入运行中的容器","`docker exec` 让运行时再启动一个进程，使用目标容器已有的命名空间等上下文。Linux 提供 `setns` 等机制加入已有命名空间。新进程可以观察相同挂载和网络，但它有自己的变量和当前目录。在诊断 shell 中执行 export 无法改写已经运行的主进程环境。容器主进程结束，后来启动的诊断程序也无法维持这个容器。"],
      ["一条路径可以通向别处","把卷挂到 `/data` 后，应用沿这条路径读写的是卷中的文件。绑定挂载由用户选择宿主路径，命名卷由引擎管理。挂载会遮住目标目录原有内容，Docker 默认把镜像目录中的初始文件复制到新挂入的空卷。若希望保留空目录，可在 `--mount type=volume` 中指定 `volume-nocopy`。提交容器文件变化时，挂载卷的内容不会随 `docker commit` 进入镜像。迁移时要把制品和业务数据分别核对。"]
    ],
    example: {
      label: "本地 Docker · 主进程写卷，另一个容器复查",
      lang: "bash",
      code: "vol=$(docker volume create)\nid=$(docker run -d --rm -v \"$vol:/data\" busybox:1.37.0 \\\n  sh -c 'echo 17 > /data/count; sleep 15')\ndocker exec \"$id\" cat /data/count\ndocker wait \"$id\"\ndocker run --rm -v \"$vol:/data:ro\" busybox:1.37.0 cat /data/count\ndocker volume rm \"$vol\"",
      result: "在空闲的本地引擎中连续执行。首次 exec 读到 17，wait 返回 0，第二个容器只读挂载同一卷也读到 17。最后一行仅回收本次新建的空白实验卷，输出卷名。"
    },
    pitfall: "若手工分行执行超过 15 秒，容器可能先结束。可在全新实验中调长 sleep。实际数据卷的删除会丢失内容，切勿把实验变量替换为已有卷名。",
    trace: [
      ["新建数据卷","卷 V，文件数 0","引擎分配独立存储，记录随机卷名。"],
      ["运行容器甲","V:/data，写入 17","应用写入挂载点，数据落在 V 上。"],
      ["诊断进程","读取 count = 17","exec 使用相同的挂载视图，读取结果后退出。"],
      ["容器甲退出","甲移除，V 仍在","具名卷的生命周期独立于本次容器。"],
      ["运行容器乙","只读挂载，读到 17","在新容器中复查数据，再单独清理实验卷。"]
    ],
    quizzes: [
      ["Dockerfile 中使用数组形式的 ENTRYPOINT 和 CMD，运行时额外参数通常替换谁？",["构建用的 RUN","CMD 提供的默认参数","整个根文件系统"],1,"数组形式下，入口程序仍保留，启动参数可以覆盖默认 CMD。"],
      ["甲已移除，乙仍能读到 17，原因是什么？",["两个容器都挂载了同一个独立卷","exec 自动提交了镜像","同名路径自动在容器间同步"],0,"读写都经过卷 V。共享路径字符串本身不能共享数据。"]
    ],
    refs: [
      ["Docker · BuildKit 构建后端","https://docs.docker.com/build/buildkit/"],
      ["Docker · Dockerfile 指令","https://docs.docker.com/reference/dockerfile/"],
      ["Docker · exec 语义","https://docs.docker.com/reference/cli/docker/container/exec/"],
      ["Docker · 数据卷","https://docs.docker.com/engine/storage/volumes/"]
    ]
  }
] satisfies Lesson[]
