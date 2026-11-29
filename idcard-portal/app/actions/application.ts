"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/auth";
import { EDITABLE_STATUSES } from "@/lib/config";
import { resolveDepartment } from "@/lib/applications";
import { getDb } from "@/lib/db";
import {
  applicationDraftSchema,
  applicationSubmitSchema,
  firstIssueMessage,
  saveEnvelopeSchema,
} from "@/lib/validation";

export type ActionResult = { ok: true; message: string } | { ok: false; error: string };

export async function saveApplication(input: unknown): Promise<ActionResult> {
  const user = await getCurrentUser();
  if (!user) {
    return { ok: false, error: "Your session has expired. Please sign in again." };
  }

  const envelope = saveEnvelopeSchema.safeParse(input);
  if (!envelope.success) {
    return { ok: false, error: firstIssueMessage(envelope.error) };
  }

  const { mode, values } = envelope.data;
  const parsed = mode === "submit"
    ? applicationSubmitSchema.safeParse(values)
    : applicationDraftSchema.safeParse(values);
  if (!parsed.success) {
    return { ok: false, error: firstIssueMessage(parsed.error) };
  }

  const v = parsed.data;
  let department: string | undefined;
  if (v.departmentChoice !== undefined) {
    const resolved = resolveDepartment(v.departmentChoice, v.departmentOther);
    if (!resolved.ok) {
      return { ok: false, error: resolved.error };
    }
    department = resolved.value;
  }

  const db = getDb();
  const existing = await db.idApplication.findUnique({ where: { userId: user.id } });
  if (existing && !(EDITABLE_STATUSES as readonly string[]).includes(existing.status)) {
    return {
      ok: false,
      error: "Your application is locked and cannot be edited at this stage.",
    };
  }

  if (v.staffNumber) {
    const duplicate = await db.idApplication.findFirst({
      where: { staffNumber: v.staffNumber, NOT: { userId: user.id } },
      select: { id: true },
    });
    if (duplicate) {
      return { ok: false, error: "This staff number is already registered to another application." };
    }
  }

  const data = {
    surname: v.surname?.toUpperCase(),
    otherNames: v.otherNames?.toUpperCase(),
    staffNumber: v.staffNumber,
    designation: v.designation?.toUpperCase(),
    department,
    bloodGroup: v.bloodGroup,
    phone: v.phone,
    institutionalEmail: v.institutionalEmail,
    photoUrl: v.photoDataUrl,
    signatureUrl: v.signatureDataUrl,
  };

  const nextStatus = mode === "submit" ? "SUBMITTED" : (existing?.status ?? "DRAFT");

  try {
    const application = await db.idApplication.upsert({
      where: { userId: user.id },
      create: {
        ...data,
        userId: user.id,
        status: nextStatus,
        submittedAt: mode === "submit" ? new Date() : null,
      },
      update: {
        ...data,
        status: nextStatus,
        ...(mode === "submit" ? { submittedAt: new Date() } : {}),
      },
      select: { id: true },
    });

    if (mode === "submit") {
      await db.auditLog.create({
        data: { actorId: user.id, applicationId: application.id, action: "SUBMITTED" },
      });
    }
  } catch (error) {
    if ((error as { code?: string }).code === "P2002") {
      return { ok: false, error: "This staff number is already registered." };
    }
    throw error;
  }

  revalidatePath("/dashboard");
  revalidatePath("/admin");

  return {
    ok: true,
    message: mode === "submit"
      ? "Application submitted for review. Editing is locked until the Registry responds."
      : "Draft saved.",
  };
}
