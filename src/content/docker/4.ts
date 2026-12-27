import type { Lesson } from '../../model'

export default [
  {
    id: "d4.1", title: "让 BusyBox 成为容器的新根", page: 59,
    lead: "新进程已经是 PID 1，为什么还能列出开发机的目录？把工作目录、路径解析的根和挂载树分开看。",
    sections: [
      ["先准备一棵能运行的目录树","BusyBox 把许多常用 Unix 工具编进同一个可执行文件。通过不同名字的链接调用它，或在 `busybox` 后面指定小程序名，就能选择 ls、sh 等功能。教学运行器可从可信 BusyBox 镜像创建临时容器，再导出根文件系统作为素材。检查 bin 里的链接、执行权限和必要的动态库。只拷贝一个指向别处的 sh 链接，启动时就可能找不到程序。"],
      ["换工作目录只影响相对路径","假定运行器把 `cmd.Dir` 设为 `/lab/rootfs`。此时打开 `etc/hosts` 从工作目录出发，打开 `/etc/hosts` 仍从原来的根出发。创建 Mount 命名空间后，进程也可能继承旧挂载表。要让绝对路径都走向新树，还需在独立的挂载环境中改变根挂载，并处理可能向外传播的挂载关系。"],
      ["读懂 pivot_root 的两个位置","`pivot_root(new_root, put_old)` 把新挂载移到根位置，把原来的根挂到新树中的暂存目录。典型准备工作包括将相关挂载设为私有、保证新根自身是挂载点，以及在新根下面准备 put_old。切换后运行器进入 `/`，卸下旧根、移除暂存目录，并检查是否还留有不应继承的打开文件。任何一步失败都应停止启动。"],
      ["新根里哪些文件由内核提供","磁盘目录树里的 proc 和 dev 可能只是空目录。运行器按需挂载匹配 PID 视图的 procfs，在 dev 上安排 tmpfs 和允许使用的设备。tmpfs 内容随挂载消失，适合临时文件。验证时同时查看工作目录、根挂载以及 PID 1 对应的进程信息，三者回答不同问题。Docker 的 `--tmpfs` 可给 Linux 容器增加临时目录。若主机启用了交换，tmpfs 内容仍可能被换出到磁盘，不能把临时性当成保密保证。"],
    ],
    example: {
      label: "观察 BusyBox 的多种入口与挂载", lang: "sh",
      code: "docker run --rm busybox:1.38.0 sh -c '\n  pwd\n  busybox ls -l /bin/sh\n  busybox echo \"ready\"\n  awk \"\\$5 == \\\"/\\\" || \\$5 == \\\"/proc\\\" {print \\$5}\" /proc/self/mountinfo\n'",
      result: "可以看到工作目录、sh 的文件信息、ready，以及 / 和 /proc 两个挂载点。不同 BusyBox 构建可采用不同链接方式。该命令观察现成容器，未手动改动宿主挂载表。",
    },
    pitfall: "若 pivot_root 报 EINVAL，检查新根是否为独立挂载点、暂存目录位置和挂载传播属性。若切根成功却报文件不存在，还要检查脚本解释器、符号链接目标和动态加载器。",
    trace: [
      ["工作目录","/lab/rootfs","相对路径从这里开始，绝对路径仍从旧根开始。"],
      ["新根准备","rootfs · 挂载点","运行器准备私有挂载关系和新树下的暂存目录。"],
      ["切换挂载","旧根 → /.old","新树占据根位置，旧树暂存在 /.old。"],
      ["清理旧根","cwd = /","初始化进程切到新根，解除旧挂载并收拾临时目录。"],
      ["启动工具","/bin/sh · PID 1","从 BusyBox 根文件系统查找程序，procfs 提供对应进程视图。"],
    ],
    quizzes: [
      ["只设置 cmd.Dir 为 /lab/rootfs 后，程序打开 /etc/app 会从哪里开始查找？",["/lab/rootfs","程序文件所在目录","当前进程原有的根目录"],2,"绝对路径由进程根目录决定，工作目录只改变相对路径的起点。"],
      ["根文件系统中 /bin/sh 确实存在，执行仍报文件不存在，下一步最有价值的检查是什么？",["符号链接、解释器和动态加载器","新 PID 空间的编号大小","是否启用了 CPU 权重"],0,"内核还需解析真实的执行目标及加载器，路径链条中任一缺失都可能返回找不到文件。"],
    ],
    refs: [
      ["BusyBox 项目介绍","https://www.busybox.net/about.html"],
      ["pivot_root 参数与约束","https://man7.org/linux/man-pages/man2/pivot_root.2.html"],
      ["Docker tmpfs 与交换空间","https://docs.docker.com/engine/storage/tmpfs/"],
    ],
  },
  {
    id: "d4.2", title: "为 BusyBox 组装独立可写层", page: 63,
    lead: "同一份基础目录给两次 run 共用，怎样让每次写入都有明确的归属，并在删除时只回收自己的文件？",
    sections: [
      ["同一份根目录，两个时代的管理方式","当前默认的 containerd 镜像存储由快照器管理文件系统。只读父快照可共享，运行中的容器以独立活动快照承接变化。原书针对 AUFS 把工作区拆为只读分支、可写分支与合并挂载点，旧实现还可能准备初始化层。这些名称用于理解历史设计。检查现代容器时，应从存储后端、变更路径和额外挂载三处取证。"],
      ["按依赖次序搭建工作区","以镜像 B 和实例 17 为例，先确认 B 已完整解包，才允许其他实例复用。给 17 准备独立的写目录和挂载点，再把写层放到只读分支之上，最后把合并目录交给初始化进程切根。并发解包时可先写临时目录，校验成功后原子改名公布。仅凭目录存在就跳过解包，可能把上次失败留下的半份镜像当成成品。"],
      ["通过差异记录定位写入","在合并视图中新建 `/tmp/receipt`，镜像本身不会改变。用 `docker diff` 观察容器文件系统的差异，A 表示新增，C 表示改变，D 表示删除。目录元数据的变化也可能产生记录，因此看到两行不等于写了两个文件。对比同镜像创建的第二个容器，可以独立验证文件是否共享。"],
      ["退出和删除分两步实现","书中前台演示在退出时回收工作区。若希望支持重启或之后制作镜像，就要把保留可写层的停止与销毁工作区的删除分开。回收时先确认没有使用者，卸下嵌套挂载再卸合并目录，最后处置实例独占的层。AUFS 已退出 Docker Engine，现代快照实现的物理路径可能不同，生命周期仍可按这个顺序检查。"],
      ["分清两处磁盘用量","按 Linux 默认路径，containerd 管理的镜像内容和快照通常在 `/var/lib/containerd`，Docker 的卷和其他引擎数据仍在 `/var/lib/docker`。只改变 Docker 的 data-root 不会搬走前者。切换后端可能暂时看不到原有镜像，先核对配置和备份。"],
    ],
    example: {
      label: "观察一个已退出容器的文件变化", lang: "sh",
      code: "docker info --format '{{.Driver}} {{json .DriverStatus}}'\nid=$(docker create busybox:1.38.0 sh -c 'echo ok >/tmp/receipt') || exit 1\ndocker start -a \"$id\"\ndocker diff \"$id\"\ndocker run --rm busybox:1.38.0 sh -c 'test ! -e /tmp/receipt && echo clean'\ndocker rm \"$id\"",
      result: "第一个容器退出后仍可查看差异，通常可见 A /tmp/receipt，可能伴随 C /tmp。第二个容器输出 clean。最后一行只清理本次创建并记录下来的容器。",
    },
    pitfall: "如果差异里没有目标文件，先核对写命令是否成功，再看目标是否位于挂载卷或 tmpfs 中。这些写入可能根本没有经过容器可写层。",
    trace: [
      ["共享基础层","B · 1 份","BusyBox 根目录已完整准备，允许多个实例只读复用。"],
      ["实例 17","B + W17","运行器分配独占写层 W17 和自己的合并挂载点。"],
      ["新建文件","W17 · receipt","写入 /tmp/receipt，B 中没有新增文件。"],
      ["进程退出","17 · 已停止","保留 W17，仍能从差异列表看到新增文件。"],
      ["实例 18","B + W18 · clean","另一个可写层从空白开始，无法读取 W17 中的收据。"],
      ["移除实例","回收 W17","确认 17 的挂载已释放，B 和 W18 仍可供 18 使用。"],
    ],
    quizzes: [
      ["组装实例 18 时，可以安全复用 17 的哪份内容？",["仍在使用的合并挂载点","完整且只读的基础层 B","已写入收据的 W17"],1,"基础层适合共享，实例独占的写层和挂载关系需要分别管理。"],
      ["docker diff 同时显示 C /tmp 和 A /tmp/receipt，最合理的解释是什么？",["基础镜像已被覆盖","新增了两个普通文件","新增文件也可能改变父目录元数据"],2,"记录针对路径。父目录变化可以与子文件新增同时出现。"],
    ],
    refs: [
      ["docker container diff 说明","https://docs.docker.com/reference/cli/docker/container/diff/"],
      ["Docker 存储驱动原理","https://docs.docker.com/engine/storage/drivers/"],
      ["镜像与快照后端","https://docs.docker.com/engine/storage/containerd/"],
      ["Linux 引擎与 containerd 的存储目录","https://docs.docker.com/engine/daemon/"],
    ],
  },
  {
    id: "d4.3", title: "区分数据卷与宿主目录绑定", page: 67,
    lead: "重建容器后有些文件消失，有些文件还在。给每条写入路径标出实际挂载点，就能预测结果。",
    sections: [
      ["追到路径背后的存储","假设应用把缓存写到 `/tmp`，把业务记录写到 `/data`。若没有额外挂载，两处通常都在容器可写层。给 `/data` 挂上数据卷后，内核查找 `/data/orders` 时会走到卷的文件系统，写入绕开容器层。同一容器停止再启动可能两处都在，只有移除容器再用同一个卷新建，才能看出两者生命周期的差别。"],
      ["读懂书中 -v 的含义","书里把一个宿主目录接到容器路径，按 Docker 今天的术语属于 bind mount。它适合把本地源码或配置提供给容器。命名卷由引擎管理，用户用卷名引用，适合由容器持续写入的应用数据。`--mount` 可以明确列出 type、src、dst。使用远端引擎时，绑定源路径由运行引擎的主机解释，客户端存在的目录未必在那里。当前 `--mount type=bind` 默认要求源路径已存在，可显式选用 `bind-create-src` 建目录。短写 `-v` 遇到不存在的宿主源路径会自动建目录，配置文件路径写错时尤其容易误判。"],
      ["实现挂载先验证路径","命令解析器把挂载类型、来源、绝对目标路径和只读选项传给工作区管理器。先组装合并根，再在新根内解析目标，检查目录与文件类型，并确保解析结果始终留在预期根内。准备只读配置时可使用 readonly。嵌套挂载先装父路径再装子路径，清理时反向操作。卸载后保留用户提供的源目录。"],
      ["挂上去以后旧文件去哪了","若镜像的 `/data` 里已有模板，直接绑定另一个目录会遮住模板。Docker 把全新的空卷挂到有内容的目录时，默认可能先将原有文件复制进空卷，可用 volume-nocopy 禁用这个初始化行为。判断模板究竟来自哪里，应比较镜像原始目录、卷是否为空和实际挂载参数。"],
    ],
    example: {
      label: "用一次性实验卷验证跨容器读写", lang: "sh",
      code: "v=$(docker volume create) || exit 1\ndocker run --rm --mount \"type=volume,src=$v,dst=/data\" \\\n  busybox:1.38.0 sh -c 'echo 17 >/data/order'\ndocker run --rm --mount \"type=volume,src=$v,dst=/data,readonly\" \\\n  busybox:1.38.0 cat /data/order\ndocker volume rm \"$v\"",
      result: "第一条命令创建具有唯一名称的空卷。两个容器依次退出并自动移除，第二个仍读到 17。最后一行会删除本次实验卷及其中的示例数据。",
    },
    pitfall: "命名卷与按名称重新引用的卷可复用。--rm 会一并清除本次容器声明时未指定来源名称的匿名卷。持久性与备份是两件事，多写者的一致性也要由应用保证。",
    trace: [
      ["空卷创建","卷 V17 · 空","实验创建新卷，记住引擎返回的唯一卷名。"],
      ["写入容器","A · /data → V17","工作区先准备根挂载，再把 V17 挂到 /data。"],
      ["业务写入","V17/order = 17","写入落在卷上，A 的可写层无需承担这份数据。"],
      ["移除容器","A 消失 · V17 保留","外部创建并按名称引用的卷仍然存在。"],
      ["读取容器","B · 只读 · 17","B 挂同一个卷，读到 17，挂载方式禁止普通写入。"],
      ["实验收尾","V17 已删除","待 B 退出且无人占用后，显式回收此次新建的卷。"],
    ],
    quizzes: [
      ["使用远程 Docker 服务做 bind mount，源路径应当在哪台机器上存在？",["发出 CLI 命令的笔记本","运行 Docker 引擎的主机","镜像仓库服务器"],1,"由引擎所在主机完成挂载。客户端自己的路径不能直接作为远程主机路径。"],
      ["镜像原有 /data/template，绑定空宿主目录到 /data 后该文件不可见，最可能发生了什么？",["原目录被挂载遮住","模板被卷驱动永久删除","镜像被改成了空目录"],0,"挂载改变路径解析。换用相同镜像但不加这个绑定，即可检查原始内容。"],
    ],
    refs: [
      ["Docker 数据卷的生命周期","https://docs.docker.com/engine/storage/volumes/"],
      ["绑定挂载与目录遮挡","https://docs.docker.com/engine/storage/bind-mounts/"],
      ["docker run 的卷清理规则","https://docs.docker.com/reference/cli/docker/container/run/"],
    ],
  },
  {
    id: "d4.4", title: "把根文件系统归档和镜像分开", page: 75,
    lead: "拿到一个 tar 包，怎样判断它能还原一棵目录树，还是能恢复带默认启动命令的镜像？",
    sections: [
      ["先确定打包对象","原书的简化 commit 从容器的合并目录出发，输出一份可以展开的文件树。一个曾在下层出现、后来又删除的文件，在最终树中直接缺席，消费方无需知道删除过程。代价是下层复用关系也一并消失。若程序从 `/app/server` 启动，仅凭这个文件存在无法推断启动参数、工作目录、运行身份和环境变量。"],
      ["确定归档边界和时间点","对目录树直接做 tar 时，要从根目录内部选取相对路径，输出文件放在被归档树之外。明确排除 procfs、设备挂载、临时目录和外部业务卷，避免混入运行态内容。文件在打包期间继续变化，归档可能包含不同时间点的数据。教学实验使用已经退出的容器，数据库则应采用应用支持的一致性备份方式。"],
      ["选能配对恢复的命令","`docker export` 针对容器根文件系统，搭配 `docker import` 可创建新镜像，需要另行补上所需配置。挂载卷的内容不随 export 导出，若卷遮挡了原目录，导出的可能是底下的文件。`docker image save` 针对已有镜像，搭配 `docker image load` 保留镜像的层、标签等信息。不要只凭 tar 扩展名选择恢复命令。"],
      ["用清单说明还缺什么","标准 OCI 镜像清单引用配置对象和有序层描述符，配置里可含默认参数、环境和工作目录。镜像层要能表达相对于下层的变化，包括删除。Docker 自带的 commit 可以把容器改动做成新镜像，装载卷中的数据仍被排除。要让团队可以反复重建，最好另外保留构建步骤和输入版本。"],
      ["离线包要核对平台","Engine API 1.48 起可用 `docker image save --platform=linux/amd64` 选择本地已有的平台，load 也能按平台筛选。默认会保存本地已具备的平台。若启用按需拉取的远程快照器，容器能运行仍可能缺少完整层内容。离线交付前要在隔离环境回载并验证。"],
    ],
    example: {
      label: "不解包，直接检查导出的文件清单", lang: "sh",
      code: "id=$(docker create busybox:1.38.0 sh -c 'echo 17 >/tmp/build-id') || exit 1\ndocker start -a \"$id\"\ndocker export \"$id\" | tar -tf - | grep -E '(^|/)tmp/build-id$'\ndocker rm \"$id\"",
      result: "在带有 tar、grep 的 POSIX 终端运行，输出应包含 tmp/build-id。清单能证明该路径进入了归档，还不能证明恢复后会自动运行原来的 shell 命令。",
    },
    pitfall: "档案里存在 config.json 这个名字也不足以判定格式，应用可能恰好有同名文件。检查生成命令和归档结构。收到未知来源的包时，先检查清单和路径，避免直接展开到工作目录。",
    trace: [
      ["基础层","B · 无 build-id","镜像只有工具和默认配置。"],
      ["运行实例","17 · 新建文件","业务在 /tmp/build-id 写下编号 17。"],
      ["进程停止","文件保持稳定","没有其他写入者，选择此时观察最终根目录。"],
      ["文件归档","tar · tmp/build-id","export 收录了最终可见的普通文件，未保存启动命令的配置语义。"],
      ["恢复判断","需另给启动命令","只拿到根文件树时，必须从部署记录补回入口、参数和外部依赖。"],
    ],
    quizzes: [
      ["要把本地现有镜像连同层和标签迁到离线主机，选择哪组命令？",["export 和 import","diff 和 commit","image save 和 image load"],2,"save 和 load 以镜像为对象。export 面向容器的文件树。"],
      ["容器把数据库写进独立卷，执行 docker export 后还要保存什么？",["只需保存容器的 PID","卷内数据的一致性备份","只需记下原来的 tar 文件名"],1,"export 不会包含所挂载卷里的数据，数据库还需按应用要求取得一致性副本。"],
    ],
    refs: [
      ["Docker 容器导出","https://docs.docker.com/reference/cli/docker/container/export/"],
      ["Docker 镜像保存","https://docs.docker.com/reference/cli/docker/image/save/"],
      ["OCI 镜像清单","https://github.com/opencontainers/image-spec/blob/main/manifest.md"],
      ["按平台加载镜像","https://docs.docker.com/reference/cli/docker/image/load/"],
      ["按需拉取对镜像导出的影响","https://docs.docker.com/engine/storage/containerd/"],
    ],
  },
] satisfies Lesson[]
