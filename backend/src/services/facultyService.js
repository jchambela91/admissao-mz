import { Faculty, University, Course } from "../models/index.js";

const toSlug = (value) =>
    String(value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");


class FacultyService {

    async create(data) {

        const university =
            await University.findByPk(data.university_id);

        if (!university) {
            throw new Error(
                "Universidade nao encontrada"
            );
        }

        const slug =
            data.slug
                ? toSlug(data.slug)
                : toSlug(data.name);


        const exists =
            await Faculty.findOne({
                where: { slug }
            });

        if (exists) {
            throw new Error(
                "Ja existe uma faculdade com este nome/slug"
            );
        }

        return await Faculty.create({
            university_id: data.university_id,
            name: data.name,
            slug,
            description: data.description || null,
            location: data.location?.trim() || null,
            status: data.status !== false
        });

    }


    async findAll() {

        return await Faculty.findAll({
            include: [
                {
                    model: University,
                    as: "university",
                    attributes: ["id", "name", "short_name"]
                },
                {
                    model: Course,
                    as: "courses",
                    attributes: ["id"]
                }
            ],
            order: [["name", "ASC"]]
        });

    }


    async findByUniversity(universityId) {

        return await Faculty.findAll({
            where: {
                university_id: universityId
            },
            include: [
                {
                    model: Course,
                    as: "courses",
                    attributes: ["id", "name", "slug", "status"]
                }
            ],
            order: [["name", "ASC"]]
        });

    }


    async findById(id) {

        const faculty = await Faculty.findByPk(id, {
            include: [
                {
                    model: University,
                    as: "university"
                }
            ]
        });

        if (!faculty) {
            throw new Error("Faculdade nao encontrada");
        }

        return faculty;

    }


    async update(id, data) {

        const faculty = await this.findById(id);

        const payload = {
            name: data.name ?? faculty.name,
            description: data.description ?? faculty.description,
            location:
                data.location !== undefined
                    ? (String(data.location).trim() || null)
                    : faculty.location,
            status: data.status ?? faculty.status,
            university_id: data.university_id ?? faculty.university_id
        };

        if (data.name && data.name !== faculty.name) {
            const slug = toSlug(data.name);

            const exists =
                await Faculty.findOne({
                    where: { slug }
                });

            if (exists && exists.id !== faculty.id) {
                throw new Error(
                    "Ja existe uma faculdade com este nome/slug"
                );
            }

            payload.slug = slug;
        }

        await faculty.update(payload);
        return await this.findById(id);

    }


    async delete(id) {

        const faculty = await this.findById(id);

        const courses = await Course.count({
            where: { faculty_id: id }
        });

        if (courses > 0) {
            throw new Error(
                "Nao e possivel remover: existem cursos associados a esta faculdade"
            );
        }

        await faculty.destroy();

        return {
            message: "Faculdade removida com sucesso"
        };

    }

}

export default new FacultyService();
