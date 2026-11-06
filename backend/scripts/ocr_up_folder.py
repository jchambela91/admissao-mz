# =====================================================
# OCR DOS ENUNCIADOS DA PASTA "Exames UP"
#
# Os PDFs alvo não têm camada de texto (digitalizações
# puras) ou têm uma camada parcial/corrompida que só
# deixa extrair parte das questões. Este script:
#
#   1. renderiza cada página a 220 dpi;
#   2. corre o Tesseract (por/eng/fra) palavra a palavra,
#      com as caixas e a confiança de cada palavra;
#   3. apaga a camada de texto antiga (redact só de
#      texto: imagens e vectores ficam intactos);
#   4. escreve o texto reconhecido em modo invisível
#      (render_mode=3), para o PDF se ver igual mas o
#      pdf-parse passar a ler texto limpo.
#
# Uso:
#   .venv-ocr/Scripts/python.exe scripts/ocr_up_folder.py \
#       .scratch/up-ocr-targets.json .scratch/up-ocr
# =====================================================

import json
import os
import re
import subprocess
import sys
import tempfile
import time

import pymupdf

BACKEND = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

TESS = os.environ.get(
    "TESSERACT_PATH",
    r"C:\Program Files\Tesseract-OCR\tesseract.exe"
)

TESSDATA = os.environ.get(
    "TESSDATA_DIR",
    os.path.join(BACKEND, ".tools", "tessdata")
)

SRC_ROOT = os.environ.get(
    "OCR_SRC_ROOT",
    r"D:\Admissao MZ\Exames UP"
)

DPI = int(os.environ.get("OCR_DPI", "220"))
PSM = os.environ.get("OCR_PSM", "3")
CONF_MIN = float(os.environ.get("OCR_CONF", "30"))


def ocr_lines(png_path, lang):
    """Linhas reconhecidas, agrupadas pela linha do
    Tesseract e ordenadas por (y, x)."""

    proc = subprocess.run(
        [
            TESS, png_path, "stdout",
            "-l", lang,
            "--tessdata-dir", TESSDATA,
            "--psm", PSM,
            "tsv"
        ],
        capture_output=True
    )

    lines = {}

    for row in proc.stdout.decode("utf-8", "replace").splitlines()[1:]:

        fields = row.split("\t")

        if len(fields) < 12 or fields[0] != "5":
            continue

        text = fields[11].strip()

        if not text:
            continue

        try:
            conf = float(fields[10])
            left = int(fields[6])
            top = int(fields[7])
            height = int(fields[9])
        except ValueError:
            continue

        if conf < CONF_MIN or height <= 0:
            continue

        # (block, paragraph, line) identifica a linha
        key = (fields[2], fields[3], fields[4])

        line = lines.setdefault(key, {
            "words": [],
            "x0": left,
            "y1": top + height,
            "height": height
        })

        line["words"].append(text)
        line["x0"] = min(line["x0"], left)
        line["y1"] = max(line["y1"], top + height)
        line["height"] = max(line["height"], height)

    return sorted(
        lines.values(),
        key=lambda item: (item["y1"], item["x0"])
    )


def clean_lines(lines):
    """Corrige marcas de numeração que o OCR estraga.

    O extractor reconhece "12." mas não "12," nem
    "12.A seguir". Também não pode confundir as
    instruções numeradas do cabeçalho (1. duração,
    2. código, ...) com questões: essas linhas ficam
    antes da primeira linha de alternativas e perdem
    o número.
    """

    texts = [" ".join(line["words"]) for line in lines]

    first_options = next(
        (
            index
            for index, text in enumerate(texts)
            if re.search(r"\bA\)\s", text)
        ),
        None
    )

    for index, text in enumerate(texts):

        if first_options is not None and index < first_options:
            text = re.sub(r"^\s*\d{1,2}\s*[.,;]\s+", "• ", text)

        text = re.sub(r"^(\d{1,2})\s*[,;]\s*", r"\1. ", text)
        text = re.sub(r"^(\d{1,2})\.(?=\S)", r"\1. ", text)

        lines[index]["text"] = text

    return lines


