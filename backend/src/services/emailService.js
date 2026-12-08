import nodemailer from "nodemailer";

// =====================================================
// EMAIL — ADMISSÃO MZ (admissaomz.co.mz)
//
// Entrega o código de confirmação do cadastro (/cadastro) e
// os convites de recomendação, por SMTP.
//
// O envio é sempre real, tal como no SMS: sem SMTP
// configurado o pedido falha com 503, para nunca se aceitar
// um cadastro cujo código nunca chegou ao aluno.
//
// Variáveis de ambiente (backend/.env):
//   SMTP_HOST        mail.admissaomz.co.mz (ou outro relay)
//   SMTP_PORT        465 (SSL) ou 587 (STARTTLS)
//   SMTP_SECURE      true com 465; false com 587
//   SMTP_USER        no-reply@admissaomz.co.mz
//   SMTP_PASS        password da caixa
//   SMTP_FROM        no-reply@admissaomz.co.mz
//   SMTP_FROM_NAME   opcional; nome mostrado (Admissão MZ)
// =====================================================

const DEFAULT_FROM_NAME = "Admissão MZ";

const readConfig = () => {

    const port = Number(process.env.SMTP_PORT || 587);

    const safePort = Number.isInteger(port) && port > 0 ? port : 587;

    const from = (process.env.SMTP_FROM || process.env.SMTP_USER || "").trim();

    const fromName = (process.env.SMTP_FROM_NAME || DEFAULT_FROM_NAME).trim();

    // SMTP_FROM pode vir como "Nome <email>" ou apenas "email".
    const hasName = from.includes("<") && from.includes(">");

    const address = hasName
        ? from.slice(from.indexOf("<") + 1, from.lastIndexOf(">")).trim()
        : from;

    return {
        host: (process.env.SMTP_HOST || "").trim(),
        port: safePort,
        secure:
            String(process.env.SMTP_SECURE || "").toLowerCase() === "true" ||
            safePort === 465,
        user: (process.env.SMTP_USER || "").trim(),
        pass: process.env.SMTP_PASS || "",
        address,
        from: address
            ? hasName
                ? from
                : `${fromName} <${address}>`
            : ""
    };
};

const notConfigured = () =>
    Object.assign(
        new Error(
            "O envio de email ainda não está configurado. Receba o código por SMS ou contacte o suporte."
        ),
        { status: 503 }
    );

