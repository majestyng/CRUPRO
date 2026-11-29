import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@prisma/client";
import { ADMIN_EMAILS } from "../lib/config";
import { hashPassword } from "../lib/password";

const connectionString = process.env.DATABASE_URL;
const initialPassword = process.env.ADMIN_SEED_PASSWORD;

if (!connectionString) {
  throw new Error("DATABASE_URL is not set");
}
if (!initialPassword || initialPassword.length < 8) {
  throw new Error("Set ADMIN_SEED_PASSWORD (at least 8 characters) before seeding");
}

const prisma = new PrismaClient({ adapter: new PrismaPg({ connectionString }) });

const ADMIN_NAMES: Record<(typeof ADMIN_EMAILS)[number], string> = {
  "majolat2000@gmail.com": "Majesty",
  "folafeye@gmail.com": "Folafeye",
};

async function main() {
  const passwordHash = await hashPassword(initialPassword as string);

  for (const email of ADMIN_EMAILS) {
    await prisma.user.upsert({
      where: { email },
      create: {
        email,
        fullName: ADMIN_NAMES[email],
        passwordHash,
        role: "ADMIN",
      },
      update: { role: "ADMIN" },
    });
    console.log(`Admin ensured: ${email}`);
  }
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
