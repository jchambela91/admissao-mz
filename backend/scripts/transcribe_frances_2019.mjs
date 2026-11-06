// =====================================================
// FRANCÊS UEM 2019 — TRANSCRIÇÃO COMPLETA (exame #317)
//
// O PDF é uma digitalização: o OCR lê o texto corrido,
// mas os números de algumas questões perdem-se (a Q25 sai
// "D 5 De plus", a Q41 sai "4.1") e o leitor automático
// não os reconstrói. As 60 questões foram transcritas aqui
// a partir das páginas do enunciado (imagem), com as
// respostas da correcção AdmissaoMZ:
//   .scratch/uem2-keys.json → Francês 2019
//
// A correcção não tem resposta para a Q4 nem para a Q26,
// por isso ficam de fora: publicam-se 58 questões.
//
// Uso:
//   node scripts/transcribe_frances_2019.mjs            (dry-run)
//   node scripts/transcribe_frances_2019.mjs --apply
// =====================================================

import "dotenv/config";
import fs from "fs";

import {
    sequelize,
    Exam,
    ExamQuestion,
    Question,
    QuestionOption,
    Subject,
    Topic
} from "../src/models/index.js";

import ExamService from "../src/services/examService.js";

const APPLY = process.argv.includes("--apply");
const EXAM_ID = 317;
const KEYFILE = ".scratch/uem2-keys.json";

const TEXTE_PUNCTUATION =
    "Puigdemont « suspend-il » sa déclaration d'indépendance (a)\n" +
    "Le discours tant attendu de Charles Puigdemont sème la confusion (b) " +
    "Le président de l'autorité catalane paraphe une déclaration d'indépendance (c) " +
    "(d) Nous constituons la République catalane comme État indépendant et souverain (e) " +
    "de droit (f) démocratique et social. (g) " +
    "Mais il la suspend immédiatement, invoquant la possibilité d'un ultime dialogue avec Madrid (i)";

