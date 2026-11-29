import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { formatIssueDate, verificationQrDataUrl } from "@/lib/card";
import { getDb } from "@/lib/db";
import { IdCardBack, IdCardFront, type IdCardData } from "@/components/IdCard";
import PrintToolbar from "./PrintToolbar";

export const dynamic = "force-dynamic";

export default async function PrintCardPage({
  searchParams,
}: {
  searchParams: Promise<{ layout?: string }>;
}) {
  const user = await requireUser();
  const params = await searchParams;
  const layout = params.layout === "a4" ? "a4" : "cr80";

  const app = await getDb().idApplication.findUnique({ where: { userId: user.id } });
  if (!app || app.status !== "APPROVED" || !app.verificationToken || !app.issuedAt) {
    redirect("/dashboard");
  }

  const data: IdCardData = {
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
  };

  return (
    <div className="space-y-6">
      <PrintToolbar layout={layout} />

      {layout === "a4" ? (
        <>
          <section className="a4-sheet">
            {[0, 1, 2, 3].map((i) => (
              <div key={`front-${i}`} className="a4-cell">
                <IdCardFront data={data} />
              </div>
            ))}
          </section>
          <section className="a4-sheet">
            {[0, 1, 2, 3].map((i) => (
              <div key={`back-${i}`} className="a4-cell">
                <IdCardBack data={data} />
              </div>
            ))}
          </section>
        </>
      ) : (
        <section className="mx-auto flex max-w-md flex-col items-center gap-6 print:max-w-none print:gap-0">
          <div className="print-card w-full">
            <IdCardFront data={data} />
          </div>
          <div className="print-card w-full">
            <IdCardBack data={data} />
          </div>
        </section>
      )}
    </div>
  );
}
