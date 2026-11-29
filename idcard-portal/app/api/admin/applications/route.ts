import { requireAdminApi } from "@/lib/auth";
import { getDb } from "@/lib/db";
import { adminListQuerySchema, firstIssueMessage } from "@/lib/validation";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const guard = await requireAdminApi();
  if (!guard.ok) {
    return guard.response;
  }

  const url = new URL(request.url);
  const parsed = adminListQuerySchema.safeParse({
    status: url.searchParams.get("status") ?? undefined,
    q: url.searchParams.get("q") ?? undefined,
  });
  if (!parsed.success) {
    return Response.json({ error: firstIssueMessage(parsed.error) }, { status: 400 });
  }

  const { status, q } = parsed.data;
  const applications = await getDb().idApplication.findMany({
    where: {
      ...(status ? { status } : {}),
      ...(q
        ? {
            OR: [
              { surname: { contains: q, mode: "insensitive" } },
              { otherNames: { contains: q, mode: "insensitive" } },
              { staffNumber: { contains: q, mode: "insensitive" } },
            ],
          }
        : {}),
    },
    orderBy: { updatedAt: "desc" },
    take: 200,
    select: {
      id: true,
      surname: true,
      otherNames: true,
      staffNumber: true,
      status: true,
      submittedAt: true,
      issuedAt: true,
      updatedAt: true,
    },
  });

  return Response.json({ count: applications.length, applications });
}
