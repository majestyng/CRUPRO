import Link from "next/link";
import { requireAdmin } from "@/lib/auth";
import { APPLICATION_STATUSES } from "@/lib/config";
import { formatIssueDate, verificationQrDataUrl } from "@/lib/card";
import { getDb } from "@/lib/db";
import { adminListQuerySchema } from "@/lib/validation";
import { approveApplication, rejectApplication, requestChanges, toggleRevocation } from "../actions/admin";
import { IdCardBack, IdCardFront, type IdCardData } from "@/components/IdCard";
import Notice from "@/components/Notice";

export const dynamic = "force-dynamic";

const STATUS_STYLES: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700",
  SUBMITTED: "bg-blue-100 text-blue-800",
  CHANGES_REQUESTED: "bg-amber-100 text-amber-800",
  APPROVED: "bg-emerald-100 text-emerald-800",
  REJECTED: "bg-red-100 text-red-800",
  REVOKED: "bg-red-100 text-red-800",
};

const NOTICES: Record<string, string> = {
  approved: "Application approved. The printable card and QR code are now live.",
  "changes-requested": "Change request sent. The applicant can now edit and resubmit.",
  rejected: "Application rejected.",
  revoked: "Card revoked. Verification will show it as revoked.",
  reinstated: "Card reinstated and active again.",
};

