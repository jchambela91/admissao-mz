import sys

import pymupdf
from rapidocr_onnxruntime import RapidOCR

path = sys.argv[1]
page_no = int(sys.argv[2]) if len(sys.argv) > 2 else 0

doc = pymupdf.open(path)
pix = doc[page_no].get_pixmap(dpi=200)
out = ".scratch/u2/probe.png"
pix.save(out)

engine = RapidOCR()
result, _ = engine(out)
items = result or []
print("linhas:", len(items))
for box, text, score in items:
    print(round(float(score), 2), text)
