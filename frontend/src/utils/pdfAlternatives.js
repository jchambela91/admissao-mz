/*
 * Detecção das alternativas impressas no PDF do enunciado.
 *
 * O painel do exame desenha uma "bolinha" clicável por cima da letra
 * de cada alternativa (A, B, C, D, E) e alinha-a com a opção
 * correspondente na base de dados. Para isso precisa de saber, para
 * cada alternativa, onde é que a letra está impressa.
 *
 * Formas encontradas nos PDFs da base:
 *
 *   1. Em coluna:      A. texto / B. texto / ...
 *   2. Numa linha:     A. 10   B. 9,8   C. 4 ...
 *   3. Letra e ponto em itens separados ("B" + ". 9,8").
 *   4. Letra sem pontuação junto ao texto ("B 12").
 *   5. Folha de respostas: "01  A  B  C  D  E" em grelha.
 *   6. Tudo na mesma linha de texto, porque a camada OCR dos exames
 *      digitalizados agrupa a linha inteira num só item:
 *      "A. 3 B. 2,5 C. 2 D. 15 E. 1". A letra é localizada dentro do
 *      item, proporcionalmente à largura do texto.
 *
 * Os números das questões também aparecem de várias maneiras: sozinhos,
 * colados ao início do enunciado ("5. de 4% com a solução...") e em
 * mais do que uma coluna (a folha de respostas dos simulados tem 20
 * linhas à esquerda e 20 à direita).
 *
 * Depois de detectar, as alternativas são ligadas às questões em duas
 * passagens: primeiro pelo número impresso imediatamente acima (o caso
 * normal); depois, para as que ficaram sem número reconhecível, pela
 * ordem de leitura do documento — que é a mesma ordem das questões na
 * base de dados.
 */

const LETTERS = "ABCDE";

const isLetter = value => /^[A-E]$/.test(value);


// ======================================================
// POSIÇÃO DE UM TEXTO NO PDF
// ======================================================

export const pdfItemPoint = (item, viewport, Util) => {
    const transform = Util.transform(viewport.transform, item.transform);

    return {
        x: transform[4],
        baselineY: transform[5],
        fontHeight: Math.hypot(transform[2], transform[3]) || 12
    };
};


/*
 * Largura do item na página. Serve para estimar onde é que uma letra
 * está dentro de um item com a linha inteira ("A. 3 B. 2,5 C. 2").
 */
const itemWidth = (item, viewport) => {
    const width = Number(item.width) || 0;

    if (!width) return 0;

    return width * (viewport.scale || 1);
};


// ======================================================
// LETRAS DAS ALTERNATIVAS
// ======================================================

/*
 * Procura as letras das alternativas dentro de um item de texto.
 *
 * Cada letra tem de estar no início do item ou depois de um espaço, e
 * de ser seguida de pontuação, de espaço, do fim do item ou de um
 * pedaço de palavra em minúsculas seguido de ponto ("Cc." — leitura
 * frequente do OCR para "C."). Isso evita apanhar palavras como
 * "A equação" no meio de um enunciado... sempre que a letra não fizer
 * parte de uma sequência A, B, C, D, E (o que é confirmado mais à
 * frente, ao formar os grupos).
 */
const inlineLabels = (item, viewport, Util) => {
    const text = String(item.str || "");
    if (!text.trim()) return [];

    const point = pdfItemPoint(item, viewport, Util);
    const width = itemWidth(item, viewport);

    // Maiúsculas: aceita também a letra seguida de espaço ("A 2300N").
    // Minúsculas (provas do ISCISA: "a) 20%", "b)-10%"): só com
    // pontuação logo a seguir, para o artigo "a" do texto não contar.
    const patterns = [
        /(?:^|\s)([A-E])(?=[).:\-–—\s]|[a-z]\.|$)/g,
        /(?:^|\s)([a-e])(?=[).:\-–—])/g
    ];

    const found = [];

    for (const pattern of patterns) {
        let match = pattern.exec(text);

        while (match) {
            const index = match.index + (match[0].length - match[1].length);

            found.push({
                letter: match[1].toUpperCase(),
                x: width
                    ? point.x + (index / Math.max(text.length, 1)) * width
                    : point.x,
                baselineY: point.baselineY,
                fontHeight: point.fontHeight,
                inline: true
            });

            match = pattern.exec(text);
        }
    }

    return found;
};


