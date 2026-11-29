import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";
import { getCurrentUser, isAdminUser } from "@/lib/auth";
import { signOut } from "./actions/auth";
import "./globals.css";

export const metadata: Metadata = {
  title: "Staff ID Card Portal | Crawford University",
  description: "Staff ID card applications and verification for Crawford University.",
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  const user = await getCurrentUser();
  const admin = user ? isAdminUser(user) : false;

  return (
    <html lang="en" className="h-full antialiased">
      <body className="min-h-full flex flex-col">
        <header className="no-print border-b border-emerald-900/10 bg-white">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3">
            <Link href="/" className="flex items-center gap-3">
              <span className="flex h-9 w-9 items-center justify-center rounded-full bg-emerald-700 text-sm font-bold text-white">CU</span>
              <span>
                <span className="block text-sm font-bold text-emerald-900">Crawford University</span>
                <span className="block text-xs text-slate-500">Staff ID Card Portal</span>
              </span>
            </Link>
            <nav className="flex items-center gap-4 text-sm font-medium text-slate-600">
              {user && !admin ? <Link href="/dashboard" className="hover:text-emerald-800">My Card</Link> : null}
              {admin ? <Link href="/admin" className="hover:text-emerald-800">Registry Queue</Link> : null}
              {user ? (
                <form action={signOut}>
                  <button type="submit" className="rounded-md border border-slate-300 px-3 py-1.5 hover:bg-slate-50">
                    Sign out
                  </button>
                </form>
              ) : null}
            </nav>
          </div>
        </header>

        <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8">{children}</main>

        <footer className="no-print border-t border-slate-200 bg-white">
          <div className="mx-auto max-w-6xl px-4 py-4 text-xs text-slate-500">
            &copy; Crawford University PRO Office · Faith City, Atan-Agbara Road, P.M.B. 2001 Igbesa, Ogun State
          </div>
        </footer>
      </body>
    </html>
  );
}
