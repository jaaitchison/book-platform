export { auth as proxy } from "@/auth";

export const config = {
  matcher: [
    "/admin/:path*",
    "/writer/:path*",
    "/library/:path*",
    "/api/projects/:path*",
    "/api/ideas/:path*",
    "/api/manuscripts/:path*",
    "/api/chapters/:path*",
    "/api/orders/:path*",
  ],
};
