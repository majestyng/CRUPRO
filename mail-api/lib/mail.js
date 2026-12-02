// lib/mail.js — Resend client, sender identity, CORS helpers and email templates.
const { Resend } = require("resend");

const FROM = process.env.MAIL_FROM || "Crawford University PRO Office <info@crawfordpro.com.ng>";
const REPLY_TO = process.env.MAIL_REPLY_TO || "info@crawfordpro.com.ng";

const ALLOWED_ORIGINS = [
  "https://crawfordpro.com.ng",
  "https://www.crawfordpro.com.ng",
  "https://cruprosite.web.app",
  "https://cruprosite.firebaseapp.com",
];

let client;
function resend() {
  if (!client) {
    if (!process.env.RESEND_API_KEY) throw new Error("RESEND_API_KEY env var is not set.");
    client = new Resend(process.env.RESEND_API_KEY);
  }
  return client;
}

async function sendMail({ to, subject, html, text }) {
  const { data, error } = await resend().emails.send({
    from: FROM,
    to: [to],
    replyTo: REPLY_TO,
    subject,
    html,
    text,
  });
  if (error) {
    const err = new Error(error.message || "Resend error");
    err.details = error;
    throw err;
  }
  return data;
}

function applyCors(req, res) {
  const origin = req.headers.origin;
  if (origin && ALLOWED_ORIGINS.includes(origin)) {
    res.setHeader("Access-Control-Allow-Origin", origin);
    res.setHeader("Vary", "Origin");
  }
  res.setHeader("Access-Control-Allow-Methods", "POST, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Access-Control-Max-Age", "86400");
  if (req.method === "OPTIONS") {
    res.status(204).end();
    return true;
  }
  return false;
}

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (ch) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[ch]);
}

function shell(inner) {
  return `<!DOCTYPE html><html><body style="margin:0;padding:0;background:#f4f5fb;font-family:Arial,Helvetica,sans-serif;color:#1e293b">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f4f5fb;padding:28px 12px">
<tr><td align="center">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border-radius:14px;overflow:hidden;box-shadow:0 6px 24px rgba(30,41,59,0.08)">
<tr><td style="background:linear-gradient(135deg,#667eea 0%,#764ba2 100%);background-color:#667eea;padding:22px 28px;color:#ffffff">
<div style="font-size:18px;font-weight:bold">Crawford University</div>
<div style="font-size:13px;opacity:0.9">PRO Office</div>
</td></tr>
<tr><td style="padding:28px">${inner}</td></tr>
<tr><td style="padding:16px 28px;background:#f8fafc;color:#64748b;font-size:12px;text-align:center">
&copy; Crawford University's PRO Office &middot; Faith City, Igbesa, Ogun State
</td></tr>
</table></td></tr></table></body></html>`;
}

function otpEmail(code) {
  const html = shell(`
    <h2 style="margin:0 0 12px;font-size:20px;color:#1e293b">Reset your ID Card Portal password</h2>
    <p style="margin:0 0 18px;line-height:1.6">Use the code below to reset your password. It expires in <strong>15 minutes</strong>.</p>
    <div style="font-size:34px;letter-spacing:10px;font-weight:bold;text-align:center;background:#eef2ff;color:#3730a3;border-radius:10px;padding:18px 0;margin:0 0 18px">${esc(code)}</div>
    <p style="margin:0;line-height:1.6;color:#64748b;font-size:13px">If you did not request this, you can ignore this email. Your password will not change.</p>`);
  const text = `Your Crawford University ID Card Portal reset code is ${code}. It expires in 15 minutes. If you did not request this, ignore this email.`;
  return { subject: `${code} is your ID Card Portal reset code`, html, text };
}

function birthdayEmail(name, message) {
  const paragraphs = String(message)
    .split(/\n{2,}/)
    .map((p) => `<p style="margin:0 0 14px;line-height:1.7;font-size:15px">${esc(p).replace(/\n/g, "<br>")}</p>`)
    .join("");
  const html = shell(`
    <div style="text-align:center;font-size:44px;margin:0 0 6px">🎂🎉</div>
    ${paragraphs}`);
  return { subject: `Happy Birthday, ${name}! 🎂`, html, text: String(message) };
}

module.exports = { sendMail, applyCors, otpEmail, birthdayEmail };
