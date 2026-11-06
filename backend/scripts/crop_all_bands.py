import os
import re
import subprocess
import sys
import tempfile

import pymupdf
from PIL import Image

TESS = os.environ.get("TESSERACT_PATH", r"C:\Program Files\Tesseract-OCR\tesseract.exe")
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".scratch", "u2", "bands")
DPI = 200


def page_rows(path, page_no):
    doc = pymupdf.open(path)
    pix = doc[page_no].get_pixmap(dpi=DPI)
    tmpdir = tempfile.mkdtemp()
    png = os.path.join(tmpdir, "p.png")
    pix.save(png)
    out = os.path.join(tmpdir, "o")
    subprocess.run([TESS, png, out, "-l", "eng", "--psm", "6", "tsv"],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    rows = []
    with open(out + ".tsv", encoding="utf-8", errors="replace") as fh:
        for line in fh:
            parts = line.rstrip("\n").split("\t")
            if len(parts) >= 12 and parts[0] == "5" and parts[11].strip():
                rows.append({
                    "text": parts[11].strip(),
                    "top": int(parts[7]),
                    "height": int(parts[9]),
                    "left": int(parts[6]),
                })
    rows.sort(key=lambda r: (r["top"], r["left"]))
    return png, rows


def main():
    pdf = sys.argv[1]
    os.makedirs(OUT, exist_ok=True)
    doc = pymupdf.open(pdf)
    slug = re.sub(r"[^a-z0-9]+", "-", os.path.basename(pdf).lower()).strip("-")[:40]
    crops = []

    for page_no in range(doc.page_count):
        png, rows = page_rows(pdf, page_no)
        image = Image.open(png)
        for index, row in enumerate(rows):
            if not row["text"].lower().startswith("corret"):
                continue
            above = [r for r in rows[:index] if re.match(r"^(\d{1,3})[.,](?:\s|$)", r["text"])]
            start = above[-1]["top"] - 4 if above else max(0, row["top"] - 90)
            top = max(0, start)
            height = min(image.height, row["top"] + row["height"] + 8) - top
            if height < 10:
                continue
            crop = image.crop((0, top, image.width, top + height))
            crops.append(crop)

    if not crops:
        print("nada encontrado")
        return

    width = max(c.width for c in crops)
    total = sum(c.height + 3 for c in crops)
    sheet = Image.new("RGB", (width, total), "white")
    y = 0
    for crop in crops:
        sheet.paste(crop, (0, y))
        y += crop.height + 3

    out = os.path.join(OUT, f"{slug}-bands.png")
    sheet.save(out)

    blocks_dir = os.path.join(OUT, slug)
    os.makedirs(blocks_dir, exist_ok=True)
    for order, crop in enumerate(crops, start=1):
        crop.save(os.path.join(blocks_dir, f"{order:03d}.png"))

    print(f"{len(crops)} blocos -> {out} (+ png por bloco em {blocks_dir})")


if __name__ == "__main__":
    main()
