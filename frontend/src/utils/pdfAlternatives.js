// A página é analisada à escala 1. As medidas só são convertidas para CSS
// depois de se confirmar o número impresso e a letra de cada resposta.
export function pdfItemPoint(item, viewport, Util) {
    const m = Util.transform(viewport.transform, item.transform);
    return { x: m[4], baselineY: m[5], fontHeight: Math.hypot(m[2], m[3]) || 10 };
}

const readingOrder = (a, b) => a.baselineY - b.baselineY || a.x - b.x;

function points(items, viewport, Util) {
    return items.filter(i => i.str?.trim() && i.transform).map(item => ({
        ...pdfItemPoint(item, viewport, Util),
        text: item.str.trim(),
        width: (item.width || 0) * (viewport.scale || 1)
    })).sort(readingOrder);
}

// Marcadores numéricos à esquerda, mesmo os que faltam na base. Um número
// em falta também deve terminar a zona da questão anterior.
export function detectQuestionAnchors(items, viewport, Util) {
    const tokens = points(items, viewport, Util);
    let start = -Infinity;
    for (const p of tokens) {
        if (/^INSTRU[ÇC][ÕO]ES\b/i.test(p.text)) start = p.baselineY;
        if (/preencha as suas respostas|na folha de respostas,? assinale|máquina de leitura [óo]ptica|quando tiver certeza das respostas/i.test(p.text))
            start = p.baselineY;
    }
    const anchors = [];
    const margin = (viewport.width || 600) * 0.17;
    for (const p of tokens) {
        if (p.x > margin || p.baselineY <= start + 3) continue;
        const match = p.text.match(/^(?:quest[ãa]o\s+)?(\d{1,3})(?:[.)º:–-](?!\d)|$)/i);
        if (!match || !Number(match[1])) continue;
        const number = Number(match[1]);
        if (anchors.some(a => a.number === number && Math.abs(p.baselineY - a.baselineY) < 2)) continue;
        anchors.push({ ...p, number });
    }
    return anchors;
}

export function detectAlternativeGroups(items, viewport, Util) {
    const labels = [];
    for (const p of points(items, viewport, Util)) {
        // Não transformar o artigo "A" ou uma referência a "B" numa alínea.
        const matches = [...p.text.matchAll(/(?:^|\s)([A-Ea-e])(?:[.):]|\s*[-–—](?=\s)|$)/g)];
        for (const m of matches) {
            const pos = m.index + m[0].indexOf(m[1]);
            if (pos && (!p.width || matches.length < 2 || !/^\s*[A-Ea-e][.):]/.test(p.text))) continue;
            if (m[0].trim().length === 1 && (pos || m[1] === m[1].toLowerCase())) continue;
            const x = p.x + p.width * pos / p.text.length;
            const letter = m[1].toUpperCase();
            if (labels.slice(-10).some(l => l.letter === letter &&
                Math.abs(l.baselineY - p.baselineY) < 1.5 && Math.abs(l.x - x) < 2)) continue;
            labels.push({ ...p, x, letter, inline: pos > 0 });
        }
    }
    // A ordem da impressão pode ser A D / B E / C. Nunca mudar uma letra
    // com base na posição da coluna.
    const groups = [];
    for (const label of labels) {
        if (!groups.length || label.letter === "A") groups.push([]);
        groups.at(-1).push(label);
    }
    return groups.map(group => group.sort((a,b) => a.letter.localeCompare(b.letter)));
}

function partition(labels, page) {
    const s = page.scaleFactor || 1;
    const width = page.pageWidth / s;
    const height = (page.pageHeight || Infinity) / s;
    // Alinhar as bases das letras da mesma linha, inclusive em digitalizações inclinadas.
    const rows = [];
    for (const p of [...labels].sort(readingOrder)) {
        let row = rows.at(-1);
        if (!row || p.baselineY - row.y > Math.min(4, p.fontHeight * 0.5) ||
            row.labels.some(l => Math.abs(l.x - p.x) < 5)) {
            row = { y: p.baselineY, labels: [] };
            rows.push(row);
        }
        row.labels.push(p);
    }
    const result = [];
    for (const [i,row] of rows.entries()) {
        const h = Math.min(18, Math.max(8, ...row.labels.map(l => l.fontHeight)));
        const left = p => Math.max(0, p.x - Math.min(4, h * .35));
        const top = Math.max(0, row.y - h * 1.06,
            i ? (row.y + rows[i-1].y) / 2 - h * .32 : 0);
        const bottom = Math.min(height, row.y + h * .37,
            rows[i+1] ? (row.y + rows[i+1].y) / 2 - h * .32 : Infinity);
        const sorted = row.labels.sort((a,b) => a.x - b.x);
        for (const [j,p] of sorted.entries()) {
            const x = left(p);
            const next = sorted[j+1];
            const right = Math.min(width, next ? left(next) : p.x + Math.max(44, Math.min(width * .77, p.width + 16)));
            if (right <= p.x + 3 || top >= p.baselineY || bottom < p.baselineY || bottom - top < 4) continue;
            result.push({ ...p.target, x:x*s, y:top*s, width:(right-x)*s, height:(bottom-top)*s });
        }
    }
    return result;
}

