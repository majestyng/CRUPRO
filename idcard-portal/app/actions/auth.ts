"use server";

import { randomBytes, createHash } from "node:crypto";
import { redirect } from "next/navigation";
import { clearSession, createSession } from "@/lib/auth";
import { isAdminEmail } from "@/lib/config";
import { getDb } from "@/lib/db";
import { sendPasswordResetEmail } from "@/lib/mail";
import { hashPassword, verifyPassword } from "@/lib/password";
import { getAppUrl, BASE_PATH } from "@/lib/config";
import {
  firstIssueMessage,
  loginSchema,
  resetPasswordSchema,
  resetRequestSchema,
  signUpSchema,
} from "@/lib/validation";

const RESET_TTL_MS = 30 * 60 * 1000;

function formValue(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  return typeof value === "string" ? value : undefined;
}

function fail(path: string, message: string): never {
  const separator = path.includes("?") ? "&" : "?";
  redirect(`${path}${separator}error=${encodeURIComponent(message)}`);
}

export async function signUp(formData: FormData): Promise<void> {
  const parsed = signUpSchema.safeParse({
    fullName: formValue(formData, "fullName"),
    email: formValue(formData, "email"),
    password: formValue(formData, "password"),
    confirmPassword: formValue(formData, "confirmPassword"),
  });
  if (!parsed.success) {
    fail("/?tab=signup", firstIssueMessage(parsed.error));
  }

  const { fullName, email, password } = parsed.data;
  const db = getDb();
  const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) {
    fail("/?tab=signup", "An account with this email already exists. Please sign in.");
  }

  const user = await db.user.create({
    data: { email, fullName, passwordHash: await hashPassword(password), role: "STAFF" },
    select: { id: true },
  });
  await createSession(user.id);
  redirect("/dashboard");
}

export async function signIn(formData: FormData): Promise<void> {
  const parsed = loginSchema.safeParse({
    email: formValue(formData, "email"),
    password: formValue(formData, "password"),
  });
  if (!parsed.success) {
    fail("/?tab=login", firstIssueMessage(parsed.error));
  }

  const { email, password } = parsed.data;
  const user = await getDb().user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    fail("/?tab=login", "Invalid email or password.");
  }

  await createSession(user.id);
  redirect("/dashboard");
}

export async function signInAdmin(formData: FormData): Promise<void> {
  const parsed = loginSchema.safeParse({
    email: formValue(formData, "email"),
    password: formValue(formData, "password"),
  });
  if (!parsed.success) {
    fail("/?tab=admin", firstIssueMessage(parsed.error));
  }

  const { email, password } = parsed.data;
  if (!isAdminEmail(email)) {
    fail("/?tab=admin", "403 Forbidden: this email is not an authorised Registry Admin.");
  }

  const db = getDb();
  const user = await db.user.findUnique({ where: { email } });
  if (!user || !(await verifyPassword(password, user.passwordHash))) {
    fail("/?tab=admin", "Invalid email or password.");
  }

  if (user.role !== "ADMIN") {
    await db.user.update({ where: { id: user.id }, data: { role: "ADMIN" } });
  }

  await createSession(user.id);
  redirect("/admin");
}

export async function requestPasswordReset(formData: FormData): Promise<void> {
  const parsed = resetRequestSchema.safeParse({ email: formValue(formData, "email") });
  if (!parsed.success) {
    fail("/forgot-password", firstIssueMessage(parsed.error));
  }

  const db = getDb();
  const user = await db.user.findUnique({ where: { email: parsed.data.email }, select: { id: true, email: true } });

  if (user) {
    const token = randomBytes(32).toString("base64url");
    await db.user.update({
      where: { id: user.id },
      data: {
        resetTokenHash: hashToken(token),
        resetTokenExpiresAt: new Date(Date.now() + RESET_TTL_MS),
      },
    });

    const link = `${getAppUrl()}${BASE_PATH}/reset-password/${token}`;
    try {
      await sendPasswordResetEmail(user.email, link);
    } catch (error) {
      console.error("Password reset email failed:", error);
    }
  }

  redirect("/forgot-password?notice=sent");
}

export async function resetPassword(formData: FormData): Promise<void> {
  const token = formValue(formData, "token") ?? "";
  const parsed = resetPasswordSchema.safeParse({
    token,
    password: formValue(formData, "password"),
    confirmPassword: formValue(formData, "confirmPassword"),
  });
  if (!parsed.success) {
    fail(`/reset-password/${encodeURIComponent(token)}`, firstIssueMessage(parsed.error));
  }

  const db = getDb();
  const user = await db.user.findUnique({
    where: { resetTokenHash: hashToken(parsed.data.token) },
    select: { id: true, resetTokenExpiresAt: true },
  });
  if (!user || !user.resetTokenExpiresAt || user.resetTokenExpiresAt.getTime() < Date.now()) {
    fail("/forgot-password", "This reset link is invalid or has expired. Request a new one.");
  }

  await db.user.update({
    where: { id: user.id },
    data: {
      passwordHash: await hashPassword(parsed.data.password),
      resetTokenHash: null,
      resetTokenExpiresAt: null,
    },
  });

  redirect("/?tab=login&notice=password-reset");
}

export async function signOut(): Promise<void> {
  await clearSession();
  redirect("/");
}

function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}
