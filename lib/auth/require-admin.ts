import type { Session } from "next-auth";
import { redirect } from "next/navigation";

import { auth } from "@/auth";

/**
 * Requires an authenticated administrator session.
 *
 * This guard is intended for Server Components, layouts,
 * route handlers and server actions.
 *
 * Middleware provides the first layer of route protection.
 * This function provides a second server-side security check
 * before protected content or data is returned.
 */
export async function requireAdmin(): Promise<Session> {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  if (session.user.role !== "ADMIN") {
    redirect("/unauthorized");
  }

  return session;
}