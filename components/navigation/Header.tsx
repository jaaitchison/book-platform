"use client";

import Link from "next/link";
import { useTheme } from "next-themes";
import {
  useEffect,
  useState,
} from "react";

type HeaderProps = {
  isMobileMenuOpen: boolean;
  onMobileMenuToggle: () => void;
};

type StatusIndicatorProps = {
  label: string;
  colourClass: string;
  animationClass: string;
};

function StatusIndicator({
  label,
  colourClass,
  animationClass,
}: StatusIndicatorProps) {
  return (
    <div className="group relative flex items-center justify-center">
      <span
        aria-hidden="true"
        className={[
          "block h-2.5 w-2.5 rounded-full",
          colourClass,
          animationClass,
        ].join(" ")}
      />

      <span className="sr-only">
        {label}
      </span>

      <div
        role="tooltip"
        className={[
          "pointer-events-none absolute left-1/2 top-full z-50 mt-3",
          "-translate-x-1/2 whitespace-nowrap rounded-lg",
          "border border-slate-200 bg-white px-3 py-2",
          "text-xs font-medium text-slate-700 shadow-lg",
          "opacity-0 transition duration-150",
          "group-hover:opacity-100 group-focus-within:opacity-100",
          "dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200",
        ].join(" ")}
      >
        {label}

        <span
          aria-hidden="true"
          className={[
            "absolute bottom-full left-1/2 h-2 w-2",
            "-translate-x-1/2 translate-y-1 rotate-45",
            "border-l border-t border-slate-200 bg-white",
            "dark:border-slate-700 dark:bg-slate-900",
          ].join(" ")}
        />
      </div>
    </div>
  );
}

function SunIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
    >
      <circle cx="12" cy="12" r="4" />

      <path d="M12 2v2" />
      <path d="M12 20v2" />
      <path d="m4.93 4.93 1.42 1.42" />
      <path d="m17.66 17.66 1.41 1.41" />
      <path d="M2 12h2" />
      <path d="M20 12h2" />
      <path d="m6.34 17.66-1.41 1.41" />
      <path d="m19.07 4.93-1.41 1.42" />
    </svg>
  );
}

function MoonIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
    >
      <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79Z" />
    </svg>
  );
}

function MenuIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
    >
      <path d="M4 7h16" />
      <path d="M4 12h16" />
      <path d="M4 17h16" />
    </svg>
  );
}

function CloseIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-5 w-5"
    >
      <path d="m6 6 12 12" />
      <path d="m18 6-12 12" />
    </svg>
  );
}

function BookLogoIcon() {
  return (
    <svg
      aria-hidden="true"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      className="h-6 w-6"
    >
      <path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H11v16H6.5A2.5 2.5 0 0 0 4 21.5v-16Z" />

      <path d="M20 5.5A2.5 2.5 0 0 0 17.5 3H13v16h4.5a2.5 2.5 0 0 1 2.5 2.5v-16Z" />
    </svg>
  );
}

export function Header({
  isMobileMenuOpen,
  onMobileMenuToggle,
}: HeaderProps) {
  const {
    resolvedTheme,
    setTheme,
  } = useTheme();

  const [isMounted, setIsMounted] =
    useState(false);

  useEffect(() => {
    setIsMounted(true);
  }, []);

  const isDark = resolvedTheme === "dark";

  function toggleTheme(): void {
    setTheme(isDark ? "light" : "dark");
  }

  return (
    <header
      className={[
        "sticky top-0 z-50 h-16",
        "border-b border-slate-200",
        "bg-white/95 backdrop-blur",
        "dark:border-slate-800 dark:bg-slate-950/95",
      ].join(" ")}
    >
      <div className="flex h-full items-center justify-between gap-4 px-4 sm:px-6">
        <div className="flex min-w-0 items-center gap-3">
          <button
            type="button"
            onClick={onMobileMenuToggle}
            aria-label={
              isMobileMenuOpen
                ? "Close navigation menu"
                : "Open navigation menu"
            }
            aria-expanded={isMobileMenuOpen}
            aria-controls="platform-navigation"
            className={[
              "inline-flex h-10 w-10 shrink-0 items-center justify-center",
              "rounded-xl border border-slate-200 bg-white",
              "text-slate-600 transition",
              "hover:bg-slate-100 hover:text-slate-950",
              "dark:border-slate-700 dark:bg-slate-900",
              "dark:text-slate-300 dark:hover:bg-slate-800",
              "dark:hover:text-white lg:hidden",
            ].join(" ")}
          >
            {isMobileMenuOpen ? (
              <CloseIcon />
            ) : (
              <MenuIcon />
            )}
          </button>

          <Link
            href="/"
            className="flex min-w-0 items-center gap-3"
          >
            <span
              className={[
                "flex h-10 w-10 shrink-0 items-center justify-center",
                "rounded-xl bg-blue-600 text-white shadow-sm",
              ].join(" ")}
            >
              <BookLogoIcon />
            </span>

            <span className="hidden min-w-0 sm:block">
              <span className="block truncate text-sm font-bold text-slate-950 dark:text-white">
                Book Platform
              </span>

              <span className="block truncate text-xs text-slate-500 dark:text-slate-400">
                Publishing &amp; reader system
              </span>
            </span>
          </Link>
        </div>

        <div
          className={[
            "absolute left-1/2 flex -translate-x-1/2 items-center",
            "gap-3 rounded-full border border-slate-200",
            "bg-slate-50 px-4 py-2 shadow-sm",
            "dark:border-slate-700 dark:bg-slate-900",
          ].join(" ")}
          aria-label="System status"
        >
          <span className="hidden text-xs font-semibold text-slate-500 dark:text-slate-400 md:inline">
            System
          </span>

          <div className="flex items-center gap-3">
            <StatusIndicator
              label="Admin System"
              colourClass="bg-red-500"
              animationClass="animate-heartbeat-red"
            />

            <StatusIndicator
              label="Back-of-House — Writer Studio"
              colourClass="bg-amber-500"
              animationClass="animate-heartbeat-amber"
            />

            <StatusIndicator
              label="Front-of-House — Reader & Public Showcase"
              colourClass="bg-green-500"
              animationClass="animate-heartbeat-green"
            />
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            onClick={toggleTheme}
            disabled={!isMounted}
            aria-label={
              isDark
                ? "Switch to light mode"
                : "Switch to dark mode"
            }
            title={
              isDark
                ? "Switch to light mode"
                : "Switch to dark mode"
            }
            className={[
              "inline-flex h-10 w-10 items-center justify-center",
              "rounded-xl border border-slate-200 bg-white",
              "text-slate-600 transition",
              "hover:bg-slate-100 hover:text-slate-950",
              "disabled:cursor-wait disabled:opacity-50",
              "dark:border-slate-700 dark:bg-slate-900",
              "dark:text-slate-300 dark:hover:bg-slate-800",
              "dark:hover:text-white",
            ].join(" ")}
          >
            {isMounted && isDark ? (
              <SunIcon />
            ) : (
              <MoonIcon />
            )}
          </button>
        </div>
      </div>
    </header>
  );
}