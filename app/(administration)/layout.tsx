import type { Metadata } from "next";
import type { ReactNode } from "react";
import { AdminShell } from "@/components/admin/logout-button";
import { requireAdmin } from "@/lib/auth/require-admin";

export const metadata: Metadata = {
  title: "Administration | Book Platform",
};

export default async function AdminLayout({
  children,
}: {
  children: ReactNode;
}) {
  const session = await requireAdmin();

  const email = session.user?.email?.trim() || "admin@example.com";
  const name = session.user?.name?.trim() || email.split("@")[0] || "Administrator";

  return (
    <AdminShell user={{ name, email }}>
      {children}
    </AdminShell>
  );
}