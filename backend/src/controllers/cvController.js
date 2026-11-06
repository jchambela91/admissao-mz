import cvService from "../services/cvService.js";

const fail = (res, error, fallback = 500) => {
    console.error(error);
    return res.status(error.status || fallback).json({
        success: false,
        message: error.message
    });
};

class CvController {
    async show(req, res) {
        try {
            return res.json({
                success: true,
                ...(await cvService.getProfile(req.client.id))
            });
        } catch (error) {
            return fail(res, error, 400);
        }
    }

    async save(req, res) {
        try {
            return res.json({
                success: true,
                message: "Currículo guardado.",
                ...(await cvService.saveProfile(req.client.id, req.body || {}))
            });
        } catch (error) {
            return fail(res, error, 400);
        }
    }
}

export default new CvController();
