// =====================================================
// IMPORTAÇÃO DOS EDITAIS DE ADMISSÃO 2027
//
// Fontes (D:\Admissao MZ\Editais\upload-23-10):
//   - Edital UniPúnguê 2027 (Manica + Tete)
//   - Edital UniLúrio 2027
//   - Edital UniRovuma 2027
//   - Edital UniZambeze 2027
//   - Edital Universidade Licungo 2027
//
// Hierarquia: universidade -> faculdade -> curso -> disciplinas
//
// Formato de cada curso: [nome, regimes, exames]
//   regimes: "L30", "PL60", "EaD70", combinados com "+"
//            (L = laboral, PL = pós-laboral, EaD = à distância)
//   exames:  "Matemática+Física"       (peso 50/50)
//            "Matemática@30+Desenho@70" (pesos do edital)
//            "CD" = concurso documental (sem exame)
//            "TOV" = teste de orientação vocacional
//
// O script é idempotente: pode ser corrido várias vezes.
// Uso: node scripts/import_editais_2027.mjs
// =====================================================

import dotenv from "dotenv";
dotenv.config();

import {
    University,
    Faculty,
    Course,
    Subject,
    CourseSubject,
    sequelize
} from "../src/models/index.js";


// ---------------------------------------------
// HELPERS
// ---------------------------------------------

const toSlug = (value) =>
    String(value || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .trim()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-+|-+$/g, "");


const REGIME_LABEL = {
    L: "Laboral",
    PL: "Pós-laboral",
    EaD: "Ensino à distância"
};


const parseRegimes = (raw) =>
    raw.split("+").map((token) => {
        const match = token.match(/^(EaD|PL|L)(\d+)$/);

        if (!match) {
            throw new Error(`Regime inválido: ${token}`);
        }

        return {
            code: match[1],
            label: REGIME_LABEL[match[1]],
            vacancies: Number(match[2])
        };
    });


const parseExams = (raw) => {
    if (raw === "CD" || raw === "TOV") {
        return [];
    }

    return raw.split("+").map((token) => {
        const [name, weight] = token.split("@");

        return {
            name: name.trim(),
            weight: weight ? Number(weight) : 50
        };
    });
};


const describeCourse = (regimes, examRaw) => {

    const parts = regimes.map(
        (regime) => `${regime.label}: ${regime.vacancies} vagas`
    );

    if (examRaw === "CD") {
        parts.push("Admissão por concurso documental (2027)");
    } else if (examRaw === "TOV") {
        parts.push("Admissão por Teste de Orientação Vocacional (2027)");
    } else {
        parts.push("Exames de admissão 2027");
    }

    return parts.join(" · ");
};


// ---------------------------------------------
// DADOS DOS EDITAIS
// ---------------------------------------------

