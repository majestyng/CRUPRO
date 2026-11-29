import { findCardByToken } from "@/lib/verify";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, { params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const result = await findCardByToken(token);

  if (result.state === "INVALID") {
    return Response.json({ status: "INVALID" }, { status: 404 });
  }
  if (result.state === "REVOKED") {
    return Response.json({ status: "REVOKED", cardStatus: "REVOKED" });
  }

  return Response.json({
    status: "VALID",
    cardStatus: "ACTIVE",
    fullName: result.fullName.toUpperCase(),
    staffNumber: result.staffNumber,
    designation: result.designation,
    department: result.department,
    issuedAt: result.issuedAt.toISOString(),
  });
}
