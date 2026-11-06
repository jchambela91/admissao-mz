import os
import re
import subprocess
import sys

from PIL import Image

TESS = os.environ.get("TESSERACT_PATH", r"C:\Program Files\Tesseract-OCR\tesseract.exe")


def tsv(img):
    out = img + ".ocr"
    subprocess.run([TESS, img, out, "-l", "eng", "--psm", "6", "tsv"],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    rows = []
    with open(out + ".tsv", encoding="utf-8", errors="replace") as fh:
        for line in fh:
            parts = line.rstrip("\n").split("\t")
            if len(parts) >= 12 and parts[0] == "5" and parts[11].strip():
                rows.append({"text": parts[11].strip(), "left": int(parts[6]), "top": int(parts[7]),
                             "width": int(parts[8]), "height": int(parts[9])})
    os.remove(out + ".tsv")
    return rows


def main():
    img = sys.argv[1]
    rows = tsv(img)
    band = next((r for r in rows if r["text"].lower().startswith("corret")), None)
    if not band:
        print("sem Correta")
        return
    image = Image.open(img)
    left = band["left"] + band["width"] + 2
    box = (left, max(0, band["top"] - 4), min(image.width, left + 130), min(image.height, band["top"] + band["height"] + 4))
    crop = image.crop(box).resize(((box[2] - box[0]) * 4, (box[3] - box[1]) * 4), Image.Resampling.LANCZOS)
    crop.save(".scratch/u2/badge.png")
    subprocess.run([TESS, ".scratch/u2/badge.png", ".scratch/u2/badge", "-l", "eng", "--psm", "10",
                    "-c", "tessedit_char_whitelist=ABCDE"],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    with open(".scratch/u2/badge.txt", encoding="utf-8", errors="replace") as fh:
        print(repr(fh.read().strip()))


if __name__ == "__main__":
    main()
