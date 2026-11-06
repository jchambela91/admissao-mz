import "dotenv/config";
import nodemailer from "nodemailer";
import emailService from "../src/services/emailService.js";

const args = process.argv.slice(2);
const useEthereal = args.includes("--ethereal");
const to = args.find((arg) => arg.includes("@")) || process.env.SMTP_TEST_TO;

if (!to) {
    console.error(
        "Uso: npm run email:test -- destino@exemplo.com [--ethereal]"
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
        "SMTP não configurado. Defina SMTP_HOST e SMTP_FROM no backend/.env."
    );
    process.exit(1);
}

const signupUrl =
    `${(process.env.APP_URL || "http://localhost:5173").replace(/\/+$/, "")}` +
    "/cadastro?ref=teste-de-email";

const result = await emailService.sendRecommendationInvite({
    to,
    name: "Estudante de Teste",
    referrerName: "Admissão MZ",
    signupUrl
});

console.log("Email aceite pelo servidor SMTP:", result.sent);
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