const escapeHtml = (value) =>
    String(value ?? "")
        .replace(/&/g, "&amp;")
        .replace(/</g, "&lt;")
        .replace(/>/g, "&gt;")
        .replace(/"/g, "&quot;")
        .replace(/'/g, "&#39;");

class EmailService {

    createTransport(config = readConfig()) {

        return nodemailer.createTransport({
            host: config.host,
            port: config.port,
            secure: config.secure,

            // O nodemailer apresenta-se por omissão com o nome da máquina
            // local ([192.168.x.x]), o que os filtros de spam penalizam.
            // O HELO/EHLO passa a ser o do servidor de correio do domínio.
            name: config.host || undefined,

            auth: config.user
                ? {
                    user: config.user,
                    pass: config.pass
                }
                : undefined,
            // Sem limites, uma porta bloqueada deixaria o pedido do
            // aluno pendurado até o browser desistir.
            connectionTimeout: 15000,
            greetingTimeout: 15000,
            socketTimeout: 20000
        });
    }


    isConfigured() {

        const config = readConfig();

        return Boolean(config.host && config.address);
    }


    requireConfig() {

        const config = readConfig();

        if (!config.host || !config.address) {
            throw notConfigured();
        }

        return config;
    }


    // Confirma ligação e credenciais sem enviar mensagem.
    async verify() {

        const config = this.requireConfig();

        const transporter = this.createTransport(config);

        try {
            await transporter.verify();
        } catch (error) {

            console.error(
                `[EMAIL] ligação SMTP falhou em ${config.host}:${config.port}: ${error.code || ""} ${error.message}`
            );

            throw Object.assign(
                new Error(
                    "Não foi possível ligar ao servidor de email. Verifique as credenciais SMTP."
                ),
                { status: 502 }
            );
        }

        return {
            ok: true,
            provider: "smtp",
            host: config.host,
            port: config.port,
            secure: config.secure,
            user: config.user,
            from: config.from
        };
    }


    async send({ to, subject, text, html, replyTo }) {

        const config = this.requireConfig();

        const recipient = String(to || "").trim();

        if (!recipient.includes("@")) {

            throw Object.assign(
                new Error("O email de destino é inválido."),
                { status: 400 }
            );
        }

        const transporter = this.createTransport(config);

        let info;

        try {

            info = await transporter.sendMail({
                from: config.from,
                to: recipient,
                replyTo: replyTo || undefined,
                subject,
                text,
                html
            });

        } catch (error) {

            console.error(
                `[EMAIL] envio para ${recipient} falhou: ${error.code || ""} ${error.response || error.message}`
            );

            throw Object.assign(
                new Error(
                    "Não foi possível enviar o email. Tente novamente ou receba o código por SMS."
                ),
                { status: 502 }
            );
        }

        // console.log(`[EMAIL] enviado para ${recipient} via SMTP (${info.messageId})`);
        console.log("[EMAIL] RESULTADO DO ENVIO:", {
    recipient,
    messageId: info.messageId,
    response: info.response,
    accepted: info.accepted,
    rejected: info.rejected,
    pending: info.pending
});

        return {
            sent: true,
            skipped: false,
            provider: "smtp",
            messageId: info.messageId,
            response: info.response
        };
    }


    // Mensagem do formulário público /contacto.
    // Vai para a caixa da equipa com o email do visitante
    // em Reply-To, para se poder responder directamente.
    async sendContactMessage({ name, email, subject, message }) {

        const inbox = (
            process.env.CONTACT_INBOX || "info@admissaomz.co.mz"
        ).trim();

        const cleanName = String(name || "").trim();
        const cleanEmail = String(email || "").trim();
        const cleanSubject =
            String(subject || "").trim() || "Contacto pelo website";
        const cleanMessage = String(message || "").trim();

        const mailSubject = `[Contacto] ${cleanSubject}`;

        const text = [
            "Nova mensagem do formulário de contacto do website.",
            "",
            `Nome: ${cleanName}`,
            `Email: ${cleanEmail}`,
            `Assunto: ${cleanSubject}`,
            "",
            "Mensagem:",
            cleanMessage
        ].join("\n");

        const safeName = escapeHtml(cleanName);
        const safeEmail = escapeHtml(cleanEmail);
        const safeSubject = escapeHtml(cleanSubject);
        const safeMessage = escapeHtml(cleanMessage).replace(/\n/g, "<br>");

        const html = `
            <div style="font-family:Arial,Helvetica,sans-serif;background:#f3f8fb;padding:32px 16px;color:#1f2937;">
                <div style="max-width:560px;margin:0 auto;background:#ffffff;border:1px solid #e6edf2;border-radius:16px;padding:32px;">
                    <p style="margin:0 0 8px;font-size:12px;font-weight:700;letter-spacing:1px;color:#1682b7;">ADMISSÃO MZ · CONTACTO</p>
                    <h1 style="margin:0 0 16px;font-size:20px;color:#122d4a;">${safeSubject}</h1>
                    <p style="margin:0 0 4px;font-size:14px;color:#4e677b;"><strong>Nome:</strong> ${safeName}</p>
                    <p style="margin:0 0 18px;font-size:14px;color:#4e677b;"><strong>Email:</strong> ${safeEmail}</p>
                    <div style="margin:0;padding:16px;background:#f6fafc;border-left:3px solid #1682b7;border-radius:8px;font-size:14px;line-height:1.6;color:#173653;">
                        ${safeMessage}
                    </div>
                    <p style="margin:18px 0 0;font-size:12px;line-height:1.6;color:#8a9dae;">
                        Responda a este email para falar directamente com ${safeName}.
                    </p>
                </div>
            </div>
        `;

        return this.send({
            to: inbox,
            replyTo: cleanEmail,
            subject: mailSubject,
            text,
            html
        });
    }


    // Código de confirmação do cadastro (email).
    async sendVerificationCode({ to, name, code }) {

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

        return this.send({
            to,
            subject,
            text,
            html
        });
    }


    async sendRecommendationInvite({
        to,
        name,
        referrerName,
        signupUrl
    }) {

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

        return this.send({
            to,
            subject,
            text,
            html
        });
    }
}

export default new EmailService();
