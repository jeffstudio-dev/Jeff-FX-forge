"""Pack raw RGBA frames into a lossless animated WebP (used by tools/build_site.mjs; needs Pillow).

    python3 tools/pack_webp.py <frames.rgba> <w> <h> <durations_ms_json> <out.webp>
"""
import json
import sys

from PIL import Image

raw_path, w, h, durations, out = sys.argv[1], int(sys.argv[2]), int(sys.argv[3]), json.loads(sys.argv[4]), sys.argv[5]
data = open(raw_path, "rb").read()
size = w * h * 4
frames = [Image.frombytes("RGBA", (w, h), data[i * size:(i + 1) * size]) for i in range(len(durations))]
frames[0].save(out, save_all=True, append_images=frames[1:], duration=durations, loop=0, lossless=True, quality=100, method=4)
