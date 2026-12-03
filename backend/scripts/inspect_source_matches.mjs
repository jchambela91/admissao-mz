import "dotenv/config";
import fs from "fs";
import path from "path";
import { sequelize } from "../src/models/index.js";

const SOURCE = "D:/Projectos/ADMISSAO-MZ UPLOAD FINAL/exams";

const fold = (v) => String(v ?? "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
const keyish = (n) => /resoluc|resolv|correc|gabarito|resposta|answer[-_ ]?key|solucao/i.test(n);
const enunish = (n) => /enunciado|exame|prova/i.test(n);

const files = fs.readdirSync(SOURCE).filter((f) => f.toLowerCase().endsWith(".pdf"));

const [exams] = await sequelize.query(`
SELECT e.id, e.title, e.year, e.subject_id, e.university_id,
       u.short_name AS uni, s.name AS subject, e.catalog_only
FROM exams e
JOIN universities u ON u.id = e.university_id
JOIN subjects s ON s.id = e.subject_id
LEFT JOIN exam_questions q ON q.exam_id = e.id
WHERE e.status='published'
GROUP BY e.id
HAVING COUNT(q.id)=0
ORDER BY e.id`);

const norm = (v) => fold(v).replace(/[^a-z0-9]+/g, " ").trim();
const subjectTokens = (name) => {
  const base = norm(name).replace(/\b(i{1,3}|iv)\b/g, "").trim();
  return base.split(" ").filter((t) => t.length > 2);
};
const uniTokens = (u) => {
  const map = { uem: ["uem"], up: ["up", "pedagogica"], es: ["es", "ensino superior"], acipol: ["acipol"], iscisa: ["iscisa"], "academia militar": ["militar"] };
  return map[fold(u)] || [fold(u)];
};

const scored = [];

for (const exam of exams) {
  const subj = subjectTokens(exam.subject);
  const uni = uniTokens(exam.uni);
  const roman = (exam.subject.match(/\b(I{1,3}|IV)\b/) || [])[1] || null;

  const candidates = files.map((file) => {
    const n = norm(file);
    let score = 0;
    if (!n.includes(String(exam.year))) return null;
    if (!subj.every((t) => n.includes(t)) && !n.includes(norm(exam.subject))) return null;
    if (!uni.some((t) => n.includes(t))) return null;
    if (roman && new RegExp(`\\b${roman.toLowerCase()}\\b`).test(n)) score += 2;
    if (keyish(file)) score += 3;
    if (enunish(file)) score += 1;
    return { file, score, key: keyish(file) };
  }).filter(Boolean).sort((a, b) => b.score - a.score);

  const keys = candidates.filter((c) => c.key);
  const enuns = candidates.filter((c) => !c.key);

  scored.push({
    id: exam.id, title: exam.title, year: exam.year, subject: exam.subject, uni: exam.uni,
    keys: keys.slice(0, 4).map((c) => c.file),
    enuns: enuns.slice(0, 4).map((c) => c.file)
  });
}

fs.writeFileSync(".scratch/source-matches.json", JSON.stringify(scored, null, 1));

const withKey = scored.filter((s) => s.keys.length).length;
const withEnun = scored.filter((s) => s.enuns.length).length;
console.log(`exames vazios: ${scored.length} | com gabarito/resolvido provável: ${withKey} | com enunciado provável: ${withEnun}`);

for (const s of scored) {
  console.log(`${String(s.id).padStart(4)} ${s.uni.padEnd(16)} ${s.subject.padEnd(24)} ${s.year} key=${s.keys.length} enun=${s.enuns.length} | ${s.keys[0] || s.enuns[0] || "-"}`);
}
process.exit(0);
