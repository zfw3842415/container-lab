# Dockyard 课程索引

[回到课程首页](https://zfw3842415.github.io/container-lab/) · [实验室](https://zfw3842415.github.io/container-lab/#/labs) · [资料与模型](SOURCES.md)

共有 105 节课，214 道练习题。页码按对应版本的印刷页标注。Compose 为独立编写的课程。

## [Docker](https://zfw3842415.github.io/container-lab/#/courses/docker) · 32 节

从 Linux 进程隔离到镜像、存储与网络，跟着 Go 代码拆开容器运行时。

### 第 1 章　容器与开发语言

| 课程 | 起始页 | 工作台 |
| --- | --- | --- |
| [1.1　从一份 Docker 镜像启动两个实例](https://zfw3842415.github.io/container-lab/#/lesson/d1.1) | [第 1 页](https://zfw3842415.github.io/container-lab/#/book/docker/1/d1.1) | [实例隔离](https://zfw3842415.github.io/container-lab/#/workbench/docker/runtime) |
| [1.2　用 Go 模块搭建运行器工程](https://zfw3842415.github.io/container-lab/#/lesson/d1.2) | [第 5 页](https://zfw3842415.github.io/container-lab/#/book/docker/5/d1.2) |  |

<details>
<summary>查看本章的 9 个原书细目</summary>

[1.1.1 Docker 概览](https://zfw3842415.github.io/container-lab/#/book/docker/1/d1.1) · [1.1.2 容器与虚拟机](https://zfw3842415.github.io/container-lab/#/book/docker/2/d1.1) · [1.1.3 开发效率](https://zfw3842415.github.io/container-lab/#/book/docker/3/d1.1) · [1.1.4 团队协作](https://zfw3842415.github.io/container-lab/#/book/docker/4/d1.1) · [1.1.5 扩容](https://zfw3842415.github.io/container-lab/#/book/docker/4/d1.1) · [1.1.6 安装与验证](https://zfw3842415.github.io/container-lab/#/book/docker/4/d1.1) · [1.2.1 Go 语言](https://zfw3842415.github.io/container-lab/#/book/docker/5/d1.2) · [1.2.2 安装 Go](https://zfw3842415.github.io/container-lab/#/book/docker/6/d1.2) · [1.2.3 GOPATH](https://zfw3842415.github.io/container-lab/#/book/docker/6/d1.2)

</details>

[本章回顾](https://zfw3842415.github.io/container-lab/#/review/d1)

### 第 2 章　基础技术

| 课程 | 起始页 | 工作台 |
| --- | --- | --- |
| [2.1　用 Namespace 解释进程的六种视图](https://zfw3842415.github.io/container-lab/#/lesson/d2.1) | [第 8 页](https://zfw3842415.github.io/container-lab/#/book/docker/8/d2.1) |  |
| [2.2　读懂 cgroup 的层级和资源账本](https://zfw3842415.github.io/container-lab/#/lesson/d2.2) | [第 20 页](https://zfw3842415.github.io/container-lab/#/book/docker/20/d2.2) |  |
| [2.3　OverlayFS 与 AUFS 写时复制](https://zfw3842415.github.io/container-lab/#/lesson/d2.3) | [第 26 页](https://zfw3842415.github.io/container-lab/#/book/docker/26/d2.3) | [缩小重建范围](https://zfw3842415.github.io/container-lab/#/workbench/docker/order) |

<details>
<summary>查看本章的 14 个原书细目</summary>

[2.1.1 命名空间](https://zfw3842415.github.io/container-lab/#/book/docker/8/d2.1) · [2.1.2 UTS](https://zfw3842415.github.io/container-lab/#/book/docker/10/d2.1) · [2.1.3 IPC](https://zfw3842415.github.io/container-lab/#/book/docker/11/d2.1) · [2.1.4 PID](https://zfw3842415.github.io/container-lab/#/book/docker/13/d2.1) · [2.1.5 Mount](https://zfw3842415.github.io/container-lab/#/book/docker/14/d2.1) · [2.1.6 User](https://zfw3842415.github.io/container-lab/#/book/docker/16/d2.1) · [2.1.7 Network](https://zfw3842415.github.io/container-lab/#/book/docker/18/d2.1) · [2.2.1 Linux cgroups](https://zfw3842415.github.io/container-lab/#/book/docker/20/d2.2) · [2.2.2 Docker 与 cgroup](https://zfw3842415.github.io/container-lab/#/book/docker/24/d2.2) · [2.2.3 Go 资源限制](https://zfw3842415.github.io/container-lab/#/book/docker/25/d2.2) · [2.3.1 联合文件系统](https://zfw3842415.github.io/container-lab/#/book/docker/26/d2.3) · [2.3.2 AUFS](https://zfw3842415.github.io/container-lab/#/book/docker/27/d2.3) · [2.3.3 Docker 的历史实现](https://zfw3842415.github.io/container-lab/#/book/docker/27/d2.3) · [2.3.4 分支挂载](https://zfw3842415.github.io/container-lab/#/book/docker/34/d2.3)

</details>

[本章回顾](https://zfw3842415.github.io/container-lab/#/review/d2)

### 第 3 章　构造容器

| 课程 | 起始页 | 工作台 |
| --- | --- | --- |
| [3.1　从 run 追到 PID 1 的 exec](https://zfw3842415.github.io/container-lab/#/lesson/d3.1) | [第 38 页](https://zfw3842415.github.io/container-lab/#/book/docker/38/d3.1) |  |
| [3.2　把资源参数翻译成 cgroup 配置](https://zfw3842415.github.io/container-lab/#/lesson/d3.2) | [第 45 页](https://zfw3842415.github.io/container-lab/#/book/docker/45/d3.2) |  |
| [3.3　用管道传递 argv 并解析 PATH](https://zfw3842415.github.io/container-lab/#/lesson/d3.3) | [第 53 页](https://zfw3842415.github.io/container-lab/#/book/docker/53/d3.3) |  |

<details>
<summary>查看本章的 4 个原书细目</summary>

[3.1.1 proc 文件系统](https://zfw3842415.github.io/container-lab/#/book/docker/38/d3.1) · [3.1.2 run 命令](https://zfw3842415.github.io/container-lab/#/book/docker/39/d3.1) · [3.2.1 Cgroups 数据结构](https://zfw3842415.github.io/container-lab/#/book/docker/45/d3.2) · [3.2.2 应用资源配置](https://zfw3842415.github.io/container-lab/#/book/docker/51/d3.2)

</details>

[本章回顾](https://zfw3842415.github.io/container-lab/#/review/d3)

### 第 4 章　构造镜像

| 课程 | 起始页 | 工作台 |
| --- | --- | --- |
| [4.1　让 BusyBox 成为容器的新根](https://zfw3842415.github.io/container-lab/#/lesson/d4.1) | [第 59 页](https://zfw3842415.github.io/container-lab/#/book/docker/59/d4.1) |  |
| [4.2　为 BusyBox 组装独立可写层](https://zfw3842415.github.io/container-lab/#/lesson/d4.2) | [第 63 页](https://zfw3842415.github.io/container-lab/#/book/docker/63/d4.2) |  |
| [4.3　区分数据卷与宿主目录绑定](https://zfw3842415.github.io/container-lab/#/lesson/d4.3) | [第 67 页](https://zfw3842415.github.io/container-lab/#/book/docker/67/d4.3) | [数据卷与写层](https://zfw3842415.github.io/container-lab/#/workbench/docker/volume) |
| [4.4　把根文件系统归档和镜像分开](https://zfw3842415.github.io/container-lab/#/lesson/d4.4) | [第 75 页](https://zfw3842415.github.io/container-lab/#/book/docker/75/d4.4) | [构建缓存](https://zfw3842415.github.io/container-lab/#/workbench/docker/cache) |

<details>
<summary>查看本章的 2 个原书细目</summary>

[4.1.1 BusyBox](https://zfw3842415.github.io/container-lab/#/book/docker/59/d4.1) · [4.1.2 pivot_root](https://zfw3842415.github.io/container-lab/#/book/docker/60/d4.1)

</details>

[本章回顾](https://zfw3842415.github.io/container-lab/#/review/d4)

### 第 5 章　构建容器进阶

| 课程 | 起始页 | 工作台 |
| --- | --- | --- |
| [5.1　让 detach 后的任务有人回收](https://zfw3842415.github.io/container-lab/#/lesson/d5.1) | [第 78 页](https://zfw3842415.github.io/container-lab/#/book/docker/78/d5.1) |  |
| [5.2　给容器建档并实现 ps 查询](https://zfw3842415.github.io/container-lab/#/lesson/d5.2) | [第 82 页](https://zfw3842415.github.io/container-lab/#/book/docker/82/d5.2) |  |
| [5.3　顺着标准流找回容器日志](https://zfw3842415.github.io/container-lab/#/lesson/d5.3) | [第 90 页](https://zfw3842415.github.io/container-lab/#/book/docker/90/d5.3) |  |
| [5.4　理解 exec 新进程如何加入容器](https://zfw3842415.github.io/container-lab/#/lesson/d5.4) | [第 93 页](https://zfw3842415.github.io/container-lab/#/book/docker/93/d5.4) |  |
| [5.5　把 stop 拆成通知、等待和确认](https://zfw3842415.github.io/container-lab/#/lesson/d5.5) | [第 100 页](https://zfw3842415.github.io/container-lab/#/book/docker/100/d5.5) |  |
| [5.6　让 rm 只清理目标容器的资源](https://zfw3842415.github.io/container-lab/#/lesson/d5.6) | [第 104 页](https://zfw3842415.github.io/container-lab/#/book/docker/104/d5.6) |  |
| [5.7　从指定容器 commit 一份新镜像](https://zfw3842415.github.io/container-lab/#/lesson/d5.7) | [第 105 页](https://zfw3842415.github.io/container-lab/#/book/docker/105/d5.7) |  |
| [5.8　把环境变量从 run 传到 exec](https://zfw3842415.github.io/container-lab/#/lesson/d5.8) | [第 117 页](https://zfw3842415.github.io/container-lab/#/book/docker/117/d5.8) |  |

<details>
<summary>查看本章的 9 个原书细目</summary>

[5.2.1 容器元数据](https://zfw3842415.github.io/container-lab/#/book/docker/82/d5.2) · [5.2.2 容器列表](https://zfw3842415.github.io/container-lab/#/book/docker/87/d5.2) · [5.4.1 setns](https://zfw3842415.github.io/container-lab/#/book/docker/94/d5.4) · [5.4.2 Cgo](https://zfw3842415.github.io/container-lab/#/book/docker/94/d5.4) · [5.4.3 exec 命令](https://zfw3842415.github.io/container-lab/#/book/docker/94/d5.4) · [5.8.1 runCommand](https://zfw3842415.github.io/container-lab/#/book/docker/117/d5.8) · [5.8.2 Run](https://zfw3842415.github.io/container-lab/#/book/docker/117/d5.8) · [5.8.3 NewParentProcess](https://zfw3842415.github.io/container-lab/#/book/docker/118/d5.8) · [5.8.4 exec 环境](https://zfw3842415.github.io/container-lab/#/book/docker/119/d5.8)

</details>

[本章回顾](https://zfw3842415.github.io/container-lab/#/review/d5)

### 第 6 章　容器网络

| 课程 | 起始页 | 工作台 |
| --- | --- | --- |
| [6.1　从 veth 到网桥，追踪一次发包](https://zfw3842415.github.io/container-lab/#/lesson/d6.1) | [第 122 页](https://zfw3842415.github.io/container-lab/#/book/docker/122/d6.1) |  |
| [6.2　网络与 Endpoint 的连接模型](https://zfw3842415.github.io/container-lab/#/lesson/d6.2) | [第 128 页](https://zfw3842415.github.io/container-lab/#/book/docker/128/d6.2) |  |
| [6.3　用位图给 IPAM 分配和归还地址](https://zfw3842415.github.io/container-lab/#/lesson/d6.3) | [第 137 页](https://zfw3842415.github.io/container-lab/#/book/docker/137/d6.3) |  |
| [6.4　实现 Bridge 驱动的创建与撤销](https://zfw3842415.github.io/container-lab/#/lesson/d6.4) | [第 144 页](https://zfw3842415.github.io/container-lab/#/book/docker/144/d6.4) |  |
| [6.5　接入 veth 并验证端口发布](https://zfw3842415.github.io/container-lab/#/lesson/d6.5) | [第 149 页](https://zfw3842415.github.io/container-lab/#/book/docker/149/d6.5) |  |
| [6.6　让跨主机 IPAM 与路由保持一致](https://zfw3842415.github.io/container-lab/#/lesson/d6.6) | [第 159 页](https://zfw3842415.github.io/container-lab/#/book/docker/159/d6.6) |  |

<details>
<summary>查看本章的 19 个原书细目</summary>

[6.1.1 虚拟网络设备](https://zfw3842415.github.io/container-lab/#/book/docker/122/d6.1) · [6.1.2 路由表](https://zfw3842415.github.io/container-lab/#/book/docker/124/d6.1) · [6.1.3 iptables](https://zfw3842415.github.io/container-lab/#/book/docker/126/d6.1) · [6.1.4 Go 网络库](https://zfw3842415.github.io/container-lab/#/book/docker/127/d6.1) · [6.2.1 网络模型](https://zfw3842415.github.io/container-lab/#/book/docker/128/d6.2) · [6.2.2 调用关系](https://zfw3842415.github.io/container-lab/#/book/docker/130/d6.2) · [6.3.1 位图算法](https://zfw3842415.github.io/container-lab/#/book/docker/138/d6.3) · [6.3.2 数据结构](https://zfw3842415.github.io/container-lab/#/book/docker/138/d6.3) · [6.3.3 地址分配](https://zfw3842415.github.io/container-lab/#/book/docker/140/d6.3) · [6.3.4 地址释放](https://zfw3842415.github.io/container-lab/#/book/docker/142/d6.3) · [6.3.5 地址池测试](https://zfw3842415.github.io/container-lab/#/book/docker/142/d6.3) · [6.4.1 Bridge Driver](https://zfw3842415.github.io/container-lab/#/book/docker/144/d6.4) · [6.4.2 初始化网桥](https://zfw3842415.github.io/container-lab/#/book/docker/144/d6.4) · [6.4.3 删除网桥](https://zfw3842415.github.io/container-lab/#/book/docker/148/d6.4) · [6.4.4 网桥测试](https://zfw3842415.github.io/container-lab/#/book/docker/148/d6.4) · [6.5.1 挂载网络端点](https://zfw3842415.github.io/container-lab/#/book/docker/150/d6.5) · [6.5.2 连通性验证](https://zfw3842415.github.io/container-lab/#/book/docker/156/d6.5) · [6.6.1 跨主机 IPAM](https://zfw3842415.github.io/container-lab/#/book/docker/160/d6.6) · [6.6.2 跨主机通信](https://zfw3842415.github.io/container-lab/#/book/docker/161/d6.6)

</details>

[本章回顾](https://zfw3842415.github.io/container-lab/#/review/d6)

### 第 7 章　高级实践

| 课程 | 起始页 | 工作台 |
| --- | --- | --- |
| [7.1　把 Nginx 从根目录跑到浏览器](https://zfw3842415.github.io/container-lab/#/lesson/d7.1) | [第 164 页](https://zfw3842415.github.io/container-lab/#/book/docker/164/d7.1) | [多阶段构建](https://zfw3842415.github.io/container-lab/#/workbench/docker/multi) |
| [7.2　用 Flask 和 Redis 做并发计数器](https://zfw3842415.github.io/container-lab/#/lesson/d7.2) | [第 169 页](https://zfw3842415.github.io/container-lab/#/book/docker/169/d7.2) |  |
| [7.3　拆解 runc 使用的 OCI bundle](https://zfw3842415.github.io/container-lab/#/lesson/d7.3) | [第 177 页](https://zfw3842415.github.io/container-lab/#/book/docker/177/d7.3) |  |
| [7.4　追踪 runc 的两阶段启动](https://zfw3842415.github.io/container-lab/#/lesson/d7.4) | [第 182 页](https://zfw3842415.github.io/container-lab/#/book/docker/182/d7.4) |  |
| [7.5　跟着一次拉取理解 containerd](https://zfw3842415.github.io/container-lab/#/lesson/d7.5) | [第 186 页](https://zfw3842415.github.io/container-lab/#/book/docker/186/d7.5) |  |
| [7.6　从 Pod 沙箱追到 CRI 容器调用](https://zfw3842415.github.io/container-lab/#/lesson/d7.6) | [第 189 页](https://zfw3842415.github.io/container-lab/#/book/docker/189/d7.6) |  |

<details>
<summary>查看本章的 26 个原书细目</summary>

[7.1.1 Nginx 归档](https://zfw3842415.github.io/container-lab/#/book/docker/164/d7.1) · [7.1.2 构建镜像](https://zfw3842415.github.io/container-lab/#/book/docker/165/d7.1) · [7.1.3 运行 Web 服务](https://zfw3842415.github.io/container-lab/#/book/docker/167/d7.1) · [7.2.1 Redis](https://zfw3842415.github.io/container-lab/#/book/docker/169/d7.2) · [7.2.2 Flask 镜像](https://zfw3842415.github.io/container-lab/#/book/docker/173/d7.2) · [7.2.3 运行计数器](https://zfw3842415.github.io/container-lab/#/book/docker/176/d7.2) · [7.3.1 runc](https://zfw3842415.github.io/container-lab/#/book/docker/177/d7.3) · [7.3.2 OCI bundle](https://zfw3842415.github.io/container-lab/#/book/docker/177/d7.3) · [7.3.3 config.json](https://zfw3842415.github.io/container-lab/#/book/docker/178/d7.3) · [7.3.4 mounts](https://zfw3842415.github.io/container-lab/#/book/docker/178/d7.3) · [7.3.5 process](https://zfw3842415.github.io/container-lab/#/book/docker/179/d7.3) · [7.3.6 user](https://zfw3842415.github.io/container-lab/#/book/docker/179/d7.3) · [7.3.7 hostname](https://zfw3842415.github.io/container-lab/#/book/docker/180/d7.3) · [7.3.8 platform](https://zfw3842415.github.io/container-lab/#/book/docker/180/d7.3) · [7.3.9 运行时钩子](https://zfw3842415.github.io/container-lab/#/book/docker/181/d7.3) · [7.5.1 containerd 架构](https://zfw3842415.github.io/container-lab/#/book/docker/187/d7.5) · [7.5.2 项目演变](https://zfw3842415.github.io/container-lab/#/book/docker/187/d7.5) · [7.5.3 Docker 的分工](https://zfw3842415.github.io/container-lab/#/book/docker/188/d7.5) · [7.5.4 OCI 与 runc](https://zfw3842415.github.io/container-lab/#/book/docker/188/d7.5) · [7.5.5 编排接口](https://zfw3842415.github.io/container-lab/#/book/docker/188/d7.5) · [7.6.1 CRI](https://zfw3842415.github.io/container-lab/#/book/docker/189/d7.6) · [7.6.2 引入动机](https://zfw3842415.github.io/container-lab/#/book/docker/192/d7.6) · [7.6.3 容器与 Pod 沙箱](https://zfw3842415.github.io/container-lab/#/book/docker/193/d7.6) · [7.6.4 使用 CRI](https://zfw3842415.github.io/container-lab/#/book/docker/193/d7.6) · [7.6.5 接口目标](https://zfw3842415.github.io/container-lab/#/book/docker/194/d7.6) · [7.6.6 历史限制](https://zfw3842415.github.io/container-lab/#/book/docker/194/d7.6)

</details>

[本章回顾](https://zfw3842415.github.io/container-lab/#/review/d7)

## [Compose](https://zfw3842415.github.io/container-lab/#/courses/compose) · 16 节

编写 compose.yaml，串起应用与数据库，排查启动、网络和数据持久化问题。

### 第 1 章　从单个镜像到多个服务

| 课程 | 起始页 | 工作台 |
| --- | --- | --- |
| [1.1　Compose 如何给一组服务命名](https://zfw3842415.github.io/container-lab/#/lesson/c1.1) | — |  |
| [1.2　build 和 image 怎样一起工作](https://zfw3842415.github.io/container-lab/#/lesson/c1.2) | — |  |
| [1.3　服务 DNS 和端口发布的两条路径](https://zfw3842415.github.io/container-lab/#/lesson/c1.3) | — | [映射应用端口](https://zfw3842415.github.io/container-lab/#/workbench/compose/expose) |
| [1.4　用 depends_on 等到服务可用](https://zfw3842415.github.io/container-lab/#/lesson/c1.4) | — | [启动与就绪](https://zfw3842415.github.io/container-lab/#/workbench/compose/startup) |

[本章回顾](https://zfw3842415.github.io/container-lab/#/review/c1)

### 第 2 章　变量、存储与网络边界

| 课程 | 起始页 | 工作台 |
| --- | --- | --- |
| [2.1　从 .env 插值到容器环境变量](https://zfw3842415.github.io/container-lab/#/lesson/c2.1) | — | [变量与服务发现](https://zfw3842415.github.io/container-lab/#/workbench/compose/env) |
| [2.2　分发 configs 与 secrets](https://zfw3842415.github.io/container-lab/#/lesson/c2.2) | — |  |
| [2.3　选择 bind、volume 和 tmpfs](https://zfw3842415.github.io/container-lab/#/lesson/c2.3) | — | [保存访问计数](https://zfw3842415.github.io/container-lab/#/workbench/compose/store) |
| [2.4　多网络连接和外部资源的边界](https://zfw3842415.github.io/container-lab/#/lesson/c2.4) | — | [找回服务网络](https://zfw3842415.github.io/container-lab/#/workbench/compose/connect) |

[本章回顾](https://zfw3842415.github.io/container-lab/#/review/c2)

### 第 3 章　在开发和部署之间切换

| 课程 | 起始页 | 工作台 |
| --- | --- | --- |
| [3.1　用多份 Compose 文件覆盖配置](https://zfw3842415.github.io/container-lab/#/lesson/c3.1) | — |  |
| [3.2　用 profiles 选择服务和临时任务](https://zfw3842415.github.io/container-lab/#/lesson/c3.2) | — | [按需启动诊断服务](https://zfw3842415.github.io/container-lab/#/workbench/compose/profile) |
| [3.3　用 Watch 决定同步、重启或重建](https://zfw3842415.github.io/container-lab/#/lesson/c3.3) | — |  |
| [3.4　用 scale 增加副本并分配端口](https://zfw3842415.github.io/container-lab/#/lesson/c3.4) | — |  |

[本章回顾](https://zfw3842415.github.io/container-lab/#/review/c3)

### 第 4 章　排障、维护与集群迁移

| 课程 | 起始页 | 工作台 |
| --- | --- | --- |
| [4.1　结合 ps、日志与事件查启动失败](https://zfw3842415.github.io/container-lab/#/lesson/c4.1) | — |  |
| [4.2　分清重启、更新与卷的生命周期](https://zfw3842415.github.io/container-lab/#/lesson/c4.2) | — |  |
| [4.3　锚点、extends 与 include](https://zfw3842415.github.io/container-lab/#/lesson/c4.3) | — |  |
| [4.4　Compose 到 Kubernetes](https://zfw3842415.github.io/container-lab/#/lesson/c4.4) | — |  |

[本章回顾](https://zfw3842415.github.io/container-lab/#/review/c4)

## [Kubernetes](https://zfw3842415.github.io/container-lab/#/courses/kube) · 57 节

从 Pod 与控制循环到网络、调度与可观测性，追踪一个应用如何在集群中运行。

### 第 1 章　背景回顾与云原生发展

| 课程 | 起始页 | 工作台 |
| --- | --- | --- |
| [1.1　从 PaaS 托管到镜像交付](https://zfw3842415.github.io/container-lab/#/lesson/k1.1) | [第 2 页](https://zfw3842415.github.io/container-lab/#/book/kube/2/k1.1) |  |
| [1.2　Docker 如何缩短发布反馈周期](https://zfw3842415.github.io/container-lab/#/lesson/k1.2) | [第 6 页](https://zfw3842415.github.io/container-lab/#/book/kube/6/k1.2) |  |
| [1.3　Compose、Swarm 与两层调度](https://zfw3842415.github.io/container-lab/#/lesson/k1.3) | [第 8 页](https://zfw3842415.github.io/container-lab/#/book/kube/8/k1.3) |  |
| [1.4　OCI 和 CRI 如何衔接容器运行时](https://zfw3842415.github.io/container-lab/#/lesson/k1.4) | [第 11 页](https://zfw3842415.github.io/container-lab/#/book/kube/11/k1.4) |  |

[本章回顾](https://zfw3842415.github.io/container-lab/#/review/k1)

### 第 2 章　容器技术基础

| 课程 | 起始页 | 工作台 |
| --- | --- | --- |
| [2.1　PID 命名空间里的进程一号](https://zfw3842415.github.io/container-lab/#/lesson/k2.1) | [第 17 页](https://zfw3842415.github.io/container-lab/#/book/kube/17/k2.1) |  |
| [2.2　用 cgroup 计算 CPU 时间配额](https://zfw3842415.github.io/container-lab/#/lesson/k2.2) | [第 21 页](https://zfw3842415.github.io/container-lab/#/book/kube/21/k2.2) |  |
| [2.3　rootfs、联合挂载与写时复制](https://zfw3842415.github.io/container-lab/#/lesson/k2.3) | [第 27 页](https://zfw3842415.github.io/container-lab/#/book/kube/27/k2.3) |  |
| [2.4　Dockerfile、exec 与卷的边界](https://zfw3842415.github.io/container-lab/#/lesson/k2.4) | [第 36 页](https://zfw3842415.github.io/container-lab/#/book/kube/36/k2.4) |  |

[本章回顾](https://zfw3842415.github.io/container-lab/#/review/k2)

### 第 3 章　Kubernetes 设计与架构

| 课程 | 起始页 | 工作台 |
| --- | --- | --- |
| [3.1　从 API 请求到 kubelet 启动容器](https://zfw3842415.github.io/container-lab/#/lesson/k3.1) | [第 47 页](https://zfw3842415.github.io/container-lab/#/book/kube/47/k3.1) |  |
| [3.2　用 API 对象组合应用关系](https://zfw3842415.github.io/container-lab/#/lesson/k3.2) | [第 51 页](https://zfw3842415.github.io/container-lab/#/book/kube/51/k3.2) |  |

[本章回顾](https://zfw3842415.github.io/container-lab/#/review/k3)

### 第 4 章　集群搭建与配置

| 课程 | 起始页 | 工作台 |
| --- | --- | --- |
| [4.1　kubeadm 如何引导控制平面](https://zfw3842415.github.io/container-lab/#/lesson/k4.1) | [第 56 页](https://zfw3842415.github.io/container-lab/#/book/kube/56/k4.1) |  |
| [4.2　搭建双节点集群并验证 DNS](https://zfw3842415.github.io/container-lab/#/lesson/k4.2) | [第 63 页](https://zfw3842415.github.io/container-lab/#/book/kube/63/k4.2) |  |
| [4.3　用 Deployment 发布第一份应用](https://zfw3842415.github.io/container-lab/#/lesson/k4.3) | [第 73 页](https://zfw3842415.github.io/container-lab/#/book/kube/73/k4.3) | [部署与访问](https://zfw3842415.github.io/container-lab/#/workbench/kube/deploy) |

[本章回顾](https://zfw3842415.github.io/container-lab/#/review/k4)

### 第 5 章　应用编排原理

| 课程 | 起始页 | 工作台 |
| --- | --- | --- |
| [5.1　Pod 为什么要整体调度](https://zfw3842415.github.io/container-lab/#/lesson/k5.1) | [第 82 页](https://zfw3842415.github.io/container-lab/#/book/kube/82/k5.1) |  |
| [5.2　读懂 Pod 字段与生命周期](https://zfw3842415.github.io/container-lab/#/lesson/k5.2) | [第 91 页](https://zfw3842415.github.io/container-lab/#/book/kube/91/k5.2) |  |
| [5.3　投射卷、服务身份和健康探针](https://zfw3842415.github.io/container-lab/#/lesson/k5.3) | [第 96 页](https://zfw3842415.github.io/container-lab/#/book/kube/96/k5.3) |  |
| [5.4　控制器怎样把副本数补齐](https://zfw3842415.github.io/container-lab/#/lesson/k5.4) | [第 109 页](https://zfw3842415.github.io/container-lab/#/book/kube/109/k5.4) | [副本自愈](https://zfw3842415.github.io/container-lab/#/workbench/kube/heal) |
| [5.5　算清 Deployment 滚动更新预算](https://zfw3842415.github.io/container-lab/#/lesson/k5.5) | [第 112 页](https://zfw3842415.github.io/container-lab/#/book/kube/112/k5.5) | [滚动更新](https://zfw3842415.github.io/container-lab/#/workbench/kube/rollout) |
| [5.6　StatefulSet 的序号和稳定域名](https://zfw3842415.github.io/container-lab/#/lesson/k5.6) | [第 121 页](https://zfw3842415.github.io/container-lab/#/book/kube/121/k5.6) |  |
| [5.7　用 PVC 把卷绑定到成员序号](https://zfw3842415.github.io/container-lab/#/lesson/k5.7) | [第 127 页](https://zfw3842415.github.io/container-lab/#/book/kube/127/k5.7) |  |
| [5.8　MySQL 新副本怎样追上源库](https://zfw3842415.github.io/container-lab/#/lesson/k5.8) | [第 133 页](https://zfw3842415.github.io/container-lab/#/book/kube/133/k5.8) |  |
| [5.9　DaemonSet 如何覆盖目标节点](https://zfw3842415.github.io/container-lab/#/lesson/k5.9) | [第 147 页](https://zfw3842415.github.io/container-lab/#/book/kube/147/k5.9) |  |
| [5.10　Job 的完成次数与 CronJob 的时钟](https://zfw3842415.github.io/container-lab/#/lesson/k5.10) | [第 156 页](https://zfw3842415.github.io/container-lab/#/book/kube/156/k5.10) |  |
| [5.11　声明式 API 与字段所有权](https://zfw3842415.github.io/container-lab/#/lesson/k5.11) | [第 166 页](https://zfw3842415.github.io/container-lab/#/book/kube/166/k5.11) |  |
| [5.12　从资源路径到 CRD 类型注册](https://zfw3842415.github.io/container-lab/#/lesson/k5.12) | [第 175 页](https://zfw3842415.github.io/container-lab/#/book/kube/175/k5.12) |  |
| [5.13　用 Informer 和工作队列写控制器](https://zfw3842415.github.io/container-lab/#/lesson/k5.13) | [第 185 页](https://zfw3842415.github.io/container-lab/#/book/kube/185/k5.13) |  |
| [5.14　RBAC 怎样判定一次请求的权限](https://zfw3842415.github.io/container-lab/#/lesson/k5.14) | [第 196 页](https://zfw3842415.github.io/container-lab/#/book/kube/196/k5.14) |  |
| [5.15　用 Operator 管理 etcd 成员](https://zfw3842415.github.io/container-lab/#/lesson/k5.15) | [第 204 页](https://zfw3842415.github.io/container-lab/#/book/kube/204/k5.15) |  |

[本章回顾](https://zfw3842415.github.io/container-lab/#/review/k5)

### 第 6 章　持久化存储

| 课程 | 起始页 | 工作台 |
| --- | --- | --- |
| [6.1　从 PVC 申请追到容器挂载点](https://zfw3842415.github.io/container-lab/#/lesson/k6.1) | [第 217 页](https://zfw3842415.github.io/container-lab/#/book/kube/217/k6.1) |  |
| [6.2　让本地 PV 和 Pod 一起选节点](https://zfw3842415.github.io/container-lab/#/lesson/k6.2) | [第 226 页](https://zfw3842415.github.io/container-lab/#/book/kube/226/k6.2) |  |
| [6.3　从 FlexVolume 到 CSI 服务](https://zfw3842415.github.io/container-lab/#/lesson/k6.3) | [第 233 页](https://zfw3842415.github.io/container-lab/#/book/kube/233/k6.3) |  |
| [6.4　为 CSI 驱动设计可重试的操作](https://zfw3842415.github.io/container-lab/#/lesson/k6.4) | [第 242 页](https://zfw3842415.github.io/container-lab/#/book/kube/242/k6.4) |  |

[本章回顾](https://zfw3842415.github.io/container-lab/#/review/k6)

### 第 7 章　网络原理与服务发现

| 课程 | 起始页 | 工作台 |
| --- | --- | --- |
| [7.1　跟着一帧数据穿过 veth 和网桥](https://zfw3842415.github.io/container-lab/#/lesson/k7.1) | [第 253 页](https://zfw3842415.github.io/container-lab/#/book/kube/253/k7.1) |  |
| [7.2　跨节点的 VXLAN 包怎样寻址](https://zfw3842415.github.io/container-lab/#/lesson/k7.2) | [第 260 页](https://zfw3842415.github.io/container-lab/#/book/kube/260/k7.2) |  |
| [7.3　CNI 如何给 Pod 接上网络](https://zfw3842415.github.io/container-lab/#/lesson/k7.3) | [第 268 页](https://zfw3842415.github.io/container-lab/#/book/kube/268/k7.3) |  |
| [7.4　用三层路由连接远端 Pod](https://zfw3842415.github.io/container-lab/#/lesson/k7.4) | [第 276 页](https://zfw3842415.github.io/container-lab/#/book/kube/276/k7.4) |  |
| [7.5　逐条判读 NetworkPolicy](https://zfw3842415.github.io/container-lab/#/lesson/k7.5) | [第 285 页](https://zfw3842415.github.io/container-lab/#/book/kube/285/k7.5) |  |
| [7.6　用 Service 与 DNS 找到副本](https://zfw3842415.github.io/container-lab/#/lesson/k7.6) | [第 293 页](https://zfw3842415.github.io/container-lab/#/book/kube/293/k7.6) | [排查服务断流](https://zfw3842415.github.io/container-lab/#/workbench/kube/selector) |
| [7.7　从 NodePort 追查访问故障](https://zfw3842415.github.io/container-lab/#/lesson/k7.7) | [第 299 页](https://zfw3842415.github.io/container-lab/#/book/kube/299/k7.7) | [端口错配](https://zfw3842415.github.io/container-lab/#/workbench/kube/port) |
| [7.8　Ingress 与 HTTPRoute](https://zfw3842415.github.io/container-lab/#/lesson/k7.8) | [第 304 页](https://zfw3842415.github.io/container-lab/#/book/kube/304/k7.8) |  |

[本章回顾](https://zfw3842415.github.io/container-lab/#/review/k7)

### 第 8 章　调度与资源管理

| 课程 | 起始页 | 工作台 |
| --- | --- | --- |
| [8.1　算清 Pod 的请求、限额与驱逐](https://zfw3842415.github.io/container-lab/#/lesson/k8.1) | [第 312 页](https://zfw3842415.github.io/container-lab/#/book/kube/312/k8.1) |  |
| [8.2　跟踪调度队列、缓存与绑定](https://zfw3842415.github.io/container-lab/#/lesson/k8.2) | [第 317 页](https://zfw3842415.github.io/container-lab/#/book/kube/317/k8.2) | [CPU 调度](https://zfw3842415.github.io/container-lab/#/workbench/kube/capacity) |
| [8.3　用过滤和加权评分选出节点](https://zfw3842415.github.io/container-lab/#/lesson/k8.3) | [第 321 页](https://zfw3842415.github.io/container-lab/#/book/kube/321/k8.3) |  |
| [8.4　优先级、抢占与提名节点](https://zfw3842415.github.io/container-lab/#/lesson/k8.4) | [第 326 页](https://zfw3842415.github.io/container-lab/#/book/kube/326/k8.4) |  |
| [8.5　GPU 从设备上报到容器分配](https://zfw3842415.github.io/container-lab/#/lesson/k8.5) | [第 330 页](https://zfw3842415.github.io/container-lab/#/book/kube/330/k8.5) |  |

[本章回顾](https://zfw3842415.github.io/container-lab/#/review/k8)

### 第 9 章　容器运行时

| 课程 | 起始页 | 工作台 |
| --- | --- | --- |
| [9.1　kubelet 怎样持续校正节点状态](https://zfw3842415.github.io/container-lab/#/lesson/k9.1) | [第 335 页](https://zfw3842415.github.io/container-lab/#/book/kube/335/k9.1) |  |
| [9.2　沿 CRI 调用还原容器启动顺序](https://zfw3842415.github.io/container-lab/#/lesson/k9.2) | [第 339 页](https://zfw3842415.github.io/container-lab/#/book/kube/339/k9.2) |  |
| [9.3　Kata 与 gVisor 如何隔离应用](https://zfw3842415.github.io/container-lab/#/lesson/k9.3) | [第 343 页](https://zfw3842415.github.io/container-lab/#/book/kube/343/k9.3) |  |

[本章回顾](https://zfw3842415.github.io/container-lab/#/review/k9)

### 第 10 章　监控、扩缩容与日志

| 课程 | 起始页 | 工作台 |
| --- | --- | --- |
| [10.1　从 Metrics Server 到时序监控](https://zfw3842415.github.io/container-lab/#/lesson/k10.1) | [第 349 页](https://zfw3842415.github.io/container-lab/#/book/kube/349/k10.1) |  |
| [10.2　按每个 Pod 的请求速率驱动 HPA](https://zfw3842415.github.io/container-lab/#/lesson/k10.2) | [第 353 页](https://zfw3842415.github.io/container-lab/#/book/kube/353/k10.2) |  |
| [10.3　让容器日志在 Pod 离开后可查](https://zfw3842415.github.io/container-lab/#/lesson/k10.3) | [第 358 页](https://zfw3842415.github.io/container-lab/#/book/kube/358/k10.3) |  |

[本章回顾](https://zfw3842415.github.io/container-lab/#/review/k10)

### 第 11 章　应用管理进阶

| 课程 | 起始页 | 工作台 |
| --- | --- | --- |
| [11.1　把共用能力交给云原生平台](https://zfw3842415.github.io/container-lab/#/lesson/k11.1) | [第 366 页](https://zfw3842415.github.io/container-lab/#/book/kube/366/k11.1) |  |
| [11.2　从结构化数据到持续调谐](https://zfw3842415.github.io/container-lab/#/lesson/k11.2) | [第 368 页](https://zfw3842415.github.io/container-lab/#/book/kube/368/k11.2) |  |
| [11.3　为开发者设计应用资源与字段边界](https://zfw3842415.github.io/container-lab/#/lesson/k11.3) | [第 370 页](https://zfw3842415.github.io/container-lab/#/book/kube/370/k11.3) |  |
| [11.4　用 OAM 与 KubeVela 组合应用](https://zfw3842415.github.io/container-lab/#/lesson/k11.4) | [第 374 页](https://zfw3842415.github.io/container-lab/#/book/kube/374/k11.4) |  |

[本章回顾](https://zfw3842415.github.io/container-lab/#/review/k11)

### 第 12 章　Kubernetes 开源社区

| 课程 | 起始页 | 工作台 |
| --- | --- | --- |
| [12　从 SIG 讨论走到代码合并](https://zfw3842415.github.io/container-lab/#/lesson/k12) | [第 378 页](https://zfw3842415.github.io/container-lab/#/book/kube/378/k12) |  |

[本章回顾](https://zfw3842415.github.io/container-lab/#/review/k12)

### 结语 · 开发者与平台

| 课程 | 起始页 | 工作台 |
| --- | --- | --- |
| [结语　从发布故障看应用 API 的价值](https://zfw3842415.github.io/container-lab/#/lesson/kx) | [第 382 页](https://zfw3842415.github.io/container-lab/#/book/kube/382/kx) |  |

[本章回顾](https://zfw3842415.github.io/container-lab/#/review/kx)
