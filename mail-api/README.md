# CRUPRO Mail API

Serverless endpoints that send email for the Crawford University PRO Office portal, all from
**info@crawfordpro.com.ng** via **Resend**.

| Endpoint | Method | Purpose |
| --- | --- | --- |
| `/api/request-otp` | POST | Emails a 6-digit password-reset code to a staff member of the ID Card Portal. |
| `/api/verify-otp` | POST | Checks the code and sets the new Firebase Auth password. |
| `/api/cron-birthdays` | GET | Runs daily at 00:00 Africa/Lagos and emails every contact whose birthday is today. |

The Firebase project stays on the **Spark (free)** plan — this API lives on Vercel's free Hobby
plan instead of Cloud Functions. WhatsApp birthday wishes remain a manual click in the dashboard;
only email is automated.

---

## One-time setup

### 1. Verify the sending domain in Resend

In the Resend dashboard, add the domain `crawfordpro.com.ng` and publish the DNS records it gives
you (SPF `TXT`, DKIM `CNAME`/`TXT`, and the optional DMARC record) at your DNS host. Wait for the
domain to show **Verified**. Until it does, Resend rejects mail from `info@crawfordpro.com.ng`.

### 2. Create a Firebase service account

Firebase Console → Project settings → **Service accounts** → *Generate new private key*. This
downloads a JSON file. Keep it private; never commit it.

Convert it to a single line for the environment variable:

```powershell
# PowerShell, from the folder holding the downloaded key
[Convert]::ToBase64String([IO.File]::ReadAllBytes(".\cruprosite-firebase-adminsdk.json")) | Set-Clipboard
```

### 3. Deploy to Vercel

```powershell
cd mail-api
npm install
npx vercel@latest login
npx vercel@latest link          # create/link a project named "crupro-mail"
npx vercel@latest env add RESEND_API_KEY production
npx vercel@latest env add FIREBASE_SERVICE_ACCOUNT production   # paste the base64 blob
npx vercel@latest env add CRON_SECRET production                # any long random string
npx vercel@latest deploy --prod
```

Add the same three variables to the **Preview** and **Development** environments if you want to
test outside production.

### 4. Point the front end at the deployment

The portal calls the API through the constant at the top of
`public/idcard/js/landing.js`:

```js
const API_BASE = "https://crupro-mail.vercel.app";
```

If Vercel gives the project a different URL, update that line, then redeploy Firebase Hosting
(`.\deploy.ps1 "chore: update mail API base URL"`).

### 5. Confirm the cron

Vercel Project → **Settings → Cron Jobs** should list `/api/cron-birthdays` on
`0 23 * * *`. That is 23:00 UTC, which is **00:00 in Lagos** (UTC+1, no daylight saving). On the
Hobby plan the job may fire anywhere within that hour.

To test it immediately:

```powershell
curl.exe "https://crupro-mail.vercel.app/api/cron-birthdays?key=YOUR_CRON_SECRET"
```

It returns a JSON summary: `{ ok, date, celebrants, sent, skipped, failed }`.

---

## Environment variables

| Name | Required | Notes |
| --- | --- | --- |
| `RESEND_API_KEY` | yes | Resend API key, begins `re_`. |
| `FIREBASE_SERVICE_ACCOUNT` | yes | Service-account JSON, raw or base64-encoded. |
| `CRON_SECRET` | recommended | Shared secret so only Vercel (or you) can trigger the cron. |
| `FIREBASE_DATABASE_URL` | no | Defaults to `https://cruprosite-default-rtdb.firebaseio.com`. |
| `MAIL_FROM` | no | Defaults to `Crawford University PRO Office <info@crawfordpro.com.ng>`. |
| `MAIL_REPLY_TO` | no | Defaults to `info@crawfordpro.com.ng`. |

## How the pieces behave

**Password reset.** `request-otp` generates a 6-digit code, emails it, and stores only its SHA-256
hash under `idcard/passwordResets/<hashed-email>` with a 15-minute expiry. The endpoint answers
`200` whether or not the account exists, so it cannot be used to discover which emails are
registered. One code per minute and five per hour per address. `verify-otp` compares the hash in
constant time, allows five wrong attempts, sets the new password through the Admin SDK, and revokes
existing refresh tokens so other devices are signed out.

**Birthday emails.** The cron reads `contacts`, matches today's month and day in Lagos time using
the same lenient date parsing as the dashboard, and skips anyone whose `lastWishedYear` already
equals the current year — so a contact is never emailed twice, and a manual greeting sent earlier
suppresses the automatic one. After each send it writes `lastWishedType: "email-auto"`. A summary of
the last run is stored at `birthdayAutomation/lastRun`.

**Security rules.** `idcard/passwordResets` and `birthdayAutomation` are closed to all client
access in `database.rules.json`; only the Admin SDK (which bypasses rules) touches them.
