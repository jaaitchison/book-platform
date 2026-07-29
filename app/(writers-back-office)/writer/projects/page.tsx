import Link from "next/link";

import { getUserProjects } from "@/lib/actions/projects";

function formatStatus(status: string): string {
  return status
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export default async function WriterProjectsPage() {
  const projects = await getUserProjects();

  return (
    <main className="mx-auto max-w-7xl space-y-8 p-6 text-slate-100">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-3xl font-bold text-white">Projects</h1>

          <p className="mt-2 text-sm text-slate-400">
            Manage manuscripts, supporting material and published books.
          </p>
        </div>

        <Link
          href="/writer/projects/new"
          className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
        >
          New Project
        </Link>
      </header>

      {projects.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 p-10 text-center">
          <h2 className="text-xl font-semibold text-white">
            No projects yet
          </h2>

          <p className="mx-auto mt-2 max-w-lg text-sm text-slate-400">
            Create your first project to begin organising manuscripts,
            characters, research and published books.
          </p>

          <Link
            href="/writer/projects/new"
            className="mt-6 inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
          >
            Create First Project
          </Link>
        </section>
      ) : (
        <section className="grid gap-5 md:grid-cols-2 xl:grid-cols-3">
          {projects.map((project) => (
            <article
              key={project.id}
              className="flex flex-col rounded-2xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur"
            >
              <div className="flex items-start justify-between gap-4">
                <div className="min-w-0">
                  <h2 className="truncate text-xl font-semibold text-white">
                    <Link
                      href={`/writer/projects/${project.id}`}
                      className="hover:text-blue-400"
                    >
                      {project.title}
                    </Link>
                  </h2>

                  {project.subtitle ? (
                    <p className="mt-1 line-clamp-2 text-sm text-slate-400">
                      {project.subtitle}
                    </p>
                  ) : null}
                </div>

                <span className="shrink-0 rounded-full border border-slate-700 bg-slate-950 px-3 py-1 text-xs font-medium text-slate-300">
                  {formatStatus(project.status)}
                </span>
              </div>

              {project.description ? (
                <p className="mt-4 line-clamp-3 text-sm leading-6 text-slate-300">
                  {project.description}
                </p>
              ) : (
                <p className="mt-4 text-sm italic text-slate-500">
                  No description added.
                </p>
              )}

              <dl className="mt-6 grid grid-cols-3 gap-3">
                <div className="rounded-xl bg-slate-950/70 p-3">
                  <dt className="text-xs uppercase tracking-wide text-slate-500">
                    Books
                  </dt>
                  <dd className="mt-1 text-lg font-semibold text-white">
                    {project._count.books}
                  </dd>
                </div>

                <div className="rounded-xl bg-slate-950/70 p-3">
                  <dt className="text-xs uppercase tracking-wide text-slate-500">
                    Chapters
                  </dt>
                  <dd className="mt-1 text-lg font-semibold text-white">
                    {project._count.chapters}
                  </dd>
                </div>

                <div className="rounded-xl bg-slate-950/70 p-3">
                  <dt className="text-xs uppercase tracking-wide text-slate-500">
                    Words
                  </dt>
                  <dd className="mt-1 text-lg font-semibold text-white">
                    {project.targetWords
                      ? project.targetWords.toLocaleString("en-GB")
                      : "—"}
                  </dd>
                </div>
              </dl>

              <div className="mt-auto flex items-center justify-between border-t border-slate-800 pt-5">
                <span className="text-xs text-slate-500">
                  Updated {formatDate(project.updatedAt)}
                </span>

                <Link
                  href={`/writer/projects/${project.id}`}
                  className="text-sm font-semibold text-blue-400 hover:text-blue-300"
                >
                  Open Project
                </Link>
              </div>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}