import Link from "next/link";
import { redirect } from "next/navigation";
import { getCurrentUser, isAdminUser } from "@/lib/auth";
import Notice from "@/components/Notice";
import { signIn, signInAdmin, signUp } from "./actions/auth";

export const dynamic = "force-dynamic";

const TABS = [
  { id: "signup", label: "Staff Sign Up" },
  { id: "login", label: "Staff Login" },
  { id: "admin", label: "Admin Login" },
] as const;

type TabId = (typeof TABS)[number]["id"];

const inputClass =
  "mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-emerald-600 focus:outline-none focus:ring-2 focus:ring-emerald-600/30";

export default async function LandingPage({
  searchParams,
}: {
  searchParams: Promise<{ tab?: string; error?: string; notice?: string }>;
}) {
  const params = await searchParams;
  const user = await getCurrentUser();
  if (user) {
    redirect(isAdminUser(user) ? "/admin" : "/dashboard");
  }

  const tab: TabId = TABS.some((t) => t.id === params.tab) ? (params.tab as TabId) : "login";

  return (
    <div className="mx-auto max-w-xl space-y-6">
      <div className="text-center">
        <h1 className="text-2xl font-bold text-emerald-900">Staff ID Card Portal</h1>
        <p className="mt-2 text-sm text-slate-600">
          Apply for, track and download your official Crawford University staff ID card.
        </p>
      </div>

      <div className="rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <nav className="mb-6 grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 text-sm font-medium">
          {TABS.map((item) => (
            <Link
              key={item.id}
              href={`/?tab=${item.id}`}
              aria-current={tab === item.id ? "page" : undefined}
              className={`rounded-md px-3 py-2 text-center ${tab === item.id ? "bg-white text-emerald-800 shadow-sm" : "text-slate-600 hover:text-slate-900"}`}
            >
              {item.label}
            </Link>
          ))}
        </nav>

        <div className="mb-4">
          <Notice
            error={params.error}
            notice={params.notice}
            messages={{ "password-reset": "Your password has been reset. You can now sign in." }}
          />
        </div>

        {tab === "signup" ? (
          <form action={signUp} className="space-y-4">
            <label className="block text-sm font-medium text-slate-700">
              Full Name
              <input name="fullName" required minLength={3} maxLength={80} autoComplete="name" className={inputClass} />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Email
              <input name="email" type="email" required maxLength={120} autoComplete="email" className={inputClass} />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Password
              <input name="password" type="password" required minLength={8} maxLength={128} autoComplete="new-password" className={inputClass} />
              <span className="mt-1 block text-xs font-normal text-slate-500">At least 8 characters, with a letter and a number.</span>
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Confirm Password
              <input name="confirmPassword" type="password" required minLength={8} maxLength={128} autoComplete="new-password" className={inputClass} />
            </label>
            <button type="submit" className="w-full rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800">
              Create Staff Account
            </button>
          </form>
        ) : null}

        {tab === "login" ? (
          <form action={signIn} className="space-y-4">
            <label className="block text-sm font-medium text-slate-700">
              Email
              <input name="email" type="email" required maxLength={120} autoComplete="email" className={inputClass} />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Password
              <input name="password" type="password" required maxLength={128} autoComplete="current-password" className={inputClass} />
            </label>
            <button type="submit" className="w-full rounded-md bg-emerald-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-emerald-800">
              Sign In
            </button>
            <p className="text-center text-sm">
              <Link href="/forgot-password" className="font-medium text-emerald-800 hover:underline">Forgot password?</Link>
            </p>
          </form>
        ) : null}

        {tab === "admin" ? (
          <form action={signInAdmin} className="space-y-4">
            <p className="rounded-md bg-amber-50 px-3 py-2 text-xs text-amber-800">
              Restricted to the Registry Admins. Access is checked on every request.
            </p>
            <label className="block text-sm font-medium text-slate-700">
              Admin Email
              <input name="email" type="email" required maxLength={120} autoComplete="email" className={inputClass} />
            </label>
            <label className="block text-sm font-medium text-slate-700">
              Password
              <input name="password" type="password" required maxLength={128} autoComplete="current-password" className={inputClass} />
            </label>
            <button type="submit" className="w-full rounded-md bg-slate-900 px-4 py-2.5 text-sm font-semibold text-white hover:bg-slate-800">
              Sign In as Admin
            </button>
          </form>
        ) : null}
      </div>
    </div>
  );
}
