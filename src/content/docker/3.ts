import type { Lesson } from '../../model'

export default [
  {
    id: "d3.1", title: "从 run 追到 PID 1 的 exec", page: 38,
    lead: "只输入了一次 run，为什么调试器会两次进入同一个 Go 程序？把外层启动器和容器里的初始化进程分开观察。",
    sections: [
      ["从 procfs 认出当前进程","Linux 的 `/proc` 把内核维护的信息按文件展示。`/proc/self` 指向访问者自身，`exe` 链接指向当前可执行文件，`fd` 列出打开的描述符，`status` 可查看进程身份。执行外部命令读取 self 时，访问者常常已经换成那个命令。要跟踪一段 shell，先记下 `$$`，再按这个固定编号读取对应目录。"],
      ["同一份二进制分两次进入","外层命令 `run` 检查目标参数，构造 `exec.Command(\"/proc/self/exe\", \"init\")`。Go 在这里先生成启动计划，调用 `Start` 才真正启动子进程。Linux 上可用 SysProcAttr 的 Cloneflags 指定新 PID、UTS、Mount 等空间。子进程再次进入同一份程序，通过第一个参数转到内部的 init 分支，避免递归创建运行器。"],
      ["在执行用户命令前收尾","新空间的首进程准备挂载传播方式、根文件系统和适配当前 PID 空间的 procfs，接好标准流，检查每一步的返回值。只创建 Mount 空间时，原来的文件仍可能可见。若希望取得完整终端行为，还要分配伪终端并处理窗口大小。简单连上三个标准流只够做基本输入输出。"],
      ["exec 之后谁负责等待","初始化完成后用 execve 加载目标程序，成功时原调用不再返回，PID 仍保持不变。外层启动器用 `Wait` 等待子进程并转交退出状态。运行一次性命令很快结束，交互式 shell 则等待输入。若主程序会派生后台任务，还要考虑 PID 1 的信号处置和孤儿进程回收，必要时配一个专门的 init。使用 Docker 时可通过 `docker run --init` 显式加入轻量 init，这会让应用本身的 PID 发生变化。"],
    ],
    example: {
      label: "用两次 shell 入口验证 exec 保留 PID", lang: "sh",
      code: "docker run --rm busybox:1.38.0 sh -c '\n  echo \"before=$$\"\n  exec sh -c \"echo after=\\$\\$\"\n'",
      result: "普通私有 PID 空间、未额外启用 init 时，两行通常都是 1。内层命令中的美元符号转义后交给第二个 shell 展开，读到的仍是同一个进程号。",
    },
    pitfall: "Docker 若配置了额外 init，打印值可能大于 1。比较两次读数是否相等更有意义。启动失败先区分 Start 返回错误、容器准备阶段失败和业务程序返回非零这三种位置。",
    trace: [
      ["命令入口","run · PID 8100","外层启动器记录目标程序，准备以 init 参数再次进入自身。"],
      ["启动子进程","外部 PID 8101","Start 成功，父进程拿到子进程在外层的编号。"],
      ["初始化分支","内部 PID 1","新 PID 空间中首进程完成必需挂载，检查标准流。"],
      ["程序替换","sh · PID 1","execve 替换进程内容，外部编号仍是 8101。"],
      ["父进程等待","8101 → 退出码 0","目标执行结束，外层 Wait 收集状态后才能完成前台命令。"],
    ],
    quizzes: [
      ["在 Go 中刚构造 exec.Command，接下来哪一步才会产生可等待的子进程？",["读取 cmd.Args","成功调用 cmd.Start()","设置 cmd.Stdout"],1,"Command 构造描述，Start 执行启动。成功后还需 Wait。"],
      ["外层等待的 PID 为 8101，子进程成功 exec 后，外层应改等哪个 PID？",["容器内的 1","新程序的另一个 PID","仍是 8101"],2,"exec 更换当前进程的程序映像，父子关系与进程号延续。"],
    ],
    refs: [
      ["Go 子进程管理","https://pkg.go.dev/os/exec"],
      ["Linux procfs 手册","https://man7.org/linux/man-pages/man5/proc.5.html"],
      ["execve 系统调用","https://man7.org/linux/man-pages/man2/execve.2.html"],
      ["Docker run 的 --init","https://docs.docker.com/reference/cli/docker/container/run/"],
    ],
  },
  {
    id: "d3.2", title: "把资源参数翻译成 cgroup 配置", page: 45,
    lead: "用户输入半个 CPU 和 128 MiB 内存后，如何确认限制落在正确的进程上？先画出配置、归组、放行的顺序。",
    sections: [
      ["给限制一个明确的数据结构","命令行里的内存大小先统一为字节。CPU 参数分三类，配额限制每个周期内可用的总运行时间，权重影响同层竞争时的分配比例，cpuset 指定能在哪些处理器上跑。用独立字段表达它们，再用指针或显式标记区分未配置和零值。解析阶段拒绝负内存、空 CPU 集和无法表示的单位，避免写到内核时才发现参数歧义。"],
      ["从挂载信息选择实现","原书以 Name、Set、Apply、Remove 抽象不同控制器。读 `/proc/self/mountinfo` 时先找到分隔符 ` - `，左边包含挂载根和挂载点，右边列出文件系统类型与选项。v1 按控制器定位对应层级，可能要分别归组。v2 在统一子树上配置 `memory.max`、`cpu.max` 等文件，受委托的叶子组只需一次进程归组。"],
      ["用运行时间验算配额","周期 100000 微秒，配额 50000 微秒，相当于长期平均半个逻辑 CPU 的运行时间。两个线程若能并行跑满两个核，理想情况下约 25 毫秒就会耗尽这一期的预算。反过来，若只配置权重 1∶2，在没有其他可运行任务时，低权重组仍可能独占空闲 CPU。遇到卡顿可对照两次 `cpu.stat` 中的节流计数。Docker 默认周期为 100 毫秒，`--cpus=0.5` 就可表达上述配额。`--cpuset-cpus` 单独限制可运行的 CPU 编号。"],
      ["避免抢跑和残留","每次启动分配唯一组名。先让初始化子进程等待，再设置上限，把父侧取得的 PID 加入组，核验成员后才放行。任一步失败，关闭通知通道使子进程退出，等待回收后逆序清理已创建的空组。若仍有成员，保留错误和组标识供排查，避免误处理别的任务。"],
    ],
    example: {
      label: "Go 片段 · 只生成 v2 配置计划", lang: "go",
      code: "type Budget struct {\n    MemoryBytes int64\n    QuotaUS, PeriodUS int\n}\n\nfunc (b Budget) Plan() (map[string]string, error) {\n    if b.MemoryBytes <= 0 || b.QuotaUS <= 0 || b.PeriodUS <= 0 {\n        return nil, fmt.Errorf(\"budget must be positive\")\n    }\n    return map[string]string{\n        \"memory.max\": fmt.Sprint(b.MemoryBytes),\n        \"cpu.max\": fmt.Sprintf(\"%d %d\", b.QuotaUS, b.PeriodUS),\n    }, nil\n}",
      result: "在导入 fmt 的包里调用 Budget{128 << 20, 50000, 100000}.Plan()，得到 memory.max 对应 134217728，cpu.max 对应 50000 100000。片段只校验正值，不写任何系统文件。",
    },
    pitfall: "在支持 v2 的测试主机，可用 docker run --rm --cpus=0.5 busybox:1.38.0 cat /sys/fs/cgroup/cpu.max 读回 50000 100000。原书的 cpu.shares 属于 v1，Docker 的 --cpu-shares 还可表达相对权重。v2 的 cpu.weight 与 cpu.max 需要分别理解。",
    trace: [
      ["参数解析","128 MiB · 0.5 CPU","把用户单位转换为 134217728 字节和周期内的运行时间。"],
      ["创建分组","job-17 · 空组","在已开放 CPU、内存控制器的受委托子树里准备专用叶子组。"],
      ["写入限制","50000 / 100000 μs","为 job-17 配置内存硬上限和 CPU 预算，读回核对。"],
      ["进程归组","PID 8117 → job-17","等待中的子进程已出现在组的成员列表里。"],
      ["开始执行","2 线程并行 25 ms","理想情况下，两个线程消耗约 50 毫秒的合计 CPU 时间。"],
      ["周期补充","下期再得 50 ms","预算用完时可能节流，结合 cpu.stat 的增量确认。"],
    ],
    quizzes: [
      ["同层两组权重比为 1∶2，第二组一直空闲，第一组能否使用超过三分之一的 CPU？",["可以，权重主要在竞争时生效","不可以，权重确定绝对配额","只有修改 cpuset 才可以"],0,"无其他配额约束时，闲置资源可以被使用。权重描述竞争关系。"],
      ["用量正常却发现业务在设置限制前已经执行，应该先改哪里？",["减小采样周期","让 init 等待配置和归组成功","把内存单位换成十进制"],1,"采样能观察抢跑，消除抢跑需要一个明确的父子同步点。"],
    ],
    refs: [
      ["mountinfo 字段说明","https://man7.org/linux/man-pages/man5/proc_pid_mountinfo.5.html"],
      ["内核 CPU 带宽控制","https://docs.kernel.org/scheduler/sched-bwc.html"],
      ["cgroup v2 控制器","https://docs.kernel.org/admin-guide/cgroup-v2.html"],
      ["Docker CPU 配额与相对权重","https://docs.docker.com/engine/containers/resource_constraints/"],
    ],
  },
  {
    id: "d3.3", title: "用管道传递 argv 并解析 PATH", page: 53,
    lead: "把 `hello world` 作为一个参数交给子进程，最容易在哪一步拆错？设计一份同时承担启动通知的父子通信协议。",
    sections: [
      ["约定数据由谁读写","匿名管道返回读端和写端，适合通过启动关系传给子进程。有名管道 FIFO 还提供文件系统路径，便于独立程序打开。管道传送字节流，一次 Write 对端可能分几次才读完。缓冲区容量有限，写满会等待，读空也可能等待。常见的原子写入界限 PIPE_BUF 和总容量是两个概念，协议不能假定一条命令总能一次写完。"],
      ["给描述符安排固定位置","Go 中父进程调用 `os.Pipe()`，把读端放进 `cmd.ExtraFiles[0]`。在支持该机制的 Unix 系统上，子进程看到的编号是 3，前面依次为标准输入、输出和错误。启动成功后父进程关闭自己多余的读端，子进程只保留读端。父进程完成资源设置才发送命令，写完关闭写端。读到空消息或格式错误时，子进程应停止初始化。"],
      ["参数数组保留空格与空值","假定目标参数为 `[\"printf\", \"[%s]\", \"hello world\", \"\"]`。把数组用空格连接再切开，第三个参数会裂成两个，最后一个空参数也容易丢。用 JSON 数组传递这组 UTF-8 字符串，在接收端限制消息长度，校验数组非空且程序名有效。这样既不需要自行重写 shell 引号规则，也不会把参数里的星号当成通配符。"],
      ["在正确的环境里寻找程序","程序名为 `printf` 时，`exec.LookPath` 使用调用方当前的 PATH 查找可执行文件。要在目标根目录和预期 PATH 就位后再解析，或直接提供明确的绝对路径。若只把新环境传给最后的 exec，先前的路径查找并不会倒回去重做。执行前关闭额外描述符，并为子进程传入预期环境。现代 Go 的 LookPath 在命中当前目录中的相对路径时还可能返回 `exec.ErrDot`，应优先使用明确的程序路径。"],
    ],
    example: {
      label: "Go 片段 · 写入一条命令后关闭管道", lang: "go",
      code: "func send(w *os.File, argv []string) error {\n    if len(argv) == 0 || argv[0] == \"\" {\n        w.Close()\n        return fmt.Errorf(\"empty command\")\n    }\n    err := json.NewEncoder(w).Encode(argv)\n    closeErr := w.Close()\n    if err != nil {\n        return err\n    }\n    return closeErr\n}",
      result: "导入 os、fmt、encoding/json。让接收端并行读取并解码到 []string。示例数组解码后长度仍为 4，最后一项长度为 0。接收端若读到 EOF 才开始解析，关闭写端就是协议的一部分。",
    },
    pitfall: "所有持有写端的副本都关闭后，读端才会在排空数据后看到 EOF。父进程先 Wait、子进程先读到 EOF、父进程又把 Close 推迟到 Wait 之后，三者会形成相互等待。",
    trace: [
      ["参数数组","argc = 4","第三项包含一个空格，第四项是空字符串。"],
      ["管道继承","init · fd 3","父进程把读端作为首个额外文件传给等待中的子进程。"],
      ["资源就绪","允许启动 1 次","父进程确认限制生效，向管道编码完整数组。"],
      ["关闭写端","剩余写端 0","采用读到 EOF 的协议时，接收方现在能收齐数据。"],
      ["解码参数","长度 4 · 末项 0 字节","JSON 保留了参数边界和空参数。"],
      ["执行程序","[hello world][]","目标 printf 重用格式处理两个数据参数，输出两个括号组。"],
    ],
    quizzes: [
      ["子进程已收到全部字节，ReadAll 仍不返回，最应检查什么？",["是否有进程仍持有写端","PATH 中是否有 printf","是否给管道起了文件名"],0,"ReadAll 需要 EOF 或错误才能返回。未关闭的写端会让它继续等待。"],
      ["只在最终 exec 的环境数组里加入 /app/bin，之前的 LookPath 仍失败，为什么？",["JSON 丢掉了斜杠","程序必须位于 /usr/bin","查找使用的是当时进程的 PATH"],2,"之前的路径查找不会读取未来才传给另一个程序的环境数组。"],
    ],
    refs: [
      ["Go os/exec 与 ExtraFiles","https://pkg.go.dev/os/exec"],
      ["Linux 管道语义","https://man7.org/linux/man-pages/man7/pipe.7.html"],
      ["Go os.Pipe","https://pkg.go.dev/os"],
    ],
  },
] satisfies Lesson[]
