import { PrismaAdapter } from "@auth/prisma-adapter";
import { AuditAction, UserStatus } from "@prisma/client";
import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";

import { writeAuditLog } from "@/lib/auth/audit";
import { verifyPassword } from "@/lib/auth/password";
import { signInSchema } from "@/lib/auth/validation";
import { prisma } from "@/lib/db/prisma";
import { env } from "@/lib/env";

export const { handlers, auth, signIn, signOut } = NextAuth({
  adapter: PrismaAdapter(prisma),
  secret: env.AUTH_SECRET,
  trustHost: env.AUTH_TRUST_HOST,
  session: {
    strategy: "jwt",
    maxAge: 30 * 24 * 60 * 60,
    updateAge: 24 * 60 * 60,
  },
  pages: {
    signIn: "/login",
    error: "/login",
  },
  providers: [
    Credentials({
      name: "Email and password",
      credentials: {
        email: {
          label: "Email address",
          type: "email",
          autocomplete: "email",
        },
        password: {
          label: "Password",
          type: "password",
          autocomplete: "current-password",
        },
      },
      async authorize(rawCredentials, request) {
        const parsed = signInSchema.safeParse(rawCredentials);

        if (!parsed.success) {
          return null;
        }

        const user = await prisma.user.findUnique({
          where: {
            email: parsed.data.email,
          },
          select: {
            id: true,
            name: true,
            email: true,
            image: true,
            passwordHash: true,
            role: true,
            status: true,
          },
        });

        const forwardedFor = request.headers.get("x-forwarded-for");
        const ipAddress = forwardedFor?.split(",")[0]?.trim() ?? null;
        const userAgent = request.headers.get("user-agent");

        if (
          !user?.passwordHash ||
          user.status !== UserStatus.ACTIVE ||
          !(await verifyPassword(parsed.data.password, user.passwordHash))
        ) {
          await writeAuditLog({
            actorId: user?.id,
            action: AuditAction.LOGIN_FAILED,
            entityType: "User",
            entityId: user?.id,
            summary: "Failed credentials sign-in attempt.",
            metadata: {
              email: parsed.data.email,
            },
            ipAddress,
            userAgent,
          });

          return null;
        }

        await prisma.$transaction([
          prisma.user.update({
            where: {
              id: user.id,
            },
            data: {
              lastLoginAt: new Date(),
            },
          }),
          prisma.auditLog.create({
            data: {
              actorId: user.id,
              action: AuditAction.LOGIN,
              entityType: "User",
              entityId: user.id,
              summary: "User signed in with email and password.",
              ipAddress,
              userAgent,
            },
          }),
        ]);

        return {
          id: user.id,
          name: user.name,
          email: user.email,
          image: user.image,
          role: user.role,
          status: user.status,
        };
      },
    }),
  ],
  callbacks: {
    async jwt({ token, user, trigger }) {
      if (user) {
        token.id = user.id;
        token.role = user.role;
        token.status = user.status;
      }

      if (trigger === "update" && token.sub) {
        const currentUser = await prisma.user.findUnique({
          where: {
            id: token.sub,
          },
          select: {
            role: true,
            status: true,
          },
        });

        if (currentUser) {
          token.role = currentUser.role;
          token.status = currentUser.status;
        }
      }

      return token;
    },
    async session({ session, token }) {
      if (session.user && token.sub) {
        session.user.id = token.sub;
        session.user.role = token.role;
        session.user.status = token.status;
      }

      return session;
    },
    authorized({ auth: session, request }) {
      const { pathname } = request.nextUrl;
      const isAuthenticated = Boolean(session?.user);
      const role = session?.user?.role;

      if (pathname.startsWith("/admin")) {
        return isAuthenticated && role === "ADMIN";
      }

      if (pathname.startsWith("/writer")) {
        return (
          isAuthenticated &&
          (role === "WRITER" || role === "ADMIN")
        );
      }

      if (pathname.startsWith("/library")) {
        return isAuthenticated;
      }

      return true;
    },
  },
});
