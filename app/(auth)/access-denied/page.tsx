import Link from "next/link";

import { auth } from "@/auth";

export default async function AccessDeniedPage() {
  const session = await auth();

  return (
    <main
      style={{
        display: "grid",
        minHeight: "100dvh",
        placeItems: "center",
        padding: "1.5rem",
        background: "#fafaf9",
      }}
    >
      <section
        style={{
          width: "min(100%, 38rem)",
          border: "1px solid #e7e5e4",
          borderRadius: "1.5rem",
          background: "#ffffff",
          padding: "2rem",
          boxShadow: "0 20px 25px -5px rgb(28 25 23 / 12%)",
        }}
      >
        <p
          style={{
            margin: 0,
            color: "#7e4935",
            fontSize: "0.8rem",
            fontWeight: 800,
            letterSpacing: "0.12em",
            textTransform: "uppercase",
          }}
        >
          Access denied
        </p>
        <h1 style={{ margin: "0.5rem 0 0", color: "#1c1917" }}>
          You do not have permission to open this area.
        </h1>
        <p style={{ color: "#57534e", lineHeight: 1.7 }}>
          {session?.user
            ? `You are signed in with the ${session.user.role.toLowerCase()} role.`
            : "You are not currently signed in."}
        </p>
        <div style={{ display: "flex", flexWrap: "wrap", gap: "0.75rem" }}>
          <Link
            href="/"
            style={{
              borderRadius: "0.65rem",
              background: "#7e4935",
              padding: "0.75rem 1rem",
              color: "#ffffff",
              textDecoration: "none",
              fontWeight: 700,
            }}
          >
            Return home
          </Link>
          {!session?.user ? (
            <Link
              href="/login"
              style={{
                border: "1px solid #d6d3d1",
                borderRadius: "0.65rem",
                padding: "0.75rem 1rem",
                color: "#292524",
                textDecoration: "none",
                fontWeight: 700,
              }}
            >
              Sign in
            </Link>
          ) : null}
        </div>
      </section>
    </main>
  );
}