export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const admin = await requireAdmin();
  const raw = await searchParams;
  const flat = Object.fromEntries(
    Object.entries(raw).map(([key, value]) => [key, Array.isArray(value) ? value[0] : value]),
  );
  const parsed = adminListQuerySchema.safeParse(flat);
  const filters = parsed.success ? parsed.data : {};
  const error = parsed.success ? undefined : "Invalid search or filter.";
  const notice = typeof flat.notice === "string" ? flat.notice : undefined;
  const flashError = typeof flat.error === "string" ? flat.error : error;

  const db = getDb();
  const where = {
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.q
      ? {
          OR: [
            { surname: { contains: filters.q, mode: "insensitive" as const } },
            { otherNames: { contains: filters.q, mode: "insensitive" as const } },
            { staffNumber: { contains: filters.q, mode: "insensitive" as const } },
          ],
        }
      : {}),
  };

  const [applications, counts, selected] = await Promise.all([
    db.idApplication.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      take: 200,
      select: { id: true, surname: true, otherNames: true, staffNumber: true, status: true, updatedAt: true },
    }),
    db.idApplication.groupBy({ by: ["status"], _count: { _all: true } }),
    filters.id
      ? db.idApplication.findUnique({
          where: { id: filters.id },
          include: {
            user: { select: { email: true, fullName: true } },
            auditLogs: {
              orderBy: { createdAt: "desc" },
              take: 8,
              include: { actor: { select: { email: true } } },
            },
          },
        })
      : null,
  ]);

  const countByStatus = Object.fromEntries(counts.map((c) => [c.status, c._count._all]));
  const totalCount = counts.reduce((sum, c) => sum + c._count._all, 0);

  let cardData: IdCardData | null = null;
  if (selected) {
    cardData = {
      surname: selected.surname?.toUpperCase(),
      otherNames: selected.otherNames?.toUpperCase(),
      staffNumber: selected.staffNumber,
      designation: selected.designation?.toUpperCase(),
      department: selected.department?.toUpperCase(),
      bloodGroup: selected.bloodGroup,
      issuedDate: selected.issuedAt ? formatIssueDate(selected.issuedAt) : null,
      photoUrl: selected.photoUrl,
      signatureUrl: selected.signatureUrl,
      qrDataUrl: selected.verificationToken ? await verificationQrDataUrl(selected.verificationToken) : null,
    };
  }

  const baseQuery = (extra: Record<string, string | undefined>) => {
    const query = new URLSearchParams();
    const merged = { status: filters.status, q: filters.q, ...extra };
    for (const [key, value] of Object.entries(merged)) {
      if (value) query.set(key, value);
    }
    const qs = query.toString();
    return qs ? `/admin?${qs}` : "/admin";
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-emerald-900">Registry Review Queue</h1>
          <p className="text-sm text-slate-600">Signed in as {admin.email}</p>
        </div>
        <form className="flex gap-2" action="/admin" method="get">
          {filters.status ? <input type="hidden" name="status" value={filters.status} /> : null}
          <input
            name="q"
            defaultValue={filters.q ?? ""}
            placeholder="Search surname or staff no."
            maxLength={60}
            className="w-64 rounded-md border border-slate-300 bg-white px-3 py-2 text-sm"
          />
          <button type="submit" className="rounded-md bg-slate-900 px-4 py-2 text-sm font-semibold text-white">Search</button>
        </form>
      </div>

      <Notice error={flashError} notice={notice} messages={NOTICES} />

      <nav className="flex flex-wrap gap-2 text-sm">
        <Link href={baseQuery({ status: undefined })} className={`rounded-full px-3 py-1.5 ${!filters.status ? "bg-slate-900 text-white" : "bg-white text-slate-700 ring-1 ring-slate-300"}`}>
          All ({totalCount})
        </Link>
        {APPLICATION_STATUSES.map((status) => (
          <Link
            key={status}
            href={baseQuery({ status })}
            className={`rounded-full px-3 py-1.5 ${filters.status === status ? "bg-slate-900 text-white" : "bg-white text-slate-700 ring-1 ring-slate-300"}`}
          >
            {status.replace("_", " ")} ({countByStatus[status] ?? 0})
          </Link>
        ))}
      </nav>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <section className="overflow-hidden rounded-lg border border-slate-200 bg-white">
          <ul className="divide-y divide-slate-100">
            {applications.length === 0 ? (
              <li className="p-6 text-sm text-slate-500">No applications match this filter.</li>
            ) : null}
            {applications.map((app) => (
              <li key={app.id}>
                <Link
                  href={baseQuery({ id: app.id })}
                  className={`flex items-center justify-between gap-3 px-4 py-3 hover:bg-slate-50 ${filters.id === app.id ? "bg-emerald-50" : ""}`}
                >
                  <span className="min-w-0">
                    <span className="block truncate text-sm font-semibold text-slate-900">
                      {(app.surname ?? "—").toUpperCase()}, {app.otherNames ?? ""}
                    </span>
                    <span className="block text-xs text-slate-500">{app.staffNumber ?? "No staff number"}</span>
                  </span>
                  <span className={`shrink-0 rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_STYLES[app.status]}`}>
                    {app.status.replace("_", " ")}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        </section>

        <section className="space-y-6">
          {!selected || !cardData ? (
            <div className="rounded-lg border border-dashed border-slate-300 bg-white p-10 text-center text-sm text-slate-500">
              Select an application to inspect the submitted details and decide.
            </div>
          ) : (
            <>
              <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-slate-900">{selected.otherNames} {selected.surname}</h2>
                    <p className="text-sm text-slate-500">{selected.user.email} · Submitted {selected.submittedAt ? selected.submittedAt.toLocaleString("en-GB", { timeZone: "Africa/Lagos" }) : "—"}</p>
                  </div>
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLES[selected.status]}`}>
                    {selected.status.replace("_", " ")}
                  </span>
                </div>

                <dl className="grid grid-cols-2 gap-x-6 gap-y-3 text-sm">
                  <Detail label="Staff No." value={selected.staffNumber} />
                  <Detail label="Blood group" value={selected.bloodGroup} />
                  <Detail label="Designation" value={selected.designation} />
                  <Detail label="Department" value={selected.department} />
                  <Detail label="Phone" value={selected.phone} />
                  <Detail label="Institutional email" value={selected.institutionalEmail} />
                </dl>

                <div className="mt-5 grid gap-4 sm:grid-cols-2">
                  <figure>
                    <figcaption className="mb-1 text-xs font-semibold uppercase text-slate-500">Passport</figcaption>
                    {selected.photoUrl ? (
                      <img src={selected.photoUrl} alt="Passport photograph" className="h-56 w-full rounded-md border object-contain bg-zinc-50" />
                    ) : <p className="text-sm text-slate-400">No photograph</p>}
                  </figure>
                  <figure>
                    <figcaption className="mb-1 text-xs font-semibold uppercase text-slate-500">Signature</figcaption>
                    {selected.signatureUrl ? (
                      <img src={selected.signatureUrl} alt="Signature" className="h-56 w-full rounded-md border object-contain bg-[repeating-conic-gradient(#f1f5f9_0%_25%,#fff_0%_50%)] bg-[length:16px_16px]" />
                    ) : <p className="text-sm text-slate-400">No signature</p>}
                  </figure>
                </div>

                {selected.feedback ? (
                  <p className="mt-4 rounded-md bg-amber-50 p-3 text-sm text-amber-900"><strong>Latest note:</strong> {selected.feedback}</p>
                ) : null}
              </div>

              <div className="space-y-3 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-sm font-semibold text-slate-900">Live card preview</h3>
                <IdCardFront data={cardData} />
                <IdCardBack data={cardData} />
              </div>

              <div className="space-y-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="text-sm font-semibold text-slate-900">Decision</h3>

                {selected.status === "SUBMITTED" ? (
                  <>
                    <form action={approveApplication}>
                      <input type="hidden" name="applicationId" value={selected.id} />
                      <button type="submit" className="w-full rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800">
                        Approve & Issue Card
                      </button>
                    </form>

                    <form action={requestChanges} className="space-y-2">
                      <input type="hidden" name="applicationId" value={selected.id} />
                      <label className="block text-sm font-medium text-slate-700">
                        Correction note for the applicant
                        <textarea name="note" required minLength={10} maxLength={500} rows={2} placeholder="e.g. Passport photo background is too dark" className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
                      </label>
                      <button type="submit" className="w-full rounded-md bg-amber-500 px-4 py-2.5 text-sm font-semibold text-white hover:bg-amber-600">
                        Demand Changes
                      </button>
                    </form>

                    <form action={rejectApplication} className="space-y-2">
                      <input type="hidden" name="applicationId" value={selected.id} />
                      <label className="block text-sm font-medium text-slate-700">
                        Rejection reason
                        <textarea name="note" required minLength={10} maxLength={500} rows={2} className="mt-1 w-full rounded-md border border-slate-300 px-3 py-2 text-sm" />
                      </label>
                      <button type="submit" className="w-full rounded-md bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700">
                        Reject Application
                      </button>
                    </form>
                  </>
                ) : null}

                {selected.status === "APPROVED" || selected.status === "REVOKED" ? (
                  <form action={toggleRevocation}>
                    <input type="hidden" name="applicationId" value={selected.id} />
                    <button
                      type="submit"
                      className={`w-full rounded-md px-4 py-2.5 text-sm font-semibold text-white ${selected.status === "APPROVED" ? "bg-red-600 hover:bg-red-700" : "bg-emerald-700 hover:bg-emerald-800"}`}
                    >
                      {selected.status === "APPROVED" ? "Revoke Card (lost / surrendered)" : "Reinstate Card"}
                    </button>
                  </form>
                ) : null}

                {selected.status === "CHANGES_REQUESTED" || selected.status === "DRAFT" || selected.status === "REJECTED" ? (
                  <p className="text-sm text-slate-500">No decision is pending. The applicant owns the next step.</p>
                ) : null}
              </div>

              <div className="rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
                <h3 className="mb-3 text-sm font-semibold text-slate-900">Audit trail</h3>
                <ul className="space-y-2 text-sm">
                  {selected.auditLogs.length === 0 ? <li className="text-slate-500">No actions recorded yet.</li> : null}
                  {selected.auditLogs.map((entry) => (
                    <li key={entry.id} className="flex flex-wrap justify-between gap-2 border-b border-slate-100 pb-2">
                      <span><strong>{entry.action.replace("_", " ")}</strong>{entry.note ? ` — ${entry.note}` : ""}</span>
                      <span className="text-xs text-slate-500">{entry.actor.email} · {entry.createdAt.toLocaleString("en-GB", { timeZone: "Africa/Lagos" })}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </>
          )}
        </section>
      </div>
    </div>
  );
}

function Detail({ label, value }: { label: string; value: string | null | undefined }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="mt-0.5 break-words text-slate-900">{value || "—"}</dd>
    </div>
  );
}
