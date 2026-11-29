# Crawford University Staff ID Card Portal

Served at `https://crawfordpro.com.ng/idcard`. Next.js 16 (App Router, `basePath: /idcard`), TypeScript, Tailwind CSS 4, Prisma 7 with PostgreSQL (Supabase compatible), Zod validation everywhere.

## Routes

| Path | Access | Purpose |
| --- | --- | --- |
| `/idcard` | Public | Staff Sign Up, Staff Login, Admin Login tabs |
| `/idcard/forgot-password` | Public | Request a password reset link (30 min) |
| `/idcard/reset-password/[token]` | Token | Set a new password |
| `/idcard/dashboard` | Signed-in users | Application form, live preview, status, printable card |
| `/idcard/dashboard/print` | Approved staff | CR80 print view or A4 cut-guide sheet (`?layout=a4`) |
| `/idcard/admin` | Whitelisted admins only | Review queue, approve / request changes / reject / revoke, audit trail |
| `/idcard/verify/[token]` | Public | QR verification page |
| `/idcard/api/verify/[token]` | Public | JSON verification |
| `/idcard/api/admin/applications` | Whitelisted admins only | JSON queue (`?status=&q=`) |

Static card templates live in the repository root at `public/idcard/templates/` and are served by Firebase Hosting at `/idcard/templates/*`.

## Security

- Admin whitelist: `majolat2000@gmail.com` and `folafeye@gmail.com` (`lib/config.ts`). Admin login rejects any other email with 403. Every admin page, server action and API route re-checks the session user's role and whitelist entry.
- Passwords: salted scrypt. Sessions: HS256 JWT in an httpOnly, SameSite=Lax cookie, 7 days.
- Reset tokens are stored hashed (SHA-256) with a 30-minute expiry.
- Every server action and API input is validated with Zod.

## Local setup

1. Create `.env` in this folder (never commit it):

   ```
   DATABASE_URL=postgresql://...            # Supabase pooled or direct connection string
   SESSION_SECRET=<at least 32 random characters>
   APP_URL=http://localhost:3000
   SMTP_HOST=...        # needed for password reset emails
   SMTP_PORT=587
   SMTP_USER=...
   SMTP_PASS=...
   SMTP_FROM=...
   ADMIN_SEED_PASSWORD=<initial password for the two admin accounts>
   ```

2. Apply the schema and seed the admins:

   ```
   npm install
   npx prisma migrate deploy
   npx tsx prisma/seed.ts
   ```

3. Run `npm run dev`. Open `http://localhost:3000/idcard`.

Note: `/idcard/templates/*` is served by Firebase Hosting in production, not by Next.js, so card background images appear only after deployment (or when the root `public/` folder is served alongside the app).

## Deployment

Production runs on **Firebase App Hosting** (server runtime). Firebase Hosting routes `/idcard/**` to this backend. Prerequisites:

1. Upgrade the `cruprosite` Firebase project to the Blaze plan (App Hosting requires it).
2. Create the secrets:

   ```
   firebase apphosting:secrets:set idcard-database-url
   firebase apphosting:secrets:set idcard-session-secret
   firebase apphosting:secrets:set idcard-smtp-user
   firebase apphosting:secrets:set idcard-smtp-pass
   ```

3. Create the backend (`idcard-portal`) and connect it to the GitHub repo `majolat2000/CRUPRO`, root directory `idcard-portal`, branch `main`.
4. Add the rewrite in the root `firebase.json` before the catch-all:

   ```json
   { "source": "/idcard/**", "run": { "serviceId": "idcard-portal", "region": "us-central1" } }
   ```

   and remove the old `public/idcard/index.html` placeholder so it stops shadowing `/idcard`.
5. Run the migration against Supabase once: `npx prisma migrate deploy` with the production `DATABASE_URL`, then `npx tsx prisma/seed.ts` with `ADMIN_SEED_PASSWORD` set.

## Printing

Open the card at `/idcard/dashboard`, then **Print ID Card**. CR80 size is `85.6 × 53.98 mm` (1011 × 638 px at 300 DPI). In the print dialog choose **Save as PDF** for a print-ready PDF, with margins set to None, scale 100%, and headers and footers off.
