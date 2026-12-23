"""Packs the baked pictures as WebP:  python pack.py BAKEDIR MODELSDIR NAME [half]"""
import os, sys
from PIL import Image
src, dst, name = sys.argv[1:4]
half = len(sys.argv) > 4   # any fourth word: the normal picture at half size too (the tanks, seen from further off)
for kind, size, q in (('base', 2048, 86), ('normal', 1024 if half else 2048, 88), ('orm', 1024, 84)):
    im = Image.open(f'{src}/{kind}.png').convert('RGB')
    if im.width > size: im = im.resize((size, size), Image.LANCZOS)
    out = f'{dst}/{name}-{kind}.webp'; im.save(out, quality=q, method=6, exact=True); print(out, os.path.getsize(out) // 1024, 'KB')
