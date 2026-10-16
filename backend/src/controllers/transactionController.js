import transactionService from "../services/transactionService.js";
import PDFDocument from "pdfkit";
import ExcelJS from "exceljs";
import path from "path";
import { fileURLToPath } from "url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const logoPath = path.join(
    __dirname,
    "../assets/fleusaLogo.jpg"
);

const COMPANY = {
    name: "Fleusa Mola Microcredito,EI",
    address: "Bairro Chuiba - Pemba",
    phone: "+258 8490098783 - 872313345",
    email: "info@fleusamolamicrocredito.co.mz"
};

const formatPdfDate = (date) => {
    if (!date) return "-";

    return new Date(date).toLocaleDateString("pt-MZ");
};

const formatPdfDateTime = (date) => {
    if (!date) return "-";

    return new Date(date).toLocaleString("pt-MZ");
};

const formatCurrency = (value) => {
    return Number(value || 0).toLocaleString("pt-MZ", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    }) + " MT";
};

const formatDate = (date) => {
    if (!date) return "-";

    return new Date(date).toLocaleString("pt-MZ");
};


class TransactionController {
    
    async index(req, res){
        try {
            const transactions = await transactionService.index();
            return res.json(transactions);
        } catch (error){
            console.error(error);
            return res.status(500).json({
                message: "Erro ao listar transações."
            });
        }
    }

    async income(req, res){
        try{
            const {description,value,account_id} = req.body;
            if (!description || !value || !account_id){
                return res.status(400).json({
                    message:
                        "Descrição, valor e conta são obrigatórios."
                });

            }


            const transaction =  await transactionService.income({
                    description,
                    value,
                    account_id,

                    client_id: null,

                    user_id:
                        req.user.id
                });

            return res.status(201).json({
                message:
                    "Entrada registada com sucesso.",
                transaction
            });

        } catch (error) {
            console.error(error);
            return res.status(400).json({
                message: error.message
            });

        }

    }

    async expense(req, res){
        try {

            const {description,value,account_id} = req.body;
            if(!description || !value  || !account_id){
                return res.status(400).json({message:"Descrição, valor e conta são obrigatórios."
                });}

            const transaction = await transactionService.expense({
                    description,
                    value,
                    account_id,
                    client_id: null,
                    user_id: req.user.id
                });


            return res.status(201).json({message:"Saída registada com sucesso.",
                transaction
            });
        } catch (error){
            console.error(error);
            return res.status(400).json({
                message: error.message
            });

        }

    }

    async cancel(req, res) {
    try {
        const transaction = await transactionService.cancel(req.params.id);

        return res.status(200).json({
            message: "Transação cancelada com sucesso.",
            transaction
        });

    } catch (error) {
        console.error(error);

        return res.status(400).json({
            message: error.message
        });
    }
}

