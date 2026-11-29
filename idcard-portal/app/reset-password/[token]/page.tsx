import Notice from "@/components/Notice";
import { resetPassword } from "../../actions/auth";

export const dynamic = "force-dynamic";

const inputClass =
  "mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/30";

export default async function ResetPasswordPage({
  params,
  searchParams,
}: {
  params: Promise<{ token: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { token } = await params;
  const query = await searchParams;
  return (
    <div className="mx-auto max-w-md space-y-6 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
      <h1 className="text-xl font-bold text-emerald-900">Choose a new password</h1>
      <Notice error={query.error} />
      <form action={resetPassword} className="space-y-4">
        <input type="hidden" name="token" value={token} />
        <label className="block text-sm font-medium text-slate-700">
          New Password
          <input name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" className={inputClass} />
          <span className="mt-1 block text-xs font-normal text-slate-500">At least 8 characters, with a letter and a number.</span>
        </label>
        <label className="block text-sm font-medium text-slate-700">
          Confirm New Password
          <input name="confirmPassword" type="password" required minLength={8} maxLength={128} autoComplete="new-password" className={inputClass} />
        </label>
        <button type="submit" className="w-full rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800">
          Set New Password
        </button>
      </form>
    </div>
  );
}
