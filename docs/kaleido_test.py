# -*- coding: utf-8 -*-
"""
Kaleido 接口测试脚本（在主机 Windows 上运行）
通过 VirtualBox 端口转发后的 http://127.0.0.1:3000 调用服务，
分别测试 base64 / url 两种输出模式，并把图片下载到本地。

仅依赖 Python 标准库，无需 pip install。
运行：python kaleido_test.py
"""
import base64
import json
import urllib.request
import urllib.error
import urllib.parse
from pathlib import Path
from datetime import datetime

# ===== 配置 =====
BASE = "http://127.0.0.1:3000"            # 主机经端口转发访问的地址
RENDER_URL = BASE + "/api/render"
HEALTH_URL = BASE + "/health"
OUT_DIR = Path(__file__).resolve().parent / "kaleido-images"  # 图片下载目录
TIMEOUT = 60                               # 请求超时（秒）

# ===== 测试数据：一张折线图（带均值线）=====
PAYLOAD = {
    "type": "chart",
    "title": "主机调用测试-销售额趋势",
    "theme": "ocean",
    "data": {
        "cols": 1,
        "rows": 1,
        "charts": [
            {
                "kind": "line",
                "title": "月度销售额",
                "categories": ["1月", "2月", "3月", "4月", "5月", "6月"],
                "series": [{"name": "销售额", "data": [120, 200, 150, 180, 230, 210]}],
                "avgLines": [{"type": "average", "label": "均值"}],
            }
        ],
    },
}


def health_check():
    """先探活，确认服务可达。"""
    with urllib.request.urlopen(HEALTH_URL, timeout=10) as resp:
        return json.loads(resp.read().decode("utf-8"))


def post_render(output_mode):
    """POST /api/render，返回解析后的 JSON。"""
    payload = dict(PAYLOAD)
    payload["output"] = output_mode
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
    req = urllib.request.Request(
        RENDER_URL,
        data=body,
        headers={"Content-Type": "application/json; charset=utf-8"},
        method="POST",
    )
    with urllib.request.urlopen(req, timeout=TIMEOUT) as resp:
        return json.loads(resp.read().decode("utf-8"))


def checked_data(resp):
    """统一校验响应体，成功则返回 data。"""
    if not resp.get("success"):
        raise RuntimeError(
            "接口返回失败: code=%s message=%s" % (resp.get("code"), resp.get("message"))
        )
    return resp["data"]


def save_base64(data):
    """base64 模式：data.image 形如 data:image/png;base64,xxxx，解码写文件。"""
    img = data["image"]
    if img.startswith("data:"):
        img = img.split(",", 1)[1]          # 去掉 data:image/png;base64, 前缀
    raw = base64.b64decode(img)
    path = OUT_DIR / ("base64_" + datetime.now().strftime("%Y%m%d-%H%M%S") + ".png")
    path.write_bytes(raw)
    return path, len(raw)


def download_bytes(url):
    with urllib.request.urlopen(url, timeout=TIMEOUT) as resp:
        return resp.read()


def save_url(data):
    """url 模式：下载 data.url 指向的图片。若返回主机不可达则用本机地址兜底。"""
    url = data["url"]
    filename = data.get("filename") or urllib.parse.unquote(
        urllib.parse.urlsplit(url).path.rsplit("/", 1)[-1]
    )
    candidates = [url]
    # 兜底：若 BASE_URL 配成了虚拟机内部地址，主机访问不到，则用转发地址重拼
    netloc = urllib.parse.urlsplit(url).netloc
    if netloc not in ("127.0.0.1:3000", "localhost:3000"):
        candidates.append(BASE + "/images/" + urllib.parse.quote(filename))

    last_err = None
    for u in candidates:
        try:
            raw = download_bytes(u)
            path = OUT_DIR / filename
            path.write_bytes(raw)
            return path, len(raw), u
        except Exception as e:
            last_err = e
    raise last_err


def main():
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    print("== 0. 健康检查 ==")
    h = health_check()
    print("   ", h)

    print("\n== 1. base64 模式 ==")
    r1 = post_render("base64")
    d1 = checked_data(r1)
    p1, size1 = save_base64(d1)
    print("    成功: %s (%d bytes)" % (p1, size1))

    print("\n== 2. url 模式 ==")
    r2 = post_render("url")
    d2 = checked_data(r2)
    p2, size2, used_url = save_url(d2)
    print("    服务端返回地址:", d2["url"])
    print("    实际下载自   :", used_url)
    print("    成功: %s (%d bytes)" % (p2, size2))

    print("\n全部完成，图片目录:", OUT_DIR)


if __name__ == "__main__":
    try:
        main()
    except urllib.error.HTTPError as e:
        print("HTTP 错误:", e.code, e.read().decode("utf-8", "ignore"))
    except Exception as e:
        print("失败:", type(e).__name__, e)
