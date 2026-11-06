import { Client, Scholarship, ScholarshipApplication } from "../models/index.js";
import panelAccessService from "./panelAccessService.js";

const STATUSES = ["draft", "published", "closed"];
const APPLICATION_STATUSES = ["submitted", "under_review", "approved", "rejected"];
const LEVELS = ["Licenciatura", "Mestrado", "Doutoramento", "Técnico", "Ensino Médio", "Outro"];

const text = (value, max) => String(value ?? "").trim().slice(0, max);

const optionalText = (value, max) => {
    const clean = text(value, max);
    return clean || null;
};

const dayDifference = (deadline) => {
    if (!deadline) return null;
    const end = new Date(`${deadline}T23:59:59`);
    if (Number.isNaN(end.getTime())) return null;
    return Math.ceil((end.getTime() - Date.now()) / (24 * 60 * 60 * 1000));
};

const scholarshipPayload = (scholarship) => {
    const data = typeof scholarship.toJSON === "function" ? scholarship.toJSON() : scholarship;
    const applications = Array.isArray(data.applications) ? data.applications.length : undefined;

    return {
        id: data.id,
        title: data.title,
        provider: data.provider,
        description: data.description,
        eligibility: data.eligibility,
        benefits: data.benefits,
        funding: data.funding,
        location: data.location,
        level: data.level,
        deadline: data.deadline,
        apply_url: data.apply_url,
        status: data.status,
        featured: Boolean(data.featured),
        applications,
        days_left: dayDifference(data.deadline),
        is_expired: dayDifference(data.deadline) !== null && dayDifference(data.deadline) < 0,
        createdAt: data.createdAt,
        updatedAt: data.updatedAt
    };
};

const applicationPayload = (application) => {
    const data = typeof application.toJSON === "function" ? application.toJSON() : application;

    return {
        id: data.id,
        scholarship_id: data.scholarship_id,
        status: data.status,
        motivation: data.motivation,
        average: data.average === null || data.average === undefined ? null : Number(data.average),
        createdAt: data.createdAt,
        updatedAt: data.updatedAt,
        scholarship: data.scholarship ? scholarshipPayload(data.scholarship) : null,
        client: data.client
            ? {
                id: data.client.id,
                name: data.client.name,
                email: data.client.email,
                phone: data.client.phone
            }
            : undefined
    };
};

const validateScholarship = (data, partial = false) => {
    const values = {};

    if (!partial || data.title !== undefined) {
        const title = text(data.title, 180);
        if (title.length < 4) throw Object.assign(new Error("Indique um título com pelo menos 4 caracteres."), { status: 400 });
        values.title = title;
    }

    if (!partial || data.provider !== undefined) {
        const provider = text(data.provider, 150);
        if (provider.length < 2) throw Object.assign(new Error("Indique a instituição que oferece a bolsa."), { status: 400 });
        values.provider = provider;
    }

    if (!partial || data.description !== undefined) {
        const description = text(data.description, 8000);
        if (description.length < 20) throw Object.assign(new Error("A descrição deve ter pelo menos 20 caracteres."), { status: 400 });
        values.description = description;
    }

    if (data.eligibility !== undefined) values.eligibility = optionalText(data.eligibility, 8000);
    if (data.benefits !== undefined) values.benefits = optionalText(data.benefits, 8000);
    if (data.funding !== undefined) values.funding = optionalText(data.funding, 150);
    if (data.location !== undefined) values.location = optionalText(data.location, 120);
    if (data.level !== undefined) values.level = optionalText(data.level, 80) || null;

    if (data.deadline !== undefined) {
        const deadline = data.deadline ? String(data.deadline).slice(0, 10) : null;
        if (deadline && !/^\d{4}-\d{2}-\d{2}$/.test(deadline)) {
            throw Object.assign(new Error("A data limite deve estar no formato AAAA-MM-DD."), { status: 400 });
        }
        values.deadline = deadline;
    }

    if (data.apply_url !== undefined) {
        const url = optionalText(data.apply_url, 500);
        if (url && !/^https?:\/\//i.test(url)) {
            throw Object.assign(new Error("O link de candidatura deve começar por http:// ou https://."), { status: 400 });
        }
        values.apply_url = url;
    }

    if (data.status !== undefined) {
        if (!STATUSES.includes(data.status)) {
            throw Object.assign(new Error("Estado da bolsa inválido."), { status: 400 });
        }
        values.status = data.status;
    }

    if (data.featured !== undefined) values.featured = Boolean(data.featured);

    return values;
};

class ScholarshipService {
    async listPublished() {
        const scholarships = await Scholarship.findAll({
            where: { status: "published" },
            order: [["featured", "DESC"], ["deadline", "ASC"], ["id", "DESC"]]
        });

        return scholarships.map(scholarshipPayload);
    }

    async highlights(limit = 3) {
        const scholarships = await Scholarship.findAll({
            where: { status: "published" },
            order: [["featured", "DESC"], ["id", "DESC"]],
            limit: Math.min(6, Math.max(1, Number(limit) || 3))
        });

        return scholarships.map((scholarship) => {
            const data = scholarshipPayload(scholarship);
            return {
                id: data.id,
                title: data.title,
                provider: data.provider,
                location: data.location,
                deadline: data.deadline,
                funding: data.funding
            };
        });
    }

