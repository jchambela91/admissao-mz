"use strict";

/**
 * Catálogo 2027 da Academia Militar (AM) e da
 * Universidade Joaquim Chissano (UJC), extraído dos
 * respetivos editais de admissão.
 *
 * - UJC: escolas/faculdades, cursos e disciplinas de
 *   exame com os respetivos pesos.
 * - AM: a instituição não subdivide os cursos em
 *   faculdades no edital; é criada uma estrutura única
 *   de formação de oficiais para os 14 cursos.
 */

const DATA = [
    {
        universitySlug: "academia-militar",
        faculties: [
            {
                name: "Formação de Oficiais",
                slug: "formacao-de-oficiais",
                location: "Nampula",
                description:
                    "Academia Militar Marechal Samora Machel — cursos de licenciatura para oficiais das FADM (edital 2027).",
                courses: [
                    {
                        name: "Infantaria",
                        slug: "infantaria",
                        vacancies: "55",
                        exam: "Português e Matemática",
                        subjects: [
                            ["Português", 50],
                            ["Matemática", 50]
                        ]
                    },
                    {
                        name: "Reconhecimento das Tropas",
                        slug: "reconhecimento-das-tropas",
                        vacancies: "10",
                        exam: "Português e Matemática",
                        subjects: [
                            ["Português", 50],
                            ["Matemática", 50]
                        ]
                    },
                    {
                        name: "Blindados",
                        slug: "blindados",
                        vacancies: "15",
                        exam: "Português e Matemática",
                        subjects: [
                            ["Português", 50],
                            ["Matemática", 50]
                        ]
                    },
                    {
                        name: "Fuzileiros Navais",
                        slug: "fuzileiros-navais",
                        vacancies: "10",
                        exam: "Português e Matemática",
                        subjects: [
                            ["Português", 50],
                            ["Matemática", 50]
                        ]
                    },
                    {
                        name: "Administração Militar",
                        slug: "administracao-militar",
                        vacancies: "10",
                        exam: "Português e Matemática",
                        subjects: [
                            ["Português", 50],
                            ["Matemática", 50]
                        ]
                    },
                    {
                        name: "Educação Cívico-Patriótica",
                        slug: "educacao-civico-patriotica",
                        vacancies: "15",
                        exam: "Português e História",
                        subjects: [
                            ["Português", 50],
                            ["História", 50]
                        ]
                    },
                    {
                        name: "Engenharia Militar",
                        slug: "engenharia-militar",
                        vacancies: "10",
                        exam: "Matemática e Física",
                        subjects: [
                            ["Matemática", 50],
                            ["Física", 50]
                        ]
                    },
                    {
                        name: "Engenharia Mecânica Naval",
                        slug: "engenharia-mecanica-naval",
                        vacancies: "10",
                        exam: "Matemática e Física",
                        subjects: [
                            ["Matemática", 50],
                            ["Física", 50]
                        ]
                    },
                    {
                        name: "Engenharia Mecânica de Aviação",
                        slug: "engenharia-mecanica-de-aviacao",
                        vacancies: "10",
                        exam: "Matemática e Física",
                        subjects: [
                            ["Matemática", 50],
                            ["Física", 50]
                        ]
                    },
                    {
                        name: "Navegação Marítima",
                        slug: "navegacao-maritima",
                        vacancies: "10",
                        exam: "Matemática e Física",
                        subjects: [
                            ["Matemática", 50],
                            ["Física", 50]
                        ]
                    },
                    {
                        name: "Engenharia Electrotécnica Militar-Radiotécnica",
                        slug: "engenharia-electrotecnica-militar-radiotecnica",
                        vacancies: "10",
                        exam: "Matemática e Física",
                        subjects: [
                            ["Matemática", 50],
                            ["Física", 50]
                        ]
                    },
                    {
                        name: "Engenharia Electrotécnica Militar-Comunicações",
                        slug: "engenharia-electrotecnica-militar-comunicacoes",
                        vacancies: "15",
                        exam: "Matemática e Física",
                        subjects: [
                            ["Matemática", 50],
                            ["Física", 50]
                        ]
                    },
                    {
                        name: "Artilharia Terrestre",
                        slug: "artilharia-terrestre",
                        vacancies: "10",
                        exam: "Matemática e Física",
                        subjects: [
                            ["Matemática", 50],
                            ["Física", 50]
                        ]
                    },
                    {
                        name: "Piloto Aviador",
                        slug: "piloto-aviador",
                        vacancies: "10",
                        exam: "Matemática e Física",
                        subjects: [
                            ["Matemática", 50],
                            ["Física", 50]
                        ]
                    }
                ]
            }
        ]
    },
    {
        universitySlug: "universidade-joaquim-chissano",
        faculties: [
            {
                name: "Escola Superior de Governação Pública",
                slug: "escola-superior-de-governacao-publica",
                location: "Maputo",
                description:
                    "UJC — edital de admissão 2027.",
                courses: [
                    {
                        name: "Licenciatura em Administração Pública",
                        shortName: "LAP",
                        slug: "licenciatura-em-administracao-publica",
                        vacancies: "50 laboral + 50 pós-laboral",
                        exam: "Português (50%) e História (50%)",
                        subjects: [
                            ["Português", 50],
                            ["História", 50]
                        ]
                    }
                ]
            },
            {
                name: "Escola Superior de Relações Internacionais",
                slug: "escola-superior-de-relacoes-internacionais",
                location: "Maputo",
                description:
                    "UJC — edital de admissão 2027.",
                courses: [
                    {
                        name: "Licenciatura em Relações Internacionais — Diplomacia",
                        shortName: "LRID",
                        slug: "licenciatura-em-relacoes-internacionais-diplomacia",
                        vacancies: "50 laboral + 150 pós-laboral",
                        exam: "Português (50%) e História (50%)",
                        subjects: [
                            ["Português", 50],
                            ["História", 50]
                        ]
                    }
                ]
            },
            {
                name: "Faculdade de Ciências e Tecnologias",
                slug: "faculdade-de-ciencias-e-tecnologias",
                location: "Maputo",
                description:
                    "UJC — edital de admissão 2027.",
                courses: [
                    {
                        name: "Licenciatura em Engenharia de Tecnologias e Sistemas de Informação",
                        shortName: "LETSI",
                        slug: "licenciatura-em-engenharia-de-tecnologias-e-sistemas-de-informacao",
                        vacancies: "50 laboral + 100 pós-laboral",
                        exam: "Física (50%) e Matemática (50%)",
                        subjects: [
                            ["Física", 50],
                            ["Matemática", 50]
                        ]
                    },
                    {
                        name: "Licenciatura em Engenharia de Alimentos",
                        shortName: "LEA",
                        slug: "licenciatura-em-engenharia-de-alimentos",
                        vacancies: "40 laboral",
                        exam: "Química (50%) e Matemática (50%)",
                        subjects: [
                            ["Química", 50],
                            ["Matemática", 50]
                        ]
                    },
                    {
                        name: "Licenciatura em Estatística Aplicada",
                        slug: "licenciatura-em-estatistica-aplicada",
                        vacancies: "30 laboral",
                        exam: "Português (30%) e Matemática (70%)",
                        subjects: [
                            ["Português", 30],
                            ["Matemática", 70]
                        ]
                    }
                ]
            },
            {
                name: "Faculdade de Economia e Negócios",
                slug: "faculdade-de-economia-e-negocios",
                location: "Maputo",
                description:
                    "UJC — edital de admissão 2027.",
                courses: [
                    {
                        name: "Licenciatura em Gestão de Empresas",
                        shortName: "LGE",
                        slug: "licenciatura-em-gestao-de-empresas",
                        vacancies: "50 laboral + 50 pós-laboral",
                        exam: "Português (50%) e Matemática (50%)",
                        subjects: [
                            ["Português", 50],
                            ["Matemática", 50]
                        ]
                    },
                    {
                        name: "Licenciatura em Economia e Negócios",
                        shortName: "LEN",
                        slug: "licenciatura-em-economia-e-negocios",
                        vacancies: "50 laboral + 50 pós-laboral",
                        exam: "Português (50%) e Matemática (50%)",
                        subjects: [
                            ["Português", 50],
                            ["Matemática", 50]
                        ]
                    }
                ]
            }
        ]
    }
];

