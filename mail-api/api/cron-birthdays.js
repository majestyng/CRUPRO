// GET /api/cron-birthdays — runs daily at 00:00 Africa/Lagos (cron "0 23 * * *" UTC).
// Emails every contact whose birthday is today and who has not been greeted yet this year.
// WhatsApp stays a manual action in the dashboard; this job only sends email.
const { getAdmin } = require("../lib/firebase");
const { sendMail, birthdayEmail } = require("../lib/mail");

const LAGOS_OFFSET_MINUTES = 60; // Africa/Lagos is UTC+1 all year (no DST).

function lagosToday() {
  const now = new Date(Date.now() + LAGOS_OFFSET_MINUTES * 60 * 1000);
  return { month: now.getUTCMonth() + 1, day: now.getUTCDate(), year: now.getUTCFullYear() };
}

// Mirrors the month/day parsing used by the browser dashboard.
function parseMonthDay(value) {
  if (!value) return null;
  const str = String(value).trim().replace(/[T\s].*$/, "");

  const iso = str.match(/^(\d{4})[-/.](\d{1,2})[-/.](\d{1,2})/);
  if (iso) return { month: parseInt(iso[2], 10), day: parseInt(iso[3], 10) };

  const slash = str.match(/^(\d{1,2})[-/.](\d{1,2})/);
  if (slash) {
    const p1 = parseInt(slash[1], 10);
    const p2 = parseInt(slash[2], 10);
    return p1 > 12 ? { month: p2, day: p1 } : { month: p1, day: p2 };
  }

  const months = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
  const lower = str.toLowerCase();
  for (let i = 0; i < months.length; i += 1) {
    if (lower.includes(months[i])) {
      const dayMatch = str.match(/\b([1-9]|[12][0-9]|3[01])(st|nd|rd|th)?\b/i);
      if (dayMatch) return { month: i + 1, day: parseInt(dayMatch[1], 10) };
    }
  }
  return null;
}

const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

// Resend allows ~2 requests/second by default; pace sends and retry once on rate limiting.
async function sendWithRetry(message) {
  try {
    return await sendMail(message);
  } catch (error) {
    const text = `${error.message} ${JSON.stringify(error.details ?? {})}`.toLowerCase();
    if (!/rate|too many|429/.test(text)) throw error;
    await sleep(2000);
    return sendMail(message);
  }
}

function defaultWish(name) {
  return `Happy Birthday, ${name}! 🎂🎉\n\nWishing you a joyful and blessed birthday! May your new year be filled with abundant success, sound health, divine favor, and happiness.\n\nWith love from Crawford University's PRO Office ❤️`;
}

function wishFor(contact) {
  const custom = typeof contact.wishMessage === "string" ? contact.wishMessage.trim() : "";
  if (!custom) return defaultWish(contact.name);
  const branded =
    custom.includes("Crawford University's PRO Office") ||
    (custom.includes("Crawford University") && custom.includes("PRO"));
  return branded ? custom : defaultWish(contact.name);
}

module.exports = async function handler(req, res) {
  // Vercel cron calls carry a bearer token when CRON_SECRET is configured.
  const secret = process.env.CRON_SECRET;
  if (secret) {
    const auth = req.headers.authorization || "";
    const fromQuery = req.query && req.query.key;
    if (auth !== `Bearer ${secret}` && fromQuery !== secret) {
      return res.status(401).json({ error: "unauthorized" });
    }
  }

  const today = lagosToday();
  const summary = { date: `${today.year}-${today.month}-${today.day}`, celebrants: 0, sent: 0, skipped: 0, failed: [] };

  try {
    const admin = getAdmin();
    const db = admin.database();
    const contacts = (await db.ref("contacts").get()).val() || {};

    for (const [id, contact] of Object.entries(contacts)) {
      if (!contact || !contact.email || !contact.name) continue;
      const md = parseMonthDay(contact.birthday);
      if (!md || md.month !== today.month || md.day !== today.day) continue;

      summary.celebrants += 1;

      // Never email the same person twice in one year.
      if (contact.lastWishedYear === today.year) {
        summary.skipped += 1;
        continue;
      }

      try {
        const { subject, html, text } = birthdayEmail(contact.name, wishFor(contact));
        await sendWithRetry({ to: contact.email, subject, html, text });
        await db.ref(`contacts/${id}`).update({
          lastWishedYear: today.year,
          lastWishedAt: Date.now(),
          lastWishedType: "email-auto",
        });
        summary.sent += 1;
        await sleep(600);
      } catch (error) {
        console.error(`Birthday email failed for ${contact.email}:`, error);
        summary.failed.push({ email: contact.email, reason: error.message });
      }
    }

    await db.ref("birthdayAutomation/lastRun").set({ at: Date.now(), ...summary });
    return res.status(200).json({ ok: true, ...summary });
  } catch (error) {
    console.error("cron-birthdays failed:", error);
    return res.status(500).json({ error: "server_error", message: error.message, ...summary });
  }
};
