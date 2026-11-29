import { getDb } from "./db";
import { verificationTokenSchema } from "./validation";

export type VerificationResult =
  | {
      state: "VALID";
      fullName: string;
      staffNumber: string;
      designation: string;
      department: string;
      issuedAt: Date;
      photoUrl: string | null;
    }
  | { state: "REVOKED" }
  | { state: "INVALID" };

export async function findCardByToken(token: string): Promise<VerificationResult> {
  if (!verificationTokenSchema.safeParse(token).success) {
    return { state: "INVALID" };
  }

  const app = await getDb().idApplication.findUnique({
    where: { verificationToken: token },
    select: {
      status: true,
      surname: true,
      otherNames: true,
      staffNumber: true,
      designation: true,
      department: true,
      issuedAt: true,
      photoUrl: true,
    },
  });

  if (!app) {
    return { state: "INVALID" };
  }
  if (app.status === "REVOKED") {
    return { state: "REVOKED" };
  }
  if (app.status !== "APPROVED" || !app.issuedAt) {
    return { state: "INVALID" };
  }

  return {
    state: "VALID",
    fullName: [app.otherNames, app.surname].filter(Boolean).join(" "),
    staffNumber: app.staffNumber ?? "",
    designation: app.designation ?? "",
    department: app.department ?? "",
    issuedAt: app.issuedAt,
    photoUrl: app.photoUrl,
  };
}
