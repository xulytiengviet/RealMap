"""Package the replay and local inspection UI into one HTML (Python standard library)."""
import argparse
import base64
import json
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parent


def encode(path):
    return base64.b64encode(path.read_bytes()).decode("ascii")


def package(output):
    html = (ROOT / "index.html").read_text(encoding="utf8")
    poster = "../viewer/report-night/stills/112-generative.jpg"
    image = "data:image/jpeg;base64," + encode(ROOT / poster)
    clips = ["../viewer/screenshots/photo/sky-fix/run-demo-105-120.mp4"]
    clips.extend("../pipeline/genfill/report-clip/clip-" + window + "-side-by-side.mp4"
                 for window in ["093-140", "190-215", "296-330"])
    media = json.dumps({path: encode(ROOT / path) for path in clips})
    library = """const clips = MEDIA;
const urls = new Map();
function replaySource(path) {
  if (!urls.has(path)) {
    const bytes = Uint8Array.from(atob(clips[path]), c => c.charCodeAt(0));
    urls.set(path, URL.createObjectURL(new Blob([bytes], {type: "video/mp4"})));
  }
  return urls.get(path);
}""".replace("MEDIA", media)

    def inline(match):
        name = match.group(1)
        code = (ROOT / name).read_text(encoding="utf8")
        if name == "app.js":
            code = library + "\n" + code
        return "<script>" + code.replace("</script", "<\\/script") + "</script>"

    html = re.sub(r'<script src="([\w.-]+)"></script>', inline, html)
    output.write_text(html.replace(poster, image), encoding="utf8")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("output", type=Path)
    package(parser.parse_args().output)
