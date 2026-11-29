"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireAdmin } from "@/lib/auth";
import { getDb } from "@/lib/db";
import {
  decisionIdSchema,
  decisionNoteSchema,
  firstIssueMessage,
} from "@/lib/validation";
import { ADMIN_PATH } from "@/lib/paths";

function formValue(formData: FormData, key: string): string | undefined {
  const value = formData.get(key);
  return typeof value === "string" ? value : undefined;
}

function backToQueue(applicationId: string | undefined, params: Record<string, string>): never {
  const query = new URLSearchParams({ ...params, ...(applicationId ? { id: applicationId } : {}) });
  redirect(`${ADMIN_PATH}?${query.toString()}`);
}

export async function approveApplication(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const parsed = decisionIdSchema.safeParse({ applicationId: formValue(formData, "applicationId") });
  if (!parsed.success) {
    backToQueue(undefined, { error: firstIssueMessage(parsed.error) });
  }
  const { applicationId } = parsed.data;

  const db = getDb();
  const app = await db.idApplication.findUnique({ where: { id: applicationId } });
  if (!app || app.status !== "SUBMITTED") {
    backToQueue(applicationId, { error: "Only submitted applications can be approved." });
  }

  await db.$transaction([
    db.idApplication.update({
      where: { id: applicationId },
      data: {
        status: "APPROVED",
        issuedAt: new Date(),
        verificationToken: app.verificationToken ?? randomUUID(),
        feedback: null,
      },
    }),
    db.auditLog.create({
      data: { actorId: admin.id, applicationId, action: "APPROVED" },
    }),
  ]);

  revalidatePath(ADMIN_PATH);
  backToQueue(applicationId, { notice: "approved" });
}

export async function requestChanges(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const parsed = decisionNoteSchema.safeParse({
    applicationId: formValue(formData, "applicationId"),
    note: formValue(formData, "note"),
  });
  if (!parsed.success) {
    backToQueue(formValue(formData, "applicationId"), { error: firstIssueMessage(parsed.error) });
  }
  const { applicationId, note } = parsed.data;

  const db = getDb();
  const app = await db.idApplication.findUnique({ where: { id: applicationId }, select: { status: true } });
  if (!app || app.status !== "SUBMITTED") {
    backToQueue(applicationId, { error: "Only submitted applications can receive change requests." });
  }

  await db.$transaction([
    db.idApplication.update({
      where: { id: applicationId },
      data: { status: "CHANGES_REQUESTED", feedback: note },
    }),
    db.auditLog.create({
      data: { actorId: admin.id, applicationId, action: "CHANGES_REQUESTED", note },
    }),
  ]);

  revalidatePath(ADMIN_PATH);
  backToQueue(applicationId, { notice: "changes-requested" });
}

export async function rejectApplication(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const parsed = decisionNoteSchema.safeParse({
    applicationId: formValue(formData, "applicationId"),
    note: formValue(formData, "note"),
  });
  if (!parsed.success) {
    backToQueue(formValue(formData, "applicationId"), { error: firstIssueMessage(parsed.error) });
  }
  const { applicationId, note } = parsed.data;

  const db = getDb();
  const app = await db.idApplication.findUnique({ where: { id: applicationId }, select: { status: true } });
  if (!app || app.status !== "SUBMITTED") {
    backToQueue(applicationId, { error: "Only submitted applications can be rejected." });
  }

  await db.$transaction([
    db.idApplication.update({
      where: { id: applicationId },
      data: { status: "REJECTED", feedback: note },
    }),
    db.auditLog.create({
      data: { actorId: admin.id, applicationId, action: "REJECTED", note },
    }),
  ]);

  revalidatePath(ADMIN_PATH);
  backToQueue(applicationId, { notice: "rejected" });
}

export async function toggleRevocation(formData: FormData): Promise<void> {
  const admin = await requireAdmin();
  const parsed = decisionIdSchema.safeParse({ applicationId: formValue(formData, "applicationId") });
  if (!parsed.success) {
    backToQueue(undefined, { error: firstIssueMessage(parsed.error) });
  }
  const { applicationId } = parsed.data;

  const db = getDb();
  const app = await db.idApplication.findUnique({ where: { id: applicationId }, select: { status: true } });
  if (app?.status === "APPROVED") {
    await db.$transaction([
      db.idApplication.update({ where: { id: applicationId }, data: { status: "REVOKED" } }),
      db.auditLog.create({ data: { actorId: admin.id, applicationId, action: "REVOKED" } }),
    ]);
    revalidatePath(ADMIN_PATH);
    backToQueue(applicationId, { notice: "revoked" });
  }

  if (app?.status === "REVOKED") {
    await db.$transaction([
      db.idApplication.update({ where: { id: applicationId }, data: { status: "APPROVED" } }),
      db.auditLog.create({ data: { actorId: admin.id, applicationId, action: "REINSTATED" } }),
    ]);
    revalidatePath(ADMIN_PATH);
    backToQueue(applicationId, { notice: "reinstated" });
  }

  backToQueue(applicationId, { error: "Only approved cards can be revoked or reinstated." });
}
