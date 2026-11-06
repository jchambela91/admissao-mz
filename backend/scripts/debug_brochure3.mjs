import "dotenv/config";
import PdfExtractionService from "../src/services/pdfExtractionService.js";
const { text } = await PdfExtractionService.readPdf("D:/Admissao MZ/Exames/Exames UPLOAD CANDIDO 23.10.2026/FISICA/2025 - 2013/BROCHURA-FISICA-RESOLUCAO-2.pdf");
const lines = text.split("\n");
const heads = [];
for (let i=0;i<lines.length;i++){
  const m = lines[i].match(/^Resolu[çc][ãa]odoExamedeAdmiss[ãa]ode(20\d{2})(?:[–-](I{1,3}))?$/);
  if (m) heads.push({ i, name: m[1] + (m[2] ? "-" + m[2] : "") });
}
const candidate = (line) => {
  const t = line.trim();
  if (/^\d{1,3}\.\s*$/.test(t)) return Number(t.slice(0,-1));
  const m = t.match(/^(\d{1,3})\s*\.\s*[A-ZÀ-Ú]/);
  if (m) return Number(m[1]);
  const m2 = t.match(/^(\d{1,3})[A-ZÀ-Ú]/);
  if (m2) return Number(m2[1]);
  return null;
};
for (let h=0; h<heads.length; h++) {
  const { i, name } = heads[h];
  const end = heads[h+1]?.i ?? lines.length;
  const answers = {}; let q = 0;
  for (const line of lines.slice(i+1, end)) {
    const c = candidate(line);
    if (c !== null && (q === 0 ? (c === 1 || c === 41) : c === q + 1)) q = c;
    for (const m of line.matchAll(/Sol\.?\s*:\s*\[?\s*([A-E])\b/gi)) if (q && !answers[q]) answers[q] = m[1].toUpperCase();
  }
  const keys = Object.keys(answers).map(Number).sort((a,b)=>a-b);
  const expected = 41 + (keys[keys.length-1] >= 41 ? 0 : 0);
  console.log(name, "answers:", keys.length, "range", keys[0], "-", keys[keys.length-1], "missing:", Array.from({length: Math.max(...keys)},((_,idx)=>idx+1)).filter(n=>!answers[n]).slice(0,50).join(","));
}
