import { Client, CvProfile } from "../models/index.js";
import panelAccessService from "./panelAccessService.js";

const TEMPLATES = ["moderno", "classico", "executivo", "criativo", "minimal", "elegante"];

const str = (value, max) => String(value ?? "").trim().slice(0, max);

const list = (value, maxItems, maxLength) => {
    if (!Array.isArray(value)) return [];
    return value
        .slice(0, maxItems)
        .map((item) => str(item, maxLength))
        .filter(Boolean);
};

const sanitizeData = (raw, client) => {
    const data = raw && typeof raw === "object" ? raw : {};

    const experiences = Array.isArray(data.experiences)
        ? data.experiences.slice(0, 8).map((item) => ({
            role: str(item?.role, 120),
            company: str(item?.company, 120),
            location: str(item?.location, 100),
            start: str(item?.start, 40),
            end: str(item?.end, 40),
            description: str(item?.description, 1200)
        })).filter((item) => item.role || item.company)
        : [];

    const education = Array.isArray(data.education)
        ? data.education.slice(0, 6).map((item) => ({
            degree: str(item?.degree, 140),
            institution: str(item?.institution, 140),
            location: str(item?.location, 100),
            start: str(item?.start, 40),
            end: str(item?.end, 40)
        })).filter((item) => item.degree || item.institution)
        : [];

    const languages = Array.isArray(data.languages)
        ? data.languages.slice(0, 8).map((item) => ({
            name: str(item?.name, 60),
            level: str(item?.level, 60)
        })).filter((item) => item.name)
        : [];

    const photo = str(data.photo, 500000);
    const validPhoto = /^data:image\/(png|jpe?g|webp);base64,[a-z0-9+/=]+$/i.test(photo)
        ? photo
        : "";

    return {
        photo: validPhoto,
        full_name: str(data.full_name || client?.name, 120),
        job_title: str(data.job_title, 120),
        email: str(data.email || client?.email, 150),
        phone: str(data.phone || client?.phone, 40),
        location: str(data.location || client?.address, 120),
        linkedin: str(data.linkedin, 200),
        website: str(data.website, 200),
        summary: str(data.summary, 1600),
        experiences,
        education,
        skills: list(data.skills, 30, 60),
        languages,
        certifications: list(data.certifications, 12, 160)
    };
};

const profilePayload = (profile) => {
    let data = profile.data;

    if (typeof data === "string") {
        try {
            data = JSON.parse(data);
        } catch (error) {
            data = {};
        }
    }

    return {
        id: profile.id,
        template: TEMPLATES.includes(profile.template) ? profile.template : "moderno",
        data: data || {},
        updatedAt: profile.updatedAt
    };
};

class CvService {
    async getProfile(clientId) {
        await panelAccessService.requireAccess(clientId, "cv");

        const client = await Client.findByPk(clientId);
        if (!client) throw Object.assign(new Error("Aluno não encontrado."), { status: 404 });

        let profile = await CvProfile.findOne({ where: { client_id: clientId } });

        if (!profile) {
            profile = await CvProfile.create({
                client_id: clientId,
                template: "moderno",
                data: sanitizeData({}, client)
            });
        }

        return {
            templates: TEMPLATES,
            profile: profilePayload(profile)
        };
    }

    async saveProfile(clientId, payload) {
        await panelAccessService.requireAccess(clientId, "cv");

        const client = await Client.findByPk(clientId);
        if (!client) throw Object.assign(new Error("Aluno não encontrado."), { status: 404 });

        const template = TEMPLATES.includes(payload?.template) ? payload.template : "moderno";
        const data = sanitizeData(payload?.data, client);

        if (!data.full_name) {
            throw Object.assign(new Error("O nome completo é obrigatório no currículo."), { status: 400 });
        }

        if (JSON.stringify(data).length > 600000) {
            throw Object.assign(new Error("O currículo excede o tamanho permitido."), { status: 400 });
        }

        let profile = await CvProfile.findOne({ where: { client_id: clientId } });

        if (!profile) {
            profile = await CvProfile.create({ client_id: clientId, template, data });
        } else {
            await profile.update({ template, data });
        }

        return {
            templates: TEMPLATES,
            profile: profilePayload(profile)
        };
    }
}

export default new CvService();
