# Dockyard · 从容器到集群

[打开交互课程](https://zfw3842415.github.io/container-lab/)　·　[105 节课的索引](COURSE.md)　·　[实验室](https://zfw3842415.github.io/container-lab/#/labs)　·　[下载离线文件](https://zfw3842415.github.io/container-lab/offline.html)　·　[资料与模型](SOURCES.md)

在页头点击九点图标可切换课程，或回到 [CS Labs 课程书架](https://zfw3842415.github.io/cs-labs/) 搜索四门课程的小节与实验。

为什么两个副本会连续返回两次 1？在[计数器实验](https://zfw3842415.github.io/container-lab/#/bridge)里连续发出三个请求。先把计数放在进程内，再切换到 Redis。观察实例名、请求路径和返回值，最后断开 Redis，对照 HTTP 503 和没有就绪端点的区别。

课程由 [George · @zfw3842415](https://github.com/zfw3842415) 制作。书目与版本依据列在[资料页](SOURCES.md)。静态网页在浏览器中运行，做题和使用工作台无需安装 Docker，也不需要集群凭据。

## 三条学习路线

| 路线 | 范围 | 可以先做的实验 |
| --- | --- | --- |
| [Docker](https://zfw3842415.github.io/container-lab/#/courses/docker) | 7 章 32 节。Linux 隔离、资源限制、镜像、容器生命周期、网络与 OCI | [改动 app.py，检查哪些构建步骤还能复用](https://zfw3842415.github.io/container-lab/#/workbench/docker/cache) |
| [Compose](https://zfw3842415.github.io/container-lab/#/courses/compose) | 4 章 16 节。配置合并、依赖、健康检查、网络、卷、环境变量、Watch、扩容与迁移 | [修复服务已经启动却还不能处理请求的问题](https://zfw3842415.github.io/container-lab/#/workbench/compose/startup) |
| [Kubernetes](https://zfw3842415.github.io/container-lab/#/courses/kube) | 12 章及结语，共 57 节。控制循环、工作负载、调度、存储、服务发现、运行时、可观测性与扩展 | [观察新旧副本如何交接流量](https://zfw3842415.github.io/container-lab/#/workbench/kube/rollout) |

每节课都有可操作的模型、分步推演、示例和练习。整套课程有 17 个工作台任务、214 道带解析的选择题。搜索支持 `RBAC`、`c1.4`、`P. 217` 等写法。阅读设置可调字号、外观和动态效果。进入[我的学习](https://zfw3842415.github.io/container-lab/#/me)可以查看收藏和笔记，并在设备间手动导入、导出 JSON 记录。答错的题可在[练习页](https://zfw3842415.github.io/container-lab/#/practice)重新作答。

2026 年 12 月 27 日校订时使用 [Docker Engine 29.10.2](https://docs.docker.com/engine/release-notes/29/#29102)、[Docker Compose 5.8.1](https://github.com/docker/compose/releases/tag/v5.8.1) 和 [Kubernetes 1.38.0](https://kubernetes.io/releases/)。[版本说明](https://zfw3842415.github.io/container-lab/#/versions/docker)区分原书成书时的实现与当前实践。

## 试跑真实应用

[示例目录](examples/counter/)提供 Flask 代码、依赖、Dockerfile、Compose 与 Kubernetes 清单和分步验证说明。网站中的 ZIP 由这六个文件直接生成。

浏览器只模拟练习规定的指令与对象，不会执行输入的 shell 脚本，也不会向真实集群提交 YAML。如要自行启动容器，请按[示例说明](examples/counter/README.md)使用隔离的练习环境。示例中的 Redis 仅供临时练习，重启后可能丢失数据。

## 本地开发

使用带 npm 的 Node.js 22.13 或更新的兼容版本，开发时在项目根目录运行以下命令。

```sh
npm ci
npm run dev
```

```sh
npm test
npm run test:visuals
npm run build
npm run check:release
npm run preview
```

- `npm test` 覆盖模拟器、章节索引、答题记录、跨课程示例和阅读器导航。
- `npm run test:visuals` 用 React 逐节渲染并核查交互控件、推演步骤和答题状态。浏览器中的布局和动效需要单独查看。
- `npm run build` 先执行 TypeScript 检查，再生成 `dist/` 和可直接打开的 `dist/offline.html`。站点使用相对资源地址与哈希路由，GitHub Pages 从 `gh-pages` 分支根目录发布。
- 更新章节后执行 `npm run outline`。更新运行依赖后执行 `node scripts/notices.mjs`。`npm run check:release` 会比对目录、Git 暂存版本和公开产物，因此修改文件后需先暂存准备发布的源码。

## 离线与原书对照

公开站点、源代码和通用离线文件都不含书籍 PDF。阅读器可在本机选择与页码表匹配的两本书。PDF 由浏览器本地解码，无需上传。外部参考资料需要联网。在线版和本地文件各自保存学习记录，清理浏览器数据或移动文件前建议先导出记录。

完成构建后，可使用自己有权阅读的 PDF 生成个人离线文件。以下两个路径是占位符，允许只提供其中一册。单册文件上限为 120 MB。

```sh
node scripts/offline.mjs --docker "/path/to/docker.pdf" --kube "/path/to/kubernetes.pdf" --out tmp/offline/personal.html
```

这个命令会把完整 PDF 嵌入 HTML。请将生成的个人文件留在本机，不要提交、发布或作为公开附件分享。书目及页码偏移见 [SOURCES.md](SOURCES.md)。

## 代码导航

| 路径 | 用途 |
| --- | --- |
| `src/catalog.ts`、`src/content/` | 章节、页码、案例、问题、解析与逐节参考资料 |
| `src/dock/`、`src/sim/` | 首页可旋转的箱体、图形投影、材质与课程实验 |
| `src/builder/`、`src/compose/`、`src/control/` | 工作台的编辑器、状态变化与任务判断 |
| `src/reader/`、`src/store.ts` | 本地阅读器、进度、笔记、备份与合并 |
| `scripts/`、`tests/` | 构建、示例打包、目录生成与验证 |

界面使用 React、TypeScript、Vite、shadcn/ui、Sonner、Embla Carousel、Motion 和 Lucide。阅读器使用 PDF.js。第三方组件、字体与解码器声明见 [THIRD_PARTY_NOTICES.txt](THIRD_PARTY_NOTICES.txt)。

## 阅读配乐

顶栏的音符按钮打开配乐面板。点一首曲目开始循环，再点一次暂停。收起面板或切换章节不会中断播放。支持静音、音量调节和 15、30、60 分钟定时暂停。全新页面默认安静，音量和静音偏好仅保存在本机。当前标签页会记住暂停的位置。

《纸上微光》《窗边》《夜航》用 OpenAI Sound 为 CS Labs 创作，经过响度匹配和循环接缝处理。在线版只在点播时加载所选音轨。离线 HTML 包含三首曲目，断网也能播放。构建时根据 src/reading-tracks.json 校验音轨内容。
