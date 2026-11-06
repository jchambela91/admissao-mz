// =====================================================
// TEXTOS DE APOIO DAS QUESTÕES DE COMPREENSÃO DE TEXTO
//
// O aluno vê o texto no runner (ao lado das alternativas)
// e na revisão do resultado, sem ter de o procurar na
// digitalização do enunciado.
//
// Cada entrada liga um texto a um exame e ao intervalo de
// questões que remetem para ele. O texto vai para
// exam_questions.passage das questões desse intervalo.
//
// Uso:
//   node scripts/attach_exam_passages.mjs                 (dry-run, todos)
//   node scripts/attach_exam_passages.mjs --exam 317      (só um exame)
//   node scripts/attach_exam_passages.mjs --apply
// =====================================================

import "dotenv/config";

import {
    sequelize,
    Exam,
    ExamQuestion
} from "../src/models/index.js";

const APPLY = process.argv.includes("--apply");

const only = (() => {
    const index = process.argv.indexOf("--exam");
    if (index < 0) return null;
    return Number(process.argv[index + 1]);
})();

// ---------------------------------------------
// Francês UEM 2019 (#317) — questões 1 a 10
// Transcrito da página 1 do enunciado.
// ---------------------------------------------
const FRANCES_2019 = `Comme son nom l'indique, le changement climatique modifie les conditions climatiques du milieu : température, humidité, événements extrêmes, etc. Le réchauffement affecte aussi le niveau des mers. Toute altération de ces caractéristiques modifie les habitats naturels, c'est-à-dire l'ensemble des conditions environnementales nécessaires à la vie et au développement des espèces.

Le réchauffement climatique entraîne donc une transformation du milieu qui se traduit par la disparition et l'apparition de certains habitats et, plus globalement, par le déplacement de la zone géographique qui accueille les habitats nécessaires à une espèce. C'est ce que l'on appelle l'aire de répartition d'une espèce. De manière générale, puisque le climat se réchauffe, les aires de répartition migrent vers des latitudes et des altitudes plus élevées.

Les écosystèmes ont donc tendance à se déplacer vers le nord, avec des conséquences pour l'homme. D'une part cela modifie le type de culture possible dans une région et d'autre part, cela permet à des espèces tropicales, souvent vectrices de maladies, de coloniser de nouveaux territoires.

Face à ce phénomène, les espèces à faible mobilité sont désavantagées. C'est particulièrement les cas des végétaux ou encore des coraux, dont les capacités de dissémination peuvent être inférieures à l'ampleur du déplacement de l'aire de répartition. Dans ce cas, l'espèce concernée peut parfois survivre à l'extinction en trouvant refuge dans les quelques habitats au microclimat favorable qui subsistent. Dans le cas contraire, seule une migration assistée par l'homme peut sauver l'espèce.

Autre impact du changement climatique, l'élévation globale des températures. Avec des températures hivernales plus chaudes en moyenne, un plus grand nombre d'organismes (en termes d'effectifs comme d'espèces) peuvent passer la mauvaise saison. Par ailleurs, ces températures hâtent le développement des plantes et des insectes au printemps, ce qui est d'importance pour les espèces migratrices, comme de nombreux oiseaux.

En effet, certains oiseaux migrateurs profitent de la précocité du développement de leur source de nourriture (les insectes) en revenant plus tôt, tandis que d'autres reviennent trop tard pour exploiter les pics de pullulation d'insectes. Pour ces derniers, en effet, c'est la photopériode (longueur du jour), indépendante du réchauffement climatique, qui détermine le retour printanier, et non la température. Par conséquent, la répartition des espèces se trouve affectée et les effectifs de certaines peuvent chuter.

C'est donc la modification des milieux, suite aux changements du climat et au réchauffement, qui affecte les plantes et les animaux. Ainsi, les zones où les organismes peuvent vivre se déplacent, de même que les périodes clefs de leur développement. L'adaptabilité des espèces détermine ensuite leur capacité à surmonter ces changements et l'évolution de la structure des peuplements du milieu.

Adapté : www.futura-sciences.com`;

const PASSAGES = [
    {
        exam: 317,
        label: "Francês UEM 2019",
        from: 1,
        to: 10,
        body: FRANCES_2019
    }
];

const targets = PASSAGES.filter(
    (item) => only === null || item.exam === only
);

if (!targets.length) {
    console.log("nenhum texto de apoio para os exames indicados");
    await sequelize.close();
    process.exit(0);
}

for (const item of targets) {

    const exam = await Exam.findByPk(item.exam, { raw: true });

    if (!exam) {
        console.log(`#${item.exam} — exame não encontrado`);
        continue;
    }

    const links = await ExamQuestion.findAll({
        where: { exam_id: item.exam },
        order: [["question_number", "ASC"]],
        raw: true
    });

    const inRange = links.filter(
        (link) =>
            link.question_number >= item.from &&
            link.question_number <= item.to
    );

    const numbers = inRange.map((link) => link.question_number);

    console.log(
        `#${exam.id} ${item.label}: ${item.from}–${item.to} → ` +
        `${numbers.length} questão(ões) [${numbers.join(", ")}], ` +
        `texto com ${item.body.length} caracteres`
    );

    if (!inRange.length) {
        console.log("  nada a fazer");
        continue;
    }

    if (!APPLY) continue;

    await ExamQuestion.update(
        { passage: item.body },
        {
            where: {
                exam_id: item.exam,
                question_number: numbers
            }
        }
    );

    console.log("  texto de apoio gravado nas questões");
}

if (!APPLY) console.log("\nMODO: dry-run (use --apply)");

await sequelize.close();
