import { findCardByToken } from "@/lib/verify";
import { formatIssueDate } from "@/lib/card";

export const dynamic = "force-dynamic";

export const metadata = {
  title: "Verify Staff ID Card | Crawford University",
  robots: { index: false, follow: false },
};

export default async function VerifyPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const result = await findCardByToken(token);

  if (result.state === "REVOKED") {
    return (
      <div className="mx-auto max-w-lg space-y-4">
        <div role="alert" className="rounded-xl bg-red-600 p-6 text-center text-white shadow-lg">
          <p className="text-xl font-extrabold">CARD REVOKED — DO NOT ACCEPT</p>
          <p className="mt-2 text-sm">
            Report to the Office of the Registrar, Crawford University.
          </p>
        </div>
      </div>
    );
  }

  if (result.state === "INVALID") {
    return (
      <div className="mx-auto max-w-lg space-y-4">
        <div role="alert" className="rounded-xl bg-red-600 p-6 text-center text-white shadow-lg">
          <p className="text-xl font-extrabold">INVALID OR UNRECOGNIZED ID CARD</p>
          <p className="mt-2 text-sm">This verification code does not match any issued Crawford University staff ID card.</p>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-lg space-y-5">
      <div role="status" className="rounded-xl bg-emerald-700 p-5 text-center text-white shadow-lg">
        <p className="text-xl font-extrabold">VALID CRAWFORD UNIVERSITY STAFF ID</p>
        <p className="mt-1 text-sm text-emerald-100">Card status: ACTIVE</p>
      </div>

      <div className="flex gap-5 rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
        <div className="h-44 w-32 shrink-0 overflow-hidden rounded-md border bg-zinc-100">
          {result.photoUrl ? (
            <img src={result.photoUrl} alt="Passport photograph" className="h-full w-full object-cover" />
          ) : null}
        </div>
        <dl className="min-w-0 space-y-3 text-sm">
          <Row label="Full name" value={result.fullName.toUpperCase()} />
          <Row label="Staff no." value={result.staffNumber} />
          <Row label="Designation" value={result.designation} />
          <Row label="Department" value={result.department} />
          <Row label="Issue date" value={formatIssueDate(result.issuedAt)} />
        </dl>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{label}</dt>
      <dd className="font-semibold text-slate-900">{value}</dd>
    </div>
  );
}
