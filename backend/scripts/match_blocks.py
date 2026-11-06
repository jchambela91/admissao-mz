"""Associa cada bloco recortado do Passei à questão da BD pelo texto
e guarda uma imagem por questão em falta (para leitura visual da
letra correcta)."""

import json
import os
import re
import subprocess
import sys
import unicodedata

from PIL import Image

TESS = os.environ.get("TESSERACT_PATH", r"C:\Program Files\Tesseract-OCR\tesseract.exe")
BASE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".scratch", "u2")
BANDS = os.path.join(BASE, "bands")
OUT = os.path.join(BASE, "gaps")


def norm(value):
    value = unicodedata.normalize("NFD", str(value or ""))
    value = "".join(ch for ch in value if unicodedata.category(ch) != "Mn")
    return re.sub(r"[^a-z0-9]+", "", value.lower())


def bigrams(value):
    t = norm(value)
    return {t[i:i + 2] for i in range(len(t) - 1)}


def dice(a, b):
    A, B = bigrams(a), bigrams(b)
    if not A or not B:
        return 0.0
    return 2 * len(A & B) / (len(A) + len(B))


def ocr(img):
    out = img + ".ocr"
    subprocess.run([TESS, img, out, "-l", "eng", "--psm", "6"],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    with open(out + ".txt", encoding="utf-8", errors="replace") as fh:
        text = fh.read()
    os.remove(out + ".txt")
    return text


def main():
    statements = json.load(open(os.path.join(BASE, "statements.json"), encoding="utf-8"))
    plan = json.load(open(os.path.join(BASE, "gap_plan.json"), encoding="utf-8"))
    os.makedirs(OUT, exist_ok=True)

    for exam_id, gaps in plan.items():
        slug = gaps["block_dir"]
        folder = os.path.join(BANDS, slug)
        if not os.path.isdir(folder):
            print(f"sem blocos para {exam_id}")
            continue

        items = statements[exam_id]
        found = {}
        for file in sorted(os.listdir(folder)):
            img = os.path.join(folder, file)
            text = ocr(img)
            scored = sorted(((dice(text, it["t"]), it["n"]) for it in items), reverse=True)
            if not scored or scored[0][0] < 0.5:
                continue
            found.setdefault(scored[0][1], []).append((scored[0][0], img))

        missing = [n for n in gaps["questions"]]
        print(f"=== exame {exam_id}: blocos={len(os.listdir(folder))} associados={len(found)} faltam={missing}")

        crops = []
        for n in missing:
            options = found.get(n)
            if not options:
                print(f"  Q{n}: sem bloco")
                continue
            options.sort(reverse=True)
            crops.append((n, options[0][1]))

        if not crops:
            continue

        images = [Image.open(p) for _, p in crops]
        width = max(im.width for im in images)
        height = sum(im.height + 6 for im in images)
        sheet = Image.new("RGB", (width, height), "white")
        y = 0
        for im in images:
            sheet.paste(im, (0, y))
            y += im.height + 6
        out = os.path.join(OUT, f"{exam_id}.png")
        sheet.save(out)
        print("  ordem:", [n for n, _ in crops], "->", out)


if __name__ == "__main__":
    main()
