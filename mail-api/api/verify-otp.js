// POST /api/verify-otp  { email, code, password }
// Checks the 6-digit code and, if correct, sets the new password with firebase-admin.
const crypto = require("crypto");
const { getAdmin } = require("../lib/firebase");
const { applyCors } = require("../lib/mail");

const MAX_ATTEMPTS = 5;

function emailKey(email) {
  return crypto.createHash("sha256").update(email).digest("hex").slice(0, 40);
}

function hashCode(code, email) {
  return crypto.createHash("sha256").update(`${email}:${code}`).digest("hex");
}

function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  return ba.length === bb.length && crypto.timingSafeEqual(ba, bb);
}

module.exports = async function handler(req, res) {
  if (applyCors(req, res)) return;
  if (req.method !== "POST") return res.status(405).json({ error: "method_not_allowed" });

  const body = typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
  const email = String(body.email || "").trim().toLowerCase();
  const code = String(body.code || "").trim();
  const password = String(body.password || "");

  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return res.status(400).json({ error: "invalid_email" });
  if (!/^\d{6}$/.test(code)) return res.status(400).json({ error: "invalid_code" });
  if (password.length < 8 || password.length > 128 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) {
    return res.status(400).json({
      error: "weak_password",
      message: "Password must be at least 8 characters, with a letter and a number.",
    });
  }

  try {
    const admin = getAdmin();
    const node = admin.database().ref(`idcard/passwordResets/${emailKey(email)}`);
    const record = (await node.get()).val();

    if (!record || !record.codeHash) return res.status(400).json({ error: "no_request" });
    if (Date.now() > record.expiresAt) {
      await node.update({ codeHash: null, expiresAt: null });
      return res.status(400).json({ error: "expired" });
    }
    // Count this attempt atomically BEFORE checking, so parallel guesses cannot bypass the limit.
    const tx = await node.child("attempts").transaction((n) => (n ?? 0) + 1);
    if (tx.snapshot.val() > MAX_ATTEMPTS) {
      await node.update({ codeHash: null, expiresAt: null });
      return res.status(400).json({ error: "too_many_attempts" });
    }

    if (!safeEqual(hashCode(code, email), record.codeHash)) {
      return res.status(400).json({ error: "invalid_code" });
    }

    const user = await admin.auth().getUserByEmail(email);
    await admin.auth().updateUser(user.uid, { password });
    // Sign the user out of other devices after a reset.
    await admin.auth().revokeRefreshTokens(user.uid);
    await node.update({ codeHash: null, expiresAt: null, attempts: 0, resetAt: Date.now() });

    return res.status(200).json({ ok: true });
  } catch (error) {
    console.error("verify-otp failed:", error);
    return res.status(500).json({ error: "server_error", message: "Could not reset your password. Please try again." });
  }
};
