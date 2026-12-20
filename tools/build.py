"""从 index.html 指定的本地资源构建单文件。Python 3.9+，无第三方依赖。"""
from pathlib import Path
import argparse
import re

ROOT = Path(__file__).resolve().parents[1]

def read_resource(match):
    path = (ROOT / match.group(1)).resolve()
    if ROOT not in path.parents or not path.is_file():
        raise ValueError(f"资源路径无效 {path}")
    return path.read_text(encoding="utf-8")

def script(match):
    content = re.sub(r"</script", r"<\\/script", read_resource(match), flags=re.I)
    return "<script>\n" + content + "\n</script>"

def style(match):
    return "<style>\n" + read_resource(match) + "\n</style>"

def build(output):
    html = (ROOT / "index.html").read_text(encoding="utf-8")
    html = re.sub(r'<link rel="stylesheet" href="([^"]+)">', style, html)
    html = re.sub(r'<script src="([^"]+)"></script>', script, html)
    if '<script src=' in html or '<link rel="stylesheet"' in html:
        raise ValueError('有资源未打包，请核对 index.html 中的资源标签')
    if output.resolve() == ROOT / "index.html":
        raise ValueError("请保留多文件站点入口 index.html，另选输出文件名")
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_bytes(html.encode('utf-8'))
    print(output, output.stat().st_size, 'bytes')

if __name__ == "__main__":
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument("output", nargs="?", type=Path, default=ROOT/"dist"/"TriView_v5_1.html")
    build(cli.parse_args().output)
