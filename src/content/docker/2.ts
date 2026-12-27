import type { Lesson } from '../../model'

export default [
  {
    id: "d2.1", title: "用 Namespace 解释进程的六种视图", page: 8,
    lead: "同一个程序在外面叫 6201，进到容器却成了 1。除了进程号，还能单独改变哪些观察结果？",
    sections: [
      ["按资源种类找证据","Linux 给不同类别的资源分别维护命名空间。一个进程同时属于多个空间，两个进程可能共用网络，却看见不同的挂载表。在同一台机器上，对仍在运行的两个进程分别读取 `/proc/<pid>/ns/` 下的同名链接。类型和编号一致，说明此刻共享这类空间。容器名、主机名、IP 一样都无法替代这个证据。"],
      ["主机名、消息和端口","UTS 隔离主机名和 NIS 域名。IPC 隔离 System V 消息队列、共享内存、信号量和 POSIX 消息队列。Network 隔离接口、路由、端口等网络资源。两组服务在独立网络空间内都能监听 8080。若让它们共享网络空间，并用相同协议绑定同一地址和端口，通常第二个会报地址占用。改主机名对此无效。"],
      ["PID 和挂载表要配合","PID 空间按层次编号，祖先空间可以看到后代进程。新空间的首进程承担 PID 1 的职责，包括回收被它收养的子进程。Mount 空间隔离挂载表，创建时可复制原来的挂载关系。`ps` 通常扫描 procfs，若沿用旧挂载，就可能看到与自身 PID 不相符的列表。运行器要在新空间里安排与之配套的 procfs。"],
      ["用户身份还要经过映射","User 空间的 `uid_map` 三列依次是内部起点、外部起点、连续长度。以直接父空间为参照，`0 100000 65536` 使内部 UID 7 对应外部 100007。文件权限还取决于挂载和属主。读运行器源码时，`clone` 可为子进程创建指定空间，`unshare` 可拆分指定资源，`setns` 可加入已有空间。PID 空间有特殊规则，后两者对后续子进程生效。普通容器是否启用用户映射需通过配置核实。Linux 的 userns-remap 与无根模式是两种不同配置，不能默认所有容器都已启用示例映射。"],
    ],
    example: {
      label: "只读检查当前 Linux 进程", lang: "sh",
      code: "p=$$\nfor kind in uts ipc pid mnt user net; do\n  readlink \"/proc/$p/ns/$kind\"\ndone\ncat \"/proc/$p/uid_map\"\ngrep '^NSpid:' \"/proc/$p/status\"",
      result: "逐行看到类似 net:[4026531992] 的标识。NSpid 可能有一列或多列，取决于这个 procfs 可以展示的层次。把 p 改成同机另一个有权查看的进程号，即可按类型比对。",
    },
    pitfall: "六种空间来自原书的讲解范围，现代 Linux 还可能列出 cgroup、time 等条目。Docker Engine 启用 userns-remap 时不能采用 containerd 镜像存储。观察结果与默认安装不同时，先查当前节点配置。",
    trace: [
      ["宿主视图","服务 PID 6201","宿主为服务分配 6201，它是新 PID 空间里的首进程。"],
      ["容器视图","服务 PID 1","服务调用 getpid 得到 1，此时只有一个服务进程。"],
      ["用户映射","7 → 100007","把同一进程的内部 UID 加上父空间映射偏移量。"],
      ["网络空间","net 42 · :8080","服务在编号 42 的网络空间监听 TCP 8080。"],
      ["第二个副本","net 51 · :8080","第二个副本处于独立网络空间，因此能在内部监听相同端口。"],
    ],
    quizzes: [
      ["A 和 B 的 uts 链接相同，net 链接不同，能得出什么结论？",["它们共享端口表","它们共用主机名空间","它们可以直接读取彼此的消息队列"],1,"UTS 与网络、IPC 各有自己的标识。判断消息队列还需要单独检查 IPC。"],
      ["映射行为 0 100000 65536，内部 UID 23 在直接父空间是多少？",["100023","65559","100000"],0,"内部偏移量为 23，在映射范围内，外部起点加偏移量得到 100023。"],
    ],
    refs: [
      ["Linux 命名空间总览","https://man7.org/linux/man-pages/man7/namespaces.7.html"],
      ["PID 空间与 procfs","https://man7.org/linux/man-pages/man7/pid_namespaces.7.html"],
      ["Docker 镜像存储与用户映射限制","https://docs.docker.com/engine/storage/containerd/"],
    ],
  },
  {
    id: "d2.2", title: "读懂 cgroup 的层级和资源账本", page: 20,
    lead: "一个容器里有三个进程，内存上限为 128 MiB。怎样验证上限约束的是整组工作，而每个进程又实际属于哪一组？",
    sections: [
      ["先把进程归组","把同一任务的主进程和工作进程放入同一个控制组，内核就能按组做资源核算。cgroup 是树上的节点，控制器定义某类资源的规则，层级把节点组织成父子关系。子进程出生时通常继承父进程所在的组。把父进程事后移入另一组，已经运行的孩子不会自动跟过去。这是运行器要在业务开始前完成归组的原因。"],
      ["用 cgroup v2 核对本机环境","当前实验以 v2 的统一层级为准。先看 `docker info` 的 Cgroup Version 和 Cgroup Driver，再检查 `/sys/fs/cgroup/cgroup.controllers`。在使用 systemd 的 v2 主机上，Docker 默认使用 systemd 驱动和私有 cgroup 空间。`0::/` 常是容器所见子树的根，宿主仍可能施加祖先限额。可用 `memory.max` 和 `memory.current` 核对上限与用量。"],
      ["把 Docker 参数还原成数字","`--memory=128m` 对应 128 × 1024 × 1024，即 134217728 字节。三个进程共用这份预算，内核还可能统计文件缓存等开销。v2 下 `memory.high` 主要触发回收和节流，`memory.max` 是硬限制。出现延迟时先读 `memory.events` 中 high、max 和 oom_kill 的增量，超过 high 未必发生进程终止。"],
      ["Go 运行器如何落地","在受委托的子树内，先确认父层开放了目标控制器。运行器创建专属目录，用 `os.WriteFile` 将十进制上限写到已存在的控制文件，再向 cgroup.procs 写入父侧观察到的子进程 PID。每次写入都检查错误，读回上限与成员，再通知等待中的子进程继续。写权限、控制器缺失和父层上限都能让看似正确的参数失效。"],
    ],
    example: {
      label: "在采用 cgroup v2 的 Docker 环境内查账", lang: "sh",
      code: "docker info --format '{{.CgroupVersion}} {{.CgroupDriver}}'\ndocker run --rm --memory=128m busybox:1.38.0 sh -c '\n  cat /proc/self/cgroup\n  cd /sys/fs/cgroup || exit 1\n  cat cgroup.controllers\n  cat memory.max memory.current\n  cat memory.events\n'",
      result: "假设容器使用私有 cgroup 命名空间且该组挂在 /sys/fs/cgroup。上限应显示 134217728，当前用量随时间变化。事件文件中的计数应结合前后两次采样判断。",
    },
    pitfall: "Engine 29 已弃用 cgroup v1，旧主机仍可能使用。原书的 memory.limit_in_bytes 和 memory.usage_in_bytes 属于 v1，不能直接拿到 v2 查询。v2 的 memory.max 读到 max，只表示本层没有硬上限。",
    trace: [
      ["父层预算","任务池 256 MiB","父层还承载其他任务，所有孩子合计要遵守父层限制。"],
      ["任务配置","组 A · 128 MiB","引擎为 A 设置 134217728 字节的本地上限。"],
      ["进程归组","PID 6201 → A","主进程在开始业务前进入 A，新建的两个子进程继承分组。"],
      ["首次采样","3 进程 · 96 MiB","从组的计量文件读到 100663296 字节，包含计入这一组的缓存。"],
      ["再次采样","A · 120 MiB","本地距上限尚有 8 MiB。要估计实际余量，还要读父组的总用量。"],
    ],
    quizzes: [
      ["父组上限 256 MiB，当前已用 252 MiB，子组本地还差 8 MiB 到上限。假设其他用量不变且无回收，还能增加多少？",["128 MiB","8 MiB","4 MiB"],2,"父组只剩 4 MiB，增加量要同时满足两层限制。"],
      ["一组里只有主进程，两个老工作进程仍在原组，最合理的解释是什么？",["主进程在派生子进程后才被迁移","内存控制器只能计量首进程","PID 空间阻止了子进程继承分组"],0,"继承发生在创建时。事后迁移单个进程不会把它已经派生的所有进程随之迁移。"],
    ],
    refs: [
      ["Linux 内核 cgroup v2 文档","https://docs.kernel.org/admin-guide/cgroup-v2.html"],
      ["Docker 资源约束","https://docs.docker.com/engine/containers/resource_constraints/"],
      ["cgroups v1 与 v2 手册","https://man7.org/linux/man-pages/man7/cgroups.7.html"],
      ["Docker 在 cgroup v2 上的默认行为","https://docs.docker.com/engine/containers/runmetrics/"],
      ["Docker 已弃用的 cgroup v1 接口","https://docs.docker.com/engine/deprecated/"],
    ],
  },
  {
    id: "d2.3", title: "OverlayFS 与 AUFS 写时复制", page: 26,
    lead: "两个容器从同一镜像读取配置。A 改了一行再删除文件，为什么 B 始终读到旧值？",
    sections: [
      ["先手算一次查找","联合文件系统把多棵目录树按优先级呈现在一个挂载点。假设只读基础层 L0 存有 `/etc/color`，内容为 blue。上面的只读更新层 L1 在同一路径写入 green。最上面是空的可写分支 A。读合并路径时，从 A 往下找，命中 L1 后得到 green。若上、下层都是同名目录，其中不同名字的文件还可以一起出现。"],
      ["第一次修改发生在哪里","在传统 AUFS 的分支模型里，从合并目录修改只读分支上的普通文件，会先把需要的内容复制到高优先级可写分支，随后修改该副本。这个过程叫 copy-up。A 把 green 改成 red，L1 仍是 green。另一个容器 B 有独立的上层，读到的仍是 L1。若改动的是大文件中的几个字节，首次写入的成本可能远超改动量。"],
      ["删除也会留下记录","若只删掉 A 里的副本，下层的 green 会重新出现。联合文件系统用 whiteout 标记在上层遮住下层同名项目，所以 A 再次打开会报文件不存在。若要阻止整个目录继续合并下层子项，还可以用不透明目录语义。不同文件系统和镜像层归档有不同编码，判断行为先看合并视图，再看差异记录。"],
      ["在当前引擎上辨认快照后端","AUFS 已从 Docker Engine 移除，原书的 diff、layers、mnt 分别表示分支内容、层关系和合并挂载点。Engine 29 起全新安装默认用 containerd 镜像存储，常用 `overlayfs` 快照器。升级安装通常延续原有的 `overlay2` 经典存储驱动。两者都可借助 Linux OverlayFS，管理层与磁盘布局不同。用 `docker info -f '{{.DriverStatus}}'` 检查是否出现 `io.containerd.snapshotter.v1`。"],
    ],
    example: {
      label: "可在 Python 3 运行的分层查找模型", lang: "python",
      code: "base = {\"color\": \"blue\"}\npatch = {\"color\": \"green\"}\na, b = {}, {}\n\ndef read(top, key):\n    for layer in (top, patch, base):\n        if key in layer:\n            return layer[key]\n    return None\n\nprint(read(a, \"color\"))\na[\"color\"] = \"red\"\nprint(read(a, \"color\"), read(b, \"color\"))\na[\"color\"] = None\nprint(read(a, \"color\"), read(b, \"color\"))",
      result: "依次输出 green、red green、None green。这里用 None 代表遮挡标记。模型演示同名文件查找，未实现实际文件复制、目录合并和权限检查。",
    },
    pitfall: "模型只描述查找语义。把最后一次赋值换成 del a[\"color\"]，下层 green 会重现。排查真实主机先区分 snapshotter 与经典 graphdriver，不能据旧教程直接改写某个存储子目录。",
    trace: [
      ["底层 L0","color = blue","两个容器共享基础层。"],
      ["更新层 L1","color = green","同名路径优先命中更高的只读层。"],
      ["上层 A","color = red","首次修改在 A 形成私有副本。"],
      ["上层 B","仍读到 green","B 的搜索顺序中没有 A。"],
      ["容器 A 删除","whiteout · 缺失","遮挡标记使查询提前结束，不再返回 L1 的 green。"],
      ["新容器 C","color = green","C 又从同一组不可变下层建立空白可写层。"],
    ],
    quizzes: [
      ["删掉模型中的 a[\"color\"] 键后，下一次查找返回什么？",["blue","green","None"],1,"A 中不再有键，下一层 L1 的 green 会被首先命中。"],
      ["同为 Engine 29，两台机器分别显示 overlayfs 与 overlay2，怎么核实差异？",["认定第二台的引擎版本错误","按旧版 AUFS 的 mnt 目录查找所有挂载","核对安装历史和 docker info 的 DriverStatus"],2,"全新安装默认用 containerd 快照器，升级安装可能保留经典 overlay2。内核文件系统和引擎管理后端需要分别辨认。"],
    ],
    refs: [
      ["containerd 镜像存储与默认快照器","https://docs.docker.com/engine/storage/containerd/"],
      ["Docker 存储驱动与写时复制","https://docs.docker.com/engine/storage/drivers/"],
      ["Linux OverlayFS 内核文档","https://www.kernel.org/doc/html/latest/filesystems/overlayfs.html"],
      ["Docker Engine 已弃用和移除的功能","https://docs.docker.com/engine/deprecated/"],
    ],
  },
] satisfies Lesson[]