  async report(req, res) {
    try {
        const status = req.query.status || "active";
        const transactions = await transactionService.report({
            start_date: req.query.start_date,
            end_date: req.query.end_date,
            account_id: req.query.account_id,
            type: req.query.type,
            status
        });

        const totalIncome = transactions.reduce(
            (total, transaction) =>
                total + Number(transaction.incomes || 0),
            0
        );

        const totalExpenses = transactions.reduce(
            (total, transaction) =>
                total + Number(transaction.expenses || 0),
            0
        );

        return res.status(200).json({
            filters: {
                start_date: req.query.start_date || null,
                end_date: req.query.end_date || null,
                account_id: req.query.account_id || null,
                type: req.query.type || "all",
                status
            },

            summary: {
                totalIncome,
                totalExpenses,
                result: totalIncome - totalExpenses,
                totalTransactions: transactions.length
            },

            transactions
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            message: "Erro ao gerar relatório."
        });
    }
}

//RELATORIO PDF FUNCAO MAGIC
async reportPdf(req, res) {
    try {
        const status = req.query.status || "active";

        const transactions = await transactionService.report({
            start_date: req.query.start_date,
            end_date: req.query.end_date,
            account_id: req.query.account_id,
            type: req.query.type,
            status
        });

        const totalIncome = transactions.reduce(
            (total, item) =>
                total + Number(item.incomes || 0),
            0
        );

        const totalExpenses = transactions.reduce(
            (total, item) =>
                total + Number(item.expenses || 0),
            0
        );

        const result = totalIncome - totalExpenses;

        const selectedAccount =
            req.query.account_id
                ? transactions.find(
                    item =>
                        Number(item.account_id) ===
                        Number(req.query.account_id)
                )?.account?.name || "Conta selecionada"
                : "Todas as contas";

        const typeLabel = {
            income: "Entradas",
            expense: "Saídas"
        }[req.query.type] || "Todos";

        const statusLabel = {
            active: "Ativas",
            cancelled: "Canceladas",
            all: "Todas"
        }[status] || status;

        const doc = new PDFDocument({
            size: "A4",
            margins: {
                top: 35,
                bottom: 40,
                left: 35,
                right: 35
            },
            bufferPages: true
        });

        res.setHeader("Content-Type", "application/pdf");

        res.setHeader(
            "Content-Disposition",
            'attachment; filename="relatorio-financeiro.pdf"'
        );

        doc.pipe(res);

        const pageWidth =
            doc.page.width -
            doc.page.margins.left -
            doc.page.margins.right;

        /*
        |--------------------------------------------------------------------------
        | CABEÇALHO
        |--------------------------------------------------------------------------
        */

        try {
            doc.image(logoPath, 35, 32, {
                fit: [85, 60]
            });
        } catch (error) {
            console.log("Logotipo não encontrado:", error.message);
        }

        doc.font("Helvetica-Bold")
            .fontSize(13)
            .fillColor("#333333")
            .text(
                COMPANY.name,
                140,
                35,
                {
                    width: 420,
                    align: "right"
                }
            );

        doc.font("Helvetica")
            .fontSize(8)
            .fillColor("#666666")
            .text(
                COMPANY.address,
                140,
                55,
                {
                    width: 420,
                    align: "right"
                }
            );

        doc.text(
            `Tel: ${COMPANY.phone}`,
            140,
            68,
            {
                width: 420,
                align: "right"
            }
        );

        doc.text(
            COMPANY.email,
            140,
            81,
            {
                width: 420,
                align: "right"
            }
        );

        doc.moveTo(35, 105)
            .lineTo(560, 105)
            .lineWidth(1)
            .strokeColor("#bdbdbd")
            .stroke();

        /*
        |--------------------------------------------------------------------------
        | TÍTULO
        |--------------------------------------------------------------------------
        */

        doc.fillColor("#333333")
            .font("Helvetica-Bold")
            .fontSize(16)
            .text(
                "RELATÓRIO FINANCEIRO",
                35,
                125,
                {
                    width: pageWidth,
                    align: "center"
                }
            );

        doc.font("Helvetica")
            .fontSize(8)
            .fillColor("#777777")
            .text(
                `Emitido em ${formatPdfDateTime(new Date())}`,
                {
                    align: "center"
                }
            );

        /*
        |--------------------------------------------------------------------------
        | FILTROS
        |--------------------------------------------------------------------------
        */

        const filterY = 170;

        doc.roundedRect(
            35,
            filterY,
            pageWidth,
            55,
            4
        )
            .fillAndStroke(
                "#f5f5f5",
                "#d6d6d6"
            );

        doc.fillColor("#444444")
            .font("Helvetica-Bold")
            .fontSize(8);

        doc.text("Período:", 48, filterY + 12);

        doc.font("Helvetica")
            .text(
                `${req.query.start_date
                    ? formatPdfDate(req.query.start_date)
                    : "Início"} até ${
                    req.query.end_date
                        ? formatPdfDate(req.query.end_date)
                        : "Hoje"
                }`,
                90,
                filterY + 12
            );

        doc.font("Helvetica-Bold")
            .text("Conta:", 300, filterY + 12);

        doc.font("Helvetica")
            .text(selectedAccount, 340, filterY + 12);

        doc.font("Helvetica-Bold")
            .text("Tipo:", 48, filterY + 32);

        doc.font("Helvetica")
            .text(typeLabel, 80, filterY + 32);

        doc.font("Helvetica-Bold")
            .text("Estado:", 300, filterY + 32);

        doc.font("Helvetica")
            .text(statusLabel, 345, filterY + 32);

        /*
        |--------------------------------------------------------------------------
        | RESUMO
        |--------------------------------------------------------------------------
        */

        const summaryY = 245;

        const boxWidth = 124;
        const boxGap = 9;

        const summaries = [
            {
                title: "ENTRADAS",
                value: formatCurrency(totalIncome)
            },
            {
                title: "SAÍDAS",
                value: formatCurrency(totalExpenses)
            },
            {
                title: "RESULTADO",
                value: formatCurrency(result)
            },
            {
                title: "TRANSAÇÕES",
                value: String(transactions.length)
            }
        ];

        summaries.forEach((item, index) => {
            const x =
                35 +
                index * (boxWidth + boxGap);

            doc.roundedRect(
                x,
                summaryY,
                boxWidth,
                52,
                3
            )
                .fillAndStroke(
                    "#eeeeee",
                    "#cccccc"
                );

            doc.fillColor("#666666")
                .font("Helvetica-Bold")
                .fontSize(7)
                .text(
                    item.title,
                    x + 8,
                    summaryY + 10,
                    {
                        width: boxWidth - 16,
                        align: "center"
                    }
                );

            doc.fillColor("#222222")
                .font("Helvetica-Bold")
                .fontSize(10)
                .text(
                    item.value,
                    x + 5,
                    summaryY + 29,
                    {
                        width: boxWidth - 10,
                        align: "center"
                    }
                );
        });

        /*
        |--------------------------------------------------------------------------
        | TABELA
        |--------------------------------------------------------------------------
        */

        let tableY = 325;

        const columns = {
            date: {
                x: 35,
                width: 70
            },
            description: {
                x: 105,
                width: 145
            },
            account: {
                x: 250,
                width: 75
            },
            income: {
                x: 325,
                width: 75
            },
            expense: {
                x: 400,
                width: 75
            },
            balance: {
                x: 475,
                width: 85
            }
        };

        const drawTableHeader = () => {
            doc.rect(
                35,
                tableY,
                pageWidth,
                24
            )
                .fill("#555555");

            doc.fillColor("#ffffff")
                .font("Helvetica-Bold")
                .fontSize(7);

            doc.text(
                "DATA",
                columns.date.x + 4,
                tableY + 8,
                {
                    width: columns.date.width - 8
                }
            );

            doc.text(
                "DESCRIÇÃO",
                columns.description.x + 4,
                tableY + 8,
                {
                    width: columns.description.width - 8
                }
            );

            doc.text(
                "CONTA",
                columns.account.x + 4,
                tableY + 8,
                {
                    width: columns.account.width - 8
                }
            );

            doc.text(
                "ENTRADA",
                columns.income.x + 4,
                tableY + 8,
                {
                    width: columns.income.width - 8,
                    align: "right"
                }
            );

            doc.text(
                "SAÍDA",
                columns.expense.x + 4,
                tableY + 8,
                {
                    width: columns.expense.width - 8,
                    align: "right"
                }
            );

            doc.text(
                "SALDO",
                columns.balance.x + 4,
                tableY + 8,
                {
                    width: columns.balance.width - 8,
                    align: "right"
                }
            );

            tableY += 24;
        };

        drawTableHeader();

        transactions.forEach(
            (item, index) => {

                const rowHeight = 30;

                /*
                |---------------------------------
                | NOVA PÁGINA
                |---------------------------------
                */

                if (
                    tableY + rowHeight >
                    doc.page.height - 55
                ) {
                    doc.addPage();

                    tableY = 45;

                    drawTableHeader();
                }

                const background =
                    index % 2 === 0
                        ? "#f7f7f7"
                        : "#ffffff";

                doc.rect(
                    35,
                    tableY,
                    pageWidth,
                    rowHeight
                )
                    .fillAndStroke(
                        background,
                        "#dddddd"
                    );

                doc.fillColor("#333333")
                    .font("Helvetica")
                    .fontSize(7);

                doc.text(
                    formatPdfDate(
                        item.createdAt
                    ),
                    columns.date.x + 4,
                    tableY + 10,
                    {
                        width:
                            columns.date.width -
                            8
                    }
                );

                doc.text(
                    item.description || "-",
                    columns.description.x + 4,
                    tableY + 7,
                    {
                        width:
                            columns.description.width -
                            8,
                        height: 18,
                        ellipsis: true
                    }
                );

                doc.text(
                    item.account?.name || "-",
                    columns.account.x + 4,
                    tableY + 10,
                    {
                        width:
                            columns.account.width -
                            8,
                        ellipsis: true
                    }
                );

                doc.text(
                    Number(item.incomes) > 0
                        ? formatCurrency(
                            item.incomes
                        )
                        : "-",
                    columns.income.x + 4,
                    tableY + 10,
                    {
                        width:
                            columns.income.width -
                            8,
                        align: "right"
                    }
                );

                doc.text(
                    Number(item.expenses) > 0
                        ? formatCurrency(
                            item.expenses
                        )
                        : "-",
                    columns.expense.x + 4,
                    tableY + 10,
                    {
                        width:
                            columns.expense.width -
                            8,
                        align: "right"
                    }
                );

                doc.text(
                    formatCurrency(
                        item.balance
                    ),
                    columns.balance.x + 4,
                    tableY + 10,
                    {
                        width:
                            columns.balance.width -
                            8,
                        align: "right"
                    }
                );

                tableY += rowHeight;
            }
        );

        /*
        |--------------------------------------------------------------------------
        | RODAPÉ/PAGINAÇÃO
        |--------------------------------------------------------------------------
        */

        const pages =
            doc.bufferedPageRange();

        for (
            let i = pages.start;
            i < pages.start + pages.count;
            i++
        ) {
            doc.switchToPage(i);

            doc.font("Helvetica")
                .fontSize(7)
                .fillColor("#888888")
                .text(
                    `Página ${i + 1} de ${
                        pages.count
                    }`,
                    35,
                    doc.page.height - 30,
                    {
                        width: pageWidth,
                        align: "right"
                    }
                );

            doc.text(
                `${COMPANY.name} - Relatório Financeiro`,
                35,
                doc.page.height - 30,
                {
                    width: pageWidth,
                    align: "left"
                }
            );
        }

        doc.end();

    } catch (error) {
        console.error(
            "Erro ao gerar PDF:",
            error
        );

        if (!res.headersSent) {
            return res.status(500).json({
                message:
                    "Erro ao gerar relatório PDF."
            });
        }
    }
}

async reportExcel(req, res) {
    try {
        const status = req.query.status || "active";

        const transactions = await transactionService.report({
            start_date: req.query.start_date,
            end_date: req.query.end_date,
            account_id: req.query.account_id,
            type: req.query.type,
            status
        });

        const totalIncome = transactions.reduce(
            (total, item) =>
                total + Number(item.incomes || 0),
            0
        );

        const totalExpenses = transactions.reduce(
            (total, item) =>
                total + Number(item.expenses || 0),
            0
        );

        const workbook = new ExcelJS.Workbook();

        const worksheet = workbook.addWorksheet(
            "Relatório Financeiro"
        );

        worksheet.columns = [
            {
                header: "Data",
                key: "date",
                width: 22
            },
            {
                header: "Descrição",
                key: "description",
                width: 35
            },
            {
                header: "Conta",
                key: "account",
                width: 20
            },
            {
                header: "Entrada",
                key: "income",
                width: 18
            },
            {
                header: "Saída",
                key: "expense",
                width: 18
            },
            {
                header: "Saldo",
                key: "balance",
                width: 18
            },
            {
                header: "Estado",
                key: "status",
                width: 15
            },
            {
                header: "Utilizador",
                key: "user",
                width: 28
            }
        ];

        transactions.forEach((item) => {
            worksheet.addRow({
                date: new Date(item.createdAt),
                description: item.description,
                account: item.account?.name || "",
                income: Number(item.incomes || 0),
                expense: Number(item.expenses || 0),
                balance: Number(item.balance || 0),
                status: item.status,
                user: item.user?.name || ""
            });
        });

        worksheet.getRow(1).font = {
            bold: true
        };

        worksheet.getColumn("date").numFmt =
            "dd/mm/yyyy hh:mm";

        worksheet.getColumn("income").numFmt =
            '#,##0.00 "MT"';

        worksheet.getColumn("expense").numFmt =
            '#,##0.00 "MT"';

        worksheet.getColumn("balance").numFmt =
            '#,##0.00 "MT"';

        // LINHA EM BRANCO
        worksheet.addRow([]);

        // TOTAIS
        worksheet.addRow({
            description: "TOTAL ENTRADAS",
            income: totalIncome
        });

        worksheet.addRow({
            description: "TOTAL SAÍDAS",
            expense: totalExpenses
        });

        worksheet.addRow({
            description: "RESULTADO",
            balance: totalIncome - totalExpenses
        });

        res.setHeader(
            "Content-Type",
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
        );

        res.setHeader(
            "Content-Disposition",
            'attachment; filename="relatorio-financeiro.xlsx"'
        );

        await workbook.xlsx.write(res);

        res.end();

    } catch (error) {
        console.error("Erro Excel:", error);

        if (!res.headersSent) {
            return res.status(500).json({
                message: "Erro ao gerar Excel."
            });
        }
    }
}

}


export default new TransactionController();