"""Upscales video frames 4x with Real-ESRGAN (realesr-general-x4v3), then to 3840x2160.

Usage: upscale.py <model.pth> <frames in dir> <frames out dir>
Needs: pip install spandrel pillow numpy (pulls in torch). The model is the Real-ESRGAN
release asset v0.2.5.0/realesr-general-x4v3.pth (github.com/xinntao/Real-ESRGAN, BSD-3).
About 10 s a frame on 4 CPU cores; frames already written are skipped, so it can resume.
"""
import glob
import os
import sys
import time

import numpy as np
import spandrel
import torch
from PIL import Image

model_path, src, out = sys.argv[1:4]
os.makedirs(out, exist_ok=True)
torch.set_num_threads(os.cpu_count() or 4)
model = spandrel.ModelLoader().load_from_file(model_path).eval()
for f in sorted(glob.glob(os.path.join(src, "*.png"))):
    o = os.path.join(out, os.path.basename(f))
    if os.path.exists(o):
        continue
    t = time.time()
    x = torch.from_numpy(np.array(Image.open(f).convert("RGB"))).permute(2, 0, 1).float().div(255)[None]
    with torch.inference_mode():
        y = model(x)[0].clamp(0, 1).permute(1, 2, 0).mul(255).round().byte().numpy()
    Image.fromarray(y).resize((3840, 2160), Image.LANCZOS).save(o, compress_level=1)
    print(o, round(time.time() - t, 1), flush=True)
