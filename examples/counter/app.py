"""一个访问计数器。GET / 计数，两个健康检查路径不计数。"""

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
