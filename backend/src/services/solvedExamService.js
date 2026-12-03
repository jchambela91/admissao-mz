import fs from "fs";
import ExamService from "./examService.js";
import ExamDocumentService from "./examDocumentService.js";
import { createZip } from "./zipService.js";
import { ExamDocument } from "../models/index.js";

// =====================================================
// EXAMES RESOLVIDOS
//
// Material pago (taxa única) do painel do aluno: para
// cada exame publicado com gabarito (PDF de respostas)
// mostramos a disciplina, o ano e o número de respostas
// que o caderno traz.
//
// O ficheiro em si nunca é exposto por /uploads; o
// download passa por GET /exams/:examId/solved-document,
// que confirma o pagamento antes de o enviar.
// =====================================================

const slugify = (value) =>
    String(value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .replace(/[^a-zA-Z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "")
        .toLowerCase() || "exame";

const countAnswers = (parsedAnswers) => {
    if (!parsedAnswers) return 0;

    try {
        const parsed = JSON.parse(parsedAnswers);
        return parsed && typeof parsed === "object"
            ? Object.keys(parsed).length
            : 0;
    } catch {
        return 0;
    }
};

class SolvedExamService {
    async listForClient() {
        const exams = await ExamService.findAllPublished({
            includeCatalogue: true
        });

        if (!exams.length) {
            return [];
        }

        const ids = exams.map((exam) => exam.id);

        // Uma única consulta para os gabaritos, do mais
        // recente para o mais antigo: guardamos o primeiro
        // que aparece por exame.
        const documents = await ExamDocument.findAll({
            where: {
                exam_id: ids,
                document_type: "answer_key"
            },
            order: [["id", "DESC"]]
        });

        const latest = new Map();

        for (const document of documents) {
            if (!latest.has(document.exam_id)) {
                latest.set(document.exam_id, document);
            }
        }

        const solved = [];

        for (const exam of exams) {
            const plain =
                typeof exam.toJSON === "function"
                    ? exam.toJSON()
                    : { ...exam };

            const answerKey = latest.get(plain.id);

            if (!answerKey) {
                continue;
            }

            // Só listamos o que o aluno consegue mesmo
            // descarregar: os mesmos documentos são
            // validados no download.
            const resolved = await ExamDocumentService.findAnswerKeyDocument(plain.id);

            if (!resolved) {
                continue;
            }

            solved.push({
                ...plain,
                answers_count: countAnswers(answerKey.parsed_answers),
                pages: answerKey.pages || null,
                solved_url: `/api/exams/${plain.id}/solved-document`
            });
        }

        return solved;
    }

    // =================================================
    // PACOTE (ZIP) DE UM CARTÃO DISCIPLINA + UNIVERSIDADE
    //
    // Devolve todos os PDFs de respostas dos exames
    // publicados dessa disciplina nessa universidade,
    // num único ficheiro. O acesso pago é verificado no
    // controller, tal como no download individual.
    // =================================================

    async buildBundle(examIds) {
        const wanted = new Set(
            (Array.isArray(examIds) ? examIds : []).map(Number)
        );

        if (!wanted.size) {
            return null;
        }

        const solved = await this.listForClient();

        // Só entram exames publicados que já aparecem no
        // catálogo pago; ids arbitrários são ignorados.
        const exams = solved.filter((exam) => wanted.has(Number(exam.id)));

        if (!exams.length) {
            return null;
        }

        const entries = [];
        const usedNames = new Set();

        // Cada exame entra no ZIP com o enunciado e o caderno de
        // respostas (quando existem), agrupados pela disciplina,
        // universidade e todos os anos do cartão.
        for (const exam of exams) {
            const title = slugify(exam.title);
            const base = String(title).includes(String(exam.year || ""))
                ? title
                : `${title}-${exam.year || exam.id}`;

            const files = [
                {
                    suffix: "enunciado",
                    found: await ExamDocumentService.findExamDocument(exam.id)
                },
                {
                    suffix: "respostas",
                    found: await ExamDocumentService.findAnswerKeyDocument(exam.id)
                }
            ];

            for (const file of files) {
                if (!file.found) continue;

                let data;

                try {
                    data = await fs.promises.readFile(file.found.absolutePath);
                } catch {
                    continue;
                }

                const stem = `${base}-${file.suffix}`;
                let name = `${stem}.pdf`;
                let attempt = 2;

                while (usedNames.has(name)) {
                    name = `${stem}-${attempt}.pdf`;
                    attempt += 1;
                }

                usedNames.add(name);
                entries.push({ name, data });
            }
        }

        if (!entries.length) {
            return null;
        }

        const sample = exams[0];
        const fileName = [
            slugify(sample?.subject?.name || "exames"),
            slugify(sample?.university?.short_name || sample?.university?.name || "")
        ]
            .filter(Boolean)
            .join("-");

        return {
            buffer: createZip(entries),
            fileName: `${fileName || "exames-resolvidos"}.zip`,
            count: entries.length
        };
    }

    async listSubjects() {
        const solved = await this.listForClient();
        const map = new Map();

        for (const exam of solved) {
            const subject = exam.subject;

            if (!subject?.id) continue;

            const entry = map.get(subject.id) || {
                id: subject.id,
                name: subject.name,
                count: 0
            };

            entry.count += 1;
            map.set(subject.id, entry);
        }

        return [...map.values()].sort((a, b) =>
            a.name.localeCompare(b.name, "pt")
        );
    }
}

export default new SolvedExamService();
