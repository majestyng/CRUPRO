import Link from "next/link";
import Notice from "@/components/Notice";
import { requestPasswordReset } from "../actions/auth";

export const dynamic = "force-dynamic";

const inputClass =
  "mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/30";

export default async function ForgotPasswordPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; notice?: string }>;
}) {
  const params = await searchParams;
  return (
    <div className="mx-auto max-w-md space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <div>
        <h1 className="text-xl font-bold text-emerald-900">Reset your password</h1>
        <p className="mt-1 text-sm text-slate-600">
          Enter your account email. If it exists, we will send a reset link valid for 30 minutes.
        </p>
      </div>

      <Notice
        error={params.error}
        notice={params.notice}
        messages={{ sent: "If an account exists for that email, a reset link is on its way. Check your inbox." }}
      />

      <form action={requestPasswordReset} className="space-y-4">
        <label className="block text-sm font-medium text-slate-700">
          Email
          <input name="email" type="email" required maxLength={120} className={inputClass} />
        </label>
        <button type="submit" className="w-full rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800">
          Send Reset Link
        </button>
      </form>

      <p className="text-center text-sm">
        <Link href="/?tab=login" className="font-medium text-emerald-800 hover:underline">Back to sign in</Link>
      </p>
    </div>
  );
}
