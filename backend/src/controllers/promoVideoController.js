import promoVideoService from "../services/promoVideoService.js";

const fail = (res, error, fallback = 500) => {
    console.error(error);
    return res.status(error.status || fallback).json({ success: false, message: error.message });
};

class PromoVideoController {
    async published(req, res) {
        try {
            return res.json({ success: true, videos: await promoVideoService.listPublished() });
        } catch (error) {
            return fail(res, error);
        }
    }

    async index(req, res) {
        try {
            return res.json({ success: true, videos: await promoVideoService.adminList() });
        } catch (error) {
            return fail(res, error);
        }
    }

    async create(req, res) {
        try {
            return res.status(201).json({
                success: true,
                message: "Vídeo criado.",
                video: await promoVideoService.create(req.body || {})
            });
        } catch (error) {
            return fail(res, error, 400);
        }
    }

    async update(req, res) {
        try {
            return res.json({
                success: true,
                message: "Vídeo actualizado.",
                video: await promoVideoService.update(req.params.id, req.body || {})
            });
        } catch (error) {
            return fail(res, error, 400);
        }
    }

    async remove(req, res) {
        try {
            await promoVideoService.remove(req.params.id);
            return res.json({ success: true, message: "Vídeo removido." });
        } catch (error) {
            return fail(res, error, 400);
        }
    }
}

export default new PromoVideoController();