def ocr_pdf(src_path, dst_path, lang):

    doc = pymupdf.open(src_path)
    scale = 72.0 / DPI
    pages = doc.page_count

    for page_index, page in enumerate(doc):

        pixmap = page.get_pixmap(dpi=DPI)

        fd, tmp_path = tempfile.mkstemp(suffix=".png")
        os.close(fd)

        try:
            pixmap.save(tmp_path)
            lines = clean_lines(ocr_lines(tmp_path, lang))
        finally:
            os.unlink(tmp_path)

        # Remover a camada de texto antiga (parcial ou
        # corrompida). Imagens e gráficos ficam intactos.
        page.add_redact_annot(page.rect)
        page.apply_redactions(
            text=pymupdf.PDF_REDACT_TEXT_REMOVE,
            images=pymupdf.PDF_REDACT_IMAGE_NONE,
            graphics=pymupdf.PDF_REDACT_LINE_ART_NONE
        )

        for line in lines:

            text = line["text"].encode(
                "latin-1", "replace"
            ).decode("latin-1")

            fontsize = max(4.0, line["height"] * scale * 0.95)

            page.insert_text(
                pymupdf.Point(
                    line["x0"] * scale,
                    line["y1"] * scale
                ),
                text,
                fontsize=fontsize,
                fontname="helv",
                render_mode=3,
                color=(1, 1, 1)
            )

        print(
            f"    pág {page_index + 1}/{pages}: "
            f"{len(lines)} linhas",
            flush=True
        )

    doc.save(dst_path, garbage=3, deflate=True)
    doc.close()


def main():

    if len(sys.argv) < 3:
        print("uso: ocr_up_folder.py <targets.json> <dir-saida>")
        sys.exit(1)

    targets = json.load(open(sys.argv[1], encoding="utf-8"))
    out_dir = sys.argv[2]

    only = (
        set(os.environ["OCR_ONLY"].split(","))
        if os.environ.get("OCR_ONLY")
        else None
    )

    manifest_path = os.environ.get(
        "OCR_MANIFEST",
        os.path.join(out_dir, "manifest.json")
    )

    manifest = (
        json.load(open(manifest_path, encoding="utf-8"))
        if os.path.exists(manifest_path)
        else {}
    )

    done = 0
    failures = 0
    started = time.time()

    for index, target in enumerate(targets, start=1):

        rel = target["file"]
        name = os.path.basename(rel)

        if only is not None and name not in only:
            continue

        dst_path = os.path.join(out_dir, rel)
        os.makedirs(os.path.dirname(dst_path), exist_ok=True)

        print(
            f'[{index}/{len(targets)}] ({target["lang"]}, '
            f'{target.get("chars", "?")} chars) {rel}',
            flush=True
        )

        if os.path.exists(dst_path):
            print("  já existe, a saltar", flush=True)
            manifest[rel] = {"output": dst_path, "lang": target["lang"], "skipped": True}
            continue

        try:
            began = time.time()
            ocr_pdf(
                os.path.join(SRC_ROOT, rel),
                dst_path,
                target["lang"]
            )
            manifest[rel] = {
                "output": dst_path,
                "lang": target["lang"],
                "seconds": round(time.time() - began, 1)
            }
            done += 1
        except Exception as error:
            failures += 1
            print(f"  FALHOU: {error}", flush=True)
            manifest[rel] = {"error": str(error), "lang": target["lang"]}

        with open(manifest_path, "w", encoding="utf-8") as handle:
            json.dump(manifest, handle, ensure_ascii=False, indent=1)

    print(
        f"\n{done} processados, {failures} falhas, "
        f"{round(time.time() - started)}s",
        flush=True
    )


if __name__ == "__main__":
    main()
