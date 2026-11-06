import { PromoVideo } from "../models/index.js";

const MAX_DURATION = 120;
const STATUSES = ["draft", "published"];

const text = (value, max) => String(value ?? "").trim().slice(0, max);
const optional = (value, max) => text(value, max) || null;

const validUrl = (value) => /^https?:\/\//i.test(value) || /^\/uploads\//i.test(value);

const payload = (video) => ({
    id: video.id,
    title: video.title,
    description: video.description,
    video_url: video.video_url,
    thumbnail_url: video.thumbnail_url,
    duration_seconds: Number(video.duration_seconds),
    status: video.status,
    sort_order: Number(video.sort_order),
    createdAt: video.createdAt,
    updatedAt: video.updatedAt
});

const validate = (data, partial = false) => {
    const values = {};

    if (!partial || data.title !== undefined) {
        const title = text(data.title, 150);
        if (title.length < 3) {
            throw Object.assign(new Error("Indique um título com pelo menos 3 caracteres."), { status: 400 });
        }
        values.title = title;
    }

    if (!partial || data.video_url !== undefined) {
        const url = text(data.video_url, 500);
        if (!validUrl(url)) {
            throw Object.assign(
                new Error("O vídeo deve ser um link http(s) ou um ficheiro em /uploads."),
                { status: 400 }
            );
        }
        values.video_url = url;
    }

    if (data.description !== undefined) values.description = optional(data.description, 2000);

    if (data.thumbnail_url !== undefined) {
        const thumbnail = optional(data.thumbnail_url, 500);
        if (thumbnail && !validUrl(thumbnail)) {
            throw Object.assign(new Error("A miniatura deve ser um link http(s)."), { status: 400 });
        }
        values.thumbnail_url = thumbnail;
    }

    if (data.duration_seconds !== undefined) {
        const duration = Number(data.duration_seconds);
        if (!Number.isFinite(duration) || duration < 1 || duration > MAX_DURATION) {
            throw Object.assign(
                new Error("Os vídeos promocionais devem ter entre 1 segundo e 2 minutos."),
                { status: 400 }
            );
        }
        values.duration_seconds = Math.round(duration);
    }

    if (data.status !== undefined) {
        if (!STATUSES.includes(data.status)) {
            throw Object.assign(new Error("Estado do vídeo inválido."), { status: 400 });
        }
        values.status = data.status;
    }

    if (data.sort_order !== undefined) {
        const order = Number(data.sort_order);
        values.sort_order = Number.isFinite(order) ? Math.round(order) : 0;
    }

    return values;
};

class PromoVideoService {
    async listPublished() {
        const videos = await PromoVideo.findAll({
            where: { status: "published" },
            order: [["sort_order", "ASC"], ["id", "DESC"]]
        });

        return videos.map(payload);
    }

    async adminList() {
        const videos = await PromoVideo.findAll({
            order: [["sort_order", "ASC"], ["id", "DESC"]]
        });

        return videos.map(payload);
    }

    async create(data) {
        const video = await PromoVideo.create({
            ...validate(data, false),
            status: data?.status || "draft"
        });

        return payload(video);
    }

    async update(id, data) {
        const video = await PromoVideo.findByPk(id);
        if (!video) throw Object.assign(new Error("Vídeo não encontrado."), { status: 404 });

        await video.update(validate(data, true));
        return payload(video);
    }

    async remove(id) {
        const video = await PromoVideo.findByPk(id);
        if (!video) throw Object.assign(new Error("Vídeo não encontrado."), { status: 404 });
        await video.destroy();
        return true;
    }
}

export default new PromoVideoService();
