# Extrai as respostas correctas dos PDFs da EduSkills.
# A opção correcta está a negrito; as restantes em peso normal.
#
# Uso:
#   .venv-ocr/Scripts/python.exe scripts/extract_eduskills_keys.py <pdf> [<pdf> ...]

import json
import re
import sys

import pymupdf


def is_bold(span):
    name = (span.get("font") or "").lower()
    flags = span.get("flags") or 0
    return "bold" in name or bool(flags & 16)


def extract(path):
    doc = pymupdf.open(path)
    lines = []

    for page in doc:
        data = page.get_text("dict")
        for block in data.get("blocks", []):
            for line in block.get("lines", []):
                spans = line.get("spans", [])
                text = "".join(span.get("text", "") for span in spans).strip()
                if not text:
                    continue
                bold = any(
                    is_bold(span) and 10.0 <= float(span.get("size") or 0) <= 14.0
                    for span in spans
                )
                if re.match(r"^(Explica[çc][ãa]o|Resposta)\b", text, re.I):
                    bold = False
                lines.append({"text": text, "bold": bold})

    answers = {}
    current = None
    options = {}

    def close_question():
        nonlocal options
        if current is not None and options:
            bold = [letter for letter, value in options.items() if value]
            if len(bold) == 1:
                answers[current] = bold[0]
        options = {}

    for line in lines:
        text = line["text"]

        question = re.match(r"^(\d{1,3})\.\s*(.*)$", text)
        if question and 1 <= int(question.group(1)) <= 120:
            close_question()
            current = int(question.group(1))
            continue

        option = re.match(r"^([A-E])[.)]\s*(.*)$", text)
        if option and current is not None:
            letter = option.group(1)
            options.setdefault(letter, False)
            if line["bold"]:
                options[letter] = True
            continue

        # Linha de continuação de uma opção (ex.: "D." e o texto
        # a negrito na linha seguinte): se for bold, marca a última
        # opção aberta. Ignora a explicação (também está a negrito).
        if re.match(r"^(Explica[çc][ãa]o|Resposta)\b", text, re.I):
            continue

        if current is not None and options and line["bold"]:
            last = list(options.keys())[-1]
            options[last] = True

    close_question()
    return answers


if __name__ == "__main__":
    for path in sys.argv[1:]:
        answers = extract(path)
        print(json.dumps({
            "file": path,
            "count": len(answers),
            "answers": {str(k): v for k, v in sorted(answers.items())}
        }, ensure_ascii=False))
