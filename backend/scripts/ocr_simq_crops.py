# =====================================================
# OCR DOS RECORTES DAS QUESTÕES DOS SIMULADOS (QUÍMICA)
#
# Cada questão do caderno é uma imagem. Este script
# associa cada imagem ao número da questão (a numeração
# vem em blocos de texto soltos) e corre o Tesseract
# para ler o enunciado.
#
# Uso:
#   .venv-ocr/Scripts/python.exe scripts/ocr_simq_crops.py \
#       [--sample 6] [--sims 01,02] [--all]
#
# Grava .scratch/simq/crops.json
# =====================================================

import json
import os
import re
import subprocess
import sys
import tempfile

import pymupdf

SRC = r"C:\Users\Jonas Chambela\Downloads\QUIMICA (1)\QUIMICA"
BACKEND = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(BACKEND, ".scratch", "simq", "crops.json")
CROPS = os.path.join(BACKEND, ".scratch", "simq", "crops")

TESS = os.environ.get("TESSERACT_PATH", r"C:\Program Files\Tesseract-OCR\tesseract.exe")
TESSDATA = os.environ.get("TESSDATA_DIR", os.path.join(BACKEND, ".tools", "tessdata"))
SKIP = ("FOLHA DE RESPOSTAS", "ORIGEM DAS PERGUNTAS", "ANEXO DE PROVENI")

args = sys.argv[1:]
SAMPLE = 4
if "--sample" in args:
    SAMPLE = int(args[args.index("--sample") + 1])
ONLY = None
if "--sims" in args:
    ONLY = set(args[args.index("--sims") + 1].split(","))
ALL = "--all" in args
NEED = "--need" in args


def ocr(path):
    with tempfile.TemporaryDirectory() as tmp:
        base = os.path.join(tmp, "o")
        subprocess.run(
            [TESS, path, base, "-l", "por", "--psm", "6", "--tessdata-dir", TESSDATA],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
            check=False,
        )
        if not os.path.exists(base + ".txt"):
            return ""
        with open(base + ".txt", encoding="utf-8", errors="replace") as fh:
            return fh.read()


def question_map(doc):
    """Cada número de questão fica ao lado do recorte que
    está imediatamente à sua direita/abaixo na página."""
    result = []

    for page_no, page in enumerate(doc):
        text = page.get_text().upper()
        if any(marker in text for marker in SKIP):
            continue

        images = []
        for info in page.get_image_info():
            x0, y0, x1, y1 = info["bbox"]
            if (x1 - x0) < 200 or (y1 - y0) < 40:
                continue  # logótipo/rodapé
            images.append(info)

        numbers = []
        for block in page.get_text("blocks"):
            body = block[4].strip()
            if re.fullmatch(r"\d{1,2}", body):
                numbers.append((block[1], int(body)))

        for top, number in sorted(numbers):
            below = [info for info in images if info["bbox"][1] >= top - 3]
            if not below:
                continue
            pick = min(below, key=lambda info: info["bbox"][1])
            result.append({
                "number": number,
                "page": page_no + 1,
                "bbox": pick["bbox"],
            })

    return result


def main():
    global need
    need = {}
    if NEED:
        with open(os.path.join(BACKEND, ".scratch", "simq", "need.json"), encoding="utf-8") as fh:
            need = {key: set(value) for key, value in json.load(fh).items()}

    os.makedirs(CROPS, exist_ok=True)
    files = sorted(
        name for name in os.listdir(SRC) if name.lower().endswith(".pdf")
    )

    if os.path.exists(OUT):
        with open(OUT, encoding="utf-8") as fh:
            result = json.load(fh)
    else:
        result = {}

    for name in files:
        sim = re.search(r"_Simulado_(\d+)\.pdf$", name, re.I)
        if not sim:
            continue
        number = int(sim.group(1))
        label = f"{number:02d}"
        if ONLY and label not in ONLY:
            continue

        doc = pymupdf.open(os.path.join(SRC, name))
        entries = question_map(doc)
        page_numbers = {entry["number"] for entry in entries}

        if NEED:
            wanted = need.get(label, [])
            target = [entry for entry in entries if entry["number"] in wanted]
        elif ALL:
            target = entries
        else:
            target = entries[:: max(1, len(entries) // SAMPLE)]

        key = label
        store = result.setdefault(key, {"file": name, "crops": {}})

        for entry in target:
            if str(entry["number"]) in store["crops"]:
                continue
            page = doc[entry["page"] - 1]
            pix = page.get_pixmap(dpi=220, clip=pymupdf.Rect(entry["bbox"]))
            png = os.path.join(CROPS, f"s{label}-q{entry['number']:02d}.png")
            pix.save(png)
            store["crops"][str(entry["number"])] = ocr(png)
            print(f"{label} Q{entry['number']}: {len(store['crops'][str(entry['number'])])} chars")

        store["numbers"] = sorted(page_numbers)

        with open(OUT, "w", encoding="utf-8") as fh:
            json.dump(result, fh, ensure_ascii=False, indent=1)

    print(f"\n-> {OUT}")


if __name__ == "__main__":
    main()
