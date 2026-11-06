import {Course,University,Subject,Faculty} from "../models/index.js";


class CourseService {
    async create(data){
        const university =
            await University.findByPk(
                data.university_id
            );

        if (!university){
            throw new Error(
                "Universidade não encontrada"
            );
        }

        if (data.faculty_id) {

            const faculty =
                await Faculty.findByPk(data.faculty_id);

            if (!faculty) {
                throw new Error(
                    "Faculdade não encontrada"
                );
            }

            if (faculty.university_id !== data.university_id) {
                throw new Error(
                    "A faculdade não pertence a esta universidade"
                );
            }
        }

        const exists = await Course.findOne({
                where: {
                    university_id:
                        data.university_id,
                    slug:
                        data.slug
                }
            });


        if (exists){
            throw new Error(
                "Este curso já existe nesta universidade"
            );

        }


        return await Course.create(
            data
        );

    }


    async findAll(){
        return await Course.findAll({

            include: [
                {
                    model: University,
                    as: "university",

                    attributes: [
                        "id",
                        "name",
                        "short_name"
                    ]
                },

                {
                    model: Faculty,
                    as: "faculty",

                    attributes: [
                        "id",
                        "name",
                        "slug"
                    ]
                },

                {
                    model: Subject,
                    as: "subjects",

                    attributes: [
                        "id",
                        "name",
                        "slug"
                    ],

                    through: {
                        attributes: [
                            "required", "weight"
                        ]
                    }
                }
            ],

            order: [
                ["name", "ASC"]
            ]

        });

    }


    async findById(id){
        const course =
            await Course.findByPk(
                id,
                {
                    include: [
                        {
                            model: University,
                            as: "university"
                        },

                        {
                            model: Faculty,
                            as: "faculty"
                        },

                        {
                            model: Subject,
                            as: "subjects",
                            through: {
                                attributes: [
                                    "required", "weight"
                                ]
                            }
                        }
                    ]
                }
            );


        if (!course) {

            throw new Error(
                "Curso não encontrado"
            );

        }


        return course;

    }


    async findByUniversity(
        universityId
    ) {

        return await Course.findAll({

            where: {
                university_id:
                    universityId
            },

            include: [
                {
                    model: Faculty,
                    as: "faculty",

                    attributes: [
                        "id",
                        "name",
                        "slug"
                    ]
                },

                {
                    model: Subject,
                    as: "subjects",

                    through: {
                        attributes: [
                            "required", "weight"
                        ]
                    }
                }
            ],

            order: [
                ["name", "ASC"]
            ]

        });

    }


    async findByFaculty(facultyId) {

        return await Course.findAll({

            where: {
                faculty_id:
                    facultyId
            },

            include: [
                {
                    model: University,
                    as: "university",

                    attributes: [
                        "id",
                        "name",
                        "short_name"
                    ]
                },

                {
                    model: Faculty,
                    as: "faculty"
                },

                {
                    model: Subject,
                    as: "subjects",

                    attributes: [
                        "id",
                        "name",
                        "slug"
                    ],

                    through: {
                        attributes: [
                            "required", "weight"
                        ]
                    }
                }
            ],

            order: [
                ["name", "ASC"]
            ]

        });

    }


    async update(id, data) {

        const course =
            await this.findById(id);


        await course.update(
            data
        );


        return await this.findById(
            id
        );

    }


    async delete(id) {

        const course =
            await this.findById(id);


        await course.destroy();


        return {
            message:
                "Curso eliminado com sucesso"
        };

    }

}


export default new CourseService();