const EDITALS = [

    // =============================================
    // UNIVERSIDADE PÚNGUÊ
    // =============================================

    {
        name: "Universidade Púnguê",
        short_name: "UniPúnguê",
        slug: "universidade-pungue",
        website: "https://www.unipungue.ac.mz",
        description:
            "Universidade pública com campus na cidade de Chimoio (Manica) e na cidade de Tete. " +
            "Cursos do edital de exames de admissão para o ano académico 2027.",

        faculties: [

            {
                name: "Faculdade de Letras, Ciências Sociais e Humanidades",
                location: "Chimoio",
                campus: "Manica",
                courses: [
                    ["Língua Inglesa", "L30", "Inglês+Português-II"],
                    ["Direito", "PL60", "CD"],
                    ["Ensino de Inglês", "EaD70", "CD"]
                ]
            },
            {
                name: "Faculdade de Geociências e Ambiente",
                location: "Chimoio",
                campus: "Manica",
                courses: [
                    ["Ensino de Geografia", "L30+PL60+EaD70", "Geografia+História"]
                ]
            },
            {
                name: "Faculdade de Ciências Exactas e Tecnológicas",
                location: "Chimoio",
                campus: "Manica",
                courses: [
                    ["Matemática Aplicada", "L30", "Matemática+Física"],
                    ["Ensino de Ciências Naturais", "PL60", "CD"],
                    ["Ensino de Matemática", "EaD70", "CD"],
                    ["Ensino de Física", "EaD70", "CD"],
                    ["Ensino de Química", "EaD70", "CD"]
                ]
            },
            {
                name: "Faculdade de Educação",
                location: "Chimoio",
                campus: "Manica",
                courses: [
                    ["Gestão Estratégica da Educação", "L30", "Português-I+Matemática"],
                    ["Psicologia Educacional", "PL60", "CD"],
                    ["Administração e Gestão de Educação", "EaD70", "CD"]
                ]
            },
            {
                name: "Faculdade de Ciências Agrárias e Biológicas",
                location: "Chimoio",
                campus: "Manica",
                courses: [
                    ["Ciências Biológicas", "L30", "Biologia+Química"],
                    ["Agronomia", "L30", "Biologia+Química"],
                    ["Ensino de Biologia", "EaD70", "CD"]
                ]
            },
            {
                name: "Faculdade de Engenharia",
                location: "Chimoio",
                campus: "Manica",
                courses: [
                    ["Engenharia de Energias Renováveis", "L30", "Física+Matemática"],
                    ["Engenharia de Mecanização Agrícola", "L30", "Física+Matemática"]
                ]
            },
            {
                name: "Instituto Superior de Educação Física e Desporto",
                location: "Chimoio",
                campus: "Manica",
                courses: [
                    ["Educação Física e Desporto", "L30", "Biologia+Aptidão Física"]
                ]
            },
            {
                name: "Escola Superior de Ciências Económicas e Contábeis",
                location: "Chimoio",
                campus: "Manica",
                courses: [
                    ["Gestão de Empresas", "L30", "Português-I+Matemática"],
                    ["Contabilidade", "PL60", "CD"],
                    ["Gestão Estratégica de Recursos Humanos", "PL60", "CD"]
                ]
            },

            {
                name: "Faculdade de Letras, Ciências Sociais e Humanidades",
                location: "Tete",
                campus: "Tete",
                courses: [
                    ["Linguística", "L30", "Português-II+Inglês"],
                    ["Ensino de Português", "PL60", "CD"],
                    ["Direito", "PL60", "CD"],
                    ["Ensino de Inglês", "EaD70", "CD"]
                ]
            },
            {
                name: "Faculdade de Geociências e Ambiente",
                location: "Tete",
                campus: "Tete",
                courses: [
                    ["Geologia", "L30", "Química+Física"],
                    ["Ensino de Geografia", "EaD70", "CD"],
                    ["Gestão Ambiental e Desenvolvimento Comunitário", "PL60", "CD"]
                ]
            },
            {
                name: "Faculdade de Ciências Exactas e Tecnológicas",
                location: "Tete",
                campus: "Tete",
                courses: [
                    ["Estatística e Ciências de Dados", "L30", "Matemática+Português-I"],
                    ["Ensino de Física", "EaD70", "CD"],
                    ["Ensino de Química", "EaD70", "CD"],
                    ["Ensino de Matemática", "EaD70", "CD"],
                    ["Informática Aplicada", "EaD70", "CD"]
                ]
            },
            {
                name: "Faculdade de Educação",
                location: "Tete",
                campus: "Tete",
                courses: [
                    ["Psicologia Educacional", "L30", "Português-I+Biologia"],
                    ["Pedagogia", "PL60", "CD"],
                    ["Administração e Gestão de Educação", "EaD70", "CD"]
                ]
            },
            {
                name: "Faculdade de Ciências Agrárias e Biológicas",
                location: "Tete",
                campus: "Tete",
                courses: [
                    ["Biologia Aplicada", "L30", "Biologia+Química"],
                    ["Ensino de Biologia", "EaD70", "CD"]
                ]
            },
            {
                name: "Escola Superior de Ciências Económicas",
                location: "Tete",
                campus: "Tete",
                courses: [
                    ["Gestão de Empresas", "PL60", "CD"],
                    ["Gestão Estratégica de Recursos Humanos", "PL60", "CD"],
                    ["Contabilidade", "PL60", "CD"],
                    ["Administração Pública e Governação Local", "PL60", "CD"]
                ]
            }
        ]
    },

    // =============================================
    // UNIVERSIDADE LÚRIO
    // =============================================

    {
        name: "Universidade Lúrio",
        short_name: "UniLúrio",
        slug: "universidade-lurio",
        website: "https://www.unilurio.ac.mz",
        description:
            "Universidade pública com sede em Nampula e faculdades em Pemba (Cabo Delgado), " +
            "Ilha de Moçambique e Sanga/Wannangu (Niassa). Cursos do edital de admissão 2027.",

        faculties: [

            {
                name: "Faculdade de Ciências da Saúde",
                location: "Nampula",
                campus: "Nampula",
                courses: [
                    ["Medicina", "L35", "Biologia@50+Química@50"],
                    ["Medicina Dentária", "L35", "Biologia@50+Química@50"],
                    ["Farmácia", "L30", "Biologia@40+Química@60"],
                    ["Nutrição", "L30", "Biologia@50+Química@50"],
                    ["Enfermagem", "L35", "Biologia@50+Química@50"],
                    ["Optometria", "L30", "Biologia@50+Física@50"],
                    ["Administração e Gestão em Saúde", "PL35", "Matemática@60+Português@40"],
                    ["Psicologia Clínica", "PL35", "Biologia@60+Português@40"]
                ]
            },
            {
                name: "Faculdade de Engenharia",
                location: "Pemba",
                campus: "Pemba",
                courses: [
                    ["Engenharia Informática", "L40", "Matemática@50+Física@50"],
                    ["Engenharia Civil", "L30", "Matemática@50+Física@50"],
                    ["Engenharia Mecânica", "L40", "Matemática@50+Física@50"],
                    ["Engenharia Geológica", "L30", "Matemática@50+Química@50"]
                ]
            },
            {
                name: "Faculdade de Arquitectura e Planeamento Físico",
                location: "Nampula",
                campus: "Nampula",
                courses: [
                    ["Arquitectura e Planeamento Físico", "L30", "Matemática@30+Desenho@70"],
                    ["Urbanismo e Ordenamento do Território", "L30", "Matemática@40+Geografia@60"]
                ]
            },
            {
                name: "Faculdade de Ciências Naturais",
                location: "Pemba",
                campus: "Pemba",
                courses: [
                    ["Ciências Biológicas", "L30", "Biologia@60+Química@40"],
                    ["Gestão de Recursos Naturais", "L30", "Biologia@60+Química@40"]
                ]
            },
            {
                name: "Faculdade de Ciências Agrárias",
                location: "Sanga (Niassa)",
                campus: "Niassa",
                courses: [
                    ["Engenharia Florestal", "L30", "Biologia@60+Química@40"],
                    ["Engenharia e Desenvolvimento Rural", "L30", "Biologia@50+Química@50"],
                    ["Engenharia Zootécnica", "L40", "Biologia@50+Química@50"]
                ]
            },
            {
                name: "Faculdade de Ciências Sociais e Humanas",
                location: "Ilha de Moçambique",
                campus: "Ilha de Moçambique",
                courses: [
                    ["Turismo e Hotelaria", "L40", "Português@50+Geografia@50"],
                    ["Desenvolvimento Local e Relações Internacionais", "L40", "Português@50+História@50"]
                ]
            },
            {
                name: "UniLúrio Business School",
                location: "Nampula",
                campus: "Nampula",
                courses: [
                    ["Contabilidade, Fiscalidade e Auditoria", "L40+PL30", "TOV"],
                    ["Economia e Gestão Empresarial", "L40", "TOV"]
                ]
            }
        ]
    },

    // =============================================
    // UNIVERSIDADE ROVUMA
    // =============================================

    {
        name: "Universidade Rovuma",
        short_name: "UniRovuma",
        slug: "universidade-rovuma",
        website: "https://www.unirovuma.ac.mz",
        description:
            "Universidade pública com sede em Nampula, campus de Napipine e de Namaita, " +
            "e institutos em Nacala, Niassa e Montepuez (Cabo Delgado). Edital de admissão 2027.",

        faculties: [

            {
                name: "Faculdade de Ciências Sociais e Filosofia",
                location: "Campus de Napipine (Nampula)",
                campus: "Nampula",
                courses: [
                    ["Sociologia", "L50", "Português-II+História"],
                    ["História", "L50", "Português-II+História"],
                    ["Ensino de Filosofia", "PL70", "Português-II+Fundamentos de Filosofia"],
                    ["Antropologia", "L50", "Português-II+História"],
                    ["Ciências Políticas", "L50", "Português-II+História"]
                ]
            },
            {
                name: "Faculdade de Letras",
                location: "Campus de Napipine (Nampula)",
                campus: "Nampula",
                courses: [
                    ["Língua, Cultura e Literatura Chinesa", "L25", "Português-II+Inglês"],
                    ["Ensino de Francês", "L45", "Português-II+Francês"],
                    ["Língua Portuguesa", "L45", "Português-II+Inglês"],
                    ["Ensino de Inglês", "L45+PL60", "Português-II+Inglês"]
                ]
            },
            {
                name: "Faculdade de Educação e Psicologia",
                location: "Campus de Napipine (Nampula)",
                campus: "Nampula",
                courses: [
                    ["Ensino de Educação Física e Desporto", "L50", "Biologia+Aptidão Física"],
                    ["Pedagogia", "L50", "Português+Matemática"],
                    ["Psicologia", "L50+PL60", "Biologia+Português-I"]
                ]
            },
            {
                name: "Faculdade de Ciências",
                location: "Campus de Napipine (Nampula)",
                campus: "Nampula",
                courses: [
                    ["Física", "L50", "Matemática+Física"],
                    ["Química", "L50", "Química+Biologia"],
                    ["Matemática", "L50", "Matemática+Física"],
                    ["Biologia", "L50+PL60", "Biologia+Química"],
                    ["Geografia Aplicada e Gestão de Território", "L50", "Geografia+Português-I"],
                    ["Gestão do Ambiente e do Território", "L50", "Geografia+Português-I"],
                    ["Estatística e Gestão de Informação", "L50+PL60", "Matemática+Português-I"],
                    ["Geologia", "L50", "Química+Física"],
                    ["Gestão Ambiental e Desenvolvimento Comunitário", "PL60", "Geografia+Português-II"],
                    ["Geoprocessamento e Análise de Risco", "PL60", "Geografia+Português-I"]
                ]
            },
            {
                name: "Faculdade de Engenharia",
                location: "Campus de Napipine (Nampula)",
                campus: "Nampula",
                courses: [
                    ["Educação Visual", "L45", "Aptidão em Desenho+Matemática"],
                    ["Informática", "L45", "Matemática+Física"],
                    ["Engenharia Informática", "L45+PL60", "Matemática+Física"],
                    ["Engenharia de Construção Civil", "L45+PL60", "Matemática+Física"],
                    ["Engenharia Mecânica", "L45", "Matemática+Física"],
                    ["Engenharia Eléctrica", "L45+PL60", "Matemática+Física"],
                    ["Engenharia Electrónica", "L45+PL60", "Matemática+Física"]
                ]
            },
            {
                name: "Faculdade de Ciências Económicas e Empresariais",
                location: "Campus de Napipine (Nampula)",
                campus: "Nampula",
                courses: [
                    ["Contabilidade e Fiscalidade", "L50+PL70", "Matemática+Português-I"],
                    ["Gestão de Recursos Humanos", "PL70", "Matemática+Português-I"],
                    ["Gestão de Empresas", "PL70", "Matemática+Português-I"],
                    ["Economia", "L50", "Matemática+Português-I"]
                ]
            },
            {
                name: "Faculdade de Direito",
                location: "Campus de Napipine (Nampula)",
                campus: "Nampula",
                courses: [
                    ["Direito", "L45+PL100", "Português-II+História"]
                ]
            },
            {
                name: "Faculdade de Ciências Alimentares e Agrárias",
                location: "Campus de Namaita (Nampula)",
                campus: "Namaita",
                courses: [
                    ["Engenharia Agronómica e Desenvolvimento Rural", "L50", "Biologia+Química"],
                    ["Tecnologia e Segurança Alimentar", "L50", "Biologia+Química"],
                    ["Comércio Agrário", "L50+PL70", "Biologia+Química"],
                    ["Nutrição e Segurança Alimentar", "L50", "Biologia+Química"],
                    ["Produção e Sanidade Animal", "L50", "Biologia+Química"]
                ]
            },
            {
                name: "Instituto Superior de Transporte, Logística e Telecomunicações",
                location: "Nacala",
                campus: "Nacala",
                courses: [
                    ["Gestão Ambiental e Desenvolvimento Comunitário", "L40+PL50", "Geografia+Português-II"],
                    ["Informática", "L50", "Matemática+Física"],
                    ["Gestão de Transportes e Logística", "L45+PL70", "Matemática+Português-I"],
                    ["Gestão de Empresas", "L40", "Matemática+Português-I"],
                    ["Gestão de Recursos Humanos", "PL50", "Matemática+Português-I"]
                ]
            },
            {
                name: "Instituto Superior de Desenvolvimento Rural e Biociências",
                location: "Niassa",
                campus: "Niassa",
                courses: [
                    ["Engenharia Agronómica e Desenvolvimento Rural", "L50", "Biologia+Química"],
                    ["Produção e Sanidade Animal", "L50", "Biologia+Química"],
                    ["Ciências Alimentares", "PL70", "Biologia+Química"],
                    ["Ensino de Biologia", "L50", "Biologia+Química"],
                    ["Psicologia", "L50", "Português-I+Biologia"],
                    ["Geografia Aplicada", "L50", "Geografia+Português-I"],
                    ["Gestão do Ambiente e do Território", "PL70", "Geografia+Português-I"],
                    ["Gestão de Recursos Humanos", "PL70", "Matemática+Português-I"],
                    ["Contabilidade e Fiscalidade", "L50+PL70", "Matemática+Português-I"],
                    ["Gestão de Empresas", "L50", "Matemática+Português-I"],
                    ["Direito", "L50+PL70", "Português-II+História"]
                ]
            },
            {
                name: "Instituto Superior de Recursos Naturais e Ambiente",
                location: "Montepuez (Cabo Delgado)",
                campus: "Montepuez",
                courses: [
                    ["Gestão Ambiental e Desenvolvimento Comunitário", "PL50", "Geografia+Português-II"],
                    ["Ensino de Química", "L45", "Biologia+Química"],
                    ["Ensino de Biologia", "L45", "Biologia+Química"],
                    ["Ensino de Matemática", "L45", "Matemática+Física"],
                    ["Engenharia Agronómica e Desenvolvimento Rural", "L45", "Biologia+Química"],
                    ["Ensino de História", "L45", "História+Geografia"],
                    ["Ciências Alimentares", "L40", "Biologia+Química"]
                ]
            },
            {
                name: "Instituto Superior de Educação Aberta e a Distância",
                location: "Nampula",
                campus: "ISEAD",
                courses: [
                    ["Ensino de Inglês", "EaD120", "CD"],
                    ["Administração e Gestão da Educação", "EaD120", "CD"],
                    ["Ensino Básico", "EaD120", "CD"],
                    ["Ensino de Biologia", "EaD120", "CD"],
                    ["Ensino de Matemática", "EaD120", "CD"],
                    ["Ensino de Química", "EaD120", "CD"],
                    ["Informática Aplicada", "EaD120", "CD"]
                ]
            }
        ]
    },

    // =============================================
    // UNIVERSIDADE ZAMBEZE
    // =============================================

    {
        name: "Universidade Zambeze",
        short_name: "UniZambeze",
        slug: "universidade-zambeze",
        website: "https://unizambeze.ac.mz",
        description:
            "Universidade pública com sede na Beira (Sofala) e faculdades em Tete, Mocuba (Zambézia) " +
            "e Chimoio (Manica). Cursos do edital de exames de admissão 2027.",

        faculties: [

            {
                name: "Faculdade de Ciências e Tecnologia",
                location: "Beira",
                campus: "Beira",
                courses: [
                    ["Arquitectura", "L30", "Matemática-III@30+Desenho@70"],
                    ["Ciências Actuariais", "L55", "Matemática-II@60+Português-II@40"],
                    ["Engenharia Civil", "L55+PL60", "Matemática-I@50+Física-I@50"],
                    ["Engenharia Eléctrica", "L55+PL60", "Matemática-I@50+Física-I@50"],
                    ["Engenharia Informática", "L55+PL60", "Matemática-I@50+Física-I@50"],
                    ["Engenharia Mecatrónica", "L55+PL60", "Matemática-I@50+Física-I@50"],
                    ["Engenharia de Processos Industriais", "L55+PL60", "Matemática-III@50+Química-II@50"]
                ]
            },
            {
                name: "Faculdade de Ciências Sociais e Humanidades",
                location: "Beira",
                campus: "Beira",
                courses: [
                    ["Administração Pública", "L55+PL50", "Português-I@50+História-I@50"],
                    ["Ciências da Comunicação", "L55+PL50", "Português-I@60+História-I@40"],
                    ["Sociologia", "L55+PL50", "Português-I@60+História-I@40"],
                    ["Contabilidade e Finanças", "L60+PL70", "Matemática-II@60+Português-II@40"],
                    ["Economia", "L55+PL50", "Matemática-II@60+Português-II@40"],
                    ["Gestão", "L60+PL70", "Matemática-II@60+Português-II@40"]
                ]
            },
            {
                name: "Faculdade de Direito",
                location: "Beira",
                campus: "Beira",
                courses: [
                    ["Direito", "L55+PL70", "Português-I@50+História-I@50"]
                ]
            },
            {
                name: "Faculdade de Ciências de Saúde",
                location: "Tete",
                campus: "Tete",
                courses: [
                    ["Farmácia", "L35+PL50", "Biologia-I@50+Química-I@50"],
                    ["Medicina", "L30", "Biologia-I@50+Química-I@50"],
                    ["Medicina Dentária", "L35", "Biologia-I@50+Química-I@50"],
                    ["Nutrição", "L35+PL50", "Biologia-I@50+Química-I@50"],
                    ["Administração e Gestão Hospitalar", "PL50", "Matemática-II@50+Português-II@50"]
                ]
            },
            {
                name: "Faculdade de Ciências Agrárias",
                location: "Vila de Ulónguè, Angónia (Tete)",
                campus: "Ulónguè",
                courses: [
                    ["Engenharia Agro-Pecuária", "L65+PL65", "Matemática-III@50+Química-II@50"],
                    ["Engenharia Alimentar", "L65", "Matemática-III@50+Química-II@50"]
                ]
            },
            {
                name: "Faculdade de Engenharia Agronómica e Florestal",
                location: "Mocuba",
                campus: "Mocuba",
                courses: [
                    ["Economia Agrária", "L50+PL50", "Matemática-III@50+Geografia-II@50"],
                    ["Engenharia Agronómica", "L50", "Matemática-III@50+Química-II@50"],
                    ["Engenharia Florestal", "L50", "Matemática-III@50+Química-II@50"],
                    ["Engenharia Zootécnica", "L50", "Biologia-I@50+Química-I@50"]
                ]
            },
            {
                name: "Faculdade de Engenharia Ambiental e dos Recursos Naturais",
                location: "Chimoio",
                campus: "Chimoio",
                courses: [
                    ["Engenharia Agrícola Ambiental", "L35+PL60", "Matemática-I@50+Física-I@50"],
                    ["Engenharia Ambiental e dos Recursos Naturais", "L45", "Matemática-I@50+Física-I@50"],
                    ["Engenharia de Construções Rurais e Ordenamento do Território", "L45", "Matemática-I@50+Física-I@50"],
                    ["Engenharia Civil", "PL60", "Matemática-I@50+Física-I@50"]
                ]
            }
        ]
    },

    // =============================================
    // UNIVERSIDADE LICUNGO
    // =============================================

    {
        name: "Universidade Licungo",
        short_name: "UniLicungo",
        slug: "universidade-licungo",
        website: "https://www.unilicungo.ac.mz",
        description:
            "Universidade pública com sede em Quelimane (Zambézia) e delegação na Beira (Sofala). " +
            "Cursos do edital de exames de admissão 2027, incluindo ensino à distância.",

        faculties: [

            {
                name: "Faculdade de Engenharia e Planeamento Físico",
                location: "Quelimane",
                campus: "Quelimane",
                courses: [
                    ["Gestão Ambiental e Desenvolvimento Comunitário", "PL120", "Geografia+Português-II"],
                    ["Planeamento e Ordenamento Territorial", "L40", "Geografia+Português-II"],
                    ["Informática", "L40", "Física+Matemática"],
                    ["Estatística e Gestão de Informação", "L40", "Matemática+Português-I"]
                ]
            },
            {
                name: "Faculdade de Ciências Sociais",
                location: "Quelimane",
                campus: "Quelimane",
                courses: [
                    ["Direito", "PL60", "Português-II+História"],
                    ["Filosofia Social e Política", "L40", "Fundamentos de Filosofia+Português-II"],
                    ["Psicologia Social e das Organizações", "PL60", "Português-II+Biologia"]
                ]
            },
            {
                name: "Faculdade de Educação",
                location: "Quelimane",
                campus: "Quelimane",
                courses: [
                    ["Ensino de Matemática", "L40", "Matemática+Física"],
                    ["Educação de Infância", "L40", "Biologia+Português-I"],
                    ["Psicologia Educacional", "PL60", "Biologia+Português-I"],
                    ["Ensino de Ciências Sociais", "L40", "História+Geografia"],
                    ["Ensino de Geografia", "PL60", "Geografia+História"],
                    ["Ensino de Química", "L40", "Química+Biologia"],
                    ["Ensino de Biologia", "L40", "Biologia+Química"],
                    ["Actividade Física e Saúde", "L40", "Biologia+Aptidão Física"],
                    ["Ensino de Ciências Naturais", "L40", "Biologia+Português-I"]
                ]
            },
            {
                name: "Faculdade de Economia e Gestão",
                location: "Quelimane",
                campus: "Quelimane",
                courses: [
                    ["Administração Pública e Autárquica", "L40", "Matemática+Português-I"],
                    ["Gestão dos Recursos Humanos", "PL60", "Matemática+Português-I"],
                    ["Gestão de Empresas", "L40", "Matemática+Português-I"],
                    ["Contabilidade", "PL60", "Matemática+Português-I"],
                    ["Economia e Finanças", "PL60", "Matemática+Português-I"]
                ]
            },
            {
                name: "Faculdade de Ciências Agrárias",
                location: "Quelimane",
                campus: "Quelimane",
                courses: [
                    ["Pecuária e Extensão Rural", "L40", "Química+Biologia"],
                    ["Agro-processamento", "L40", "Química+Biologia"],
                    ["Engenharia Agronómica", "L40+PL60", "Química+Matemática"]
                ]
            },
            {
                name: "Faculdade de Medicina",
                location: "Quelimane",
                campus: "Quelimane",
                courses: [
                    ["Medicina Geral", "L40", "Química+Biologia"]
                ]
            },

            {
                name: "Faculdade de Ciências e Tecnologia",
                location: "Beira",
                campus: "Sofala",
                courses: [
                    ["Geologia", "L40", "Química+Física"],
                    ["Engenharia de Construção Civil", "PL60", "Matemática+Física"],
                    ["Informática", "PL60", "Matemática+Física"],
                    ["Estatística e Gestão de Informação", "PL60", "Matemática+Português-I"],
                    ["Gestão Ambiental e Desenvolvimento Comunitário", "L40+PL60", "Geografia+Português-II"],
                    ["Ciências Energéticas", "L40", "Matemática+Física"],
                    ["Química Ambiental", "L40", "Química+Matemática"],
                    ["Ciências Biológicas", "L40", "Química+Biologia"],
                    ["Matemática Aplicada", "L40", "Matemática+Física"]
                ]
            },
            {
                name: "Faculdade de Letras e Humanidades",
                location: "Beira",
                campus: "Sofala",
                courses: [
                    ["História", "L40+PL60", "História+Português-II"],
                    ["Jornalismo", "L40", "História+Português-II"],
                    ["Relações Internacionais e Assistência Humanitária", "L40+PL60", "História+Português-II"],
                    ["Ciências Políticas e Governação", "L40", "História+Português-II"],
                    ["Sociologia", "L40", "História+Português-II"]
                ]
            },
            {
                name: "Faculdade de Psicologia e Ciências da Educação",
                location: "Beira",
                campus: "Sofala",
                courses: [
                    ["Administração e Gestão Educacional", "PL60", "Português-I+Matemática"],
                    ["Ciências de Educação", "L40", "Português-I+História"],
                    ["Ensino Básico", "L40", "Português-I+Biologia"],
                    ["Psicologia Educacional", "L40", "Português-I+Biologia"],
                    ["Psicologia Social e das Organizações", "PL60", "Biologia+Português-I"],
                    ["Educação Visual", "L40", "Aptidão em Desenho+Matemática"],
                    ["Educação Física e Desportos", "L40+PL60", "Biologia+Aptidão Física"],
                    ["Ensino de Português", "L40", "Português-II+História"],
                    ["Ensino de Química", "PL60", "Química+Biologia"],
                    ["Pedagogia", "L40", "Português-I+História"],
                    ["Ensino de Francês", "L40", "Português-II+Francês"],
                    ["Ensino de Geografia", "PL60", "Geografia+História"],
                    ["Ensino de Biologia", "L40", "Biologia+Química"],
                    ["Ensino de Filosofia", "L40", "Português-II+Fundamentos de Filosofia"]
                ]
            },
            {
                name: "Faculdade de Ciências Empresariais e Jurídicas",
                location: "Beira",
                campus: "Sofala",
                courses: [
                    ["Gestão de Empresas", "L40+PL60", "Matemática+Português-I"],
                    ["Gestão dos Recursos Humanos", "L40+PL60", "Matemática+Português-I"],
                    ["Contabilidade e Finanças", "L40+PL60", "Matemática+Português-I"],
                    ["Direito", "PL60", "Português-II+História"]
                ]
            },
            {
                name: "Ensino à Distância (EaD)",
                location: "Quelimane / Beira",
                campus: "EaD",
                courses: [
                    ["Administração e Gestão Educacional", "EaD140", "CD"],
                    ["Ensino Básico", "EaD140", "CD"],
                    ["Ensino de Biologia", "EaD140", "CD"],
                    ["Ensino de Inglês", "EaD140", "CD"],
                    ["Ensino de Português", "EaD140", "CD"]
                ]
            }
        ]
    }
];


