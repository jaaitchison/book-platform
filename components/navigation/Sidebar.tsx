"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  useEffect,
  type ReactNode,
} from "react";

type SidebarProps = {
  isOpen: boolean;
  onClose: () => void;
};

type NavigationItem = {
  label: string;
  href: string;
  icon: ReactNode;
  matchMode?: "exact" | "prefix";
};

type NavigationSection = {
  label: string;
  description: string;
  items: NavigationItem[];
};

function BooksIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
    >
      <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
      <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
    </svg>
  );
}

function LibraryIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
    >
      <path d="M4 19V5" />
      <path d="M9 19V5" />
      <path d="M14 19V5" />
      <path d="m18 5 2 14" />
      <path d="M2 21h20" />
    </svg>
  );
}

function ProjectsIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
    >
      <path d="M3 7h6l2 2h10v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V7Z" />
      <path d="M3 7V5a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v2" />
    </svg>
  );
}

function EditorIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
    >
      <path d="M12 20h9" />
      <path d="M16.5 3.5a2.12 2.12 0 0 1 3 3L7 19l-4 1 1-4Z" />
    </svg>
  );
}

function AdminIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
    >
      <path d="M12 3 4 7v5c0 5 3.4 8.7 8 10 4.6-1.3 8-5 8-10V7Z" />
      <path d="M9 12h6" />
      <path d="M12 9v6" />
    </svg>
  );
}

function SettingsIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
    >
      <circle cx="12" cy="12" r="3" />

      <path d="M19.4 15a1.7 1.7 0 0 0 .34 1.88l.06.06-2.83 2.83-.06-.06A1.7 1.7 0 0 0 15 19.4a1.7 1.7 0 0 0-1 .6 1.7 1.7 0 0 0-.4 1.1V21h-4v-.09A1.7 1.7 0 0 0 8.6 19.4a1.7 1.7 0 0 0-1.88.34l-.06.06-2.83-2.83.06-.06A1.7 1.7 0 0 0 4.6 15a1.7 1.7 0 0 0-.6-1 1.7 1.7 0 0 0-1.1-.4H3v-4h.09A1.7 1.7 0 0 0 4.6 8.6a1.7 1.7 0 0 0-.34-1.88l-.06-.06 2.83-2.83.06.06A1.7 1.7 0 0 0 9 4.6a1.7 1.7 0 0 0 1-.6 1.7 1.7 0 0 0 .4-1.1V3h4v.09A1.7 1.7 0 0 0 15.4 4.6a1.7 1.7 0 0 0 1.88-.34l.06-.06 2.83 2.83-.06.06A1.7 1.7 0 0 0 19.4 9c.2.4.6.8 1 1 .3.2.7.3 1.1.3h.1v4h-.09a1.7 1.7 0 0 0-1.51.7Z" />
    </svg>
  );
}

const navigationSections: NavigationSection[] = [
  {
    label: "Front-of-House",
    description: "Reader and public showcase",
    items: [
      {
        label: "Showcase",
        href: "/books",
        icon: <BooksIcon />,
        matchMode: "prefix",
      },
      {
        label: "My Library",
        href: "/library",
        icon: <LibraryIcon />,
        matchMode: "prefix",
      },
    ],
  },
  {
    label: "Back-of-House",
    description: "Writer Studio",
    items: [
      {
        label: "Projects & Books",
        href: "/writer/projects",
        icon: <ProjectsIcon />,
        matchMode: "prefix",
      },
      {
        label: "Manuscript Editor",
        href: "/writer/editor",
        icon: <EditorIcon />,
        matchMode: "prefix",
      },
    ],
  },
  {
    label: "Admin Controls",
    description: "Platform operations",
    items: [
      {
        label: "Platform Admin",
        href: "/admin",
        icon: <AdminIcon />,
        matchMode: "exact",
      },
      {
        label: "Settings",
        href: "/admin/settings",
        icon: <SettingsIcon />,
        matchMode: "prefix",
      },
    ],
  },
];

function isNavigationItemActive(
  pathname: string,
  item: NavigationItem,
): boolean {
  if (item.matchMode === "exact") {
    return pathname === item.href;
  }

  return (
    pathname === item.href ||
    pathname.startsWith(`${item.href}/`)
  );
}

