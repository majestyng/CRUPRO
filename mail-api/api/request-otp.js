// POST /api/request-otp  { email }
// Emails a 6-digit reset code from info@crawfordpro.com.ng via Resend.
// Always answers 200 for valid input so the endpoint cannot be used to enumerate accounts.
const crypto = require("crypto");
const { getAdmin } = require("../lib/firebase");
const { sendMail, applyCors, otpEmail } = require("../lib/mail");

const TTL_MS = 15 * 60 * 1000;      // code lifetime
const MIN_GAP_MS = 60 * 1000;       // minimum time between requests for one email
const MAX_PER_HOUR = 5;

function emailKey(email) {
  return crypto.createHash("sha256").update(email).digest("hex").slice(0, 40);
}

function hashCode(code, email) {
  return crypto.createHash("sha256").update(`${email}:${code}`).digest("hex");
}

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== "POST") return res.status(405).json({ error: "method_not_allowed" });

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const email = String(body.email || "").trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 120) {
    return res.status(400).json({ error: "invalid_email", message: "Enter a valid email address." });
  }

  try {
    const admin = getAdmin();
    const db = admin.database();
    const node = db.ref(`idcard/passwordResets/${emailKey(email)}`);
    const now = Date.now();

    const existing = (await node.get()).val();
    if (existing) {
      if (existing.sentAt && now - existing.sentAt < MIN_GAP_MS) {
        return res.status(429).json({ error: "rate_limited" });
      }
      const windowStart = existing.windowStart ?? 0;
      const sentCount = existing.sentCount ?? 0;
      if (now - windowStart < 60 * 60 * 1000 && sentCount >= MAX_PER_HOUR) {
        return res.status(429).json({ error: "rate_limited" });
      }
    }

    // Does this account exist? Don't tell the caller either way.
    let userExists = true;
    try {
      await admin.auth().getUserByEmail(email);
    } catch (err) {
      if (err?.code === "auth/user-not-found") userExists = false;
      else throw err;
    }

    const freshWindow = !existing || now - (existing.windowStart ?? 0) >= 60 * 60 * 1000;
    const record = {
      sentAt: now,
      windowStart: freshWindow ? now : existing.windowStart,
      sentCount: freshWindow ? 1 : (existing.sentCount ?? 0) + 1,
    };

    if (userExists) {
      const code = String(crypto.randomInt(0, 1000000)).padStart(6, "0");
      const { subject, html, text } = otpEmail(code);
      await sendMail({ to: email, subject, html, text });
      record.codeHash = hashCode(code, email);
      record.expiresAt = now + TTL_MS;
      record.attempts = 0;
    }

    await node.set(record);
    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("request-otp failed:", error);
    return res.status(500).json({ error: "server_error", message: "Could not send the code. Please try again." });
  }
};
