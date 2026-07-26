import { redirect } from "next/navigation";
import { auth } from "@/auth";

export default async function PostLoginPage() {
  const session = await auth();

  // 1. If not logged in, go back to login
  if (!session?.user) {
    redirect("/login");
  }

  // 2. Normalize role comparison
  const role = String(session.user.role ?? "").toUpperCase();

  // 3. Route admin users to /admin
  if (role === "ADMIN") {
    redirect("/admin");
  }

  // 4. Default non-admin landing page
  redirect("/");
}