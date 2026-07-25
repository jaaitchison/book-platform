import type { Metadata } from "next";
import { redirect } from "next/navigation";

import { auth } from "@/auth";

import { LoginForm } from "./login-form";
import styles from "./login.module.css";

export const metadata: Metadata = {
  title: "Sign in | Book Platform",
  description: "Sign in to your Book Platform account.",
};

export default async function LoginPage() {
  const session = await auth();

  if (session?.user) {
    redirect("/post-login");
  }

  return (
    <main className={styles.page}>
      <section className={styles.card} aria-labelledby="login-title">
        <div className={styles.brandMark} aria-hidden="true">
          BP
        </div>

        <p className={styles.eyebrow}>Book Platform</p>
        <h1 id="login-title">Welcome back</h1>
        <p className={styles.introduction}>
          Sign in to continue to your reader library, writer workspace, or
          administration area.
        </p>

        <LoginForm />
      </section>
    </main>
  );
}
