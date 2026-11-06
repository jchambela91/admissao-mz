import "dotenv/config";
import PdfExtractionService from "../src/services/pdfExtractionService.js";
const { text } = await PdfExtractionService.readPdf("D:/Admissao MZ/Exames/Exames UPLOAD CANDIDO 23.10.2026/FISICA/2025 - 2013/BROCHURA-FISICA-RESOLUCAO-2.pdf");
const lines = text.split("\n");
const heads = [];
for (let i=0;i<lines.length;i++){
  const m = lines[i].match(/^Resolu[çc][ãa]odoExamedeAdmiss[ãa]ode(20\d{2})(?:[–-](I{1,3}))?$/);
  if (m) heads.push({ i, name: m[1] + (m[2] ? "-" + m[2] : "") });
}
for (let h=0; h<heads.length; h++) {
  const { i, name } = heads[h];
  const end = heads[h+1]?.i ?? lines.length;
  const answers = {};
  let q = 0;
  for (const line of lines.slice(i+1, end)) {
    const start = line.trim().match(/^(\d{1,3})\./);
    if (start && Number(start[1]) >= 1 && Number(start[1]) <= 120) q = Number(start[1]);
    for (const m of line.matchAll(/Sol\.?\s*:\s*\[?\s*([A-E])\b/gi)) if (q && !answers[q]) answers[q] = m[1].toUpperCase();
  }
  const keys = Object.keys(answers).map(Number).sort((a,b)=>a-b);
  console.log(name, "answers:", keys.length, "range", keys[0], "-", keys[keys.length-1]);
  console.log("  keys:", keys.join(","));
  console.log("  vals:", keys.map(k=>`${k}:${answers[k]}`).join(" "));
  const nq = lines.slice(i+1, Math.min(i+15,end)).join(" ").match(/N[ºo°]Quest[õo]es:\s*(\d+)/i);
  console.log("  header questions:", nq?.[1]);
}
