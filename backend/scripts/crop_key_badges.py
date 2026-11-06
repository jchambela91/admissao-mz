import os
import re
import subprocess
import sys
import tempfile

import pymupdf
from PIL import Image

TESS = os.environ.get("TESSERACT_PATH", r"C:\Program Files\Tesseract-OCR\tesseract.exe")
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".scratch", "u2", "crops")
DPI = 220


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
    numbers = [int(x) for x in sys.argv[2].split(",")]
    os.makedirs(OUT, exist_ok=True)
    doc = pymupdf.open(pdf)
    slug = re.sub(r"[^a-z0-9]+", "-", os.path.basename(pdf).lower()).strip("-")[:40]

    wanted = list(numbers)
    crops = []

    for page_no in range(doc.page_count):
        if not wanted:
            break
        png, rows = page_rows(pdf, page_no)
        image = Image.open(png)

        for index, row in enumerate(rows):
            match = re.match(r"^(\d{1,3})[.,](?:\s|$)", row["text"])
            if not match:
                continue
            number = int(match.group(1))
            if number not in wanted:
                continue

            band = next(
                (r for r in rows[index + 1:] if r["text"].lower().startswith("corret") and r["top"] - row["top"] < 900),
                None
            )
            if not band:
                continue

            top = max(0, band["top"] - 6)
            crop = image.crop((0, top, image.width, min(image.height, top + band["height"] + 12)))
            crop = crop.resize((int(crop.width * 1.6), int(crop.height * 1.6)), Image.LANCZOS)
            crops.append((number, crop))
            wanted.remove(number)
            break

    if not crops:
        print("nada encontrado")
        return

    width = max(c[1].width for c in crops)
    height = sum(c[1].height + 4 for c in crops)
    sheet = Image.new("RGB", (width, height), "white")
    y = 0
    for _, crop in crops:
        sheet.paste(crop, (0, y))
        y += crop.height + 4
    out = os.path.join(OUT, f"{slug}-chaves.png")
    sheet.save(out)
    print("questões (ordem):", [n for n, _ in crops], "| faltam:", wanted, "->", out)


if __name__ == "__main__":
    main()
