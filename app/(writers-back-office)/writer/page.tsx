import { auth, signOut } from "@/auth";

export default async function WriterPage() {
  const session = await auth();

  return (
    <main style={{ padding: 20 }}>
      <h1>Writer Workspace</h1>
      <p>Signed in as <strong>{session?.user?.email}</strong> with role <strong>{session?.user?.role}</strong>.</p>
      <form action={async () => { "use server"; await signOut({ redirectTo: "/login" }); }}>
        <button type="submit">Sign out</button>
      </form>
    </main>
  );
}