const slugify = (value) =>
    String(value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");

module.exports = {
    async up(queryInterface) {
        const now = new Date();

        const select = async (sql, replacements) => {
            const [rows] = await queryInterface.sequelize.query(
                sql,
                { replacements }
            );
            return rows;
        };

        for (const group of DATA) {
            const [university] = await select(
                "SELECT id FROM universities WHERE slug = ?",
                [group.universitySlug]
            );

            if (!university) {
                throw new Error(
                    `Universidade não encontrada: ${group.universitySlug}`
                );
            }

            for (const faculty of group.faculties) {
                const [existingFaculty] = await select(
                    "SELECT id FROM faculties WHERE slug = ?",
                    [faculty.slug]
                );

                let facultyId = existingFaculty?.id;

                if (!facultyId) {
                    await queryInterface.bulkInsert("faculties", [{
                        university_id: university.id,
                        name: faculty.name,
                        slug: faculty.slug,
                        description: faculty.description || null,
                        location: faculty.location || null,
                        status: true,
                        created_at: now,
                        updated_at: now
                    }]);

                    const [created] = await select(
                        "SELECT id FROM faculties WHERE slug = ?",
                        [faculty.slug]
                    );

                    facultyId = created.id;
                }

                for (const course of faculty.courses) {
                    const [existingCourse] = await select(
                        "SELECT id FROM courses WHERE university_id = ? AND slug = ?",
                        [university.id, course.slug]
                    );

                    let courseId = existingCourse?.id;

                    if (!courseId) {
                        await queryInterface.bulkInsert("courses", [{
                            university_id: university.id,
                            faculty_id: facultyId,
                            name: course.name,
                            short_name: course.shortName || null,
                            slug: course.slug,
                            description:
                                `${group.universitySlug === "academia-militar" ? "Academia Militar" : "UJC"} — ` +
                                `ano lectivo 2027 (edital de admissão). ` +
                                `Vagas: ${course.vacancies}. ` +
                                `Disciplinas de exame: ${course.exam}.`,
                            status: true,
                            created_at: now,
                            updated_at: now
                        }]);

                        const [created] = await select(
                            "SELECT id FROM courses WHERE university_id = ? AND slug = ?",
                            [university.id, course.slug]
                        );

                        courseId = created.id;
                    }

             for (const [subjectName, weight] of course.subjects) {
    // Procurar a disciplina na base de dados
    let [subject] = await select(
        "SELECT id FROM subjects WHERE name = ?",
        [subjectName]
    );

    // Se não existir, criar a disciplina
    if (!subject) {
        const slug = subjectName
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-|-$/g, "");

        await queryInterface.bulkInsert("subjects", [{
            name: subjectName,
            slug,
            description: `Disciplina de exame de admissão: ${subjectName}`,
            status: true,
            created_at: now,
            updated_at: now
        }]);

        // Recuperar o ID da disciplina criada
        [subject] = await select(
            "SELECT id FROM subjects WHERE name = ?",
            [subjectName]
        );
    }

    // Verificar se a disciplina já está associada ao curso
    const [existingLink] = await select(
        "SELECT id FROM course_subjects WHERE course_id = ? AND subject_id = ?",
        [courseId, subject.id]
    );

    // Criar associação apenas se ainda não existir
    if (!existingLink) {
        await queryInterface.bulkInsert("course_subjects", [{
            course_id: courseId,
            subject_id: subject.id,
            required: true,
            weight,
            created_at: now,
            updated_at: now
        }]);
    }
}
                }
            }
        }
    },

    async down(queryInterface) {
        const facultySlugs = DATA.flatMap((group) =>
            group.faculties.map((faculty) => faculty.slug)
        );
        const courseSlugs = DATA.flatMap((group) =>
            group.faculties.flatMap((faculty) =>
                faculty.courses.map((course) => course.slug)
            )
        );

        const [courses] = await queryInterface.sequelize.query(
            "SELECT id FROM courses WHERE slug IN (?)",
            { replacements: [courseSlugs] }
        );

        const ids = courses.map((course) => course.id);

        if (ids.length) {
            await queryInterface.bulkDelete("course_subjects", {
                course_id: ids
            });
        }

        await queryInterface.bulkDelete("courses", { slug: courseSlugs });
        await queryInterface.bulkDelete("faculties", { slug: facultySlugs });
    }
};
