import type { ReactNode } from "react";

import { requireSession } from "@/lib/auth/rbac";

export default async function LibraryLayout({
  children,
}: Readonly<{
  children: ReactNode;
}>) {
  await requireSession();

  return children;
}
