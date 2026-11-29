import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { splitDepartment, splitStaffNumber } from "@/lib/applications";
import { formatIssueDate, verificationQrDataUrl } from "@/lib/card";
import { verificationUrl } from "@/lib/config";
import { getDb } from "@/lib/db";
import ApplicationForm, { type ApplicationFormValues } from "@/components/ApplicationForm";
import Notice from "@/components/Notice";
import { IdCardBack, IdCardFront } from "@/components/IdCard";

export const dynamic = "force-dynamic";

const STATUS_STYLES: Record<string, string> = {
  DRAFT: "bg-slate-100 text-slate-700",
  SUBMITTED: "bg-blue-100 text-blue-800",
  CHANGES_REQUESTED: "bg-amber-100 text-amber-800",
  APPROVED: "bg-emerald-100 text-emerald-800",
  REJECTED: "bg-red-100 text-red-800",
  REVOKED: "bg-red-100 text-red-800",
};

const STATUS_LABELS: Record<string, string> = {
  DRAFT: "Draft",
  SUBMITTED: "Under review",
  CHANGES_REQUESTED: "Changes requested",
  APPROVED: "Approved · Active",
  REJECTED: "Rejected",
  REVOKED: "Card revoked",
};

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;

  const app = await getDb().idApplication.findUnique({ where: { userId: user.id } });
  const status = app?.status ?? "DRAFT";

  const formValues: ApplicationFormValues = {
    surname: app?.surname ?? "",
    otherNames: app?.otherNames ?? "",
    ...splitStaffNumberFields(app?.staffNumber),
    designation: app?.designation ?? "",
    ...splitDepartmentFields(app?.department),
    bloodGroup: app?.bloodGroup ?? "",
    phone: app?.phone ?? "",
    institutionalEmail: app?.institutionalEmail ?? "",
    photoDataUrl: app?.photoUrl ?? null,
    signatureDataUrl: app?.signatureUrl ?? null,
  };

  const isEditable = !app || status === "DRAFT" || status === "CHANGES_REQUESTED";
  const cardData = app && status === "APPROVED" && app.verificationToken && app.issuedAt
    ? {
        surname: app.surname,
        otherNames: app.otherNames,
        staffNumber: app.staffNumber,
        designation: app.designation,
        department: app.department,
        bloodGroup: app.bloodGroup,
        issuedDate: formatIssueDate(app.issuedAt),
        photoUrl: app.photoUrl,
        signatureUrl: app.signatureUrl,
        qrDataUrl: await verificationQrDataUrl(app.verificationToken),
      }
    : null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-emerald-900">Hello, {user.fullName}</h1>
          <p className="text-sm text-slate-600">Your staff ID card application</p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${STATUS_STYLES[status]}`}>
          {STATUS_LABELS[status]}
        </span>
      </div>

      <Notice
        error={params.error === "forbidden" ? "You do not have permission to access that page." : params.error}
        notice={params.notice}
      />

      {status === "CHANGES_REQUESTED" && app?.feedback ? (
        <div className="rounded-lg border-l-4 border-amber-500 bg-amber-50 p-4 text-sm text-amber-900">
          <p className="font-semibold">The Registry has requested changes:</p>
          <p className="mt-1 whitespace-pre-line">{app.feedback}</p>
          <p className="mt-2 text-xs">Update the fields below and resubmit.</p>
        </div>
      ) : null}

      {status === "SUBMITTED" ? (
        <p className="rounded-lg bg-blue-50 p-4 text-sm text-blue-900">
          Your application is with the Registry. Editing is locked until a decision is made.
        </p>
      ) : null}

      {status === "REJECTED" ? (
        <div className="rounded-lg border-l-4 border-red-500 bg-red-50 p-4 text-sm text-red-900">
          <p className="font-semibold">This application was rejected.</p>
          {app?.feedback ? <p className="mt-1 whitespace-pre-line">Reason: {app.feedback}</p> : null}
          <p className="mt-2 text-xs">Contact the Office of the Registrar for assistance.</p>
        </div>
      ) : null}

      {status === "REVOKED" ? (
        <div className="rounded-lg border-l-4 border-red-500 bg-red-50 p-4 text-sm text-red-900">
          <p className="font-semibold">Your ID card has been revoked.</p>
          <p className="mt-1">Please contact the Office of the Registrar, Crawford University.</p>
        </div>
      ) : null}

      {cardData && app?.verificationToken ? (
        <section className="space-y-6">
          <div className="flex flex-wrap items-center gap-3 no-print">
            <Link
              href="/dashboard/print"
              target="_blank"
              className="rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
            >
              Print ID Card
            </Link>
            <Link
              href="/dashboard/print"
              target="_blank"
              className="rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              Download Print-Ready PDF
            </Link>
            <Link
              href="/dashboard/print?layout=a4"
              target="_blank"
              className="rounded-md border border-slate-300 bg-white px-4 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50"
            >
              A4 Sheet (PVC Printers)
            </Link>
          </div>
          <div className="grid gap-6 md:grid-cols-2">
            <IdCardFront data={cardData} />
            <IdCardBack data={cardData} />
          </div>
          <p className="text-xs text-slate-500 no-print">
            Verification link:{" "}
            <a href={verificationUrl(app.verificationToken)} className="underline">
              {verificationUrl(app.verificationToken)}
            </a>
          </p>
        </section>
      ) : null}

      {isEditable ? (
        <ApplicationForm initial={formValues} locked={false} />
      ) : status === "SUBMITTED" ? (
        <ApplicationForm initial={formValues} locked />
      ) : null}
    </div>
  );
}

function splitStaffNumberFields(staffNumber: string | null | undefined) {
  const { prefix, year, serial } = splitStaffNumber(staffNumber);
  return { staffPrefix: prefix, staffYear: year, staffSerial: serial };
}

function splitDepartmentFields(department: string | null | undefined) {
  const { choice, other } = splitDepartment(department);
  return { departmentChoice: choice, departmentOther: other };
}
