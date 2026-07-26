import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/auth.config";

const { auth } = NextAuth(authConfig);

export default auth((req) => {
  const { nextUrl } = req;
  const isLoggedIn = !!req.auth;

  // req.auth.user now receives the role populated by authConfig's jwt callback
  const user = req.auth?.user;
  const userRole = String((user as any)?.role ?? "").toUpperCase();

  const isAdminRoute =
    nextUrl.pathname === "/admin" || nextUrl.pathname.startsWith("/admin/");

  if (isAdminRoute) {
    if (!isLoggedIn) {
      return NextResponse.redirect(new URL("/login", nextUrl));
    }

    if (userRole !== "ADMIN") {
      return NextResponse.redirect(new URL("/unauthorized", nextUrl));
    }
  }

  return NextResponse.next();
});

export const config = {
  matcher: ["/admin/:path*"],
};