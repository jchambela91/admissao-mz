# =====================================================
# OCR das páginas de resultado do Passei (imagens, sem
# camada de texto) -> JSON com { n, letra, enunciado }
#
# Uso:
#   .venv-ocr/Scripts/python.exe scripts/ocr_passei_results.py <pdf> [<pdf> ...]
#
# Grava .scratch/u2/<slug>.json
# =====================================================

import json
import os
import re
import subprocess
import sys
import tempfile

import pymupdf

TESS = os.environ.get("TESSERACT_PATH", r"C:\Program Files\Tesseract-OCR\tesseract.exe")
DPI = int(os.environ.get("OCR_DPI", "220"))
OUT_DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), ".scratch", "u2")

QUESTION = re.compile(r"^\s*(\d{1,3})[.,]\s*(.*)$")
CORRECT = re.compile(r"Correta\s*:\s*([A-E])\b", re.I)
STATUS = re.compile(r"\b(Errada|Certa|Correcta|Correta)\b\s*$", re.I)


def page_text(path, page_no):
    doc = pymupdf.open(path)
    pix = doc[page_no].get_pixmap(dpi=DPI)
    with tempfile.TemporaryDirectory() as tmp:
        png = os.path.join(tmp, "p.png")
        pix.save(png)
        out = os.path.join(tmp, "out")
        subprocess.run(
            [TESS, png, out, "-l", "eng", "--psm", "6"],
            check=True,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        with open(out + ".txt", "r", encoding="utf-8", errors="replace") as fh:
            return fh.read()


def parse(text, state):
    """Consome uma página; o estado (pergunta pendente) passa de
    página para página porque o bloco "Correta: X" pode cair na
    página seguinte."""
    answers = state["answers"]
    snippets = state["snippets"]
    current = state["current"]
    current_text = state.get("text", "")

    for raw in text.splitlines():
        line = raw.strip()
        if not line:
            continue

        correct = CORRECT.search(line)
        if correct and current is not None:
            # "A tua resposta: — Correta: D"
            answers[current] = correct.group(1).upper()
            snippets[current] = current_text
            current = None
            current_text = ""
            continue

        match = QUESTION.match(line)
        if match and 1 <= int(match.group(1)) <= 120:
            number = int(match.group(1))
            if number in answers:
                continue
            if current is not None and current not in answers:
                # pergunta anterior sem resposta lida: guarda na mesma
                answers[current] = None
                snippets[current] = current_text
            current = number
            current_text = STATUS.sub("", match.group(2)).strip()
            current_text = re.sub(r"[@©®]\s*$", "", current_text).strip()
            continue

        if current is not None and current not in answers and len(line) > 3:
            if not re.search(r"Resolvida|explicag|tentativas|passei\.|Atuaresposta", line, re.I):
                current_text = (current_text + " " + line).strip()

    state["current"] = current
    state["text"] = current_text
    return answers


def main():
    os.makedirs(OUT_DIR, exist_ok=True)

    for path in sys.argv[1:]:
        doc = pymupdf.open(path)
        state = {"answers": {}, "snippets": {}, "current": None, "text": ""}
        for page_no in range(doc.page_count):
            parse(page_text(path, page_no), state)
            print(f"  {os.path.basename(path)[:40]} p{page_no + 1}/{doc.page_count}: {len(state['answers'])}", flush=True)

        if state["current"] is not None and state["current"] not in state["answers"]:
            state["answers"][state["current"]] = None
            state["snippets"][state["current"]] = state["text"]

        entries = [
            {"n": n, "letra": l, "enunciado": state["snippets"].get(n, "")}
            for n, l in sorted(state["answers"].items())
        ]

        slug = re.sub(r"[^a-z0-9]+", "-", os.path.basename(path).lower()).strip("-")[:60]
        out = os.path.join(OUT_DIR, slug + ".json")
        with open(out, "w", encoding="utf-8") as fh:
            json.dump(entries, fh, ensure_ascii=False, indent=0)

        ok = sum(1 for e in entries if e["letra"])
        print(f"{os.path.basename(path)} -> {ok}/{len(entries)} com letra ({out})")


if __name__ == "__main__":
    main()