const QUESTIONS = [
    {
        n: 1,
        statement: "Quel titre attribuez-vous au texte ?",
        options: [
            ["A", "Les aires de la montagne"],
            ["B", "Les effets des changements climatiques"],
            ["C", "Le climat de la lune"],
            ["D", "Le changement de la photopériode"],
            ["E", "Le réchauffement des espèces tropicales"]
        ]
    },
    {
        n: 2,
        statement: "Ce texte est ...",
        options: [
            ["A", "argumentatif."],
            ["B", "injonctif."],
            ["C", "explicatif."],
            ["D", "narratif."],
            ["E", "poétique."]
        ]
    },
    {
        n: 3,
        statement: "Comment désigne-t-on l'ensemble des conditions environnementales nécessaires à la vie et au développement des espèces ?",
        options: [
            ["A", "Le réchauffement climatique."],
            ["B", "Le climat."],
            ["C", "Le changement climatique."],
            ["D", "L'habitat naturel."],
            ["E", "L'environnement."]
        ]
    },
    {
        n: 4,
        statement:
            "1. Le réchauffement climatique cause la disparition, apparition et déplacement de la zone géographique de certains habitats.\n" +
            "2. Le réchauffement climatique cause la formation de nouveaux habitats naturels.\n" +
            "3. Le réchauffement climatique protège la zone géographique de certains habitats.",
        options: [
            ["A", "La phrase 2 n'est pas correcte."],
            ["B", "Les phrases 1 et 3 sont correctes."],
            ["C", "Les phrases 1 et 3 ne sont pas correctes."],
            ["D", "Les phrases 1, 2 et 3 ne sont pas correctes."],
            ["E", "Seule la phrase 1 est correcte."]
        ]
    },
    {
        n: 5,
        statement: "La zone géographique qui accueille les habitats nécessaires à une espèce est aussi nommée...",
        options: [
            ["A", "l'habitat naturel."],
            ["B", "le réchauffement climatique."],
            ["C", "l'aire de répartition."],
            ["D", "le changement climatique."],
            ["E", "la transformation du milieu."]
        ]
    },
    {
        n: 6,
        statement: "La migration des aires de répartition entraîne...",
        options: [
            ["A", "un changement du climat d'une région."],
            ["B", "un changement du type de culture d'une région et permet à des espèces tropicales de coloniser des nouveaux territoires."],
            ["C", "une conservation du type de culture d'une région et permet à des espèces tropicales de coloniser des nouveaux territoires."],
            ["D", "une modification du type de culture d'une région et permet à des espèces tropicales de rester dans les mêmes territoires."],
            ["E", "une modification du type de culture d'une région et ne permet pas à des espèces tropicales de coloniser des nouveaux territoires."]
        ]
    },
    {
        n: 7,
        statement: "Comment les plantes peuvent-elles survivre à l'extinction ? Les plantes peuvent survivre grâce...",
        options: [
            ["A", "à leur faible mobilité."],
            ["B", "aux habitats au microclimat subsistants et au déplacement assisté par l'homme."],
            ["C", "aux habitats au microclimat détruits et au déplacement assisté par l'homme."],
            ["D", "à leur faible capacité de dissémination."],
            ["E", "à leur forte mobilité."]
        ]
    },
    {
        n: 8,
        statement: "La phrase « Un plus grand nombre d'organismes (en termes d'effectifs comme d'espèces) peuvent passer la mauvaise saison » signifie que...",
        options: [
            ["A", "les organismes peuvent disparaître."],
            ["B", "les organismes peuvent exister dans une saison qui n'est pas la leur."],
            ["C", "les organismes ne peuvent pas exister."],
            ["D", "les organismes peuvent migrer."],
            ["E", "les organismes ne peuvent exister que dans leur saison normale."]
        ]
    },
    {
        n: 9,
        statement: "Qu'est-ce qui détermine le retour des oiseaux au printemps ? C'est...",
        options: [
            ["A", "la photopériode."],
            ["B", "le manque de nourriture."],
            ["C", "le réchauffement climatique."],
            ["D", "la migration."],
            ["E", "l'élévation de la température."]
        ]
    },
    {
        n: 10,
        statement: "La modification du milieu est une conséquence .....",
        options: [
            ["A", "la migration des espèces."],
            ["B", "du déplacement des aires de répartition."],
            ["C", "du changement climatique et du réchauffement…."],
            ["D", "la mauvaise saison."],
            ["E", "de la chute des températures."]
        ]
    },
    {
        n: 11,
        statement: "Au restaurant, à la fin du repas : Monsieur, s'il vous plaît ! ….",
        options: [
            ["A", "l'addition !"],
            ["B", "la facture !"],
            ["C", "la note !"],
            ["D", "la somme !"],
            ["E", "le compte !"]
        ]
    },
    {
        n: 12,
        statement: "Le matin, je prends un ... de gâteau.",
        options: [
            ["A", "bouteille"],
            ["B", "cuillère"],
            ["C", "morceau"],
            ["D", "tasse"],
            ["E", "verre"]
        ]
    },
    {
        n: 13,
        statement: "Le gâteau est vraiment délicieux, j'aimerais bien en connaître …….",
        options: [
            ["A", "formule"],
            ["B", "manière"],
            ["C", "matière"],
            ["D", "mode"],
            ["E", "recette"]
        ]
    },
    {
        n: 14,
        statement: "Le bateau est un moyen de transport ………",
        options: [
            ["A", "aérien"],
            ["B", "ferroviaire"],
            ["C", "maritime"],
            ["D", "routier"],
            ["E", "souterrain"]
        ]
    },
    {
        n: 15,
        statement: "Les embouteillages à Maputo constituent un ………. majeur de la capitale mozambicaine.",
        options: [
            ["A", "aspect"],
            ["B", "danger"],
            ["C", "événement"],
            ["D", "plaie"],
            ["E", "problème"]
        ]
    },
    {
        n: 16,
        statement: "Actuellement, la voiture est une nécessité. Alors, recevoir comme cadeaux une voiture c'est quelque chose ….. !",
        options: [
            ["A", "de bien"],
            ["B", "d'amusant"],
            ["C", "d'extraordinaire"],
            ["D", "de gentil"],
            ["E", "de normal"]
        ]
    },
    {
        n: 17,
        statement: "Chassez l'intrus.",
        options: [
            ["A", "Élève"],
            ["B", "Étudiant"],
            ["C", "Étudier"],
            ["D", "Studieux"],
            ["E", "Studio"]
        ]
    },
    {
        n: 18,
        statement: "Chassez l'intrus.",
        options: [
            ["A", "Fleuve"],
            ["B", "Lac"],
            ["C", "Mer"],
            ["D", "Rivière"],
            ["E", "Sable"]
        ]
    },
    {
        n: 19,
        statement: "Chassez l'intrus.",
        options: [
            ["A", "Beurre"],
            ["B", "Haricots"],
            ["C", "Poisson"],
            ["D", "Riz"],
            ["E", "Viande"]
        ]
    },
    {
        n: 20,
        statement: "Chassez l'intrus.",
        options: [
            ["A", "Bois"],
            ["B", "Diamants"],
            ["C", "Gaz"],
            ["D", "Navire"],
            ["E", "Pétrole"]
        ]
    },
    {
        n: 21,
        statement: "Chassez l'intrus.",
        options: [
            ["A", "Blanc"],
            ["B", "Bleu"],
            ["C", "Jaune"],
            ["D", "Jeune"],
            ["E", "Rouge"]
        ]
    },
    {
        n: 22,
        statement: "Chassez l'intrus.",
        options: [
            ["A", "Foulard"],
            ["B", "Manteau"],
            ["C", "Pagne"],
            ["D", "Rideau"],
            ["E", "Veste"]
        ]
    },
    {
        n: 23,
        statement: "Complétez la phrase. Tout le monde doit faire du sport ; les médecins disent que c'est ……….. moyen pour une bonne santé.",
        options: [
            ["A", "bien"],
            ["B", "bon"],
            ["C", "le meilleur"],
            ["D", "meilleur"],
            ["E", "mieux"]
        ]
    },
    {
        n: 24,
        statement: "En effet, pour notre santé physique et psychologique, il faut choisir un très ……… sport.",
        options: [
            ["A", "bien"],
            ["B", "mieux"],
            ["C", "meilleur"],
            ["D", "le meilleur"],
            ["E", "bon"]
        ]
    },
    {
        n: 25,
        statement: "De plus, les médecins expliquent encore que c'est beaucoup ……… de pratiquer le sport que de ne rien faire.",
        options: [
            ["A", "mieux"],
            ["B", "bien"],
            ["C", "le meilleur"],
            ["D", "meilleur"],
            ["E", "bon"]
        ]
    },
    {
        n: 26,
        statement: "Cependant, pour une ……. compréhension, nous devons consulter un spécialiste.",
        options: [
            ["A", "bien"],
            ["B", "bon"],
            ["C", "le meilleur"],
            ["D", "meilleur"],
            ["E", "mieux"]
        ]
    },
    {
        n: 27,
        statement: "Paul et Jacques ont trois chiens. Ce sont ……….. chiens.",
        options: [
            ["A", "les"],
            ["B", "leur"],
            ["C", "leurs"],
            ["D", "ses"],
            ["E", "vos"]
        ]
    },
    {
        n: 28,
        statement: "Qu'est-ce qu'il y a au menu aujourd'hui ? – En entrée, vous avez ….. salade.",
        options: [
            ["A", "du"],
            ["B", "de l'"],
            ["C", "des"],
            ["D", "De la"],
            ["E", "la"]
        ]
    },
    {
        n: 29,
        statement: "Comme plat principal, nous n'avons que ……. poulet avec ….. frites.",
        options: [
            ["A", "de la / les"],
            ["B", "du / des"],
            ["C", "de l' / des"],
            ["D", "le / les"],
            ["E", "des / des"]
        ]
    },
    {
        n: 30,
        statement: "Moi, j'aime ….. pâtes avec … légumes.",
        options: [
            ["A", "des / les"],
            ["B", "des / des"],
            ["C", "les / les"],
            ["D", "les / des"],
            ["E", "de les / des"]
        ]
    },
    {
        n: 31,
        statement: "…….. Il pleut beaucoup aujourd'hui, je ne pourrai pas aller à la plage.",
        options: [
            ["A", "lorsque"],
            ["B", "bien que"],
            ["C", "pourvu que"],
            ["D", "puisque"],
            ["E", "que"]
        ]
    },
    {
        n: 32,
        statement: "J'ai acheté la maison ………… José Craveirinha a vécu.",
        options: [
            ["A", "à laquelle"],
            ["B", "auquel"],
            ["C", "où"],
            ["D", "dont"],
            ["E", "duquel"]
        ]
    },
    {
        n: 33,
        statement: "Choisissez une de ces robes : ……. préférez-vous ?",
        options: [
            ["A", "laquelle"],
            ["B", "lequel"],
            ["C", "lesquels"],
            ["D", "lesquelles"],
            ["E", "auxquelles"]
        ]
    },
    {
        n: 34,
        statement: "C'est à madame Santos ……… vous devez adresser votre réclamation.",
        options: [
            ["A", "dont"],
            ["B", "laquelle"],
            ["C", "que"],
            ["D", "qui"],
            ["E", "où"]
        ]
    },
    {
        n: 35,
        statement: "Il aimerait comprendre …… s'est passé.",
        options: [
            ["A", "celui que"],
            ["B", "ce que"],
            ["C", "ce qui"],
            ["D", "qu'est-ce que"],
            ["E", "qu'est-ce qui"]
        ]
    },
    {
        n: 36,
        statement:
            "— Je peux t'emprunter un peu d'argent ? Je vais au supermarché.\n" +
            "— Mon portefeuille est sur mon bureau. Prends …………… tu as besoin.",
        options: [
            ["A", "ce dont"],
            ["B", "celle que"],
            ["C", "celui qui"],
            ["D", "ce que"],
            ["E", "ce qui"]
        ]
    },
    {
        n: 37,
        statement: "Le voisin de Marie fait toujours des dettes. Maintenant, on …………. accuse d'avoir volé de l'argent.",
        options: [
            ["A", "l'"],
            ["B", "la"],
            ["C", "le"],
            ["D", "les"],
            ["E", "lui"]
        ]
    },
    {
        n: 38,
        statement: "L'année dernière, mes parents sont allés en Afrique du Sud. Ils nous ………….. ont acheté beaucoup de cadeaux.",
        options: [
            ["A", "En"],
            ["B", "l'"],
            ["C", "la"],
            ["D", "le"],
            ["E", "y"]
        ]
    },
    {
        n: 39,
        statement: "Quand je leur ai demandé de m'acheter un portable, ils ………. dit qu'ils n'avaient pas d'argent.",
        options: [
            ["A", "ont me"],
            ["B", "me ont"],
            ["C", "m'ont"],
            ["D", "ont m'"],
            ["E", "lui ont"]
        ]
    },
    {
        n: 40,
        statement: "L'enfant s'est enfermé dans la toilette. ………. la porte !",
        options: [
            ["A", "l'ouvrez"],
            ["B", "ouvrez-le"],
            ["C", "lui ouvrez"],
            ["D", "ouvrez-lui"],
            ["E", "ouvrez-la"]
        ]
    },
    {
        n: 41,
        statement: "Les parents ……… ouvrir la porte.",
        options: [
            ["A", "n'ont su pas"],
            ["B", "ne ont pas su"],
            ["C", "n'ont pas su"],
            ["D", "ne ont su pas"],
            ["E", "ont ne su pas"]
        ]
    },
    {
        n: 42,
        statement: "Il faut que vous … les pompiers vite.",
        options: [
            ["A", "appelez"],
            ["B", "appelé"],
            ["C", "appellerez"],
            ["D", "appelleriez"],
            ["E", "appeliez"]
        ]
    },
    {
        n: 43,
        statement: "Heureusement, les pompiers …… venus sans tarder et ils …… ouvert la porte et l'enfant …… sorti de la toilette.",
        options: [
            ["A", "ont / ont / est"],
            ["B", "sont / ont / a"],
            ["C", "sont / sont / est"],
            ["D", "sont / ont / est"],
            ["E", "sont / ont / es"]
        ]
    },
    {
        n: 44,
        statement: "Les parents n'ont pas ……. remercier les pompiers. Ceux-ci ont …… en garde la famille et ils sont …….",
        options: [
            ["A", "pouvu / mis / parti"],
            ["B", "pu / mis / partis"],
            ["C", "pu / mettu / partis"],
            ["D", "pu / mis / parti"],
            ["E", "pu / mis / partés"]
        ]
    },
    {
        n: 45,
        statement: "Les parents promettent qu'ils …… les recommandations des pompiers.",
        options: [
            ["A", "suivrons"],
            ["B", "suivons"],
            ["C", "suivent"],
            ["D", "suivront"],
            ["E", "suivreont"]
        ]
    },
    {
        n: 46,
        statement: "Qu'est-ce que la phrase suivante exprime ? « Ras le bol de cette chaleur infernale ! »",
        options: [
            ["A", "L'accord"],
            ["B", "L'appréciation"],
            ["C", "L'obligation"],
            ["D", "L'irritation"],
            ["E", "L'intention"]
        ]
    },
    {
        n: 47,
        statement: "Qu'est-ce que la phrase suivante exprime ? « Il va pleuvoir, ne sortez pas sans votre imperméable ! »",
        options: [
            ["A", "La recommandation"],
            ["B", "La surprise"],
            ["C", "Le désir"],
            ["D", "Le remerciement"],
            ["E", "L'émotion"]
        ]
    },
    {
        n: 48,
        statement: "Qu'est-ce que la phrase suivante exprime ? « Qu'il vienne ou pas, à moi ça m'est égal ! »",
        options: [
            ["A", "Le conseil"],
            ["B", "La recommandation"],
            ["C", "L'indifférence"],
            ["D", "L'interdiction"],
            ["E", "L'ordre"]
        ]
    },
    {
        n: 49,
        statement: "Choisissez l'option correcte pour répondre à la question : « Tu veux un café ? »",
        options: [
            ["A", "Non, merci, je ne bois pas."],
            ["B", "Non, merci, je n'en bois pas."],
            ["C", "Non, merci, je n'y bois pas."],
            ["D", "Non, merci, je non bois pas."],
            ["E", "Non, merci, je ne la bois pas."]
        ]
    },
    {
        n: 50,
        statement: "Choisissez l'option correcte pour répondre à la question : « Quelqu'un est venu pendant mon absence ? »",
        options: [
            ["A", "Non, aucun n'est venu."],
            ["B", "Si, personne est venu."],
            ["C", "Non, personne n'est venu."],
            ["D", "Oui, personne est venu."],
            ["E", "Non, quelqu'un n'est venu."]
        ]
    },
    {
        n: 51,
        statement: "Identifiez la phrase qui est correcte.",
        options: [
            ["A", "Précisément, nous, nous avons bien choisi notre chef de classe."],
            ["B", "Précisément, nous nous avons bien choisi notre chef de classe."],
            ["C", "Précisément, nous, nous, avons bien choisi notre chef de classe."],
            ["D", "Précisément nous nous avons bien choisi notre chef de classe."],
            ["E", "Précisément, nous, nous avons bien choisi, notre chef de classe."]
        ]
    },
    {
        n: 52,
        statement: "Choisissez la reformulation qui a le sens le plus proche de la phrase originale : « Nous travaillerons vite afin que ce soit fini. »",
        options: [
            ["A", "Nous travaillerons vite après que ce soit fini."],
            ["B", "Nous travaillerons vite dès que ce sera fini."],
            ["C", "Nous travaillerons vite pour que ce soit fini."],
            ["D", "Nous travaillerons vite avant que ce soit fini."],
            ["E", "Nous travaillerons vite en attendant que ce soit fini."]
        ]
    },
    {
        n: 53,
        statement: "Choisissez la reformulation qui a le sens le plus proche de la phrase originale : « Il conduit en parlant au portable. »",
        options: [
            ["A", "Il conduit d'abord et après il parle au portable."],
            ["B", "Il conduit au même temps qu'il parle au portable."],
            ["C", "Il écoute de la musique mais il ne travaille pas."],
            ["D", "Il écoute de la musique d'abord et après il travaille."],
            ["E", "Il travaille mais il n'écoute pas de la musique."]
        ]
    },
    {
        n: 54,
        statement: "Choisissez la reformulation qui a le sens le plus proche de la phrase originale : « Nous aurions pu réussir l'examen si nous avions travaillé davantage. »",
        options: [
            ["A", "Nous aurions dû travailler plus pour réussir l'examen."],
            ["B", "Nous aurions pu réussir l'examen en travaillant moins."],
            ["C", "Nous aurions travaillé pour réussir l'examen."],
            ["D", "Nous n'aurions pas réussi l'examen, même en travaillant plus."],
            ["E", "Nous n'aurions pas réussi l'examen sans travailler."]
        ]
    },
    {
        n: 55,
        statement: "Choisissez la reformulation qui a le sens le plus proche de la phrase originale : « La voiture dont il rêve est trop chère pour lui. »",
        options: [
            ["A", "Il a acheté une voiture qui est trop chère pour lui."],
            ["B", "Il n'a pas les moyens de s'offrir la voiture qu'il aime."],
            ["C", "Il a une voiture qui est trop chère pour lui."],
            ["D", "Il va acheter la voiture de ses rêves."],
            ["E", "Il rêve d'une voiture qui est trop chère pour lui."]
        ]
    },
    {
        n: 56,
        statement: "Indiquez la reformulation correcte au discours indirect : « Revenez me voir dans deux semaines. »",
        options: [
            ["A", "Il lui a demandé qui reviendrait le voir dans deux semaines."],
            ["B", "Il lui a demandé s'il reviendrait le voir deux semaines plus tard."],
            ["C", "Il lui a demandé s'il revenait le voir deux semaines auparavant."],
            ["D", "Il lui a dit de revenir le voir deux semaines plus tard."],
            ["E", "Il lui a dit qu'il reviendrait le voir deux semaines plus tard."]
        ]
    },
    {
        n: 57,
        statement: "Indiquez la reformulation correcte au discours indirect : « Alors, madame, fermez la porte s'il vous plaît ! »",
        options: [
            ["A", "Il lui a demandé qu'elle fermait la porte."],
            ["B", "Il lui a demandé fermez la porte."],
            ["C", "Il lui a demandé qu'elle ferme la porte."],
            ["D", "Il lui a demandé de fermer la porte."],
            ["E", "Il lui a dit de fermer la porte."]
        ]
    },
    {
        n: 58,
        statement: `Choisissez l'option qui propose la bonne ponctuation au texte suivant :\n${TEXTE_PUNCTUATION}`,
        options: [
            ["A", "a (.) b (.) c (:) d (-) e (,) f (,) g (-) i (.)"],
            ["B", "a (?) b (.) c (:) d («) e (,) f (,) g (») i (.)"],
            ["C", "a (?) b (.) c (:) d («) e (,) f (,) g (») i (.)"],
            ["D", "a (:) b (.) c (:) d («) e (,) f (,) g (») i (.)"],
            ["E", "a (?) b (.) c (!) d («) e (,) f (,) g (») i (.)"]
        ]
    },
    {
        n: 59,
        statement:
            "Mettez en ordre les textes suivants :\n" +
            "a. Je me tiens à votre entière disposition pour vous exposer mes motivations lors d'un entretien.\n" +
            "b. Titulaire d'un diplôme de master en enseignement de l'espagnol langue étrangère, j'ai travaillé dans une école maternelle pendant 4 ans. Cette expérience a confirmé ma motivation à enseigner les langues.\n" +
            "c. Madame, Monsieur,\n" +
            "d. De plus, je maîtrise aussi le français et l'anglais. Je pense avoir les qualités demandées : langues, enthousiasme, sens de contact, facilité d'adaptation.\n" +
            "e. Suite à votre annonce, je vous adresse ma candidature pour le poste de professeur d'espagnol.\n" +
            "f. Veuillez agréer, Madame, Monsieur, l'expression de mes considérations les plus distinguées.",
        options: [
            ["A", "f d c e b a"],
            ["B", "c e b d a f"],
            ["C", "c b e a d f"],
            ["D", "f e a b d c"],
            ["E", "c e d f a b"]
        ]
    },
    {
        n: 60,
        statement:
            "Mettez en ordre les phrases suivantes :\n" +
            "a. Ils se couchent tard.\n" +
            "b. Ils ne se lèvent qu'à 6h30 du matin.\n" +
            "c. Ils s'habillent.\n" +
            "d. Ils prennent leur douche.\n" +
            "e. Ils partent à l'école.\n" +
            "f. Mes fils rentrent chez nous à 21 heures.\n" +
            "g. Ils prennent leur petit déjeuner.",
        options: [
            ["A", "c d g a e b f"],
            ["B", "a b c d e f g"],
            ["C", "g f e d c b a"],
            ["D", "e b c f d a g"],
            ["E", "f a b d g e"]
        ]
    }
];

