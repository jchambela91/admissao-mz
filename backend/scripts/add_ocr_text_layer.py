# =====================================================
# CAMADA DE TEXTO OCR (INVISÍVEL) PARA PROVAS DIGITALIZADAS
#
# Alguns PDFs de exames são fotocópias sem qualquer texto:
# a página é uma imagem e o pdf.js não tem onde ancorar as
# bolinhas das alternativas. Este script desenha, por cima
# da imagem, o texto reconhecido pelo Tesseract em modo
# invisível (render_mode=3) — a prova continua a ver-se
# exactamente igual, mas passa a ter texto seleccionável e
# coordenadas para as bolinhas.
#
# Ao contrário de scripts/reocr_pdfs.py, o texto é inserido
# PALAVRA A PALAVRA (e não por linha), para cada "A." ficar
# num item próprio com a sua posição exacta.
#
# Uso:
#   .venv-ocr/Scripts/python.exe scripts/add_ocr_text_layer.py \
#       .scratch/ocr-targets.json src/uploads/ocr-layer
# =====================================================

import json
import os
import subprocess
import sys
import tempfile

import pymupdf

TESS = os.environ.get(
    "TESSERACT_PATH",
    r"C:\Program Files\Tesseract-OCR\tesseract.exe"
)

BACKEND = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

TESSDATA = os.environ.get(
    "TESSDATA_DIR",
    os.path.join(BACKEND, ".tools", "tessdata")
)

DPI = int(os.environ.get("OCR_DPI", "220"))
PSM = os.environ.get("OCR_PSM", "3")
CONF_MIN = float(os.environ.get("OCR_CONF", "30"))


def ocr_words(png_path):
    """Palavras reconhecidas, com caixas em pixels."""

    proc = subprocess.run(
        [
            TESS, png_path, "stdout",
            "-l", "por",
            "--tessdata-dir", TESSDATA,
            "--psm", PSM,
            "tsv"
        ],
        capture_output=True
    )

    words = []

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

        words.append({
            "text": text,
            "x": left,
            "y": top + height,
            "height": height
        })

    return words


def add_text_layer(src_path, dst_path):

    doc = pymupdf.open(src_path)
    scale = 72.0 / DPI

    for page_index, page in enumerate(doc):

        pixmap = page.get_pixmap(dpi=DPI)

        fd, tmp_path = tempfile.mkstemp(suffix=".png")
        os.close(fd)

        try:
            pixmap.save(tmp_path)
            words = ocr_words(tmp_path)
        finally:
            os.unlink(tmp_path)

        for word in words:

            text = word["text"].encode(
                "latin-1", "replace"
            ).decode("latin-1")

            fontsize = max(4.0, word["height"] * scale * 0.95)

            page.insert_text(
                pymupdf.Point(word["x"] * scale, word["y"] * scale),
                text,
                fontsize=fontsize,
                fontname="helv",
                render_mode=3,
                color=(1, 1, 1)
            )

        print(f"    página {page_index + 1}: {len(words)} palavras")

    doc.save(dst_path, garbage=3, deflate=True)
    doc.close()


def main():

    if len(sys.argv) < 3:
        print("uso: add_ocr_text_layer.py <targets.json> <dir-saida>")
        sys.exit(1)

    targets_path = sys.argv[1]
    out_dir = sys.argv[2]

    if not os.path.isdir(out_dir):
        os.makedirs(out_dir)

    targets = json.load(open(targets_path, encoding="utf-8"))

    done = []
    failures = 0

    for index, target in enumerate(targets, start=1):

        name = os.path.basename(target["source"])
        dst_name = f'{target["examId"]}-{name}'
        dst_path = os.path.join(out_dir, dst_name)

        print(f'[{index}/{len(targets)}] {target["examId"]} {name}')

        if os.path.exists(dst_path):
            print("  já existe, a saltar")
            done.append({
                "examId": target["examId"],
                "documentId": target["documentId"],
                "output": dst_path
            })
            continue

        try:
            add_text_layer(target["source"], dst_path)
            done.append({
                "examId": target["examId"],
                "documentId": target["documentId"],
                "output": dst_path
            })
        except Exception as error:
            failures += 1
            print(f"  FALHOU: {error}")

    manifest = os.path.join(out_dir, "manifest.json")

    with open(manifest, "w", encoding="utf-8") as handle:
        json.dump(done, handle, ensure_ascii=False, indent=2)

    print(f"\n{len(done)} processados, {failures} falhas")
    print(f"manifest: {manifest}")


if __name__ == "__main__":
    main()
