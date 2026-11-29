"use client";

import Link from "next/link";

export default function PrintToolbar({ layout }: { layout: "cr80" | "a4" }) {
  return (
    <div className="no-print space-y-3 rounded-lg border border-slate-200 bg-white p-4">
      <div className="flex flex-wrap items-center gap-3">
        <button
          type="button"
          onClick={() => window.print()}
          className="rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800"
        >
          Print / Save as PDF
        </button>
        <Link
          href="/dashboard/print"
          className={`rounded-md px-3 py-2 text-sm font-medium ${layout === "cr80" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}
        >
          CR80 card (85.6 × 53.98 mm)
        </Link>
        <Link
          href="/dashboard/print?layout=a4"
          className={`rounded-md px-3 py-2 text-sm font-medium ${layout === "a4" ? "bg-slate-900 text-white" : "text-slate-600 hover:bg-slate-100"}`}
        >
          A4 sheet with cut guides
        </Link>
      </div>
      <p className="text-xs text-slate-500">
        In the print dialog choose <strong>Save as PDF</strong> to download, set <strong>Margins: None</strong> and <strong>Scale: 100%</strong>, and turn off <strong>Headers and footers</strong>.
      </p>
    </div>
  );
}