// ---------------------------------------------
const { keys } = JSON.parse(fs.readFileSync(KEYFILE, "utf8"));
const key = keys.find(
    (item) => item.subject === "Francês" && item.year === 2019
);

const answers = new Map(
    Object.entries(key.answers).map(([number, value]) => [Number(number), value])
);

const exam = await Exam.findByPk(EXAM_ID, { raw: true });
if (!exam) throw new Error(`exame #${EXAM_ID} não encontrado`);

const subject = await Subject.findByPk(Number(exam.subject_id), { raw: true });
console.log(`#${exam.id} ${exam.title} (${subject?.name} ${exam.year})\n`);

// Validação: cada transcrição tem de bater com a correcção.
const plan = [];
const skipped = [];
const problems = [];

for (const question of QUESTIONS) {
    const answer = answers.get(question.n);

    if (!answer?.letters) {
        skipped.push({
            n: question.n,
            reason: answer?.note || "correcção sem resposta"
        });
        continue;
    }

    const letters = question.options.map(([letter]) => letter);

    if (question.options.length !== 5 || new Set(letters).size !== 5) {
        problems.push(`Q${question.n}: ${question.options.length} alternativas`);
        continue;
    }

    if (!letters.includes(answer.letters)) {
        problems.push(`Q${question.n}: resposta ${answer.letters} não existe nas alternativas`);
        continue;
    }

    if (!question.statement || question.statement.length < 5) {
        problems.push(`Q${question.n}: enunciado vazio`);
        continue;
    }

    plan.push({ ...question, key: answer.letters, note: answer.note });
}

