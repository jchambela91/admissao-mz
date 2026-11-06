import publicService from "../services/publicService.js";

class PublicController {
    async stats(req, res) {
        try {
            return res.json({ success: true, ...(await publicService.stats()) });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ success: false, message: "Não foi possível carregar os totais." });
        }
    }

    async home(req, res) {
        try {
            return res.json({ success: true, ...(await publicService.home()) });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ success: false, message: "Não foi possível carregar a página inicial." });
        }
    }

    async exams(req, res) {
        try {
            return res.json({ success: true, ...(await publicService.catalog(req.query)) });
        } catch (error) {
            console.error(error);
            return res.status(500).json({ success: false, message: "Não foi possível carregar os exames." });
        }
    }
}

export default new PublicController();
