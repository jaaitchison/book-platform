import type { Metadata } from "next";
import Link from "next/link";
import { auth } from "@/auth";

export const metadata: Metadata = {
  title: "Access denied | Book Platform",
};

export default async function UnauthorizedPage() {
  const session = await auth();

  return (
    <main style={{ minHeight: "100vh", display: "grid", placeItems: "center", backgroundColor: "#f8fafc", padding: "1.5rem", fontFamily: "sans-serif" }}>
      <section style={{ maxWidth: "28rem", width: "100%", backgroundColor: "#ffffff", padding: "2rem", borderRadius: "1rem", textAlign: "center", border: "1px solid #e2e8f0", boxShadow: "0 1px 3px rgba(0,0,0,0.05)" }}>
        <p style={{ color: "#b91c1c", fontWeight: "700", fontSize: "0.875rem", textTransform: "uppercase", letterSpacing: "0.05em", margin: "0" }}>
          Access Denied
        </p>

        <h1 style={{ marginTop: "0.5rem", fontSize: "1.5rem", fontWeight: "700", color: "#0f172a" }}>
          Administrator Access Required
        </h1>

        <p style={{ marginTop: "1rem", color: "#475569", fontSize: "0.875rem", lineHeight: "1.5" }}>
          {session?.user
            ? `You are signed in as ${session.user.email} with the ${session.user.role} role.`
            : "You are not currently signed in."}
        </p>

        <div style={{ marginTop: "1.75rem", display: "flex", justifyContent: "center", gap: "0.75rem" }}>
          <Link
            href="/"
            style={{ backgroundColor: "#0f172a", color: "#ffffff", padding: "0.5rem 1.25rem", borderRadius: "0.5rem", textDecoration: "none", fontSize: "0.875rem", fontWeight: "600" }}
          >
            Return Home
          </Link>

          {!session?.user && (
            <Link
              href="/login"
              style={{ border: "1px solid #cbd5e1", color: "#0f172a", padding: "0.5rem 1.25rem", borderRadius: "0.5rem", textDecoration: "none", fontSize: "0.875rem", fontWeight: "600" }}
            >
              Sign In
            </Link>
          )}
        </div>
      </section>
    </main>
  );
}