"use client";

import type { ReactNode } from "react";
import { useState } from "react";
import Link from "next/link";
import { signOut } from "next-auth/react";
import { usePathname } from "next/navigation";

type NavigationItem = {
  label: string;
  href: string;
  icon: string;
};

const navigationItems: NavigationItem[] = [
  { label: "Dashboard", href: "/admin", icon: "📊" },
  { label: "Users", href: "/admin/users", icon: "👥" },
  { label: "Books", href: "/admin/books", icon: "📚" },
  { label: "Audit Logs", href: "/admin/audit-log", icon: "📝" },
];

export function LogoutButton({ collapsed = false }: { collapsed?: boolean }) {
  const [isSigningOut, setIsSigningOut] = useState(false);

  async function handleLogout(): Promise<void> {
    try {
      setIsSigningOut(true);
      // callbackUrl is the stable Auth.js v5 parameter
      await signOut({ callbackUrl: "/login" });
    } catch (error) {
      console.error("Sign-out error:", error);
      window.location.href = "/login";
    } finally {
      setIsSigningOut(false);
    }
  }

  return (
    <button
      type="button"
      onClick={handleLogout}
      disabled={isSigningOut}
      title={collapsed ? "Sign out" : undefined}
      className={[
        "flex w-full items-center rounded-xl border border-slate-700 bg-slate-900 text-sm font-semibold text-slate-200 transition-colors duration-200 hover:border-red-400 hover:bg-red-500/10 hover:text-red-300 focus:outline-none focus:ring-2 focus:ring-red-400 disabled:cursor-wait disabled:opacity-60",
        collapsed ? "justify-center px-2 py-3" : "justify-start gap-3 px-4 py-3",
      ].join(" ")}
    >
      <svg
        aria-hidden="true"
        className="h-5 w-5 shrink-0"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M10 17l5-5-5-5" />
        <path d="M15 12H3" />
        <path d="M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4" />
      </svg>
      {!collapsed ? <span>{isSigningOut ? "Signing out…" : "Sign out"}</span> : null}
    </button>
  );
}

export function AdminShell({
  children,
  user,
}: {
  children: ReactNode;
  user: { name: string; email: string };
}) {
  const pathname = usePathname();
  const [desktopSidebarCollapsed, setDesktopSidebarCollapsed] = useState(false);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);

  return (
    <div className="min-h-screen bg-slate-100 text-slate-950">
      <DesktopSidebar
        pathname={pathname}
        collapsed={desktopSidebarCollapsed}
        onToggle={() => setDesktopSidebarCollapsed((curr) => !curr)}
        user={user}
      />
      <MobileSidebar
        pathname={pathname}
        open={mobileSidebarOpen}
        onClose={() => setMobileSidebarOpen(false)}
        user={user}
      />

      <div
        className={[
          "min-h-screen transition-[padding] duration-300",
          desktopSidebarCollapsed ? "lg:pl-20" : "lg:pl-72",
        ].join(" ")}
      >
        <AdminHeader
          user={user}
          onOpenMobileSidebar={() => setMobileSidebarOpen(true)}
        />
        <main className="px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>
    </div>
  );
}

function DesktopSidebar({
  pathname,
  collapsed,
  onToggle,
  user,
}: {
  pathname: string;
  collapsed: boolean;
  onToggle: () => void;
  user: { name: string; email: string };
}) {
  return (
    <aside
      className={[
        "fixed inset-y-0 left-0 z-40 hidden border-r border-slate-800 bg-slate-950 text-slate-100 shadow-xl transition-[width] duration-300 lg:flex lg:flex-col",
        collapsed ? "w-20" : "w-72",
      ].join(" ")}
    >
      <SidebarBrand collapsed={collapsed} />
      <button
        type="button"
        onClick={onToggle}
        className="absolute -right-3 top-20 grid h-7 w-7 place-items-center rounded-full border border-slate-700 bg-slate-900 text-slate-300 shadow-md transition hover:bg-slate-800 hover:text-white"
      >
        <svg
          className={`h-4 w-4 transition-transform ${collapsed ? "rotate-180" : ""}`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
        >
          <path d="m15 18-6-6 6-6" />
        </svg>
      </button>
      <SidebarNavigation pathname={pathname} collapsed={collapsed} />
      <SidebarFooter user={user} collapsed={collapsed} />
    </aside>
  );
}

function MobileSidebar({
  pathname,
  open,
  onClose,
  user,
}: {
  pathname: string;
  open: boolean;
  onClose: () => void;
  user: { name: string; email: string };
}) {
  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 lg:hidden">
      <button
        type="button"
        onClick={onClose}
        className="absolute inset-0 bg-slate-950/60 backdrop-blur-sm"
      />
      <aside className="relative flex h-full w-[min(20rem,88vw)] flex-col border-r border-slate-800 bg-slate-950 text-slate-100 shadow-2xl">
        <div className="flex items-center justify-between border-b border-slate-800 pr-4">
          <SidebarBrand collapsed={false} />
          <button
            type="button"
            onClick={onClose}
            className="grid h-10 w-10 place-items-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
          >
            ✕
          </button>
        </div>
        <SidebarNavigation pathname={pathname} collapsed={false} onNavigate={onClose} />
        <SidebarFooter user={user} collapsed={false} />
      </aside>
    </div>
  );
}

