# 两个 Flask 副本能否共用一个计数器？

本例在两种模式下使用同一份应用代码。每次请求都能看到计数值和响应实例，便于区分镜像、运行进程和共享数据。

| 请求 | 正常结果 | Redis 暂时不可用且使用共享模式 |
| --- | --- | --- |
| `GET /` | 200，返回 `{"count":1,"instance":"counter-…","mode":"redis"}` 这样的 JSON | 503，`error` 为 `redis_unavailable` |
| `GET /healthz` | 200，`status` 为 `alive` | 200，进程仍能响应 |
| `GET /readyz` | 200，`status` 为 `ready` | 503，等待依赖恢复 |

只有 `GET /` 递增。探针、`HEAD /` 和 `OPTIONS /` 都不增加计数。`instance` 是主机名，在本例的 Kubernetes 配置中通常就是 Pod 名。示例假设在本地、一次性的 Linux 容器环境中练习。命令使用 POSIX shell，在 Windows 上可用配置好 Docker 的 WSL 终端。

## 1. 用 Compose 观察共享状态

进入包含 `compose.yaml` 的解压目录。本指南按 [Docker Engine 29.10.2](https://docs.docker.com/engine/release-notes/29/)、[Compose v5.8.1](https://github.com/docker/compose/releases/tag/v5.8.1) 和 [Kubernetes v1.38.0](https://kubernetes.io/releases/) 编写。需要 Linux 容器、Buildx 和 Compose 插件。首次构建需要下载镜像和 Python 包。请先确认这里没有名为 `counter-lab` 的其他 Compose 项目，回环端口 8080 也未被占用。

```sh
docker version
docker buildx version
docker compose version
docker compose -p counter-lab config --quiet
docker compose -p counter-lab build counter
COUNTER_MODE=redis docker compose -p counter-lab up -d --wait
docker compose -p counter-lab ps
curl -sS http://127.0.0.1:8080/readyz
curl -sS http://127.0.0.1:8080/
curl -sS http://127.0.0.1:8080/
docker compose -p counter-lab exec -T redis redis-cli GET counter:visits
```

全新 Redis 中最后一条命令应读出 `2`。应用使用 `INCR counter:visits` 完成一次原子递增。Compose 只将应用发布在 `127.0.0.1:8080`，Redis 只连接项目内部的数据网络。应用可以先于 Redis 启动，等待 `/readyz` 通过再发请求。[Compose 的 `up --wait`](https://docs.docker.com/reference/cli/docker/compose/up/) 会等待带健康检查的服务通过检查。清单遵循 Compose Specification，无需顶层 `version` 字段。

切换到本地模式，重复两次请求。最后再切回共享模式。

```sh
COUNTER_MODE=local docker compose -p counter-lab up -d --wait counter
curl -sS http://127.0.0.1:8080/
curl -sS http://127.0.0.1:8080/
COUNTER_MODE=redis docker compose -p counter-lab up -d --wait counter
curl -sS http://127.0.0.1:8080/
```

应用容器随配置变化而重建。局部变量从 0 开始，返回 1、2。只要 Redis 没重启且没有其他请求，最后一次回到原来的共享计数，返回 3。Compose 的宿主端口固定，直接扩成多副本会争用同一个端口。下一步在集群中分别访问两个副本。

可选实验会丢弃本次练习的 Redis 计数。让应用继续运行，只停止这个 Compose 项目的 Redis，对照三个响应的 HTTP 状态码，再重新启动 Redis。

```sh
docker compose -p counter-lab stop redis
curl -i http://127.0.0.1:8080/healthz
curl -i http://127.0.0.1:8080/readyz
curl -i http://127.0.0.1:8080/
docker compose -p counter-lab up -d --wait redis
curl -i http://127.0.0.1:8080/readyz
curl -sS http://127.0.0.1:8080/
```

Redis 停止时，三个响应依次为 200、503、503。恢复后就绪检查重新返回 200，下一次访问从 1 开始。若服务名解析还没恢复，稍后重新访问 `/readyz`。完成后清理 Compose 环境。

```sh
docker compose -p counter-lab down
```

这会清理本次 Compose 容器和网络，计数随 Redis 消失，已构建的应用镜像仍保留。

## 2. 可选的单进程运行方式

只想看局部变量时，在空闲的 8080 端口用 Python 3.12 运行即可。下面的虚拟环境放在项目目录外，避免混入镜像构建上下文。

```sh
venv=$(mktemp -d)
python3 -m venv "$venv"
"$venv/bin/python" -m pip install -r requirements.txt
COUNTER_MODE=local "$venv/bin/python" app.py
```

在另一个终端访问 `http://127.0.0.1:8080/`，按 Ctrl+C 停止进程。直接运行只监听回环地址，使用 Flask 开发服务器。镜像则用 Gunicorn 在容器内监听 8080，启动 1 个工作进程和 4 个线程。

| 环境变量 | 含义 |
| --- | --- |
| `COUNTER_MODE` | `local` 使用进程内变量和线程锁，`redis` 使用共享计数。直接运行默认 `local`，两份部署清单默认 `redis`。 |
| `REDIS_HOST` | 共享模式默认连接 `redis`。直接在主机上运行时，如有独立的本地实验 Redis，需要自行指定它的地址。 |
| `REDIS_PORT` | 默认 `6379`，必须是 1 至 65535 的整数。 |

## 3. 在独立的 kind 集群验证两个副本

需要 Docker、Buildx、kind 和 kubectl 1.38。先执行 `kind get clusters`，并核对本机没有名为 `counter-lab-node:v1.38.0` 的自定义节点镜像。若已经有 `counter-lab`，请勿复用或删除旧集群。下面用临时 kubeconfig 隔离当前终端里的集群配置。其余步骤沿用同一个终端，任何创建或导入命令失败时先停下检查。

```sh
kind version
kubectl version --client
labdir=$(mktemp -d)
export KUBECONFIG="$labdir/config"
kind build node-image --type release --image counter-lab-node:v1.38.0 v1.38.0 &&
kind create cluster --name counter-lab --image counter-lab-node:v1.38.0 --wait 180s
kubectl config current-context
```

确认上下文是 `kind-counter-lab`，再执行 `kubectl version`，核对服务端为 `v1.38.0`。kind 默认节点镜像随其自身发布版本变化，上面用 [kind 的发布包构建方式](https://kind.sigs.k8s.io/docs/user/quick-start/#building-images) 指定了 Kubernetes 版本。构建需要网络、额外磁盘和内存。即使跳过 Compose，下面的应用构建命令也能独立使用。镜像须与节点架构兼容。

```sh
docker build -t counter-lab:1.0 .
docker pull redis:7-alpine
kind load docker-image counter-lab:1.0 redis:7-alpine --name counter-lab
kubectl apply -f k8s.yaml
kubectl -n counter-lab rollout status deployment/redis --timeout=120s
kubectl -n counter-lab rollout status deployment/counter --timeout=120s
kubectl -n counter-lab get pods,svc -o wide
```

用 `kubectl -n counter-lab get endpointslices.discovery.k8s.io -l kubernetes.io/service-name=counter` 查看后端。应用应该有两个就绪副本，Redis 只有一份。两个 Service 都是 `ClusterIP`。清单使用 [apps/v1 Deployment](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)，在练习命名空间按 Kubernetes 1.38 的 [Restricted 标准](https://kubernetes.io/docs/concepts/security/pod-security-standards/) 执行准入。若使用现有的**独立练习集群**，必须先确认上下文和命名空间没有冲突，并将镜像导入各节点，或推送到集群能拉取的私有仓库并修改应用镜像引用。`IfNotPresent` 会复用同名缓存。更改代码后建议更换标记，重新导入并更新部署清单。

### 固定到每个 Pod 做对照

下面的命令列出尚未进入删除流程的应用 Pod，依次进入两个 Pod，利用镜像已有的 Python 标准库请求本机，再重复一轮。每轮会打印两行，检查 `instance` 是否不同。

```sh
pods=$(kubectl -n counter-lab get pods -l app=counter \
  -o go-template='{{range .items}}{{if not .metadata.deletionTimestamp}}{{.metadata.name}}{{"\n"}}{{end}}{{end}}')
for round in 1 2; do
  for pod in $pods; do
    kubectl -n counter-lab exec "$pod" -- python -c \
      "import urllib.request as u; print(u.urlopen('http://127.0.0.1:8080/', timeout=3).read().decode().strip())"
  done
done
```

从空数据开始且没有额外请求时，两个实例交替返回 1、2、3、4。接下来更新模板，等两个新副本都就绪，再重复上面的整段命令，从 `pods=` 这一行重新获取新副本名称。

```sh
kubectl -n counter-lab set env deployment/counter COUNTER_MODE=local
kubectl -n counter-lab rollout status deployment/counter --timeout=120s
```

现在应看到 1、1、2、2。线程锁只能保护同一进程中的变量。切回共享模式后，在 Redis 未重启的前提下，再一次请求会从 5 继续。

```sh
kubectl -n counter-lab set env deployment/counter COUNTER_MODE=redis
kubectl -n counter-lab rollout status deployment/counter --timeout=120s
kubectl -n counter-lab port-forward svc/counter 8080:8080
```

在另一终端用 `curl -sS http://127.0.0.1:8080/` 验证。`port-forward svc/counter` 会选中一个后端，连续请求可能一直看到同一实例。上面的逐 Pod 验证能明确区分两个副本。完成后按 Ctrl+C 结束转发。

### 排错与收尾

- `ImagePullBackOff` 时，检查导入的镜像标签、节点架构和当前集群名。未就绪时查看 `kubectl -n counter-lab describe pods -l app=counter` 及 `kubectl -n counter-lab get endpointslices`。
- `/healthz` 只检查进程能否响应。`/readyz` 在共享模式下检查 Redis 的 PING，不能保证下一次写入一定成功。后端故障时应用不会切换成本地计数。
- 整个练习结束后，在原终端用 `kubectl config current-context` 核实上下文。**仅当本次确实新建了这个空白 kind 集群**，才执行 `kind delete cluster --name counter-lab`。它会移除整个集群及其中的数据。关闭该终端即可结束临时 kubeconfig 的使用。对于其他独立练习集群，仅在确认 `counter-lab` 命名空间完全归本练习所有时，才可用 `kubectl delete -f k8s.yaml` 清理，因为清单包含命名空间本身。

## 适用边界

- 这是展示请求次数的练习。浏览器预取和客户端重试都可能产生额外的 GET。客户端遇到超时时，Redis 可能已完成递增但响应未到达。程序关闭了该 Redis 客户端的自动重试，不提供端到端的恰好一次语义。
- Redis 没有配置口令和 TLS，没有对外发布端口。Kubernetes 的 NetworkPolicy 只在网络插件支持时才执行，对符合选择器的同命名空间 Pod 放行 6379。请限于隔离练习环境，不存放真实数据。
- 两种部署都关闭了 Redis 的快照和 AOF。应用容器重建可以沿用仍在运行的 Redis 计数，Redis 自身重启或重建则会丢失计数。示例没有高可用、备份或跨机器容灾。
