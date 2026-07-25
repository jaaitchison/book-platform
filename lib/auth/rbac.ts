import type { UserRole } from "@prisma/client";
import { redirect } from "next/navigation";

import { auth } from "@/auth";

const ROLE_HIERARCHY: Record<UserRole, number> = {
  READER: 1,
  WRITER: 2,
  ADMIN: 3,
};

export function hasRequiredRole(
  actualRole: UserRole | undefined,
  requiredRole: UserRole,
): boolean {
  if (!actualRole) {
    return false;
  }

  return ROLE_HIERARCHY[actualRole] >= ROLE_HIERARCHY[requiredRole];
}

export async function requireSession() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  return session;
}

export async function requireRole(requiredRole: UserRole) {
  const session = await requireSession();

  if (!hasRequiredRole(session.user.role, requiredRole)) {
    redirect("/access-denied");
  }

  return session;
}

export async function requireAnyRole(allowedRoles: readonly UserRole[]) {
  const session = await requireSession();

  if (!allowedRoles.includes(session.user.role)) {
    redirect("/access-denied");
  }

  return session;
}