for (const item of skipped) {
    console.log(`FORA Q${item.n} — ${item.reason}`);
}

for (const problem of problems) {
    console.log(`PROBLEMA ${problem}`);
}

console.log(`\ntranscritas: ${QUESTIONS.length} | a publicar: ${plan.length}`);

if (problems.length) {
    console.log("bloqueado: corrigir os problemas antes de aplicar");
    await sequelize.close();
    process.exit(1);
}

if (!APPLY) {
    console.log("MODO: dry-run (use --apply)");
    await sequelize.close();
    process.exit(0);
}

// ---------------------------------------------
// Substitui as questões do exame.
const previous = await ExamQuestion.findAll({ where: { exam_id: EXAM_ID }, raw: true });
const removable = [];

for (const link of previous) {
    const others = await ExamQuestion.count({ where: { question_id: link.question_id } });
    if (others > 1) continue;
    removable.push(link.question_id);
}

await ExamQuestion.destroy({ where: { exam_id: EXAM_ID } });

if (removable.length) {
    await QuestionOption.destroy({ where: { question_id: removable } });
    await Question.destroy({ where: { id: removable } });
}

const [topic] = await Topic.findOrCreate({
    where: { subject_id: Number(exam.subject_id), name: exam.title },
    defaults: {
        subject_id: Number(exam.subject_id),
        name: exam.title,
        slug: exam.title
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "")
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/^-+|-+$/g, ""),
        status: true
    }
});

