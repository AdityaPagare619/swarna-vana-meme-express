#!/usr/bin/env python3
"""Crop Vanu sprites from green-screen sheets -> transparent PNGs.
Sheet1 (4x2): 8 expressions. Sheet2 (3x2): idle turban colours.
Chroma: alpha from greenness g-max(r,b); despill green fringe.
Keep largest component per cell + nearby sparkles/waves; drop watermark.
"""
import os
import numpy as np
from PIL import Image
from scipy import ndimage

SRC = os.path.expanduser("~/workspace/user/media_library/image")
OUT = os.path.join(os.path.dirname(__file__), "..", "public", "images", "vanu")
CANVAS = 448
TARGET_H = 392

def keyed(path):
    rgb = np.asarray(Image.open(path).convert("RGB")).astype(np.float32)
    r, g, b = rgb[..., 0], rgb[..., 1], rgb[..., 2]
    green = g - np.maximum(r, b)
    alpha = np.clip((140 - green) / 100.0, 0, 1) * 255
    # despill: cap green channel near max(r,b) where green dominates
    cap = np.maximum(r, b) + 25
    rgb[..., 1] = np.where(green > 25, np.minimum(g, cap), g)
    rgba = np.dstack([rgb, alpha]).astype(np.uint8)
    return rgba

def extract(rgba, cols, rows, col, row):
    h, w = rgba.shape[:2]
    x0, x1 = col * w // cols, (col + 1) * w // cols
    y0, y1 = row * h // rows, (row + 1) * h // rows
    cell = rgba[y0:y1, x0:x1].copy()
    mask = cell[..., 3] > 12
    lab, n = ndimage.label(mask)
    sizes = ndimage.sum(mask, lab, range(1, n + 1))
    main = int(np.argmax(sizes)) + 1
    ys, xs = np.where(lab == main)
    bx0, bx1, by0, by1 = xs.min(), xs.max(), ys.min(), ys.max()
    keep = lab == main
    for i in range(1, n + 1):
        if i == main or sizes[i - 1] < 40:
            continue
        ys, xs = np.where(lab == i)
        # keep sparkles/waves near the head, drop far watermark bits
        if xs.max() >= bx0 - 110 and xs.min() <= bx1 + 110 and \
           ys.max() >= by0 - 110 and ys.mean() <= by1 - 10:
            keep |= lab == i
    cell[~keep, 3] = 0
    ys, xs = np.where(cell[..., 3] > 12)
    pad = 10
    cx0, cx1 = max(xs.min() - pad, 0), min(xs.max() + pad + 1, cell.shape[1])
    cy0, cy1 = max(ys.min() - pad, 0), min(ys.max() + pad + 1, cell.shape[0])
    crop = Image.fromarray(cell[cy0:cy1, cx0:cx1], "RGBA")
    scale = TARGET_H / crop.height
    crop = crop.resize((round(crop.width * scale), TARGET_H), Image.LANCZOS)
    canvas = Image.new("RGBA", (CANVAS, CANVAS), (0, 0, 0, 0))
    canvas.alpha_composite(crop, ((CANVAS - crop.width) // 2, CANVAS - 28 - TARGET_H))
    return canvas

os.makedirs(OUT, exist_ok=True)
sheet1 = keyed(f"{SRC}/Gemini_Generated_Image_d217c14a87649723.jpg")
expr = [("idle",0,0),("listening",1,0),("speaking",2,0),("sad",3,0),
        ("celebrate",0,1),("thinking",1,1),("wink",2,1),("sleep",3,1)]
for name, c, r in expr:
    img = extract(sheet1, 4, 2, c, r)
    img.quantize(colors=256, method=Image.Quantize.FASTOCTREE).save(f"{OUT}/vanu-{name}.png", optimize=True)
    print(name, img.size, os.path.getsize(f"{OUT}/vanu-{name}.png"))

sheet2 = keyed(f"{SRC}/Gemini_Generated_Image_d217c14a87649723__1.jpg")
turbans = [("teal",0,0),("saffron",1,0),("maroon",2,0),
           ("navy",0,1),("pink",1,1),("purple",2,1)]
for name, c, r in turbans:
    img = extract(sheet2, 3, 2, c, r)
    img.quantize(colors=256, method=Image.Quantize.FASTOCTREE).save(f"{OUT}/vanu-idle-{name}.png", optimize=True)
    print("idle-"+name, img.size, os.path.getsize(f"{OUT}/vanu-idle-{name}.png"))
