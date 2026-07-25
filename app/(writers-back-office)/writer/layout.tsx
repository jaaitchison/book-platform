import type { ReactNode } from "react";
import { UserRole } from "@prisma/client";

import { requireRole } from "@/lib/auth/rbac";

export default async function WriterLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  await requireRole(UserRole.WRITER);

  return children;
}
