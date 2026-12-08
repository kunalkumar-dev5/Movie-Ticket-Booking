import nodemailer from 'nodemailer';

const sendEmail = async ({ to, subject, body }) => {
    const smtpUser = process.env.SMTP_USER?.trim();
    const smtpPass = process.env.SMTP_PASS?.trim();
    const senderEmail = process.env.SENDER_EMAIL?.trim();

    if (!smtpUser || !smtpPass || !senderEmail) {
        throw new Error('Missing SMTP_USER, SMTP_PASS, or SENDER_EMAIL in environment variables.');
    }

    const transporter = nodemailer.createTransport({
        host: "smtp-relay.brevo.com",
        port: 587,
        auth: {
            user: smtpUser,
            pass: smtpPass,
        },
    });

    const response = await transporter.sendMail({
        from: senderEmail,
        to,
        subject,
        html: body,
    });
    return response;
};

export default sendEmail;