    async studentOverview(clientId) {
        await panelAccessService.requireAccess(clientId, "scholarships");

        const [scholarships, applications] = await Promise.all([
            Scholarship.findAll({
                where: { status: "published" },
                order: [["featured", "DESC"], ["deadline", "ASC"], ["id", "DESC"]]
            }),
            ScholarshipApplication.findAll({
                where: { client_id: clientId },
                include: [{ model: Scholarship, as: "scholarship" }],
                order: [["id", "DESC"]]
            })
        ]);

        const applicationByScholarship = new Map(
            applications.map((application) => [application.scholarship_id, application])
        );

        return {
            levels: LEVELS,
            stats: {
                published: scholarships.length,
                applications: applications.length,
                approved: applications.filter((application) => application.status === "approved").length
            },
            scholarships: scholarships.map((scholarship) => ({
                ...scholarshipPayload(scholarship),
                application: applicationByScholarship.has(scholarship.id)
                    ? applicationPayload(applicationByScholarship.get(scholarship.id))
                    : null
            })),
            applications: applications.map(applicationPayload)
        };
    }

    async apply(clientId, scholarshipId, data) {
        await panelAccessService.requireAccess(clientId, "scholarships");

        const scholarship = await Scholarship.findByPk(scholarshipId);
        if (!scholarship) throw Object.assign(new Error("Bolsa não encontrada."), { status: 404 });
        if (scholarship.status !== "published") throw Object.assign(new Error("Esta bolsa já não está a aceitar candidaturas."), { status: 409 });

        const daysLeft = dayDifference(scholarship.deadline);
        if (daysLeft !== null && daysLeft < 0) {
            throw Object.assign(new Error("O prazo de candidatura desta bolsa terminou."), { status: 409 });
        }

        const motivation = text(data?.motivation, 4000);
        if (motivation.length < 30) {
            throw Object.assign(new Error("Escreva uma motivação com pelo menos 30 caracteres."), { status: 400 });
        }

        let average = null;
        if (data?.average !== undefined && data?.average !== null && data?.average !== "") {
            average = Number(data.average);
            if (!Number.isFinite(average) || average < 0 || average > 20) {
                throw Object.assign(new Error("A média deve estar entre 0 e 20 valores."), { status: 400 });
            }
            average = Number(average.toFixed(2));
        }

        const existing = await ScholarshipApplication.findOne({
            where: { scholarship_id: scholarship.id, client_id: clientId }
        });

        if (existing) {
            throw Object.assign(new Error("Já submeteu uma candidatura a esta bolsa."), { status: 409 });
        }

        try {
            const application = await ScholarshipApplication.create({
                scholarship_id: scholarship.id,
                client_id: clientId,
                motivation,
                average,
                status: "submitted"
            });

            return applicationPayload(application);
        } catch (error) {
            if (error.name === "SequelizeUniqueConstraintError") {
                throw Object.assign(new Error("Já submeteu uma candidatura a esta bolsa."), { status: 409 });
            }
            throw error;
        }
    }

    async adminList() {
        const scholarships = await Scholarship.findAll({
            include: [{ model: ScholarshipApplication, as: "applications", attributes: ["id", "status"] }],
            order: [["id", "DESC"]]
        });

        return scholarships.map((scholarship) => {
            const data = scholarshipPayload(scholarship);
            const applications = scholarship.applications || [];

            return {
                ...data,
                applications: applications.length,
                pending_applications: applications.filter((application) => ["submitted", "under_review"].includes(application.status)).length
            };
        });
    }

    async create(data) {
        const values = validateScholarship(data, false);
        values.status = values.status || "draft";
        const scholarship = await Scholarship.create(values);
        return scholarshipPayload(scholarship);
    }

    async update(id, data) {
        const scholarship = await Scholarship.findByPk(id);
        if (!scholarship) throw Object.assign(new Error("Bolsa não encontrada."), { status: 404 });

        const values = validateScholarship(data, true);
        await scholarship.update(values);
        return scholarshipPayload(scholarship);
    }

    async remove(id) {
        const scholarship = await Scholarship.findByPk(id);
        if (!scholarship) throw Object.assign(new Error("Bolsa não encontrada."), { status: 404 });
        await scholarship.destroy();
        return true;
    }

    async adminApplications() {
        const applications = await ScholarshipApplication.findAll({
            include: [
                { model: Scholarship, as: "scholarship" },
                { model: Client, as: "client", attributes: ["id", "name", "email", "phone"] }
            ],
            order: [["id", "DESC"]]
        });

        return applications.map(applicationPayload);
    }

    async updateApplication(id, data) {
        const application = await ScholarshipApplication.findByPk(id);
        if (!application) throw Object.assign(new Error("Candidatura não encontrada."), { status: 404 });

        if (!APPLICATION_STATUSES.includes(data?.status)) {
            throw Object.assign(new Error("Estado da candidatura inválido."), { status: 400 });
        }

        await application.update({ status: data.status });
        return applicationPayload(application);
    }
}

export default new ScholarshipService();
