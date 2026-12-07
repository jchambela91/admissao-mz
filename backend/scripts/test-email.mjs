import "dotenv/config";
import nodemailer from "nodemailer";
import emailService from "../src/services/emailService.js";

// =====================================================
// Teste do canal de email (SMTP) antes de publicar.
//
//   npm run email:test -- aluno@exemplo.com              convite
//   npm run email:test -- aluno@exemplo.com --code       código do /cadastro
//   npm run email:test -- aluno@exemplo.com --ethereal   SMTP descartável
//
// Confirma a ligação SMTP e só depois envia, para separar
// erro de credenciais de erro de entrega.
// =====================================================

const args = process.argv.slice(2);
const useEthereal = args.includes("--ethereal");
const wantsCode = args.includes("--code");
const to = args.find((arg) => arg.includes("@")) || process.env.SMTP_TEST_TO;

if (!to) {
    console.error(
        "Uso: npm run email:test -- destino@exemplo.com [--code] [--ethereal]"
    );
    process.exit(1);
}

if (useEthereal) {

    const account = await nodemailer.createTestAccount();

    process.env.SMTP_HOST = account.smtp.host;
    process.env.SMTP_PORT = String(account.smtp.port);
    process.env.SMTP_SECURE = String(account.smtp.secure);
    process.env.SMTP_USER = account.user;
    process.env.SMTP_PASS = account.pass;
    process.env.SMTP_FROM = `Admissão MZ <${account.user}>`;

    console.log(
        `SMTP de teste (Ethereal): ${account.smtp.host}:${account.smtp.port}`
    );
}

if (!emailService.isConfigured()) {

    console.error(
"SMTP não configurado. Preencha SMTP_HOST, SMTP_USER, SMTP_PASS e SMTP_FROM no backend/.env."
    );
    process.exit(1);
}

try {

    const check = await emailService.verify();

    console.log(
        `Ligação SMTP OK: ${check.host}:${check.port} (secure: ${check.secure})`
    );
    console.log(`Remetente: ${check.from}`);

} catch (error) {

    console.error("Ligação SMTP falhou:", error.message);
    process.exit(1);
}

let result;

if (wantsCode) {

    result = await emailService.sendVerificationCode({
        to,
        name: "Estudante de Teste",
        code: "123456"
    });

    console.log(`Código de confirmação enviado para ${to}`);

} else {

    const signupUrl =
        `${(process.env.APP_URL || "https://www.admissaomz.co.mz").replace(/\/+$/, "")}` +
        "/cadastro?ref=teste-de-email";

    result = await emailService.sendRecommendationInvite({
        to,
        name: "Estudante de Teste",
        referrerName: "Admissão MZ",
        signupUrl
    });

    console.log(`Convite enviado para ${to}`);
}

console.log("messageId:", result.messageId);

if (useEthereal) {

    const previewUrl = nodemailer.getTestMessageUrl({
        messageId: result.messageId,
        response: result.response
    });

    if (previewUrl) {
        console.log("Preview do email:", previewUrl);
    }
}
