import {Exam,ExamDocument} from "../models/index.js";
import PdfExtractionService from "./pdfExtractionService.js";
import ExamExtractionService from "./examExtractionService.js";
import { parseAnswerKeyText } from "./answerKeyParser.js";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

// Raiz do backend (backend/). Serviço está em
// backend/src/services/, por isso sobemos 2 níveis.
// Isto torna a resolução de caminhos independentemente
// do cwd de onde o servidor foi lançado.
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const BACKEND_ROOT = path.resolve(__dirname, "../..");


// ======================================================
// RESOLUÇÃO DO FICHEIRO EM DISCO
//
// exam_documents.file_path guarda o caminho que o multer
// devolveu no upload — frequentemente absoluto (ex.:
// D:\Projectos\...\src\uploads\exams\x.pdf). Quando a base
// de dados é levada para outro servidor esse caminho deixa
// de existir e o enunciado nunca é servido, apesar de o
// ficheiro estar em src/uploads. Aqui tenta-se o caminho
// gravado e, se falhar, procura-se o mesmo nome de
// ficheiro dentro das pastas de upload.
// ======================================================

const UPLOAD_ROOTS = [
    path.join(BACKEND_ROOT, "src", "uploads"),
    path.join(BACKEND_ROOT, "uploads")
].filter((root) => fs.existsSync(root));


// Caminhos gravados em Windows usam "\\"; em Linux essa
// barra não é separador e o basename saía errado (o
// fallback por nome nunca encontrava o ficheiro).
const normalizePath = (value) =>
    String(value || "").trim().replace(/\\/g, "/");

const isReadableFile = (candidate) => {
    if (!candidate) {
        return false;
    }

    try {
        return fs.existsSync(candidate) && fs.statSync(candidate).isFile();
    } catch (error) {
        return false;
    }
};


// Parte do caminho depois de "uploads/":
//   "src/uploads/exams/x.pdf"              -> "exams/x.pdf"
//   "D:/.../src/uploads/bulk/x.pdf"        -> "bulk/x.pdf"
const uploadRelativeKey = (value) => {
    const normalized = normalizePath(value);
    const marker = "/uploads/";
    const index = normalized.toLowerCase().lastIndexOf(marker);

    if (index >= 0) {
        return normalized
            .slice(index + marker.length)
            .replace(/^\/+/, "");
    }

    if (normalized.toLowerCase().startsWith("uploads/")) {
        return normalized.slice("uploads/".length);
    }

    return "";
};

const findUploadedFile = (fileName) => {
    if (!fileName) {
        return null;
    }

    const queue = [...UPLOAD_ROOTS];

    while (queue.length) {
        const directory = queue.shift();

        let entries;

        try {
            entries = fs.readdirSync(directory, { withFileTypes: true });
        } catch (error) {
            continue;
        }

        for (const entry of entries) {
            const fullPath = path.join(directory, entry.name);

            if (entry.isDirectory()) {
                queue.push(fullPath);
                continue;
            }

            if (entry.name === fileName) {
                return fullPath;
            }
        }
    }

    return null;
};

const resolveDocumentPath = (filePath, alternativeNames = []) => {

    const normalized = normalizePath(filePath);
    const baseName = normalized ? path.posix.basename(normalized) : "";
    const relativeKey = normalized ? uploadRelativeKey(normalized) : "";

    const candidates = [];

    if (normalized) {
        candidates.push(normalized);
        candidates.push(path.resolve(BACKEND_ROOT, normalized));
        candidates.push(path.resolve(normalized));
    }

    if (relativeKey) {
        for (const root of UPLOAD_ROOTS) {
            candidates.push(path.join(root, relativeKey));
        }
    }

    if (baseName) {
        for (const root of UPLOAD_ROOTS) {
            candidates.push(path.join(root, baseName));
        }
    }

    // Alternativa pelo nome original (ex.: "Quimica_2020.pdf"):
    // acontece quando o PDF é copiado à mão para src/uploads.
    const alternativeBaseNames = alternativeNames
        .map((name) => path.posix.basename(normalizePath(name)))
        .filter(Boolean);

    for (const name of alternativeBaseNames) {
        for (const root of UPLOAD_ROOTS) {
            candidates.push(path.join(root, name));
        }
    }

    for (const candidate of candidates) {
        if (isReadableFile(candidate)) {
            // res.sendFile exige caminho absoluto. Um file_path
            // relativo ("src/uploads/...") existe a partir do cwd
            // mas era devolvido relativo e o sendFile falhava com
            // "path must be absolute or specify root".
            return path.resolve(candidate);
        }
    }

    for (const name of [baseName, ...alternativeBaseNames]) {
        if (!name) {
            continue;
        }

        const found = findUploadedFile(name);

        if (found) {
            return path.resolve(found);
        }
    }

    return null;
};


class ExamDocumentService {

