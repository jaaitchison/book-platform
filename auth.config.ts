import type { NextAuthConfig } from "next-auth";

export const authConfig = {
  pages: {
    signIn: "/login",
  },

  callbacks: {
    // 1. Save role into the JWT token (Runs everywhere, including Edge/Middleware)
    async jwt({ token, user }) {
      if (user) {
        token.id = user.id;
        token.role = (user as any).role;
      }
      return token;
    },

    // 2. Attach role to session.user
    async session({ session, token }) {
      if (session.user && token.role) {
        session.user.id = (token.id as string) ?? token.sub ?? "";
        (session.user as any).role = token.role;
      }
      return session;
    },

    // 3. Authorized callback check
    authorized({ auth }) {
      return true; // We handle custom route redirects inside middleware.ts
    },
  },

  providers: [], // Empty array for Edge compatibility
} satisfies NextAuthConfig;