"use strict";

/**
 * Instituições de ensino superior que faltavam no catálogo
 * (as restantes além da UEM e da UP) e as disciplinas dos
 * respetivos exames de admissão.
 */

const UNIVERSITIES = [
    {
        name: "Academia de Ciências Policiais",
        short_name: "ACIPOL",
        slug: "academia-de-ciencias-policiais"
    },
    {
        name: "Academia Militar Marechal Samora Machel",
        short_name: "Academia Militar",
        slug: "academia-militar"
    },
    {
        name: "Centro de Formação Jurídica e Judiciária",
        short_name: "CFJJ",
        slug: "centro-de-formacao-juridica-e-judiciaria"
    },
    {
        name: "Escola Náutica de Moçambique",
        short_name: "Escola Náutica",
        slug: "escola-nautica-de-mocambique"
    },
    {
        name: "Instituto Superior de Ciências e Administração",
        short_name: "ISCAM",
        slug: "instituto-superior-de-ciencias-e-administracao"
    },
    {
        name: "Instituto Superior de Ciências de Saúde",
        short_name: "ISCISA",
        slug: "instituto-superior-de-ciencias-de-saude"
    },
    {
        name: "Universidade Joaquim Chissano",
        short_name: "UJC",
        slug: "universidade-joaquim-chissano"
    }
];

const SUBJECTS = [
    { name: "Anestesia", slug: "anestesia" },
    { name: "Cirurgia", slug: "cirurgia" },
    { name: "Conhecimentos Gerais", slug: "conhecimentos-gerais" },
    { name: "Enfermagem Geral", slug: "enfermagem-geral" },
    { name: "Instrumentação", slug: "instrumentacao" },
    { name: "Nutrição e Saúde Pública", slug: "nutricao-e-saude-publica" },
    { name: "Saúde Materna e Pediatria", slug: "saude-materna-e-pediatria" }
];

module.exports = {
    async up(queryInterface) {
        const now = new Date();

        const [existingUniversities] = await queryInterface.sequelize.query(
            "SELECT slug FROM universities"
        );
        const universitySlugs = new Set(
            existingUniversities.map((row) => String(row.slug))
        );

        const newUniversities = UNIVERSITIES
            .filter((item) => !universitySlugs.has(item.slug))
            .map((item) => ({
                name: item.name,
                short_name: item.short_name,
                slug: item.slug,
                description: null,
                logo: null,
                website: null,
                status: true,
                created_at: now,
                updated_at: now
            }));

        if (newUniversities.length) {
            await queryInterface.bulkInsert("universities", newUniversities);
        }

        const [existingSubjects] = await queryInterface.sequelize.query(
            "SELECT slug FROM subjects"
        );
        const subjectSlugs = new Set(
            existingSubjects.map((row) => String(row.slug))
        );

        const newSubjects = SUBJECTS
            .filter((item) => !subjectSlugs.has(item.slug))
            .map((item) => ({
                name: item.name,
                slug: item.slug,
                description: null,
                status: true,
                created_at: now,
                updated_at: now
            }));

        if (newSubjects.length) {
            await queryInterface.bulkInsert("subjects", newSubjects);
        }
    },

    async down(queryInterface) {
        const subjectSlugs = SUBJECTS.map((item) => item.slug);
        const universitySlugs = UNIVERSITIES.map((item) => item.slug);

        await queryInterface.bulkDelete("subjects", {
            slug: subjectSlugs
        });

        await queryInterface.bulkDelete("universities", {
            slug: universitySlugs
        });
    }
};