export const detectAlternativeGroups = (items, viewport, Util) => {
    const labels = [];
    const looseLetters = [];

    for (const item of items) {
        const text = String(item.str || "").trim();
        if (!text) continue;

        // Letra sozinha, como nas colunas da folha de respostas.
        if (text.length === 1 && isLetter(text.toUpperCase())) {
            looseLetters.push({
                letter: text.toUpperCase(),
                ...pdfItemPoint(item, viewport, Util)
            });
            continue;
        }

        labels.push(...inlineLabels(item, viewport, Util));
    }

    const groups = [];


    // ---- 1) Alternativas em coluna ---------------------------------
    // As letras de uma coluna começam todas no mesmo x. Provas em duas
    // colunas (ISCISA) intercalam as linhas da esquerda e da direita, por
    // isso cada coluna é tratada à parte.
    const columnClusters = [];

    for (const label of [...labels].sort((a, b) => a.x - b.x)) {
        let cluster = columnClusters.find(
            item => Math.abs(item.x - label.x) <= 25
        );

        if (!cluster) {
            cluster = { x: label.x, labels: [] };
            columnClusters.push(cluster);
        }

        cluster.labels.push(label);
    }

    for (const cluster of columnClusters) {
        const ordered = [...cluster.labels].sort(
            (a, b) => a.baselineY - b.baselineY
        );

        let current = [];
        let currentIndex = -1;

        const closeColumn = () => {
            if (current.length >= 3) groups.push(current);
            current = [];
            currentIndex = -1;
        };

        for (const label of ordered) {
            const index = LETTERS.indexOf(label.letter);

            if (!current.length) {
                current = [label];
                currentIndex = index;
                continue;
            }

            // As letras seguem-se na coluna. Grupos que começam em B, C
            // ou D também contam: nas provas do ISCISA o OCR perde
            // muitas vezes o "a)" da primeira linha.
            if (index === currentIndex + 1) {
                current.push(label);
                currentIndex = index;
                if (current.length === 5) closeColumn();
                continue;
            }

            closeColumn();
            current = [label];
            currentIndex = index;
        }

        closeColumn();
    }


    // ---- 2) Alternativas na mesma linha ----------------------------
    const sorted = [...labels, ...looseLetters].sort(
        (a, b) => a.baselineY - b.baselineY || a.x - b.x
    );

    const rows = [];

    for (const label of sorted) {
        let row = rows.find(item => Math.abs(item.y - label.baselineY) <= 6);

        if (!row) {
            row = { y: label.baselineY, labels: [] };
            rows.push(row);
        }

        row.labels.push(label);
    }

    for (const row of rows) {
        const ordered = row.labels.sort((a, b) => a.x - b.x);
        let index = 0;

        while (index < ordered.length) {
            const startIndex = LETTERS.indexOf(ordered[index].letter);

            const group = [{
                ...ordered[index],
                letter: LETTERS[startIndex]
            }];
            let lastLetter = startIndex;
            let next = index + 1;

            while (
                next < ordered.length &&
                group.length < 5 - startIndex
            ) {
                const candidate = ordered[next];
                const candidateIndex = LETTERS.indexOf(candidate.letter);

                // Aceita a letra certa e também as leituras erradas do
                // OCR ("E" onde estava "C", "ê" desaparecido...). Nesse
                // caso a alternativa vale pela posição na linha: a 3.ª
                // letra da linha é a alternativa C.
                const follows = candidateIndex > lastLetter &&
                    candidateIndex >= startIndex + group.length;

                if (!follows) break;

                group.push({
                    ...candidate,
                    letter: LETTERS[startIndex + group.length]
                });
                lastLetter = candidateIndex;
                next += 1;
            }

            if (group.length >= 3) {
                groups.push(group);
                index = next;
            } else {
                index += 1;
            }
        }
    }


    // ---- 3) Alternativas que continuam na linha seguinte ----------
    // "A. ... B. ..." na primeira linha e "C. ... D. ..." na segunda:
    // nenhuma das leituras anteriores forma um grupo de 3 ou mais.
    const continuations = rows
        .map(row => ({
            y: row.y,
            labels: [...row.labels].sort((a, b) => a.x - b.x)
        }))
        .filter(row => row.labels.length >= 2);

    for (let first = 0; first < continuations.length; first += 1) {
        if (continuations[first].labels[0].letter !== "A") continue;

        const group = [];
        let letterIndex = 0;
        let cursor = first;
        let lastY = continuations[first].y;

        while (letterIndex < 5 && cursor < continuations.length) {
            const row = continuations[cursor];
            const labelsRow = [...row.labels].sort((a, b) => a.x - b.x);
            const label = labelsRow.find(
                item => item.letter === LETTERS[letterIndex]
            );

            if (!label) break;

            group.push(label);
            letterIndex += 1;

            // A letra seguinte ainda está nesta linha?
            if (labelsRow.some(item => item.letter === LETTERS[letterIndex])) {
                continue;
            }

            cursor += 1;

            if (
                cursor < continuations.length &&
                continuations[cursor].y - lastY <= 60
            ) {
                lastY = continuations[cursor].y;
            } else {
                break;
            }
        }

        if (group.length >= 3) groups.push(group);
    }


    // Remove grupos repetidos detectados pelos vários processos.
    const unique = [];
    const seen = new Set();

    for (const group of groups) {
        const signature = [
            Math.round(group[0].baselineY / 8),
            Math.round(group[0].x / 25),
            group.length,
            group[0].letter
        ].join("-");

        if (seen.has(signature)) continue;
        seen.add(signature);
        unique.push(group);
    }

    // A leitura em coluna pode devolver um grupo parcial ("A, B, C")
    // quando uma letra está alguns décimos acima das restantes; nesse
    // caso a leitura em linha encontra o grupo completo ("A–E").
    // Ficamos sempre com o grupo que tem mais alternativas.
    const complete = [];

    for (const group of [...unique].sort((a, b) => b.length - a.length)) {
        const isPartial = complete.some(bigger =>
            bigger.length > group.length &&
            Math.abs((bigger[0]?.baselineY || 0) - (group[0]?.baselineY || 0)) <= 6 &&
            group.every(label =>
                bigger.some(other =>
                    other.letter === label.letter &&
                    Math.abs(other.x - label.x) <= 12 &&
                    Math.abs(other.baselineY - label.baselineY) <= 6
                )
            )
        );

        if (!isPartial) complete.push(group);
    }

    return complete;
};


