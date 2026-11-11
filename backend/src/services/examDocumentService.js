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

const resolveDocumentPath = (filePath) => {
    if (!filePath) {
        return null;
    }

    const absolutePath = path.isAbsolute(filePath)
        ? filePath
        : path.resolve(BACKEND_ROOT, filePath);

    if (fs.existsSync(absolutePath)) {
        return absolutePath;
    }

    return findUploadedFile(path.basename(filePath));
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
        const document =
            await ExamDocument.findOne({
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


        if (!document) {
            return null;
        }


        // Caminho guardado pode ser absoluto ou
        // relativo à raiz do backend; se não existir
        // neste servidor, procura-se pelo nome dentro
        // de src/uploads (BD copiada de outra máquina).
        const absolutePath =
            resolveDocumentPath(document.file_path);


        if (!absolutePath) {
            return null;
        }


        return {
            document,
            absolutePath
        };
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
        const document =
            await ExamDocument.findOne({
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


        if (!document) {
            return null;
        }


        const absolutePath =
            resolveDocumentPath(document.file_path);


        if (!absolutePath) {
            return null;
        }


        return {
            document,
            absolutePath
        };
    }


    async hasAnswerKeyDocument(examId){
        const found =
            await this.findAnswerKeyDocument(examId);

        return Boolean(found);
    }

}


export default new ExamDocumentService();