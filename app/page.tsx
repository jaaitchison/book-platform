import Link from "next/link";

export default function HomePage() {
  return (
    <main style={{ padding: "2rem", fontFamily: "sans-serif" }}>
      <h1>Welcome to Book Platform</h1>
      <p>Your multi-role reading and writing portal.</p>
      <div style={{ display: "flex", gap: "1rem", marginTop: "1rem" }}>
        <Link href="/login">Go to Login</Link>
      </div>
    </main>
  );
}