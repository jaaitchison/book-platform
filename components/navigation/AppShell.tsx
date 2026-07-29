"use client";

import {
  useCallback,
  useState,
  type ReactNode,
} from "react";

import { Header } from "@/components/navigation/Header";
import { Sidebar } from "@/components/navigation/Sidebar";

type AppShellProps = {
  children: ReactNode;
};

export function AppShell({
  children,
}: AppShellProps) {
  const [isMobileMenuOpen, setIsMobileMenuOpen] =
    useState(false);

  const closeMobileMenu = useCallback(() => {
    setIsMobileMenuOpen(false);
  }, []);

  const toggleMobileMenu = useCallback(() => {
    setIsMobileMenuOpen(
      (currentValue) => !currentValue,
    );
  }, []);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-950 dark:bg-slate-950 dark:text-slate-100">
      <Header
        isMobileMenuOpen={isMobileMenuOpen}
        onMobileMenuToggle={toggleMobileMenu}
      />

      <Sidebar
        isOpen={isMobileMenuOpen}
        onClose={closeMobileMenu}
      />

      <div className="min-h-[calc(100vh-4rem)] lg:pl-[17rem]">
        <main className="min-h-[calc(100vh-4rem)]">
          {children}
        </main>
      </div>
    </div>
  );
}