export function Sidebar({
  isOpen,
  onClose,
}: SidebarProps) {
  const pathname = usePathname();

  useEffect(() => {
    onClose();
  }, [pathname, onClose]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    function handleEscape(
      event: KeyboardEvent,
    ): void {
      if (event.key === "Escape") {
        onClose();
      }
    }

    document.addEventListener(
      "keydown",
      handleEscape,
    );

    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener(
        "keydown",
        handleEscape,
      );

      document.body.style.overflow = "";
    };
  }, [isOpen, onClose]);

  return (
    <>
      <button
        type="button"
        aria-label="Close navigation menu"
        onClick={onClose}
        className={[
          "fixed inset-0 z-30 bg-slate-950/50 backdrop-blur-sm",
          "transition-opacity duration-200 lg:hidden",
          isOpen
            ? "pointer-events-auto opacity-100"
            : "pointer-events-none opacity-0",
        ].join(" ")}
      />

      <aside
        id="platform-navigation"
        aria-label="Platform navigation"
        className={[
          "fixed bottom-0 left-0 top-16 z-40",
          "flex w-[17rem] flex-col",
          "border-r border-slate-200 bg-white",
          "transition-transform duration-200 ease-out",
          "dark:border-slate-800 dark:bg-slate-950",
          "lg:translate-x-0",
          isOpen
            ? "translate-x-0"
            : "-translate-x-full",
        ].join(" ")}
      >
        <div className="flex-1 overflow-y-auto px-3 py-5">
          <nav className="space-y-7">
            {navigationSections.map(
              (section) => (
                <section key={section.label}>
                  <header className="px-3">
                    <h2 className="text-xs font-bold uppercase tracking-[0.16em] text-slate-500 dark:text-slate-400">
                      {section.label}
                    </h2>

                    <p className="mt-1 text-xs text-slate-400 dark:text-slate-500">
                      {section.description}
                    </p>
                  </header>

                  <ul className="mt-3 space-y-1">
                    {section.items.map((item) => {
                      const isActive =
                        isNavigationItemActive(
                          pathname,
                          item,
                        );

                      return (
                        <li key={item.href}>
                          <Link
                            href={item.href}
                            aria-current={
                              isActive
                                ? "page"
                                : undefined
                            }
                            className={[
                              "group flex items-center gap-3 rounded-xl px-3 py-2.5",
                              "text-sm font-medium transition",
                              isActive
                                ? [
                                    "bg-blue-50 text-blue-700",
                                    "shadow-sm ring-1 ring-blue-100",
                                    "dark:bg-blue-500/10",
                                    "dark:text-blue-300",
                                    "dark:ring-blue-500/20",
                                  ].join(" ")
                                : [
                                    "text-slate-600",
                                    "hover:bg-slate-100 hover:text-slate-950",
                                    "dark:text-slate-400",
                                    "dark:hover:bg-slate-900",
                                    "dark:hover:text-white",
                                  ].join(" "),
                            ].join(" ")}
                          >
                            <span
                              className={[
                                "shrink-0 transition",
                                isActive
                                  ? "text-blue-600 dark:text-blue-400"
                                  : [
                                      "text-slate-400",
                                      "group-hover:text-slate-700",
                                      "dark:text-slate-500",
                                      "dark:group-hover:text-slate-200",
                                    ].join(" "),
                              ].join(" ")}
                            >
                              {item.icon}
                            </span>

                            <span className="min-w-0 flex-1 truncate">
                              {item.label}
                            </span>

                            {isActive ? (
                              <span
                                aria-hidden="true"
                                className="h-1.5 w-1.5 shrink-0 rounded-full bg-blue-600 dark:bg-blue-400"
                              />
                            ) : null}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                </section>
              ),
            )}
          </nav>
        </div>

        <footer className="border-t border-slate-200 p-4 dark:border-slate-800">
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
            <p className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Platform v0.2
            </p>

            <p className="mt-1 text-xs leading-5 text-slate-500">
              Reader, writer and administration tools
              in one workspace.
            </p>
          </div>
        </footer>
      </aside>
    </>
  );
}