// O segundo caderno da UEM pode estar registado de 1 a 40 e impresso
// de 41 a 80. Nunca deslocar um exame parcial, misto ou ambíguo.
function printedOffset(blocks, numbers) {
    if (numbers.size !== 40 || !Array.from({length:40}, (_,i)=>numbers.has(i+1)).every(Boolean)) return 0;
    const good = blocks.filter(b => b.labels.some(l=>l.letter==="A") && new Set(b.labels.map(l=>l.letter)).size >= 3);
    const high = good.filter(b => b.number >= 41 && b.number <= 80);
    if (good.some(b => b.number <= 40) || high.length < 4 || high[0].number !== 41) return 0;
    if (!high.every((b,i) => !i || b.number > high[i-1].number)) return 0;
    return high.length >= 32 || high.slice(0,4).every((b,i) => b.number === 41+i) ? 40 : 0;
}

export function buildDocumentTargets({pages, questions}) {
    const out = pages.map(p => ({pageNumber:p.pageNumber, targets:[], positions:[]}));
    const numbers = new Map();
    questions.forEach((q,index) => {
        const n = Number(q.question_number);
        if (Number.isInteger(n) && n > 0) numbers.set(n, numbers.has(n) ? null : index);
    });
    const indexed = pages.some(p => p.indexOnly);
    const blocks = [];
    const mapped = pages.map(()=>[]);
    for (const [pi,page] of pages.entries()) {
        const labels = (page.groups || []).flat().map(l=>({...l,pi}));
        const candidates = page.anchors || [];
        const margin = candidates.reduce((left, a) => Math.min(left, a.x), Infinity);
        const anchors = candidates.filter(a => !indexed || a.x <= margin + 2)
            .map(a => ({...a,pi,labels:[]}));
        const events = [...anchors,...labels].sort(readingOrder);
        let current = null;
        for (const e of events) {
            if (e.labels) {
                current = e;
                blocks.push(e);
            } else if (current) current.labels.push(e);
            else {
                // Só uma sequência de continuação inequívoca pode atravessar a página.
                const prev = blocks.at(-1);
                if (prev && prev.pi === pi-1 && prev.labels.length < 5 &&
                    e.letter === "ABCDE"[prev.labels.length] &&
                    (!prev.labels.length || prev.labels[0].letter === "A")) prev.labels.push(e);
            }
        }
    }
    const offset = printedOffset(blocks,numbers);
    const duplicates = new Set(), seen = new Set();
    for (const b of blocks) {
        if (!b.labels.length) continue;
        if (seen.has(b.number)) duplicates.add(b.number);
        seen.add(b.number);
    }
    for (const b of blocks) {
        const index = numbers.get(b.number - offset);
        if (index == null || duplicates.has(b.number) || !b.labels.length) continue;
        const question = questions[index];
        const options = question.question?.options || [];
        const tag = { question, questionIndex:index, questionNumber:b.number, questionId:question.id };
        const page = pages[b.pi];
        out[b.pi].positions.push({ ...tag, pageNumber:page.pageNumber,
            y: indexed ? 0 : Math.max(0, b.baselineY-b.fontHeight)*(page.scaleFactor||1), indexOnly:indexed });
        // Uma camada de pesquisa não alinhada com o papel serve para navegar
        // entre páginas. A barra de letras mantém a resposta sempre acessível.
        if (indexed) continue;
        const letters = b.labels.map(l=>l.letter);
        if (new Set(letters).size !== letters.length || letters.length < 2 || !letters.includes("A")) continue;
        for (const label of b.labels) {
            const matches = options.filter(o => String(o.option_letter).trim().toUpperCase() === label.letter);
            if (matches.length !== 1 || matches[0].id == null) continue;
            const option = matches[0];
            mapped[label.pi].push({ ...label, target:{...tag, option, optionId:option.id,
                pageNumber:pages[label.pi].pageNumber, letter:label.letter} });
        }
    }
    return out.map((page,i)=>({...page,offset,targets:partition(mapped[i],pages[i])}));
}
