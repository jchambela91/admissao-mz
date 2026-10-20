// ============================================================
// SERVIÇO DE RELATÓRIOS — DASHBOARD DO ADMIN
// ============================================================
// Agrega contagens e métricas de actividade a partir de dados
// reais da BD. Nada é hardcoded: tudo aqui é calculado.
//
// Períodos aceites:
//   day   — desde o início de hoje
//   week  — últimos 7 dias
//   month — últimos 30 dias
//   all   — desde sempre (por omissão)
// ============================================================

import { Op } from "sequelize";

import {
    Client,
    User,
    University,
    Faculty,
    Course,
    Subject,
    Topic,
    Question,
    Exam,
    ExamAttempt
} from "../models/index.js";


const PERIODS = {
    day: {
        label: "Hoje"
    },
    week: {
        label: "Últimos 7 dias"
    },
    month: {
        label: "Últimos 30 dias"
    },
    all: {
        label: "Tudo"
    }
};


const GRADED_STATUSES = ["submitted", "expired"];


const resolveSince = (periodKey) => {

    if (periodKey === "day") {
        const start = new Date();
        start.setHours(0, 0, 0, 0);
        return start;
    }

    if (periodKey === "week" || periodKey === "month") {
        const days = periodKey === "week" ? 7 : 30;
        return new Date(Date.now() - days * 24 * 60 * 60 * 1000);
    }

    return null;
};


const pad = (n) => String(n).padStart(2, "0");


const dayLabel = (date) =>
    `${pad(date.getDate())}/${pad(date.getMonth() + 1)}`;


const monthLabel = (date) =>
    `${pad(date.getMonth() + 1)}/${String(date.getFullYear()).slice(-2)}`;


// Chave ordenável (cronológica) + rótulo legível,
// para a série temporal sair sempre por ordem de data.
const bucketKey = (date, byMonth) => byMonth
    ? `${date.getFullYear()}-${pad(date.getMonth() + 1)}`
    : `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;


class ReportService {

    async overview(periodKey = "all") {

        const period = PERIODS[periodKey]
            ? periodKey
            : "all";

        const since = resolveSince(period);


        // --------------------------------------------------
        // TOTAIS (sempre sobre a BD inteira)
        // --------------------------------------------------

        const [
            clients,
            users,
            universities,
            faculties,
            courses,
            subjects,
            topics,
            questions,
            exams,
            attempts
        ] = await Promise.all([
            Client.count(),
            User.count(),
            University.count(),
            Faculty.count(),
            Course.count(),
            Subject.count(),
            Topic.count(),
            Question.count(),
            Exam.count(),
            ExamAttempt.count()
        ]);


        // --------------------------------------------------
        // ACTIVIDADE NO PERÍODO ESCOLHIDO
        // --------------------------------------------------

        const attemptWhere = since
            ? { created_at: { [Op.gte]: since } }
            : {};

        const attemptRows =
            await ExamAttempt.findAll({
                where: attemptWhere,
                attributes: [
                    "status",
                    "percentage",
                    "created_at"
                ],
                raw: true
            });


        const attemptsByStatus = {
            submitted: 0,
            in_progress: 0,
            expired: 0,
            cancelled: 0
        };

        let percentageSum = 0;
        let graded = 0;
        let approved = 0;

        for (const row of attemptRows) {

            const status = row.status || "cancelled";

            attemptsByStatus[status] =
                (attemptsByStatus[status] || 0) + 1;

            if (GRADED_STATUSES.includes(status)) {
                const pct = Number(row.percentage || 0);
                percentageSum += pct;
                graded += 1;

                if (pct >= 50) {
                    approved += 1;
                }
            }
        }


        const avgPercentage = graded > 0
            ? Number((percentageSum / graded).toFixed(1))
            : 0;

        const approvalRate = graded > 0
            ? Number(((approved / graded) * 100).toFixed(1))
            : 0;


        const newClients = since
            ? await Client.count({
                where: {
                    createdAt: { [Op.gte]: since }
                }
            })
            : clients;


        // --------------------------------------------------
        // SÉRIE TEMPORAL DE TENTATIVAS (intervalo completo,
        // incluindo dias/meses sem tentativas = 0)
        //   dia/week/month → por dia
        //   all            → por mês
        // --------------------------------------------------

        const byMonth = period === "all";

        const startOfDay = (d) => {
            const x = new Date(d);
            x.setHours(0, 0, 0, 0);
            return x;
        };

        const startOfMonth = (d) =>
            new Date(d.getFullYear(), d.getMonth(), 1);

        const now = new Date();


        // Preenche todos os intervalos do período com 0 e
        // depois soma as tentativas reais por dia/mês.
        const buckets = new Map();

        const register = (date) => {
            const key = bucketKey(date, byMonth);

            if (!buckets.has(key)) {
                buckets.set(key, {
                    sortKey: key,
                    label: byMonth
                        ? monthLabel(date)
                        : dayLabel(date),
                    value: 0
                });
            }
        };


        let cursor;
        const firstDate = attemptRows.length > 0
            ? new Date(
                Math.min(
                    ...attemptRows.map(r =>
                        new Date(r.created_at).getTime()
                    )
                )
            )
            : now;

        if (byMonth) {
            cursor = startOfMonth(firstDate);

            while (cursor <= now) {
                register(cursor);
                cursor = new Date(
                    cursor.getFullYear(),
                    cursor.getMonth() + 1,
                    1
                );
            }

        } else {
            cursor = startOfDay(since || firstDate);
            const end = startOfDay(now);

            while (cursor <= end) {
                register(cursor);
                cursor = new Date(
                    cursor.getTime() + 24 * 60 * 60 * 1000
                );
            }
        }

        for (const row of attemptRows) {
            const date = new Date(row.created_at);
            const key = bucketKey(date, byMonth);
            const bucket = buckets.get(key);

            if (bucket) {
                bucket.value += 1;
            }
        }

        const series = [...buckets.values()]
            .sort((a, b) =>
                a.sortKey.localeCompare(b.sortKey)
            )
            .map(({ label, value }) => ({ label, value }));


        return {
            period,
            periodLabel: PERIODS[period].label,
            since: since ? since.toISOString() : null,

            totals: {
                clients,
                users,
                universities,
                faculties,
                courses,
                subjects,
                topics,
                questions,
                exams,
                attempts
            },

            activity: {
                attemptsInPeriod: attemptRows.length,
                attemptsByStatus,
                graded,
                avgPercentage,
                approved,
                approvalRate,
                newClientsInPeriod: newClients
            },

            series
        };
    }

}


export default new ReportService();
