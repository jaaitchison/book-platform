import Link from "next/link";

export default function PublicLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-sky-50/40 text-slate-900">
      {/* Light Blue Header for Front-of-House */}
      <header className="flex h-16 items-center justify-between border-b border-sky-200 bg-sky-100/70 px-6 backdrop-blur">
        <div className="flex items-center gap-3">
          {/* 🟢 Green Front-of-House Dot */}
          <span className="inline-flex items-center gap-2.5 rounded-full border border-emerald-200 bg-emerald-50 px-4 py-1.5 text-xs font-bold tracking-wide text-emerald-900 shadow-sm">
            <span className="h-3.5 w-3.5 rounded-full bg-emerald-500 shadow-sm" />
            <span>FRONT-OF-HOUSE</span>
          </span>
        </div>

        <nav className="flex items-center gap-4 text-sm font-semibold text-slate-700">
          <Link href="/books" className="hover:text-blue-700">Catalog</Link>
          <Link href="/login" className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-white hover:bg-blue-700">Sign In</Link>
        </nav>
      </header>

      <main>{children}</main>
    </div>
  );
}