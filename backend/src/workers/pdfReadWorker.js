import { parentPort, workerData } from "node:worker_threads";
import PdfExtractionService from "../services/pdfExtractionService.js";

try {
    const result = await PdfExtractionService.readPdf(
        workerData.filePath
    );
    parentPort.postMessage(result);
} catch (error) {
    parentPort.postMessage({
        error: error?.message || "Não foi possível ler o PDF."
    });
}
