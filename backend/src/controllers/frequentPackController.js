import FrequentPackService from "../services/frequentPackService.js";
import DownloadUnlockService from "../services/downloadUnlockService.js";

class FrequentPackController {

    async index(req, res) {
        try {
            return res.json({
                success: true,
                packs: FrequentPackService.list()
            });
        } catch (error) {
            return res.status(400).json({ success: false, message: error.message });
        }
    }

    async download(req, res) {
        try {
            const key = String(req.params.key || "").trim();

            // O desbloqueio de 35 MT usa o mesmo circuito dos
            // exames resolvidos: o admin valida o pedido antes de
            // o ficheiro sair.
            await DownloadUnlockService.requireAccess(
                req.client.id,
                "frequent_questions",
                key
            );

            const bundle = FrequentPackService.buildZip(key);

            if (!bundle) {
                return res.status(404).json({
                    success: false,
                    message: "Pacote não encontrado."
                });
            }

            res.set("Content-Type", "application/zip");
            res.set("Content-Length", String(bundle.buffer.length));
            res.set(
                "Content-Disposition",
                `attachment; filename="${bundle.fileName}"`
            );

            return res.send(bundle.buffer);
        } catch (error) {
            return res.status(error.status || 500).json({
                success: false,
                message: error.message
            });
        }
    }
}

export default new FrequentPackController();
