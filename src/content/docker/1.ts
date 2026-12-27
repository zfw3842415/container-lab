import type { Lesson } from '../../model'

export default [
  {
    id: "d1.1", title: "从一份 Docker 镜像启动两个实例", page: 1,
    lead: "同事能复用你构建的环境，为什么看不到你刚写进容器的文件？先分清构建、分发和运行各自保存了什么。",
    sections: [
      ["镜像随团队流转","假设你在写一个图片缩放服务。只发源代码，同事还得猜图像库和字体装在哪。把构建步骤写进 Dockerfile，让持续集成任务构建镜像并推到仓库，测试和发布都引用同一份产物。镜像记录只读文件层和默认命令等配置。标签可以改指另一份内容，需要复现时记录摘要和目标平台。数据库地址和运行凭据留到启动时提供。"],
      ["容器借用哪一层内核","普通 Linux 容器里的缩放程序调用 `open`，请求由运行它的 Linux 内核处理。换一套发行版镜像，变的是工具、库和目录布局。虚拟机通常另启客户内核，能选不同的内核版本，也要为启动和内存付出成本。桌面系统上的 Linux 容器可能跑在一台共享虚拟机里，所以从容器读出的内核版本要与那台机器比。"],
      ["从安装验证到第一次运行","按系统选择 Docker Engine 或带 Linux 容器支持的 Docker Desktop。安装后看 `docker version` 的 Client 和 Server 两段。只有客户端信息时，先查服务是否启动、当前 context 指向哪台机器。一次 `run` 会在本地缺镜像时尝试拉取，再创建容器并启动主进程。把下载耗时和进程启动耗时分开量，才能估算扩容速度。"],
      ["核对引擎与 API 的版本","Engine 29.10 的服务端 API 最高为 1.57，默认最低为 1.40。CLI 与服务端通常协商双方都支持的版本。若昨天的脚本今天提示 API 太旧，可先检查 `docker context show`、`docker version` 和 `DOCKER_API_VERSION`。手动指定版本会关闭自动协商，强行写一个更大的数字也无法给旧服务端添加功能。"],
      ["把扩容算成吞吐量","单实例每秒稳定处理 30 张图片，峰值每秒 70 张，理想情况下至少需要 3 个实例。它们可以共享只读层，各自有独立的可写层。给副本分发请求前先等它们就绪，输出文件放到共享存储。如果存储每秒只能写 50 张，加到 4 个副本也会排队。检查队列增长和写入延迟，才能决定下一步扩哪一项。"],
    ],
    example: {
      label: "两次运行，两个可写层", lang: "sh",
      code: "docker context show\ndocker version\ndocker info --format '{{.Driver}} {{.CgroupVersion}}'\ndocker run --rm busybox:1.38.0 sh -c 'echo A >/tmp/card && cat /tmp/card'\ndocker run --rm busybox:1.38.0 sh -c 'test ! -e /tmp/card && echo empty'",
      result: "在连接本地 Linux 引擎的 POSIX 终端运行。先核对 context、双方 API 和存储驱动，再看两次输出 A 与 empty。全新安装常见 overlayfs 和 cgroup 2。首次运行可能需要联网拉取演示镜像。",
    },
    pitfall: "镜像标签可更新。本课程用明确的 BusyBox 标签复现实验，实际交付还应记录镜像摘要。容器停止再启动通常保留写层，重新 run 会创建新实例。若仍共享文件，先检查卷、绑定目录和远端服务。",
    trace: [
      ["本地缓存","busybox × 1","准备好镜像后，后续两次创建都可复用这份本地内容。"],
      ["容器 A","/tmp/card = A","第一个进程写入自己的可写层，随后读回 A。"],
      ["自动清理","容器数 1 → 0","进程退出，--rm 清掉 A 及其可写层。镜像未被改写。"],
      ["容器 B","/tmp/card 缺失","新容器从同一镜像创建，得到另一份可写层。"],
      ["标准输出","empty","文件不存在，条件成立。第二个进程打印结果后退出。"],
    ],
    quizzes: [
      ["团队要重现昨天的测试环境，哪项记录最有帮助？",["容器退出时的进程号","镜像摘要、平台和启动配置","仓库名和 latest 标签"],1,"摘要定位具体镜像，平台和启动配置补足运行条件。可移动的标签可能已指向新内容。"],
      ["单副本每秒处理 30 张，所有副本共享的存储每秒最多写 50 张。三个副本每秒最终写入量上限是多少？",["50 张","90 张","30 张"],0,"计算侧理想上限是 90，经过公共写入环节后受 50 的上限约束。"],
    ],
    refs: [
      ["Docker Engine 安装指南","https://docs.docker.com/engine/install/"],
      ["Docker 容器与虚拟机","https://docs.docker.com/learn/content/what-is-a-container/"],
      ["Engine API 版本矩阵与协商","https://docs.docker.com/reference/api/engine/"],
      ["Engine 29 发布记录","https://docs.docker.com/engine/release-notes/29/"],
    ],
  },
  {
    id: "d1.2", title: "用 Go 模块搭建运行器工程", page: 5,
    lead: "先做一个会打印自身身份的小程序。后面让父进程拉起子进程时，可以用它核对 PID 和编译平台。",
    sections: [
      ["给进程一个观察点","容器运行器需要读参数、启动进程、等待退出，还要处理文件描述符。Go 的 `os`、`os/exec` 和 `io` 提供了这些操作。用字符串切片保留参数边界，用接口把输出接到终端或日志文件。每次创建资源都先检查返回的 `error`，拿到资源后再安排关闭。这样即使第二次打开文件失败，也能解释第一次创建的对象由谁回收。"],
      ["让工具链和目标系统对得上","从 Go 官网选与开发机系统和架构匹配的安装包，按指南安装，重新打开终端执行 `go version`。再用 `go env GOOS GOARCH GOROOT GOPATH` 对照目标平台、工具链目录和工作区。Windows 能编译普通 Go 程序，Linux 专属的命名空间实验则要放在 Linux 环境中。交叉编译只改变产物目标，无法让本机内核多出一组系统调用。本例使用当前的 Go 模块工具链，读到书里的 Ubuntu 14.04 和 Go 1.7 时把它们当作历史环境。"],
      ["把旧工程迁到模块目录","书里的 GOPATH 布局把源码放在 `src` 的导入路径下，`pkg` 存编译产物，`bin` 放安装好的命令。现在新建一个空目录，执行 `go mod init example.org/probe`，模块路径写在 go.mod 里，源码可以放在 GOPATH 之外。GOPATH 仍为默认模块缓存和命令安装路径提供基础目录。读旧代码时先对齐导入路径，再决定哪些依赖要固定版本。若工程中已有 go.mod，先读它声明的工具链要求，再运行 `go test ./...` 检查迁移结果。"],
      ["区分并发任务和操作系统进程","下面的主函数接收另一个 goroutine 通过通道传来的 PID。无缓冲通道让发送和接收相遇后再继续，主函数不会提前返回。两处代码都属于同一个进程。以后若要观察两个独立 PID，需要通过 `exec.Command` 等方式启动另一个进程，并在成功启动后调用 Wait 收集退出结果。"],
    ],
    example: {
      label: "保存为模块根目录下的 main.go", lang: "go",
      code: "package main\n\nimport (\n    \"fmt\"\n    \"os\"\n    \"runtime\"\n)\n\nfunc main() {\n    ids := make(chan int)\n    go func() { ids <- os.Getpid() }()\n    fmt.Println(runtime.GOOS, os.Getpid(), <-ids)\n}",
      result: "在已初始化模块的目录执行 go run .。示例输出 linux 4812 4812。实际系统名和 PID 会变，同次打印的两个 PID 应一致。",
    },
    pitfall: "如果提示找不到主模块，查看 go env GOMOD 指向的文件。若能编译却无法执行，核对目标操作系统和 CPU 架构。看到两个相同的 PID 也无法推断两个 goroutine 在同一线程上执行。",
    trace: [
      ["模块目录","example.org/probe","go.mod 确定模块身份，main.go 属于可执行的 main 包。"],
      ["系统进程","PID 4812","工具链构建并运行探针，示例中系统分配 PID 4812。"],
      ["并发任务","发送 4812","新 goroutine 读取所在进程的编号，尝试通过 ids 发送。"],
      ["主函数","接收 4812","读取通道时与发送方同步，拿到同一个进程号。"],
      ["终端输出","linux 4812 4812","打印目标系统和两个读数，主函数返回，进程结束。"],
    ],
    quizzes: [
      ["项目移出 GOPATH/src 后，模块模式下用什么确定主模块的导入前缀？",["目录最后一级的名字","GOROOT 下的包名","go.mod 中的 module 声明"],2,"模块路径和相对模块根目录的子目录一起构成包的导入路径。"],
      ["去掉通道接收，主函数启动 goroutine 就立即返回，会怎样？",["进程可能在任务完成前结束","运行时自动等待所有任务退出","系统会为任务分配独立 PID"],0,"main 返回会结束程序。要等后台工作完成，需显式同步。"],
    ],
    refs: [
      ["Go 工具链安装","https://go.dev/doc/install"],
      ["Go 模块参考","https://go.dev/ref/mod"],
      ["Go 正式版发布历史","https://go.dev/doc/devel/release"],
    ],
  },
] satisfies Lesson[]
