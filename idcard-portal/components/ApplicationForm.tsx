"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { saveApplication } from "@/app/actions/application";
import { DEPARTMENT_GROUPS, BLOOD_GROUPS, OTHER_DEPARTMENT } from "@/lib/config";
import PhotoCropper from "./PhotoCropper";
import SignatureField from "./SignatureField";
import { IdCardBack, IdCardFront } from "./IdCard";

export type ApplicationFormValues = {
  surname: string;
  otherNames: string;
  staffPrefix: string;
  staffYear: string;
  staffSerial: string;
  designation: string;
  departmentChoice: string;
  departmentOther: string;
  bloodGroup: string;
  phone: string;
  institutionalEmail: string;
  photoDataUrl: string | null;
  signatureDataUrl: string | null;
};

type Props = {
  initial: ApplicationFormValues;
  locked: boolean;
};

const inputClass =
  "mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 shadow-sm focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/30 disabled:bg-slate-100 disabled:text-slate-500";
const labelClass = "block text-sm font-medium text-slate-700";

export default function ApplicationForm({ initial, locked }: Props) {
  const router = useRouter();
  const [values, setValues] = useState<ApplicationFormValues>(initial);
  const [message, setMessage] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [pending, startTransition] = useTransition();

  function update<K extends keyof ApplicationFormValues>(key: K, value: ApplicationFormValues[K]) {
    setValues((current) => ({ ...current, [key]: value }));
  }

  const staffNumber =
    values.staffPrefix && values.staffYear && values.staffSerial
      ? `${values.staffPrefix}/${values.staffYear}/${values.staffSerial}`
      : null;

  const department =
    values.departmentChoice === OTHER_DEPARTMENT
      ? values.departmentOther.toUpperCase()
      : values.departmentChoice;

  const previewData = {
    surname: values.surname.toUpperCase(),
    otherNames: values.otherNames.toUpperCase(),
    staffNumber,
    designation: values.designation.toUpperCase(),
    department,
    bloodGroup: values.bloodGroup,
    issuedDate: null,
    photoUrl: values.photoDataUrl,
    signatureUrl: values.signatureDataUrl,
    qrDataUrl: null,
  };

  function buildPayload() {
    return {
      surname: values.surname,
      otherNames: values.otherNames,
      staffNumber: staffNumber ?? undefined,
      designation: values.designation,
      departmentChoice: values.departmentChoice || undefined,
      departmentOther: values.departmentOther || undefined,
      bloodGroup: values.bloodGroup || undefined,
      phone: values.phone,
      institutionalEmail: values.institutionalEmail,
      photoDataUrl: values.photoDataUrl ?? undefined,
      signatureDataUrl: values.signatureDataUrl ?? undefined,
    };
  }

  function save(mode: "draft" | "submit") {
    setMessage(null);
    startTransition(async () => {
      const result = await saveApplication({ mode, values: buildPayload() });
      if (result.ok) {
        setMessage({ tone: "ok", text: result.message });
        router.refresh();
      } else {
        setMessage({ tone: "error", text: result.error });
      }
    });
  }

  return (
    <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          save("submit");
        }}
        className="space-y-6"
      >
        <fieldset disabled={locked || pending} className="space-y-6">
          <section className="grid gap-4 sm:grid-cols-2">
            <label className={labelClass}>
              Surname
              <input required maxLength={40} value={values.surname} onChange={(e) => update("surname", e.target.value)} className={inputClass} placeholder="e.g. Olugbenga" />
            </label>
            <label className={labelClass}>
              Other Names
              <input required maxLength={60} value={values.otherNames} onChange={(e) => update("otherNames", e.target.value)} className={inputClass} placeholder="e.g. Pearse E." />
            </label>
            <label className={`${labelClass} sm:col-span-2`}>
              Staff Number <span className="font-normal text-slate-500">(Prefix / Year / Serial)</span>
              <div className="mt-1 flex items-center gap-2">
                <input
                  required
                  aria-label="Staff number prefix"
                  maxLength={3}
                  value={values.staffPrefix}
                  onChange={(e) => update("staffPrefix", e.target.value.replace(/[^a-zA-Z]/g, "").toUpperCase())}
                  className={`${inputClass} mt-0 w-20 text-center font-semibold uppercase`}
                  placeholder="A"
                />
                <span className="text-lg font-semibold text-slate-400">/</span>
                <input
                  required
                  aria-label="Staff number year"
                  inputMode="numeric"
                  maxLength={2}
                  value={values.staffYear}
                  onChange={(e) => update("staffYear", e.target.value.replace(/\D/g, ""))}
                  className={`${inputClass} mt-0 w-20 text-center font-semibold`}
                  placeholder="08"
                />
                <span className="text-lg font-semibold text-slate-400">/</span>
                <input
                  required
                  aria-label="Staff number serial"
                  inputMode="numeric"
                  maxLength={4}
                  value={values.staffSerial}
                  onChange={(e) => update("staffSerial", e.target.value.replace(/\D/g, ""))}
                  className={`${inputClass} mt-0 w-28 text-center font-semibold`}
                  placeholder="0089"
                />
              </div>
            </label>
            <label className={`${labelClass} sm:col-span-2`}>
              Designation
              <input required maxLength={60} value={values.designation} onChange={(e) => update("designation", e.target.value)} className={inputClass} placeholder="e.g. Senior Lecturer" />
            </label>
            <label className={`${labelClass} sm:col-span-2`}>
              Department / Unit
              <select
                required
                value={values.departmentChoice}
                onChange={(e) => update("departmentChoice", e.target.value)}
                className={inputClass}
              >
                <option value="">Select your department or unit</option>
                {DEPARTMENT_GROUPS.map((group) => (
                  <optgroup key={group.label} label={group.label}>
                    {group.options.map((option) => (
                      <option key={option} value={option}>{option}</option>
                    ))}
                  </optgroup>
                ))}
                <option value={OTHER_DEPARTMENT}>Other (Not Listed — Enter Manually)</option>
              </select>
            </label>
            {values.departmentChoice === OTHER_DEPARTMENT ? (
              <label className={`${labelClass} sm:col-span-2`}>
                Enter your exact department or unit
                <input required minLength={2} maxLength={60} value={values.departmentOther} onChange={(e) => update("departmentOther", e.target.value)} className={inputClass} />
              </label>
            ) : null}
            <label className={labelClass}>
              Blood Group
              <select required value={values.bloodGroup} onChange={(e) => update("bloodGroup", e.target.value)} className={inputClass}>
                <option value="">Select</option>
                {BLOOD_GROUPS.map((group) => (
                  <option key={group} value={group}>{group}</option>
                ))}
              </select>
            </label>
            <label className={labelClass}>
              Phone Number
              <input required type="tel" maxLength={22} value={values.phone} onChange={(e) => update("phone", e.target.value)} className={inputClass} placeholder="+234 800 000 0000" />
            </label>
            <label className={`${labelClass} sm:col-span-2`}>
              Institutional Email
              <input required type="email" maxLength={120} value={values.institutionalEmail} onChange={(e) => update("institutionalEmail", e.target.value)} className={inputClass} placeholder="name@crawforduniversity.edu.ng" />
            </label>
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">Passport Photograph</h3>
            <PhotoCropper value={values.photoDataUrl} onChange={(v) => update("photoDataUrl", v)} />
          </section>

          <section className="space-y-2">
            <h3 className="text-sm font-semibold text-slate-900">Digital Signature</h3>
            <SignatureField value={values.signatureDataUrl} onChange={(v) => update("signatureDataUrl", v)} />
          </section>
        </fieldset>

        {message ? (
          <p className={`rounded-md px-4 py-3 text-sm font-medium ${message.tone === "ok" ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700"}`}>
            {message.text}
          </p>
        ) : null}

        {!locked ? (
          <div className="flex flex-wrap gap-3">
            <button type="submit" disabled={pending} className="rounded-md bg-emerald-700 px-5 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-emerald-800 disabled:opacity-60">
              {pending ? "Working…" : "Submit Application"}
            </button>
            <button type="button" disabled={pending} onClick={() => save("draft")} className="rounded-md border border-slate-300 bg-white px-5 py-2.5 text-sm font-semibold text-slate-700 hover:bg-slate-50 disabled:opacity-60">
              Save Draft
            </button>
          </div>
        ) : null}
      </form>

      <aside className="space-y-4 lg:sticky lg:top-6 lg:self-start">
        <h2 className="text-sm font-semibold uppercase tracking-wide text-slate-500">Live preview</h2>
        <IdCardFront data={previewData} />
        <IdCardBack data={{ ...previewData, qrDataUrl: null }} />
        <p className="text-xs text-slate-500">
          Preview only. The QR code and issue date are added when the Registry approves your card.
        </p>
      </aside>
    </div>
  );
}
