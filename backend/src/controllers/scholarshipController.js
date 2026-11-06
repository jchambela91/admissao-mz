import scholarshipService from "../services/scholarshipService.js";

const fail = (res, error, fallback = 500) => {
    console.error(error);
    return res.status(error.status || fallback).json({
        success: false,
        message: error.message
    });
};

class ScholarshipController {
    async highlights(req, res) {
        try {
            return res.json({
                success: true,
                scholarships: await scholarshipService.highlights(req.query.limit)
            });
        } catch (error) {
            return fail(res, error);
        }
    }

    async overview(req, res) {
        try {
            return res.json({
                success: true,
                ...(await scholarshipService.studentOverview(req.client.id))
            });
        } catch (error) {
            return fail(res, error, 400);
        }
    }

    async apply(req, res) {
        try {
            const application = await scholarshipService.apply(
                req.client.id,
                req.params.id,
                req.body || {}
            );

            return res.status(201).json({
                success: true,
                message: "Candidatura submetida com sucesso.",
                application
            });
        } catch (error) {
            return fail(res, error, 400);
        }
    }

    async adminList(req, res) {
        try {
            return res.json({
                success: true,
                scholarships: await scholarshipService.adminList()
            });
        } catch (error) {
            return fail(res, error);
        }
    }

    async create(req, res) {
        try {
            return res.status(201).json({
                success: true,
                message: "Bolsa criada com sucesso.",
                scholarship: await scholarshipService.create(req.body || {})
            });
        } catch (error) {
            return fail(res, error, 400);
        }
    }

    async update(req, res) {
        try {
            return res.json({
                success: true,
                message: "Bolsa actualizada.",
                scholarship: await scholarshipService.update(req.params.id, req.body || {})
            });
        } catch (error) {
            return fail(res, error, 400);
        }
    }

    async remove(req, res) {
        try {
            await scholarshipService.remove(req.params.id);
            return res.json({ success: true, message: "Bolsa removida." });
        } catch (error) {
            return fail(res, error, 400);
        }
    }

    async applications(req, res) {
        try {
            return res.json({
                success: true,
                applications: await scholarshipService.adminApplications()
            });
        } catch (error) {
            return fail(res, error);
        }
    }

    async updateApplication(req, res) {
        try {
            return res.json({
                success: true,
                message: "Estado da candidatura actualizado.",
                application: await scholarshipService.updateApplication(req.params.id, req.body || {})
            });
        } catch (error) {
            return fail(res, error, 400);
        }
    }
}

export default new ScholarshipController();