// ======================================================
// NÚMEROS DAS QUESTÕES (ÂNCORAS)
// ======================================================

/*
 * Devolve os números de questão impressos na página, agrupados por
 * coluna. Cada âncora traz a coluna a que pertence, porque uma página
 * pode ter mais do que uma (folha de respostas com 20 + 20).
 *
 * Aceita o número sozinho ("12") e o número colado ao início do
 * enunciado ("12. Uma carga eléctrica..." / "12 Uma carga...").
 */
export const detectQuestionAnchors = (items, viewport, Util, questionNumbers) => {
    const numbers = [...questionNumbers]
        .map(Number)
        .filter(Number.isFinite);

    // A numeração impressa pode saltar números que não existem nas
    // questões (a prova vai de 41 a 80 mas não tem a 43, por
    // exemplo). Por isso vale o intervalo do exame e não só a lista
    // exacta: um número dentro do intervalo é uma âncora válida e é
    // resolvido depois para a questão certa. Fora do intervalo é
    // ruído ("1. Preencha..." das instruções, anos, páginas).
    const minNumber = numbers.length ? Math.min(...numbers) : 1;
    const maxNumber = numbers.length ? Math.max(...numbers) : 999;

    const candidates = [];

    for (const item of items) {
        const text = String(item.str || "").trim();
        const match = text.match(/^(\d{1,3})(?:[.)]?(?:\s|$))/);
        if (!match) continue;

        const questionNumber = Number(match[1]);

        if (questionNumber < minNumber || questionNumber > maxNumber) {
            continue;
        }

        const point = pdfItemPoint(item, viewport, Util);

        if (point.baselineY < 20) continue;

        candidates.push({
            questionNumber,
            x: point.x,
            y: point.baselineY
        });
    }

    // Agrupa os números por coluna (x aproximado).
    const columns = [];

    for (const candidate of candidates) {
        let column = columns.find(
            item => Math.abs(item.x - candidate.x) <= 8
        );

        if (!column) {
            column = { x: candidate.x, anchors: [] };
            columns.push(column);
        }

        column.anchors.push(candidate);
        column.x = column.anchors.reduce((total, anchor) => total + anchor.x, 0) /
            column.anchors.length;
    }

    const anchors = [];

    for (const column of columns) {
        const ordered = [...column.anchors].sort((a, b) => a.y - b.y);
        const sequence = [];
        let lastNumber = -1;

        for (const anchor of ordered) {
            // Números repetidos (instruções "1. 2. 3." no topo, por
            // exemplo) e números fora de ordem são ignorados: fica a
            // primeira ocorrência da sequência crescente.
            if (anchor.questionNumber <= lastNumber) continue;

            sequence.push({ ...anchor, columnX: column.x });
            lastNumber = anchor.questionNumber;
        }

        // Uma coluna com um único número isolado não serve de âncora
        // para as alternativas; é ruído (números de página, anos...).
        if (sequence.length < 2) continue;

        anchors.push(...sequence);
    }

    return anchors;
};


