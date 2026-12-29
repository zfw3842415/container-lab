import{r as k,j as e,bW as C,Q as N,U as y,a4 as x,a2 as E,N as S,aq as W,bK as P,b3 as D,bJ as w,bu as T}from"./ui-40bNZdqR.js";import{P as I,l as O,e as G,C as z,n as B}from"./index-LVzEeQjb.js";import"./docker-D5r9a1ry.js";import"./compose-CUonS-pu.js";import"./kubernetes-Cyv8giPB.js";const g={"app.py":`"""一个访问计数器。GET / 计数，两个健康检查路径不计数。"""

import os
import socket
from threading import Lock

import redis
from flask import Flask, jsonify, request
from redis.backoff import NoBackoff
from redis.retry import Retry


KEY = "counter:visits"


def create_app():
    app = Flask(__name__)
    instance = socket.gethostname()
    mode = os.getenv("COUNTER_MODE", "local")
    if mode not in {"local", "redis"}:
        raise ValueError("COUNTER_MODE must be local or redis")

    visits = 0
    lock = Lock()
    store = None
    if mode == "redis":
        port = int(os.getenv("REDIS_PORT", "6379"))
        if not 1 <= port <= 65535:
            raise ValueError("REDIS_PORT must be between 1 and 65535")
        store = redis.Redis(
            host=os.getenv("REDIS_HOST", "redis"),
            port=port,
            socket_connect_timeout=0.5,
            socket_timeout=0.5,
            # INCR 可能已经提交，客户端重试会再次递增。
            retry=Retry(NoBackoff(), 0),
        )

    @app.after_request
    def prevent_cache(response):
        response.headers["Cache-Control"] = "no-store"
        return response

    @app.errorhandler(redis.exceptions.RedisError)
    def store_unavailable(_error):
        # 共享存储故障时保持原有语义，避免产生一条独立计数。
        return jsonify(error="redis_unavailable", instance=instance, mode=mode), 503

    @app.route("/")
    def visit():
        nonlocal visits
        if request.method == "HEAD":
            return "", 200
        if store is None:
            # 锁只保护本进程内同时进入的多个线程。
            with lock:
                visits += 1
                count = visits
        else:
            count = store.incr(KEY)
        return jsonify(count=count, instance=instance, mode=mode)

    @app.route("/healthz")
    def health():
        return jsonify(status="alive")

    @app.route("/readyz")
    def ready():
        if store is not None and not store.ping():
            raise redis.exceptions.ConnectionError("Unexpected Redis PING response")
        return jsonify(status="ready")

    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="127.0.0.1", port=8080, debug=False, use_reloader=False)
`,"requirements.txt":`Flask==3.1.2
redis==7.0.1
gunicorn==23.0.0
`,Dockerfile:`FROM python:3.12-slim

ENV PYTHONDONTWRITEBYTECODE=1 \\
    PYTHONUNBUFFERED=1
WORKDIR /app
COPY requirements.txt ./
RUN python -m pip install --no-cache-dir -r requirements.txt
COPY app.py ./

USER 10001:10001
EXPOSE 8080
CMD ["gunicorn", "--bind", "0.0.0.0:8080", "--workers", "1", "--threads", "4", "app:app"]
`,"compose.yaml":`services:
  counter:
    build: .
    image: counter-lab:1.0
    environment:
      COUNTER_MODE: "\${COUNTER_MODE:-redis}"
      REDIS_HOST: redis
      REDIS_PORT: "6379"
    ports:
      - "127.0.0.1:8080:8080"
    networks: [default, data]
    read_only: true
    tmpfs:
      - /tmp:rw,nosuid,nodev,size=16m,mode=1777
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    healthcheck:
      test:
        - CMD
        - python
        - -c
        - "import urllib.request as u; u.urlopen('http://127.0.0.1:8080/readyz', timeout=2).close()"
      interval: 5s
      timeout: 3s
      retries: 6
      start_period: 5s

  redis:
    image: redis:7-alpine
    command: ["redis-server", "--save", "", "--appendonly", "no"]
    user: "10002:10002"
    networks: [data]
    read_only: true
    tmpfs:
      - /data:rw,nosuid,nodev,size=16m,mode=1777
    cap_drop: [ALL]
    security_opt: ["no-new-privileges:true"]
    healthcheck:
      test: ["CMD-SHELL", "redis-cli ping | grep -qx PONG"]
      interval: 5s
      timeout: 2s
      retries: 6

networks:
  data:
    internal: true
`,"k8s.yaml":`apiVersion: v1
kind: Namespace
metadata:
  name: counter-lab
  labels:
    pod-security.kubernetes.io/enforce: restricted
    pod-security.kubernetes.io/enforce-version: v1.38
---
apiVersion: v1
kind: Service
metadata:
  name: redis
  namespace: counter-lab
spec:
  type: ClusterIP
  selector:
    app: redis
  ports:
    - name: redis
      port: 6379
      targetPort: redis
---
apiVersion: networking.k8s.io/v1
kind: NetworkPolicy
metadata:
  name: redis-from-counter
  namespace: counter-lab
spec:
  podSelector:
    matchLabels:
      app: redis
  policyTypes: [Ingress]
  ingress:
    - from:
        - podSelector:
            matchLabels:
              app: counter
      ports:
        - protocol: TCP
          port: 6379
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: redis
  namespace: counter-lab
spec:
  replicas: 1
  # 避免发布时同时存在两个各有独立计数的 Redis 实例。
  strategy:
    type: Recreate
  selector:
    matchLabels:
      app: redis
  template:
    metadata:
      labels:
        app: redis
    spec:
      automountServiceAccountToken: false
      enableServiceLinks: false
      securityContext:
        runAsNonRoot: true
        runAsUser: 10002
        runAsGroup: 10002
        fsGroup: 10002
        seccompProfile:
          type: RuntimeDefault
      containers:
        - name: redis
          image: redis:7-alpine
          imagePullPolicy: IfNotPresent
          args: ["redis-server", "--save", "", "--appendonly", "no"]
          ports:
            - name: redis
              containerPort: 6379
          securityContext:
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            capabilities:
              drop: ["ALL"]
          resources:
            requests: {cpu: 25m, memory: 32Mi}
            limits: {cpu: 250m, memory: 96Mi}
          readinessProbe:
            exec:
              command: ["sh", "-c", "redis-cli ping | grep -qx PONG"]
            periodSeconds: 3
            timeoutSeconds: 2
          volumeMounts:
            - name: scratch
              mountPath: /data
      volumes:
        - name: scratch
          emptyDir:
            sizeLimit: 16Mi
---
apiVersion: v1
kind: Service
metadata:
  name: counter
  namespace: counter-lab
spec:
  type: ClusterIP
  selector:
    app: counter
  ports:
    - name: http
      port: 8080
      targetPort: http
---
apiVersion: apps/v1
kind: Deployment
metadata:
  name: counter
  namespace: counter-lab
spec:
  replicas: 2
  selector:
    matchLabels:
      app: counter
  template:
    metadata:
      labels:
        app: counter
    spec:
      automountServiceAccountToken: false
      enableServiceLinks: false
      securityContext:
        runAsNonRoot: true
        runAsUser: 10001
        runAsGroup: 10001
        fsGroup: 10001
        seccompProfile:
          type: RuntimeDefault
      containers:
        - name: counter
          image: counter-lab:1.0
          imagePullPolicy: IfNotPresent
          env:
            - name: COUNTER_MODE
              value: redis
            - name: REDIS_HOST
              value: redis
            - name: REDIS_PORT
              value: "6379"
          ports:
            - name: http
              containerPort: 8080
          securityContext:
            allowPrivilegeEscalation: false
            readOnlyRootFilesystem: true
            capabilities:
              drop: ["ALL"]
          resources:
            requests: {cpu: 50m, memory: 64Mi}
            limits: {cpu: 500m, memory: 192Mi}
          readinessProbe:
            httpGet: {path: /readyz, port: http}
            periodSeconds: 3
            timeoutSeconds: 2
            failureThreshold: 2
          livenessProbe:
            httpGet: {path: /healthz, port: http}
            periodSeconds: 10
            timeoutSeconds: 2
            failureThreshold: 3
          volumeMounts:
            - name: scratch
              mountPath: /tmp
      volumes:
        - name: scratch
          emptyDir:
            sizeLimit: 16Mi
`,"README.md":'# 两个 Flask 副本能否共用一个计数器？\n\n本例在两种模式下使用同一份应用代码。每次请求都能看到计数值和响应实例，便于区分镜像、运行进程和共享数据。\n\n| 请求 | 正常结果 | Redis 暂时不可用且使用共享模式 |\n| --- | --- | --- |\n| `GET /` | 200，返回 `{"count":1,"instance":"counter-…","mode":"redis"}` 这样的 JSON | 503，`error` 为 `redis_unavailable` |\n| `GET /healthz` | 200，`status` 为 `alive` | 200，进程仍能响应 |\n| `GET /readyz` | 200，`status` 为 `ready` | 503，等待依赖恢复 |\n\n只有 `GET /` 递增。探针、`HEAD /` 和 `OPTIONS /` 都不增加计数。`instance` 是主机名，在本例的 Kubernetes 配置中通常就是 Pod 名。示例假设在本地、一次性的 Linux 容器环境中练习。命令使用 POSIX shell，在 Windows 上可用配置好 Docker 的 WSL 终端。\n\n## 1. 用 Compose 观察共享状态\n\n进入包含 `compose.yaml` 的解压目录。本指南按 [Docker Engine 29.10.2](https://docs.docker.com/engine/release-notes/29/)、[Compose v5.8.1](https://github.com/docker/compose/releases/tag/v5.8.1) 和 [Kubernetes v1.38.0](https://kubernetes.io/releases/) 编写。需要 Linux 容器、Buildx 和 Compose 插件。首次构建需要下载镜像和 Python 包。请先确认这里没有名为 `counter-lab` 的其他 Compose 项目，回环端口 8080 也未被占用。\n\n```sh\ndocker version\ndocker buildx version\ndocker compose version\ndocker compose -p counter-lab config --quiet\ndocker compose -p counter-lab build counter\nCOUNTER_MODE=redis docker compose -p counter-lab up -d --wait\ndocker compose -p counter-lab ps\ncurl -sS http://127.0.0.1:8080/readyz\ncurl -sS http://127.0.0.1:8080/\ncurl -sS http://127.0.0.1:8080/\ndocker compose -p counter-lab exec -T redis redis-cli GET counter:visits\n```\n\n全新 Redis 中最后一条命令应读出 `2`。应用使用 `INCR counter:visits` 完成一次原子递增。Compose 只将应用发布在 `127.0.0.1:8080`，Redis 只连接项目内部的数据网络。应用可以先于 Redis 启动，等待 `/readyz` 通过再发请求。[Compose 的 `up --wait`](https://docs.docker.com/reference/cli/docker/compose/up/) 会等待带健康检查的服务通过检查。清单遵循 Compose Specification，无需顶层 `version` 字段。\n\n切换到本地模式，重复两次请求。最后再切回共享模式。\n\n```sh\nCOUNTER_MODE=local docker compose -p counter-lab up -d --wait counter\ncurl -sS http://127.0.0.1:8080/\ncurl -sS http://127.0.0.1:8080/\nCOUNTER_MODE=redis docker compose -p counter-lab up -d --wait counter\ncurl -sS http://127.0.0.1:8080/\n```\n\n应用容器随配置变化而重建。局部变量从 0 开始，返回 1、2。只要 Redis 没重启且没有其他请求，最后一次回到原来的共享计数，返回 3。Compose 的宿主端口固定，直接扩成多副本会争用同一个端口。下一步在集群中分别访问两个副本。\n\n可选实验会丢弃本次练习的 Redis 计数。让应用继续运行，只停止这个 Compose 项目的 Redis，对照三个响应的 HTTP 状态码，再重新启动 Redis。\n\n```sh\ndocker compose -p counter-lab stop redis\ncurl -i http://127.0.0.1:8080/healthz\ncurl -i http://127.0.0.1:8080/readyz\ncurl -i http://127.0.0.1:8080/\ndocker compose -p counter-lab up -d --wait redis\ncurl -i http://127.0.0.1:8080/readyz\ncurl -sS http://127.0.0.1:8080/\n```\n\nRedis 停止时，三个响应依次为 200、503、503。恢复后就绪检查重新返回 200，下一次访问从 1 开始。若服务名解析还没恢复，稍后重新访问 `/readyz`。完成后清理 Compose 环境。\n\n```sh\ndocker compose -p counter-lab down\n```\n\n这会清理本次 Compose 容器和网络，计数随 Redis 消失，已构建的应用镜像仍保留。\n\n## 2. 可选的单进程运行方式\n\n只想看局部变量时，在空闲的 8080 端口用 Python 3.12 运行即可。下面的虚拟环境放在项目目录外，避免混入镜像构建上下文。\n\n```sh\nvenv=$(mktemp -d)\npython3 -m venv "$venv"\n"$venv/bin/python" -m pip install -r requirements.txt\nCOUNTER_MODE=local "$venv/bin/python" app.py\n```\n\n在另一个终端访问 `http://127.0.0.1:8080/`，按 Ctrl+C 停止进程。直接运行只监听回环地址，使用 Flask 开发服务器。镜像则用 Gunicorn 在容器内监听 8080，启动 1 个工作进程和 4 个线程。\n\n| 环境变量 | 含义 |\n| --- | --- |\n| `COUNTER_MODE` | `local` 使用进程内变量和线程锁，`redis` 使用共享计数。直接运行默认 `local`，两份部署清单默认 `redis`。 |\n| `REDIS_HOST` | 共享模式默认连接 `redis`。直接在主机上运行时，如有独立的本地实验 Redis，需要自行指定它的地址。 |\n| `REDIS_PORT` | 默认 `6379`，必须是 1 至 65535 的整数。 |\n\n## 3. 在独立的 kind 集群验证两个副本\n\n需要 Docker、Buildx、kind 和 kubectl 1.38。先执行 `kind get clusters`，并核对本机没有名为 `counter-lab-node:v1.38.0` 的自定义节点镜像。若已经有 `counter-lab`，请勿复用或删除旧集群。下面用临时 kubeconfig 隔离当前终端里的集群配置。其余步骤沿用同一个终端，任何创建或导入命令失败时先停下检查。\n\n```sh\nkind version\nkubectl version --client\nlabdir=$(mktemp -d)\nexport KUBECONFIG="$labdir/config"\nkind build node-image --type release --image counter-lab-node:v1.38.0 v1.38.0 &&\nkind create cluster --name counter-lab --image counter-lab-node:v1.38.0 --wait 180s\nkubectl config current-context\n```\n\n确认上下文是 `kind-counter-lab`，再执行 `kubectl version`，核对服务端为 `v1.38.0`。kind 默认节点镜像随其自身发布版本变化，上面用 [kind 的发布包构建方式](https://kind.sigs.k8s.io/docs/user/quick-start/#building-images) 指定了 Kubernetes 版本。构建需要网络、额外磁盘和内存。即使跳过 Compose，下面的应用构建命令也能独立使用。镜像须与节点架构兼容。\n\n```sh\ndocker build -t counter-lab:1.0 .\ndocker pull redis:7-alpine\nkind load docker-image counter-lab:1.0 redis:7-alpine --name counter-lab\nkubectl apply -f k8s.yaml\nkubectl -n counter-lab rollout status deployment/redis --timeout=120s\nkubectl -n counter-lab rollout status deployment/counter --timeout=120s\nkubectl -n counter-lab get pods,svc -o wide\n```\n\n用 `kubectl -n counter-lab get endpointslices.discovery.k8s.io -l kubernetes.io/service-name=counter` 查看后端。应用应该有两个就绪副本，Redis 只有一份。两个 Service 都是 `ClusterIP`。清单使用 [apps/v1 Deployment](https://kubernetes.io/docs/concepts/workloads/controllers/deployment/)，在练习命名空间按 Kubernetes 1.38 的 [Restricted 标准](https://kubernetes.io/docs/concepts/security/pod-security-standards/) 执行准入。若使用现有的**独立练习集群**，必须先确认上下文和命名空间没有冲突，并将镜像导入各节点，或推送到集群能拉取的私有仓库并修改应用镜像引用。`IfNotPresent` 会复用同名缓存。更改代码后建议更换标记，重新导入并更新部署清单。\n\n### 固定到每个 Pod 做对照\n\n下面的命令列出尚未进入删除流程的应用 Pod，依次进入两个 Pod，利用镜像已有的 Python 标准库请求本机，再重复一轮。每轮会打印两行，检查 `instance` 是否不同。\n\n```sh\npods=$(kubectl -n counter-lab get pods -l app=counter \\\n  -o go-template=\'{{range .items}}{{if not .metadata.deletionTimestamp}}{{.metadata.name}}{{"\\n"}}{{end}}{{end}}\')\nfor round in 1 2; do\n  for pod in $pods; do\n    kubectl -n counter-lab exec "$pod" -- python -c \\\n      "import urllib.request as u; print(u.urlopen(\'http://127.0.0.1:8080/\', timeout=3).read().decode().strip())"\n  done\ndone\n```\n\n从空数据开始且没有额外请求时，两个实例交替返回 1、2、3、4。接下来更新模板，等两个新副本都就绪，再重复上面的整段命令，从 `pods=` 这一行重新获取新副本名称。\n\n```sh\nkubectl -n counter-lab set env deployment/counter COUNTER_MODE=local\nkubectl -n counter-lab rollout status deployment/counter --timeout=120s\n```\n\n现在应看到 1、1、2、2。线程锁只能保护同一进程中的变量。切回共享模式后，在 Redis 未重启的前提下，再一次请求会从 5 继续。\n\n```sh\nkubectl -n counter-lab set env deployment/counter COUNTER_MODE=redis\nkubectl -n counter-lab rollout status deployment/counter --timeout=120s\nkubectl -n counter-lab port-forward svc/counter 8080:8080\n```\n\n在另一终端用 `curl -sS http://127.0.0.1:8080/` 验证。`port-forward svc/counter` 会选中一个后端，连续请求可能一直看到同一实例。上面的逐 Pod 验证能明确区分两个副本。完成后按 Ctrl+C 结束转发。\n\n### 排错与收尾\n\n- `ImagePullBackOff` 时，检查导入的镜像标签、节点架构和当前集群名。未就绪时查看 `kubectl -n counter-lab describe pods -l app=counter` 及 `kubectl -n counter-lab get endpointslices`。\n- `/healthz` 只检查进程能否响应。`/readyz` 在共享模式下检查 Redis 的 PING，不能保证下一次写入一定成功。后端故障时应用不会切换成本地计数。\n- 整个练习结束后，在原终端用 `kubectl config current-context` 核实上下文。**仅当本次确实新建了这个空白 kind 集群**，才执行 `kind delete cluster --name counter-lab`。它会移除整个集群及其中的数据。关闭该终端即可结束临时 kubeconfig 的使用。对于其他独立练习集群，仅在确认 `counter-lab` 命名空间完全归本练习所有时，才可用 `kubectl delete -f k8s.yaml` 清理，因为清单包含命名空间本身。\n\n## 适用边界\n\n- 这是展示请求次数的练习。浏览器预取和客户端重试都可能产生额外的 GET。客户端遇到超时时，Redis 可能已完成递增但响应未到达。程序关闭了该 Redis 客户端的自动重试，不提供端到端的恰好一次语义。\n- Redis 没有配置口令和 TLS，没有对外发布端口。Kubernetes 的 NetworkPolicy 只在网络插件支持时才执行，对符合选择器的同命名空间 Pod 放行 6379。请限于隔离练习环境，不存放真实数据。\n- 两种部署都关闭了 Redis 的快照和 AOF。应用容器重建可以沿用仍在运行的 Redis 计数，Redis 自身重启或重建则会丢失计数。示例没有高可用、备份或跨机器容灾。\n'},L="data:application/zip;base64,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",m=n=>({name:"web-"+String(n).padStart(2,"0"),visits:0,ready:!0});function R(n="local"){return{mode:n,pods:[m(1),m(2)],serial:2,redis:0,connected:!0,turn:0,history:[],flow:null,message:n==="local"?"先连发三次请求。留意哪个副本接手，以及两次相同的读数来自哪里。":"对比响应中的实例名与计数。接手的副本会变，共享的键保持不变。"}}function M(n,t){const s={...n,flow:null,pods:n.pods.map(o=>({...o}))};if(t.kind==="reset")return R(n.mode);if(t.kind==="mode"){if(n.mode===t.mode)return n;s.mode=t.mode,s.turn=0,s.pods=s.pods.map(()=>m(++s.serial)),s.connected=!0,s.message="切换模式相当于更新环境变量并替换全部应用副本。进程内计数清零，Redis 中的键仍在，模拟网络恢复正常。"}if(!n.connected&&(t.kind==="scale"||t.kind==="ready"||t.kind==="replace"))return n;if(t.kind==="scale"){if(!Number.isInteger(t.n)||t.n<1||t.n>4||n.pods.length===t.n)return n;for(t.n<n.pods.length&&(s.pods.length=t.n);s.pods.length<t.n;)s.pods.push(m(++s.serial));s.message=t.n<n.pods.length?"缩容完成。被移除副本的进程内计数随进程消失，Redis 的键与应用副本独立。":"新副本已加入服务。它有全新的内存，通过服务名 redis 可以访问已有的共享计数。"}if(t.kind==="ready"||t.kind==="replace"){const o=s.pods[t.index];if(!o)return n;t.kind==="ready"?(o.ready=!o.ready,s.message=o.ready?o.name+" 再次成为候选后端。":o.name+" 暂时未就绪。更新端点后，下一条新连接会避开它。"):(s.pods[t.index]=m(++s.serial),s.message=o.name+" 退出，"+s.pods[t.index].name+" 已就绪。"+(n.mode==="local"?"它从 0 开始计数。":"前一副本写入 Redis 的值不受影响。"))}if(t.kind==="connection"){if(n.mode!=="redis")return n;s.connected=!n.connected,s.message=s.connected?"恢复了到 Redis 的连接。探针通过后，应用副本重新接收请求。":"模拟 Redis 网络中断，暂时保留上一次端点列表。现在发出请求，观察探针结果传播之前会发生什么。",s.connected&&s.pods.forEach(o=>o.ready=!0)}if(t.kind==="request"){const o=s.pods.filter(a=>a.ready),i=o.length?o[s.turn%o.length]:void 0,r={id:(n.history[0]?.id??0)+1,instance:i?.name||"",mode:n.mode,status:0,count:null};i?(s.turn++,n.mode==="redis"&&!n.connected?(r.status=503,s.pods.forEach(a=>a.ready=!1),s.message="应用访问 Redis 失败，返回 503。此刻探针的失败结果也已传播，所有应用端点退出转发。再试一次观察区别。"):(r.status=200,r.count=n.mode==="local"?++i.visits:++s.redis,s.message=i.name+(n.mode==="local"?" 只把本进程的计数加到了 "+i.visits+"。其他副本有各自的内存。":" 在 Redis 上执行一次 INCR。共享键 counter:visits 变为 "+s.redis+"。"))):s.message="服务没有可用端点。请求未到达应用，因此没有 HTTP 响应，计数也没有变化。",s.flow=r,s.history=[r,...n.history].slice(0,8)}return s}const h=[{title:"把进程装进镜像",file:"Dockerfile",lang:"Dockerfile",blurb:"镜像要带上 Python、依赖以及 app.py。先放依赖清单，再复制变化频繁的代码。容器启动时，Gunicorn 在 8080 端口接收连接。它只开一个工作进程，方便辨别哪部分状态能共享。",test:"先读 COPY 的顺序。如果只改 app.py，哪些步骤还可以复用？",link:"d4.4",work:"docker/cache",cta:"对照两次构建"},{title:"决定数据存在哪里",file:"app.py",lang:"Python",blurb:"在一个进程内，锁可以让线程依次修改 visits，却无法让另一台机器看到它。共享模式把加一交给 Redis 的 INCR。请求若在返回前断开，客户端并不知道操作是否已经提交。这里没有自动重试。",test:"查找 store.incr 和 /readyz。两个请求都会访问 Redis，只有访问首页才计数。",link:"d7.2"},{title:"在本机连起两个服务",file:"compose.yaml",lang:"YAML",blurb:"在 Compose 项目内，应用用服务名 redis 和内部端口 6379 找到缓存。只把应用端口发布给本机回环地址。应用中的 localhost 指向它自己的网络环境，无法借此找到另一个服务。",test:"在下载目录执行 docker compose up --build，再访问 http://127.0.0.1:8080/。本地示例只运行一个应用实例。",link:"c1.3",work:"compose/startup",cta:"跟踪启动顺序"},{title:"把镜像交到节点上",file:"k8s.yaml",lang:"YAML",blurb:"让练习集群能够取得 counter-lab:1.0，再提交清单。控制器创建 Pod，调度器选择节点。节点上的 kubelet 通过 CRI 请求运行时拉取镜像、准备 Pod 沙箱并启动应用。",test:"搜索 replicas 和 imagePullPolicy。对照项目说明，确认每个可能运行副本的节点都能取得镜像。",link:"d7.6",work:"kube/deploy",cta:"部署一个应用"},{title:"让流量找到健康的副本",file:"k8s.yaml",lang:"YAML",blurb:"counter 的 Service 通过标签关联后端。就绪探针检查 /readyz，存活探针访问 /healthz。Redis 暂时无法访问时，把实例移出可用端点就够了，反复重启应用无助于修复 Redis。",test:"切到共享模式并模拟 Redis 断连。对比第一次 503 与随后没有可用端点的现象。",link:"k7.6",work:"kube/selector",cta:"排查服务断流"}];function b({d:n,lit:t,dim:s=!1,id:o=0,fail:i=!1,delay:r=0,duration:a=380}){return e.jsxs("g",{className:"br-link","data-lit":t,"data-dim":s,"data-fail":i,children:[e.jsx("path",{d:n}),t&&e.jsx("path",{d:n,pathLength:"100",className:"br-packet",style:{animationDelay:r+"ms",animationDuration:a+"ms"}},o)]})}function v({state:n,small:t=!1}){const s=t?342:640,o=s/2,i=o+64,r=s/n.pods.length,a=n.mode==="redis",d=n.flow,u=d?.id,f=n.pods.findIndex(c=>c.name===d?.instance);return e.jsxs("svg",{className:"br-network"+(t?" compact":" wide"),viewBox:"0 0 "+s+" 284",fill:"none","aria-hidden":"true",children:[e.jsx(b,{d:"M"+(o-20)+" 32H"+(o+21),lit:!!d,id:u,fail:d?.status===0,duration:180}),n.pods.map((c,A)=>{const p=(A+.5)*r,l=A===f;return e.jsxs("g",{children:[e.jsx(b,{d:"M"+i+" 49V61Q"+i+" 76 "+(i+Math.sign(p-i)*Math.min(15,Math.abs(p-i)))+" 76H"+p+"V113",dim:!c.ready&&!l,lit:l,id:u,delay:175}),a&&e.jsx(b,{d:"M"+p+" 173V201Q"+p+" 213 "+(p+Math.sign(o-p)*Math.min(14,Math.abs(p-o)))+" 213H"+o+"V238",lit:l,id:u,fail:l&&!n.connected,dim:!c.ready&&!l,delay:545})]},c.name)}),e.jsxs("g",{transform:"translate("+(o-105)+",14)",children:[e.jsx("rect",{width:"85",height:"36",rx:"11",fill:"#313740",stroke:"#596571"}),e.jsx("text",{x:"42.5",y:"22",children:"GET /"})]}),e.jsxs("g",{transform:"translate("+(i-47)+",14)",children:[e.jsx("rect",{width:"94",height:"36",rx:"11",fill:"#143763",stroke:"#518dd6"}),e.jsx("text",{x:"47",y:"22",children:"Service"})]}),n.pods.map((c,A)=>{const p=(A+.5)*r,l=A===f;return e.jsxs("g",{transform:"translate("+p+" 128)",className:"br-pod",opacity:c.ready||l?1:.55,children:[e.jsxs("g",{className:"br-object",children:[l&&e.jsx("ellipse",{cx:"0",cy:"-1",rx:"39",ry:"35",fill:"#ff8b371e",stroke:"#ffae72",strokeOpacity:".44"}),e.jsx("path",{d:"m-26-10 27-12 25 11-27 12z",fill:l?"#ffc098":"#c5dbeb"}),e.jsx("path",{d:"m-26-10 25 11v25l-25-11z",fill:l?"#fa792d":"#6f8cac"}),e.jsx("path",{d:"M-1 1 26-11V14L-1 26Z",fill:l?"#ae4212":"#3e5473"}),e.jsx("path",{d:"M-21-4v16m5-14v16m5-14v16m5-14v16M5 3v16m5-18v16M15-1v16m5-18v16",stroke:"#122037",strokeOpacity:".55",strokeWidth:"2.2"}),e.jsx("path",{d:"M-25-10-1 1l26-12M-1 1v25",stroke:"white",strokeOpacity:".58",strokeWidth:"1.5"}),e.jsx("circle",{cx:"25",cy:"-14",r:"5.7",stroke:"#141921",strokeWidth:"2",fill:c.ready?"#64dda2":"#fd9a69"})]}),e.jsx("rect",{x:"-36",y:"31",width:"72",height:"24",rx:"8",fill:"#1a202a"}),e.jsx("text",{x:"0",y:"47",children:c.name}),!a&&e.jsx("text",{x:"0",y:"77",className:"br-big",children:c.visits})]},c.name)}),a?e.jsxs("g",{transform:"translate("+(o-94)+" 233)",children:[e.jsx("rect",{width:"188",height:"39",rx:"12",fill:n.connected?"#202e2a":"#392628",stroke:n.connected?"#46846b":"#da704f"}),e.jsx("text",{x:"94",y:"24",children:n.connected?"Redis · "+n.redis:"Redis · 连接中断"})]}):e.jsx("text",{className:"br-caption",x:o,y:"260",children:"每个进程各自计数"})]})}const j=n=>n.status?n.status===503?"503 · Redis 不可用":"200 · count = "+n.count:"无可用端点";function Q(){const[n,t]=k.useReducer(M,void 0,()=>R()),s=n.pods.length,o=n.mode==="redis",i=n.pods.filter(r=>r.ready).length;return e.jsxs("section",{className:"br-demo",children:[e.jsxs("div",{className:"br-nav",children:[e.jsx("div",{className:"mini-pick",children:["local","redis"].map(r=>e.jsx("button",{"aria-pressed":n.mode===r,onClick:()=>t({kind:"mode",mode:r}),children:r==="local"?"进程内计数":"共享 Redis"},r))}),e.jsxs("button",{className:"br-reset",onClick:()=>t({kind:"reset"}),children:[e.jsx(W,{size:15}),"重置"]})]}),e.jsxs("div",{className:"br-grid",children:[e.jsxs("div",{className:"br-screen",children:[e.jsxs("header",{children:[e.jsxs("span",{children:["counter ",e.jsx("b",{children:"/"})," 8080"]}),e.jsxs("small",{children:[i," / ",s," 就绪"]})]}),e.jsx(v,{state:n}),e.jsx(v,{small:!0,state:n}),e.jsx("div",{className:"br-result","aria-live":"polite","aria-atomic":"true",children:n.flow?e.jsxs("span",{"data-error":n.flow.status!==200,children:[e.jsxs("b",{children:["#",n.flow.id," ",n.flow.instance||"Service"]}),j(n.flow)]},n.flow.id):e.jsx("small",{children:i?n.connected?"等待第 "+((n.history[0]?.id??0)+1)+" 次请求":"Redis 已断连，试着发送一次请求":"当前没有可用端点"})}),e.jsxs("div",{className:"br-send",children:[e.jsxs("button",{onClick:()=>t({kind:"request"}),children:[e.jsx(P,{size:16}),"发送请求"]}),e.jsxs("div",{children:[e.jsx("button",{"aria-label":"减少副本",disabled:s<=1||!n.connected,onClick:()=>t({kind:"scale",n:s-1}),children:e.jsx(D,{size:16})}),e.jsxs("span",{children:[s," 个副本"]}),e.jsx("button",{"aria-label":"增加副本",disabled:s>=4||!n.connected,onClick:()=>t({kind:"scale",n:s+1}),children:e.jsx(w,{size:16})})]})]})]}),e.jsxs("div",{className:"br-log",children:[e.jsxs("header",{children:[e.jsx("h2",{children:"请求记录"}),e.jsx("small",{children:"最近 8 次"})]}),e.jsx("ol",{children:n.history.map(r=>e.jsxs("li",{"data-error":r.status!==200,children:[e.jsxs("span",{children:["#",r.id]}),e.jsx("b",{children:r.instance||"—"}),e.jsx("span",{children:r.mode}),e.jsx("em",{children:j(r)})]},r.id))}),!n.history.length&&e.jsx("p",{className:"br-placeholder",children:"发送第一条请求后，在这里对比实例名和返回值。"}),e.jsx("div",{role:"status",className:"br-detail",children:n.message})]})]}),e.jsxs("div",{className:"br-admin",children:[e.jsxs("div",{children:[e.jsx("h3",{children:"改变后端状态"}),o&&e.jsx("button",{className:"link",onClick:()=>t({kind:"connection"}),children:n.connected?"模拟 Redis 断连":"恢复 Redis 连接"})]}),n.pods.map((r,a)=>e.jsxs("div",{children:[e.jsxs("strong",{children:[e.jsx("i",{"data-ok":r.ready}),r.name]}),e.jsx("button",{disabled:!n.connected,"aria-label":r.name+(r.ready?" 设为未就绪":" 恢复就绪"),onClick:()=>t({kind:"ready",index:a}),children:r.ready?"设为未就绪":"恢复就绪"}),e.jsxs("button",{disabled:!n.connected,"aria-label":"重建 "+r.name,onClick:()=>t({kind:"replace",index:a}),children:[e.jsx(T,{size:13}),"重建"]})]},r.name))]}),e.jsxs("details",{children:[e.jsx("summary",{children:"怎么理解这个模型？"}),e.jsx("p",{children:"这里每次建立新连接，按固定顺序从就绪端点中选一个。真实集群的转发策略和连接复用都可能改变顺序。扩缩容、应用重建与端点更新立即结束。断连时特意保留一次旧端点，展示应用返回 503 与根本没有后端的区别。真实探针有周期和失败阈值。"}),e.jsx("p",{children:"切换模式会滚动替换应用，这里直接展示替换结果。网络断连保留 Redis 进程内的数据，重置会清空整个模型。可下载样例未配置 Redis 持久化，重新创建 Redis 会丢失计数。若用 kubectl port-forward 访问 Service，转发会选定后端，不适合验证跨副本分流。"})]})]})}function q(){const[n,t]=k.useState(0),s=h[n],[o,i]=k.useState(s.file);function r(d){t(d),i(h[d].file)}const a={"app.py":"Python",Dockerfile:"Dockerfile","k8s.yaml":"YAML","compose.yaml":"YAML","requirements.txt":"text","README.md":"Markdown"};return e.jsxs("main",{className:"wrap pad-page bridge-page",children:[e.jsx(I,{over:"Docker × Compose × Kubernetes",title:"一个应用，怎样走到集群里？",children:"一台机器上的访问计数器表现正常。扩成两个副本后，为什么连续两次访问都可能得到 1？试着发送三次请求，再切到共享 Redis 对照一次。"}),e.jsx(Q,{}),e.jsxs("section",{className:"br-steps",children:[e.jsx("div",{className:"kicker",children:"从进程到服务"}),e.jsxs("header",{children:[e.jsx("h2",{children:"沿着代码走一遍"}),e.jsxs("a",{className:"pill",href:L,download:"dockyard-counter.zip",children:[e.jsx(C,{size:17}),"下载示例项目"]})]}),e.jsx("p",{children:"共 6 个文件，包含源码、镜像配方、Compose 配置、Kubernetes 清单和运行说明。请在本机或隔离的练习集群中使用。"}),e.jsxs("div",{className:"br-notebook",children:[e.jsxs("div",{className:"br-index",children:[e.jsx("nav",{"aria-label":"发布步骤",children:h.map((d,u)=>e.jsxs("button",{"aria-pressed":u===n,onClick:()=>r(u),children:[u<n?e.jsx(N,{size:18}):e.jsxs("span",{children:["0",u+1]}),d.title,e.jsx(y,{size:16})]},d.title))}),e.jsxs("div",{className:"br-text",children:[e.jsx("h3",{children:s.title}),e.jsx("p",{children:s.blurb}),e.jsx("p",{children:s.test}),e.jsxs("a",{href:O(s.link),className:"link",children:["回到",s.link.startsWith("d")?" Docker":s.link.startsWith("c")?" Compose":" Kubernetes"," ",s.link.slice(1)," ",e.jsx(x,{size:14})]}),s.work&&e.jsxs("a",{className:"link",href:"#/workbench/"+s.work,children:[s.cta," ",e.jsx(x,{size:14})]})]},n)]}),e.jsxs("div",{className:"br-file",children:[e.jsx("div",{children:e.jsxs("label",{children:["查看项目文件",e.jsx(G,{label:"查看项目文件",value:o,options:Object.keys(g),onChange:i})]})}),e.jsx(z,{label:o,lang:a[o],code:g[o].trimEnd()},o),e.jsxs("nav",{children:[e.jsxs("button",{disabled:n===0,onClick:()=>r(n-1),children:[e.jsx(E,{size:15}),"上一步"]}),e.jsxs("a",{href:B+"/tree/main/examples/counter",rel:"noreferrer",target:"_blank",children:["GitHub ",e.jsx(S,{size:14})]}),e.jsxs("button",{disabled:n===h.length-1,onClick:()=>r(n+1),children:["下一步",e.jsx(y,{size:15})]})]})]})]})]})]})}export{q as default};
