#!/usr/bin/env python3
"""Draws bot/marketing/loading-sticker.webp: an animated "typing" bubble (Rumi navy + gold).

Usage: python3 bot/scripts/deployment/make-loading-sticker.py bot/marketing/loading-sticker.webp
Needs Pillow with WebP support. 512x512, 9 frames, well under the 100 KB sticker limit.
Replace the output with your own WebP to use your brand's sticker.
"""
import sys
from PIL import Image, ImageDraw

OUT = sys.argv[1]
SIZE, SS = 512, 2                  # final size, supersampling factor
NAVY, GOLD, SOFT = (12, 26, 78, 255), (245, 179, 1, 255), (255, 255, 255, 235)
FRAMES, FRAME_MS = 9, 160

def frame(t):
    W = SIZE * SS
    img = Image.new('RGBA', (W, W), (0, 0, 0, 0))
    d = ImageDraw.Draw(img)
    # white outline + navy bubble with a tail, like a chat bubble
    pad, r = 56 * SS, 120 * SS
    box = (pad, pad + 40 * SS, W - pad, W - pad - 60 * SS)
    tail = [(pad + 90 * SS, box[3] - 10 * SS), (pad + 40 * SS, W - pad + 10 * SS), (pad + 190 * SS, box[3] - 10 * SS)]
    grow = 14 * SS
    d.rounded_rectangle((box[0] - grow, box[1] - grow, box[2] + grow, box[3] + grow), r + grow, fill=SOFT)
    d.polygon([(x, y + (grow if i == 1 else 0)) for i, (x, y) in enumerate(tail)], fill=SOFT)
    d.rounded_rectangle(box, r, fill=NAVY)
    d.polygon(tail, fill=NAVY)
    # three dots; the active one is bigger and gold, the others soft white
    cy = (box[1] + box[3]) // 2
    gap = 105 * SS
    for i in range(3):
        cx = W // 2 + (i - 1) * gap
        phase = (t - i * 3) % FRAMES
        active = phase < 3
        rad = (40 if active else 30) * SS
        lift = (14 if phase == 1 else 8 if active else 0) * SS
        d.ellipse((cx - rad, cy - rad - lift, cx + rad, cy + rad - lift), fill=GOLD if active else (255, 255, 255, 200))
    return img.resize((SIZE, SIZE), Image.LANCZOS)

frames = [frame(t) for t in range(FRAMES)]
frames[0].save(OUT, format='WEBP', save_all=True, append_images=frames[1:], duration=FRAME_MS, loop=0, quality=90, method=6)
print('saved', OUT)
