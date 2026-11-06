"""Lê os blocos recortados (pergunta + linha \"Correta: X\") e extrai
o número da questão e a letra correcta. Serve para confirmar/completar
as chaves obtidas por OCR de página inteira."""

import json
import os
import re
import subprocess

TESS = os.environ.get("TESSERACT_PATH", r"C:\Program Files\Tesseract-OCR\tesseract.exe")
BASE = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".scratch", "u2")
BANDS = os.path.join(BASE, "bands")

PAIRS = {
    "488": "acipol-2010-variante-poca-nica-pdf",
    "473": "acipol-2011-variante-poca-nica-pdf",
    "462": "acipol-2012-variante-poca-nica-pdf",
    "456": "acipol-2013-variante-poca-pdf",
    "439": "acipol-2014-variante-normal-pdf",
    "425": "acipol-2015-variante-normal-pdf",
    "408": "acipol-2016-variante-normal-pdf",
    "385": "acipol-2017-variante-normal-pdf",
    "338": "acipol-2019-variante-normal-pdf"
}


def ocr(img):
    out = img + ".kk"
    subprocess.run([TESS, img, out, "-l", "eng", "--psm", "6"],
                   check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    with open(out + ".txt", encoding="utf-8", errors="replace") as fh:
        text = fh.read()
    os.remove(out + ".txt")
    return text


def main():
    result = {}
    for exam, folder in PAIRS.items():
        path = os.path.join(BANDS, folder)
        keys = {}
        conflicts = []
        for file in sorted(os.listdir(path)):
            text = ocr(os.path.join(path, file))
            number = re.match(r"\s*(\d{1,3})[.,]\s", text)
            letter = re.search(r"Correta\s*[;:]\s*([A-E])\b", text, re.I)
            if not number or not letter:
                continue
            n = int(number.group(1))
            l = letter.group(1).upper()
            if n in keys and keys[n] != l:
                conflicts.append((n, keys[n], l))
            keys[n] = l
        result[exam] = {"keys": keys, "conflicts": conflicts}
        print(f"{exam}: {len(keys)} blocos com número+letra, conflitos={conflicts}")

    with open(os.path.join(BASE, "block-keys.json"), "w", encoding="utf-8") as fh:
        json.dump(result, fh, indent=0)


if __name__ == "__main__":
    main()
