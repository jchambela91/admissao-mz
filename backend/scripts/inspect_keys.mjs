import "dotenv/config";
import fs from "fs";
import path from "path";
import PdfExtractionService from "../src/services/pdfExtractionService.js";

const ROOT = "D:/Admissao MZ/Exames/Exames UPLOAD CANDIDO 23.10.2026";
const files = [];
const walk = (dir) => {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, entry.name);
    if (entry.isDirectory()) walk(p);
    else if (entry.name.toLowerCase().endsWith(".pdf")) files.push(p);
  }
};
walk(ROOT);

const isKeyName = (name) => {
  const n = name.toLowerCase();
  return n.includes("passei!") || n.includes("resolucao") || n.includes("resposta") || n.includes("correc") || n.includes("guia") || n.includes("brochura") ||
    (!n.includes("enunciado") && (n.includes("_normal") || /^[0-9a-f-]{36}\.pdf$/.test(n)) || n.startsWith("física_") || n.startsWith("geografia") || n.startsWith("história") || n.startsWith("francês") || n.startsWith("inglês"));
};

for (const f of files) {
  const rel = path.relative(ROOT, f).split(path.sep).join("/");
  if (rel.includes("_enunciado")) continue;
  const name = path.basename(f);
  if (!isKeyName(name)) continue;
  try {
    const { text, pages } = await PdfExtractionService.readPdf(f);
    const corr = [...text.matchAll(/Correta\s*:\s*([A-E])\b/gi)].length;
    const resp = [...text.matchAll(/resposta\s*:?\s*["“”]?\s*[\[(]?\s*([A-E])\b/gi)].length;
    const sol = [...text.matchAll(/sol\.?\s*:\s*\[?\s*([A-E])\b/gi)].length;
    console.log(`\n### ${rel} | pages=${pages} chars=${text.length} correta=${corr} resposta=${resp} sol=${sol}`);
    console.log(text.replace(/\s+/g, " ").slice(0, 350));
  } catch (e) {
    console.log(`\n### ${rel} | ERRO ${e.message}`);
  }
}