// ======================================================
// POSICIONAR AS BOLINHAS
// ======================================================

const optionForLetter = (question, letter) =>
    (question.question?.options || []).find(
        item =>
            String(item.option_letter || "").trim().toUpperCase() === letter
    );

const mapGroup = (group, question) =>
    group
        .map(label => ({
            label,
            option: optionForLetter(question, label.letter)
        }))
        .filter(item => item.option);

const anchorAbove = (group, anchors) => {
    const groupY = Math.min(...group.map(label => label.baselineY));
    const groupX = Math.min(...group.map(label => label.x));

    const candidates = anchors.filter(
        anchor =>
            anchor.x <= groupX + 4 &&
            anchor.y <= groupY + 8 &&
            groupY - anchor.y <= 460
    );

    if (!candidates.length) return null;

    return candidates.reduce((best, item) => {
        if (!best) return item;
        if (item.y > best.y + 1) return item;
        if (Math.abs(item.y - best.y) <= 1 && item.x > best.x) return item;
        return best;
    }, null);
};

const buildTargets = ({
    group,
    question,
    page,
    questions,
    targets
}) => {
    const mapped = mapGroup(group, question);
    const questionIndex = questions.findIndex(item => item.id === question.id);

    mapped.forEach(({ label, option }) => {
        const diameter = 19;

        targets.push({
            question,
            questionId: question.id,
            questionIndex,
            questionNumber: question.question_number,
            option,
            optionId: option.id,
            letter: label.letter,
            pageNumber: page.pageNumber,
            x: Math.max(
                3,
                Math.min(
                    page.pageWidth - diameter - 3,
                    label.x * page.scaleFactor - diameter - 5
                )
            ),
            y: Math.max(
                3,
                label.baselineY * page.scaleFactor -
                    (label.fontHeight * page.scaleFactor) / 2 -
                    diameter / 2
            )
        });
    });
};