    async upload(examId,file,documentType){
        if (!file) {
            throw new Error(
                "Documento do exame é obrigatório"
            );
        }

        const type =
            documentType === "answer_key"
                ? "answer_key"
                : "exam";


        if (
            documentType &&
            !["exam","answer_key"].includes(documentType)
        ) {
            throw new Error(
                "Tipo de documento inválido"
            );
        }


        const exam = await Exam.findByPk(examId);

        if (!exam) {
            throw new Error(
                "Exame não encontrado"
            );
        }


        let parsedAnswers = null;
        let pages = null;


        // ==============================================
        // GABARITO: lemos o PDF de imediato para
        // guardar as respostas { "1": "A", ... }
        // ==============================================

        if (type === "answer_key") {

            const isPdf =
                (file.mimetype || "").includes("pdf") ||
                path
                    .extname(file.originalname)
                    .toLowerCase() === ".pdf";

            if (isPdf) {

                try {

                    const pdf =
                        await PdfExtractionService
                            .readPdf(file.path);

                    pages = pdf.pages;

                    // Primeiro o formato simples "12 C".
                    let answers =
                        PdfExtractionService
                            .parseAnswerKey(pdf.text);

                    // Os cadernos comentados usam outros
                    // formatos ("Questão 12 | Resposta: C",
                    // "RESPOSTA D — …", grelha "1 A 2 C").
                    if (Object.keys(answers).length === 0) {

                        answers =
                            parseAnswerKeyText(pdf.text);

                    }

                    if (
                        Object.keys(answers).length > 0
                    ) {

                        parsedAnswers =
                            JSON.stringify(answers);

                    }

                } catch (parseError) {

                    // Guardamos na mesma; o admin
                    // vê "0 respostas lidas" e
                    // refaz o upload.

                    console.warn(
                        "Gabarito não analisado:",
                        parseError.message
                    );

                }

            }

        }


        const document = await ExamDocument.create({
                exam_id: examId,
                file_name:file.filename,
                original_name:file.originalname,
                file_path:file.path,
                file_type:file.mimetype,
                file_size:file.size,
                pages: pages,
                document_type: type,
                parsed_answers: parsedAnswers,
                status:"uploaded"
            });


        // Apenas o enunciado coloca o exame em
        // processamento (o gabarito não altera o
        // estado do exame).

        if (type === "exam") {

            await exam.update({
                status:
                    "processing"
            });

        }

        // Se o exame já tem questões extraídas, aplicar o
        // gabarito de imediato. Assim um novo upload do
        // gabarito corrige o exame sem obrigar a refazer a
        // extração do enunciado.
        if (type === "answer_key") {

            try {

                const applied =
                    await ExamExtractionService
                        .applyAnswerKeyToExam(examId);

                console.log(
                    `Gabarito ${file.originalname}: ` +
                    `${applied} resposta(s) aplicada(s) ao exame ${examId}`
                );

            } catch (applyError) {

                console.warn(
                    "Gabarito guardado, mas não aplicado:",
                    applyError.message
                );

            }

        }


        return document;
    }


    async findByExam(examId){
        return await ExamDocument.findAll({
            where: {
                exam_id:
                    examId
            },

            order: [
                ["id", "DESC"]
            ]

        });
    }


    // ==================================================
    // DOCUMENTO DO ENUNCIADO (o mais recente)
    // Devolve o registro do documento do tipo "exam"
    // do exame, se existir e estiver processado.
    // ==================================================

    async findExamDocument(examId){
        const documents =
            await ExamDocument.findAll({
                where: {
                    exam_id:
                        examId,

                    document_type:
                        "exam"
                },

                order: [
                    ["id", "DESC"]
                ]
            });


        if (!documents.length) {
            console.warn(
                `[enunciado] Exame ${examId}: nenhum documento do tipo "exam" registado ` +
                "em exam_documents. Envie o PDF do enunciado na página do exame."
            );

            return null;
        }


        // O caminho guardado pode ser absoluto de outra
        // máquina (ex.: D:\Projectos\...): tenta-se cada
        // registo do mais recente para o mais antigo até
        // haver um ficheiro legível em disco.
        for (const document of documents) {

            const absolutePath =
                resolveDocumentPath(
                    document.file_path,
                    [document.original_name]
                );


            if (absolutePath) {
                return {
                    document,
                    absolutePath
                };
            }


            console.warn(
                `[enunciado] Exame ${examId}: documento ${document.id} ` +
                `(${document.original_name || "sem nome"}) aponta para ` +
                `"${document.file_path}" e o ficheiro não existe em src/uploads.`
            );
        }


        return null;
    }


    // ==================================================
    // INDICAR SE O EXAME TEM ENUNCIADO DISPONÍVEL
    // Usado pelo painel do aluno para mostrar o botão
    // "Ver documento". Reutiliza findExamDocument para
    // garantir que só indica "sim" quando o ficheiro
    // existe mesmo em disco (mesma condição do stream).
    // ==================================================

    async hasExamDocument(examId){
        const found =
            await this.findExamDocument(examId);

        return Boolean(found);
    }


    // ==================================================
    // EXAME RESOLVIDO (GABARITO)
    //
    // O PDF com as respostas é o material pago do painel
    // "Exames Resolvidos". Só é listado/entregue quando o
    // ficheiro existe mesmo em disco; o acesso pago é
    // verificado no controller, antes do stream.
    // ==================================================

    async findAnswerKeyDocument(examId){
        const documents =
            await ExamDocument.findAll({
                where: {
                    exam_id:
                        examId,

                    document_type:
                        "answer_key"
                },

                order: [
                    ["id", "DESC"]
                ]
            });


        if (!documents.length) {
            return null;
        }


        for (const document of documents) {

            const absolutePath =
                resolveDocumentPath(
                    document.file_path,
                    [document.original_name]
                );


            if (absolutePath) {
                return {
                    document,
                    absolutePath
                };
            }


            console.warn(
                `[gabarito] Exame ${examId}: documento ${document.id} ` +
                `aponta para "${document.file_path}" e o ficheiro não existe em src/uploads.`
            );
        }


        return null;
    }


    async hasAnswerKeyDocument(examId){
        const found =
            await this.findAnswerKeyDocument(examId);

        return Boolean(found);
    }

}


export default new ExamDocumentService();