import nodemailer from "nodemailer";

export async function sendPasswordResetEmail(to: string, link: string): Promise<void> {
  const host = process.env.SMTP_HOST;
  if (!host) {
    throw new Error("SMTP_HOST is not configured");
  }

  const port = Number(process.env.SMTP_PORT ?? 587);
  const transporter = nodemailer.createTransport({
    host,
    port,
    secure: port === 465,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });

  await transporter.sendMail({
    from: process.env.SMTP_FROM ?? process.env.SMTP_USER,
    to,
    subject: "Reset your Crawford University ID Card portal password",
    text: `We received a request to reset your password.\n\nReset it here (valid for 30 minutes):\n${link}\n\nIf you did not request this, you can ignore this email.`,
  });
}