function SidebarBrand({ collapsed }: { collapsed: boolean }) {
  return (
    <div className={`flex h-20 items-center border-b border-slate-800 ${collapsed ? "justify-center px-3" : "gap-3 px-5"}`}>
      <Link href="/admin" className="flex items-center gap-3">
        <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-amber-400 text-sm font-black text-slate-950">
          BP
        </span>
        {!collapsed ? (
          <span className="min-w-0">
            <span className="block truncate text-sm font-bold text-white">Book Platform</span>
            <span className="block truncate text-xs text-slate-400">Administration</span>
          </span>
        ) : null}
      </Link>
    </div>
  );
}

function SidebarNavigation({
  pathname,
  collapsed,
  onNavigate,
}: {
  pathname: string;
  collapsed: boolean;
  onNavigate?: () => void;
}) {
  return (
    <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-5">
      {navigationItems.map((item) => {
        const active = pathname === item.href || (item.href !== "/admin" && pathname.startsWith(item.href));
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            className={[
              "group flex min-h-11 items-center rounded-xl text-sm font-semibold transition-colors duration-200",
              active ? "bg-amber-400 text-slate-950 shadow-sm" : "text-slate-300 hover:bg-slate-800 hover:text-white",
              collapsed ? "justify-center px-2" : "gap-3 px-4",
            ].join(" ")}
          >
            <span className="text-lg">{item.icon}</span>
            {!collapsed ? <span className="truncate">{item.label}</span> : null}
          </Link>
        );
      })}
    </nav>
  );
}

function SidebarFooter({ user, collapsed }: { user: { name: string; email: string }; collapsed: boolean }) {
  return (
    <div className="border-t border-slate-800 p-3">
      {!collapsed ? (
        <div className="mb-3 rounded-xl bg-slate-900 p-3">
          <p className="truncate text-sm font-semibold text-white">{user.name}</p>
          <p className="truncate text-xs text-slate-400">{user.email}</p>
          <span className="mt-2 inline-flex rounded-full bg-amber-400/15 px-2.5 py-0.5 text-[0.7rem] font-bold text-amber-300">
            ADMINISTRATOR
          </span>
        </div>
      ) : null}
      <LogoutButton collapsed={collapsed} />
    </div>
  );
}

function AdminHeader({ user, onOpenMobileSidebar }: { user: { name: string; email: string }; onOpenMobileSidebar: () => void }) {
  return (
    <header className="sticky top-0 z-30 flex h-20 items-center justify-between border-b border-slate-200 bg-white/95 px-4 shadow-sm backdrop-blur sm:px-6 lg:px-8">
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          className="grid h-11 w-11 place-items-center rounded-xl border border-slate-300 bg-white text-slate-700 lg:hidden"
        >
          ☰
        </button>
        <div>
          <p className="text-sm font-bold text-slate-950">Administration</p>
          <p className="hidden text-xs text-slate-500 sm:block">Manage users, books and platform activity</p>
        </div>
      </div>
      <div className="flex items-center gap-3">
        <div className="hidden text-right sm:block">
          <p className="text-sm font-semibold text-slate-900">{user.name}</p>
          <p className="text-xs text-slate-500">{user.email}</p>
        </div>
        <span className="hidden rounded-full bg-amber-100 px-3 py-1.5 text-xs font-bold text-amber-800 md:inline-flex">
          ADMIN
        </span>
      </div>
    </header>
  );
}