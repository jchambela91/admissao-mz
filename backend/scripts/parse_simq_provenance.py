# =====================================================
# ANEXO DE PROVENIÊNCIA DOS SIMULADOS AdmissaoMZ (QUÍMICA)
#
# Cada PDF traz, na última página, a tabela
#   Nova n.º | Ano/prova | Original | Pág. PDF | Opções
# que indica de que exame UEM cada questão foi copiada.
#
# Este script lê essa tabela dos 20 simulados e grava
# .scratch/simq/provenance.json
#
# Uso:
#   .venv-ocr/Scripts/python.exe scripts/parse_simq_provenance.py [PASTA]
# =====================================================

import json
import os
import re
import sys

import pymupdf

SRC = (
    sys.argv[1]
    if len(sys.argv) > 1
    else r"C:\Users\Jonas Chambela\Downloads\QUIMICA (1)\QUIMICA"
)

OUT = os.path.join(
    os.path.dirname(os.path.dirname(os.path.abspath(__file__))),
    ".scratch", "simq", "provenance.json"
)

YEAR = re.compile(r"^(\d{4})(?:\s*(I{1,3}))?$")
NUM = re.compile(r"^\d{1,3}$")
HEADER = "ORIGEM DAS PERGUNTAS"


def appendix_rows(text):
    """Lê os grupos de cinco valores que formam cada linha da tabela."""
    lines = [line.strip() for line in text.splitlines()]
    start = 0
    for i, line in enumerate(lines):
        if HEADER in line:
            start = i

    tokens = [line for line in lines[start:] if line]
    rows = []
    i = 0
    while i < len(tokens):
        if not (NUM.match(tokens[i]) and i + 4 < len(tokens)):
            i += 1
            continue

        year = YEAR.match(tokens[i + 1])
        if not year:
            i += 1
            continue

        original, page, options = tokens[i + 2:i + 5]
        if not (NUM.match(original) and NUM.match(page) and NUM.match(options)):
            i += 1
            continue

        rows.append({
            "number": int(tokens[i]),
            "year": int(year.group(1)),
            "variant": (year.group(2) or "").upper(),
            "original": int(original),
            "pdf_page": int(page),
            "options": int(options),
        })
        i += 5

    # a página 1 do caderno é o cabeçalho; a tabela só tem as questões
    rows = [row for row in rows if 1 <= row["number"] <= 60]

    seen = {}
    for row in rows:
        seen.setdefault(row["number"], row)
    return [seen[key] for key in sorted(seen)]


def body_info(doc):
    """Conta questões cujo texto está escrito no PDF e questões em imagem."""
    numbered = 0
    images = 0
    letters = 0
    for page in doc:
        # a folha de respostas e o anexo não contam
        text = page.get_text()
        if "FOLHA DE RESPOSTAS" in text.upper() or HEADER in text:
            continue
        images += len(page.get_images(full=True))
        for block in page.get_text("blocks"):
            body = block[4].strip()
            if NUM.match(body.split("\n")[0]) and len(body) < 6:
                numbered += 1
            letters += len(re.findall(r"^[A-E]\.\s", body, re.M))
    return {"numbers": numbered, "images": images, "option_lines": letters}


def main():
    files = sorted(
        name for name in os.listdir(SRC)
        if name.lower().endswith(".pdf")
    )

    os.makedirs(os.path.dirname(OUT), exist_ok=True)

    result = {}
    for name in files:
        doc = pymupdf.open(os.path.join(SRC, name))
        text = doc[-1].get_text()
        rows = appendix_rows(text)
        slug = re.sub(r"[^a-z0-9]+", "-", name.lower().replace(".pdf", "")).strip("-")
        result[slug] = {
            "file": os.path.join(SRC, name),
            "name": name,
            "pages": doc.page_count,
            "rows": rows,
            "body": body_info(doc),
        }
        print(
            f"{name}: {len(rows)} linhas | "
            f"texto {result[slug]['body']['numbers']} | "
            f"imagens {result[slug]['body']['images']} | "
            f"alternativas escritas {result[slug]['body']['option_lines']}"
        )

    with open(OUT, "w", encoding="utf-8") as fh:
        json.dump(result, fh, ensure_ascii=False, indent=1)

    print(f"\n{len(result)} ficheiros -> {OUT}")


if __name__ == "__main__":
    main()