/*
 * pages: [{ pageNumber, pageWidth, scaleFactor, groups, anchors }]
 *
 * Devolve um array na mesma ordem, com `targets` por página.
 */
export const buildDocumentTargets = ({ pages, questions }) => {
    const ordered = [...questions].sort(
        (a, b) => Number(a.question_number) - Number(b.question_number)
    );

    const byNumber = new Map(
        ordered.map(question => [Number(question.question_number), question])
    );

    // Número impresso na prova -> questão da base. Quando a numeração
    // salta (41, 42, 44...) ou o OCR lê um número que não existe, o
    // grupo não pode ficar sem bolinhas nem roubar a questão seguinte:
    // usa-se a questão livre mais próxima do número lido.
    const ANCHOR_TOLERANCE = 5;

    const resolveQuestion = anchorNumber => {
        const exact = byNumber.get(anchorNumber);

        if (exact && !used.has(exact.id)) {
            return exact;
        }

        let best = null;

        for (const question of ordered) {
            if (used.has(question.id)) continue;

            const distance = Math.abs(
                Number(question.question_number) - anchorNumber
            );

            if (!best || distance < best.distance) {
                best = { question, distance };
            }
        }

        if (!best || best.distance > ANCHOR_TOLERANCE) {
            return null;
        }

        return best.question;
    };

    const used = new Set();
    const results = pages.map(page => ({
        pageNumber: page.pageNumber,
        targets: []
    }));

    const pending = [];

    // ---- 1) Pelo número impresso acima das alternativas ------------
    pages.forEach((page, pageIndex) => {
        [...page.groups]
            .sort(
                (a, b) =>
                    (a[0]?.baselineY || 0) - (b[0]?.baselineY || 0) ||
                    (a[0]?.x || 0) - (b[0]?.x || 0)
            )
            .forEach(group => {
                const anchor = anchorAbove(group, page.anchors);
                const question = anchor
                    ? resolveQuestion(anchor.questionNumber)
                    : null;

                if (!question || used.has(question.id)) {
                    pending.push({ pageIndex, group });
                    return;
                }

                if (mapGroup(group, question).length < 2) {
                    pending.push({ pageIndex, group });
                    return;
                }

                used.add(question.id);
                buildTargets({
                    group,
                    question,
                    page,
                    questions: ordered,
                    targets: results[pageIndex].targets
                });
            });
    });

    // ---- 2) Pela ordem de leitura do documento ---------------------
    // Nas provas digitalizadas o número da questão ou não existe no
    // texto, ou vem colado ao enunciado e com erros de OCR. Como as
    // questões da base foram extraídas deste mesmo PDF e na mesma
    // ordem, as alternativas que sobraram pertencem às questões que
    // ainda estão livres, por ordem.
    //
    // A procura começa sempre na primeira questão livre (e não num
    // cursor que só avança): com a numeração a saltar, o cursor
    // deixava para trás questões por preencher e as bolinhas
    // saltavam-nas.
    for (const { pageIndex, group } of pending) {
        let found = -1;

        for (let index = 0; index < ordered.length; index += 1) {
            const question = ordered[index];

            if (used.has(question.id)) continue;

            const mapped = mapGroup(group, question);

            // As alternativas lidas têm de existir na questão, quase
            // todas, para não colar um grupo à questão errada.
            if (mapped.length < Math.min(group.length, 3)) continue;
            if (mapped.length < group.length - 1) continue;

            found = index;
            break;
        }

        if (found === -1) continue;

        const question = ordered[found];
        used.add(question.id);

        buildTargets({
            group,
            question,
            page: pages[pageIndex],
            questions: ordered,
            targets: results[pageIndex].targets
        });
    }

    return results;
};
