import nodemailer from "nodemailer";

const readConfig = () => {

    const port = Number(process.env.SMTP_PORT || 587);

    return {
        host: (process.env.SMTP_HOST || "").trim(),
        port: Number.isInteger(port) && port > 0 ? port : 587,
        secure:
            String(process.env.SMTP_SECURE || "").toLowerCase() === "true" ||
            port === 465,
        user: (process.env.SMTP_USER || "").trim(),
        pass: process.env.SMTP_PASS || "",
        from: (process.env.SMTP_FROM || process.env.SMTP_USER || "").trim()
    };
};

const escapeHtml = (value) =>
    String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

class EmailService {

    createTransport() {

        const config = readConfig();

        return nodemailer.createTransport({
            host: config.host,
            port: config.port,
            secure: config.secure,
            auth: config.user
                ? {
                    user: config.user,
                    pass: config.pass
                }
                : undefined
        });
    }


    // Código de confirmação do cadastro (email).
    async sendVerificationCode({ to, name, code }) {

        const config = readConfig();

        if (!config.host || !config.from) {
            return {
                sent: false,
                skipped: true
            };
        }

        const transporter = this.createTransport();

        const safeName = escapeHtml(name || "Estudante");
        const safeCode = escapeHtml(code);

        const subject = "Admissão MZ — confirme o seu cadastro";

        const text = [
            `Olá ${name || "Estudante"},`,
            "",
            `O seu código de confirmação é ${code}.`,
            "O código é válido durante 10 minutos.",
            "",
            "Se não pediu este cadastro, ignore este email."
        ].join("\n");

        const html = `
            <div style="font-family:Arial,Helvetica,sans-serif;background:#f3f8fb;padding:32px 16px;color:#1f2937;">
                <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e6edf2;border-radius:16px;padding:32px;">
                    <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:1px;color:#1682b7;">ADMISSÃO MZ</p>
                    <h1 style="margin:0 0 16px;font-size:22px;color:#122d4a;">Olá ${safeName},</h1>
                    <p style="margin:0 0 18px;font-size:15px;line-height:1.6;color:#4e677b;">
                        Use o código abaixo para confirmar o seu cadastro.
                    </p>
                    <p style="margin:0 0 22px;font-size:34px;font-weight:800;letter-spacing:8px;color:#122d4a;">${safeCode}</p>
                    <p style="margin:0;font-size:13px;line-height:1.6;color:#8a9dae;">
                        O código é válido durante 10 minutos. Se não pediu este cadastro, ignore este email.
                    </p>
                </div>
            </div>
        `;

        const info = await transporter.sendMail({
            from: config.from,
            to,
            subject,
            text,
            html
        });

        return {
            sent: true,
            skipped: false,
            messageId: info.messageId
        };
    }


    isConfigured() {

        const config = readConfig();

        return Boolean(config.host && config.from);
    }

    async sendRecommendationInvite({
        to,
        name,
        referrerName,
        signupUrl
    }) {

        const config = readConfig();

        if (!config.host || !config.from) {
            return {
                sent: false,
                skipped: true
            };
        }

        const transporter = nodemailer.createTransport({
            host: config.host,
            port: config.port,
            secure: config.secure,
            auth: config.user
                ? {
                    user: config.user,
                    pass: config.pass
                }
                : undefined
        });

        const safeName = escapeHtml(name);
        const safeReferrer = escapeHtml(referrerName);
        const safeUrl = escapeHtml(signupUrl);

        const subject =
            `${referrerName} convidou-o para a Admissão MZ`;

        const text = [
            `Olá ${name},`,
            "",
            `${referrerName} recomendou a plataforma Admissão MZ e criou um convite para si.`,
            "Crie a sua conta através deste link:",
            signupUrl,
            "",
            "Se não esperava este convite, pode ignorar este email."
        ].join("\n");

        const html = `
            <div style="font-family:Arial,Helvetica,sans-serif;background:#f3f8fb;padding:32px 16px;color:#1f2937;">
                <div style="max-width:520px;margin:0 auto;background:#ffffff;border:1px solid #e6edf2;border-radius:16px;padding:32px;">
                    <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:1px;color:#1682b7;">ADMISSÃO MZ</p>
                    <h1 style="margin:0 0 16px;font-size:22px;color:#122d4a;">Olá ${safeName},</h1>
                    <p style="margin:0 0 12px;font-size:15px;line-height:1.6;color:#4e677b;">
                        <strong>${safeReferrer}</strong> recomendou a plataforma Admissão MZ e criou um convite para si.
                    </p>
                    <p style="margin:0 0 24px;font-size:15px;line-height:1.6;color:#4e677b;">
                        Crie a sua conta para aceder a exames, materiais de estudo e muito mais.
                    </p>
                    <a href="${safeUrl}" style="display:inline-block;background:#1682b7;color:#ffffff;text-decoration:none;font-weight:700;font-size:15px;padding:12px 22px;border-radius:9px;">
                        Criar a minha conta
                    </a>
                    <p style="margin:24px 0 0;font-size:12px;line-height:1.6;color:#8a9dae;word-break:break-all;">
                        Ou copie este link: ${safeUrl}
                    </p>
                </div>
            </div>
        `;

        const info = await transporter.sendMail({
            from: config.from,
            to,
            subject,
            text,
            html
        });

        return {
            sent: true,
            skipped: false,
            messageId: info.messageId,
            response: info.response
        };
    }
}

export default new EmailService();