for (const item of plan) {
    const question = await Question.create({
        topic_id: topic.id,
        statement: item.statement,
        type: "multiple_choice",
        difficulty: "medium",
        explanation: null,
        marks: 1,
        status: true
    });

    for (const [letter, text] of item.options) {
        await QuestionOption.create({
            question_id: question.id,
            option_letter: letter,
            option_text: text,
            is_correct: letter === item.key ? 1 : 0
        });
    }

    await ExamQuestion.create({
        exam_id: EXAM_ID,
        question_id: question.id,
        question_number: item.n,
        marks: 1
    });
}

await Exam.update(
    {
        total_questions: plan.length,
        total_marks: plan.length,
        description:
            `Enunciado transcrito do PDF da UEM e respostas da correcção comentada AdmissaoMZ (${key.source}). ` +
            `Correcção independente, não é gabarito oficial da UEM. ` +
            `Ficaram de fora as questões ${skipped.map((item) => `Q${item.n}`).join(" e ")}, ` +
            `para as quais a correcção não assinala resposta.`
    },
    { where: { id: EXAM_ID } }
);

const published = await ExamService.publish(EXAM_ID);
console.log(
    `\npublicado: ${published.title} — ${published.total_questions} questões, ${published.total_marks} valores, estado ${published.status}`
);

await sequelize.close();
