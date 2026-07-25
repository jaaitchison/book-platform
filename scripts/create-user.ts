import { UserRole, UserStatus } from "@prisma/client";
import { z } from "zod";

import { hashPassword } from "../lib/auth/password";
import { prisma } from "../lib/db/prisma";

const inputSchema = z.object({
  email: z.string().email().transform((value) => value.toLowerCase()),
  password: z.string().min(12).max(128),
  role: z.nativeEnum(UserRole),
  name: z.string().min(1).max(120),
});

async function main() {
  const [, , email, password, roleValue, ...nameParts] = process.argv;

  const parsed = inputSchema.safeParse({
    email,
    password,
    role: roleValue?.toUpperCase(),
    name: nameParts.join(" ").trim(),
  });

  if (!parsed.success) {
    console.error(
      [
        "Usage:",
        '  npx tsx scripts/create-user.ts <email> <password> <ADMIN|WRITER|READER> "<name>"',
        "",
        "Password must contain at least 12 characters.",
        "",
        parsed.error.message,
      ].join("\n"),
    );
    process.exitCode = 1;
    return;
  }

  const passwordHash = await hashPassword(parsed.data.password);

  const user = await prisma.user.upsert({
    where: {
      email: parsed.data.email,
    },
    update: {
      name: parsed.data.name,
      role: parsed.data.role,
      status: UserStatus.ACTIVE,
      passwordHash,
    },
    create: {
      name: parsed.data.name,
      email: parsed.data.email,
      role: parsed.data.role,
      status: UserStatus.ACTIVE,
      passwordHash,
      emailVerified: new Date(),
    },
    select: {
      id: true,
      email: true,
      name: true,
      role: true,
      status: true,
    },
  });

  console.log("User ready:");
  console.table(user);
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
