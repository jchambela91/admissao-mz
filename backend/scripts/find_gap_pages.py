import json
import os
import re
import subprocess
import sys
import tempfile

import pymupdf

TESS = os.environ.get("TESSERACT_PATH", r"C:\Program Files\Tesseract-OCR\tesseract.exe")
OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".scratch", "u2", "pages")


def ocr(path, page_no, dpi=220):
    doc = pymupdf.open(path)
    pix = doc[page_no].get_pixmap(dpi=dpi)
    with tempfile.TemporaryDirectory() as tmp:
        png = os.path.join(tmp, "p.png")
        pix.save(png)
        out = os.path.join(tmp, "o")
        subprocess.run([TESS, png, out, "-l", "eng", "--psm", "6"],
                       check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
        with open(out + ".txt", encoding="utf-8", errors="replace") as fh:
            return fh.read()


def main():
    pdf = sys.argv[1]
    numbers = [int(x) for x in sys.argv[2].split(",")]
    os.makedirs(OUT, exist_ok=True)
    doc = pymupdf.open(pdf)
    slug = re.sub(r"[^a-z0-9]+", "-", os.path.basename(pdf).lower()).strip("-")[:40]

    for page_no in range(doc.page_count):
        text = ocr(pdf, page_no)
        hit = [n for n in numbers if re.search(rf"(?m)^\s*{n}[.,]\s", text)]
        if not hit:
            continue
        print(f"página {page_no + 1}: questões {hit}")
        img = os.path.join(OUT, f"{slug}-p{page_no + 1}.png")
        doc[page_no].get_pixmap(dpi=170).save(img)
        for n in hit:
            lines = text.splitlines()
            for i, line in enumerate(lines):
                if re.match(rf"^\s*{n}[.,]\s", line):
                    print("   >>>", " | ".join(l.strip() for l in lines[i:i + 3]))
                    break


if __name__ == "__main__":
    main()
