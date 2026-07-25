import { UserRole } from "@prisma/client";
import { redirect } from "next/navigation";

import { auth } from "@/auth";

export default async function PostLoginPage() {
  const session = await auth();

  if (!session?.user) {
    redirect("/login");
  }

  switch (session.user.role) {
    case UserRole.ADMIN:
      redirect("/admin");
    case UserRole.WRITER:
      redirect("/writer");
    case UserRole.READER:
    default:
      redirect("/library");
  }
}