// ---------------------------------------------
// IMPORTAÇÃO
// ---------------------------------------------

const subjectCache = new Map();

const getSubject = async (name) => {

    if (subjectCache.has(name)) {
        return subjectCache.get(name);
    }

    const [subject] = await Subject.findOrCreate({
        where: { name },
        defaults: {
            name,
            slug: toSlug(name),
            status: true
        }
    });

    subjectCache.set(name, subject);

    return subject;
};


const run = async () => {

    const summary = {
        universities: 0,
        faculties: 0,
        courses: 0,
        links: 0,
        subjects: 0
    };

    for (const data of EDITALS) {

        const [university] = await University.findOrCreate({
            where: { slug: data.slug },
            defaults: {
                name: data.name,
                short_name: data.short_name,
                slug: data.slug,
                description: data.description,
                website: data.website,
                status: true
            }
        });

        await university.update({
            name: data.name,
            short_name: data.short_name,
            description: data.description,
            website: data.website
        });

        summary.universities += 1;

        for (const facultyData of data.faculties) {

            const facultySlug = toSlug(
                `${data.slug} ${facultyData.location} ${facultyData.name}`
            );

            const [faculty] = await Faculty.findOrCreate({
                where: { slug: facultySlug },
                defaults: {
                    university_id: university.id,
                    name: facultyData.name,
                    slug: facultySlug,
                    location: facultyData.location,
                    status: true
                }
            });

            await faculty.update({
                university_id: university.id,
                name: facultyData.name,
                location: facultyData.location
            });

            summary.faculties += 1;

            for (const [courseName, regimesRaw, examsRaw] of facultyData.courses) {

                const regimes = parseRegimes(regimesRaw);
                const exams = parseExams(examsRaw);

                // O mesmo curso pode existir em campi diferentes da
                // mesma universidade (ex.: Engenharia Civil na Beira e
                // no Chimoio). O slug base inclui o campus; se ainda
                // colidir, acrescenta-se a faculdade.
                const baseSlug = toSlug(
                    `${courseName} ${facultyData.campus}`
                );

                const extendedSlug = toSlug(
                    `${courseName} ${facultyData.campus} ${facultyData.name}`
                );

                const isSameCourse = (row) =>
                    row &&
                    row.name === courseName &&
                    row.faculty_id === faculty.id;

                const baseRow = await Course.findOne({
                    where: {
                        university_id: university.id,
                        slug: baseSlug
                    }
                });

                let course = null;
                let slugToUse = baseSlug;

                if (isSameCourse(baseRow)) {
                    course = baseRow;
                } else if (baseRow) {
                    // Slug base ocupado por outro curso: usa o slug
                    // com a faculdade e reutiliza-o se já existir.
                    slugToUse = extendedSlug;

                    course = await Course.findOne({
                        where: {
                            university_id: university.id,
                            slug: extendedSlug
                        }
                    });
                }

                if (!course) {
                    course = await Course.create({
                        university_id: university.id,
                        faculty_id: faculty.id,
                        name: courseName,
                        slug: slugToUse,
                        description: describeCourse(regimes, examsRaw),
                        status: true
                    });
                }

                await course.update({
                    faculty_id: faculty.id,
                    name: courseName,
                    description: describeCourse(regimes, examsRaw)
                });

                summary.courses += 1;

                for (const exam of exams) {

                    const subject = await getSubject(exam.name);

                    const [link, created] = await CourseSubject.findOrCreate({
                        where: {
                            course_id: course.id,
                            subject_id: subject.id
                        },
                        defaults: {
                            course_id: course.id,
                            subject_id: subject.id,
                            required: true,
                            weight: exam.weight
                        }
                    });

                    if (!created && Number(link.weight) !== exam.weight) {
                        await link.update({ weight: exam.weight });
                    }

                    summary.links += 1;
                }
            }
        }
    }

    const [subjectCount] = await sequelize.query(
        "SELECT COUNT(*) AS total FROM subjects"
    );

    summary.subjects = subjectCount[0].total;

    console.log("\nImportação concluída:");
    console.table(summary);
};


run()
    .then(() => process.exit(0))
    .catch((error) => {
        console.error("Erro na importação:", error);
        process.exit(1);
    });
