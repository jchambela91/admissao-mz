import "dotenv/config";
import PdfExtractionService from "../src/services/pdfExtractionService.js";
const { text } = await PdfExtractionService.readPdf("D:/Admissao MZ/Exames/Exames UPLOAD CANDIDO 23.10.2026/FISICA/2025 - 2013/BROCHURA-FISICA-RESOLUCAO-2.pdf");
const lines=text.split("\n");
const i=lines.findIndex(l=>/^Resolu[çc][ãa]odoExamedeAdmiss[ãa]ode2013$/.test(l));
const sec=lines.slice(i+1, i+300);
const candidate=(line,nextLine="")=>{const t=line.trim(); if(/^\d{1,3}\.\s*$/.test(t)) return Number(t.slice(0,-1)); if(/^\d{1,3}\s*$/.test(t)){const n=String(nextLine||"").trim(); return /^[A-ZÀ-Ú][^\n]{7,}/.test(n)?Number(t):null;} const d=t.match(/^(\d{1,3})\s*\.\s*[A-ZÀ-Ú]/); if(d) return Number(d[1]); const g=t.match(/^(\d{1,3})[A-ZÀ-Ú]/); if(g) return Number(g[1]); return null;};
let q=0;
for(let x=0;x<sec.length;x++){
  const next=sec.slice(x+1,x+4).find(z=>z.trim())||"";
  const c=candidate(sec[x],next);
  if(c!==null){const first=q===0&&(c===1||c===41); if(first||c===q+1){console.log(`SET q=${c} at ${x}: ${JSON.stringify(sec[x])} next=${JSON.stringify(next).slice(0,80)}`); q=c;} else console.log(`skip cand ${c} q=${q} at ${x}: ${JSON.stringify(sec[x])}`);}
  for(const m of sec[x].matchAll(/Sol\.?\s*:\s*\[?\s*([A-E])\b/gi)) console.log(`  SOL ${m[1]} q=${q} at ${x}`);
}
