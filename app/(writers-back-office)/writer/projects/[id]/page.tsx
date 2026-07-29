import Link from "next/link";
import { notFound } from "next/navigation";

import { getProject } from "@/lib/actions/projects";

type ProjectDetailPageProps = {
  params: {
    id: string;
  };
};

function formatStatus(status: string): string {
  return status
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

function formatDate(date: Date | null): string {
  if (!date) {
    return "Not set";
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(date);
}

export default async function ProjectDetailPage({
  params,
}: ProjectDetailPageProps) {
  const project = await getProject(params.id);

  if (!project) {
    notFound();
  }

  return (
    <main className="mx-auto max-w-7xl space-y-8 p-6 text-slate-100">
      <header>
        <Link
          href="/writer/projects"
          className="text-sm font-medium text-blue-400 hover:text-blue-300"
        >
          ← Back to Projects
        </Link>

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-bold text-white">
                {project.title}
              </h1>

              <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-medium text-slate-300">
                {formatStatus(project.status)}
              </span>
            </div>

            {project.subtitle ? (
              <p className="mt-2 text-lg text-slate-400">
                {project.subtitle}
              </p>
            ) : null}
          </div>

<div className="flex flex-wrap gap-3">

  <Link
    href={`/writer/projects/${project.id}/books`}
    className="inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-300 transition hover:border-slate-600 hover:text-white"
  >
    Manage Books
  </Link>

  <Link
    href={`/writer/projects/${project.id}/books/new`}
    className="inline-flex shrink-0 items-center justify-center rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
  >
    New Book
  </Link>

</div>
        </div>
      </header>

      <section className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <article className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <h2 className="text-lg font-semibold text-white">
            Project Description
          </h2>

          {project.description ? (
            <p className="mt-4 whitespace-pre-wrap text-sm leading-7 text-slate-300">
              {project.description}
            </p>
          ) : (
            <p className="mt-4 text-sm italic text-slate-500">
              No project description has been added.
            </p>
          )}
        </article>

        <aside className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <h2 className="text-lg font-semibold text-white">Metadata</h2>

          <dl className="mt-5 space-y-4">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Status
              </dt>
              <dd className="mt-1 text-sm text-slate-200">
                {formatStatus(project.status)}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Genre
              </dt>
              <dd className="mt-1 text-sm text-slate-200">
                {project.genre || "Not set"}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Target Word Count
              </dt>
              <dd className="mt-1 text-sm text-slate-200">
                {project.targetWords
                  ? project.targetWords.toLocaleString("en-GB")
                  : "Not set"}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Slug
              </dt>
              <dd className="mt-1 break-all font-mono text-sm text-slate-300">
                {project.slug}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Created
              </dt>
              <dd className="mt-1 text-sm text-slate-200">
                {formatDate(project.createdAt)}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Last Updated
              </dt>
              <dd className="mt-1 text-sm text-slate-200">
                {formatDate(project.updatedAt)}
              </dd>
            </div>
          </dl>
        </aside>
      </section>

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <p className="text-xs uppercase tracking-wide text-slate-500">Books</p>
          <p className="mt-2 text-3xl font-bold text-white">
            {project._count.books}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <p className="text-xs uppercase tracking-wide text-slate-500">
            Chapters
          </p>
          <p className="mt-2 text-3xl font-bold text-white">
            {project._count.chapters}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <p className="text-xs uppercase tracking-wide text-slate-500">
            Characters
          </p>
          <p className="mt-2 text-3xl font-bold text-white">
            {project._count.characters}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <p className="text-xs uppercase tracking-wide text-slate-500">
            Locations
          </p>
          <p className="mt-2 text-3xl font-bold text-white">
            {project._count.locations}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <p className="text-xs uppercase tracking-wide text-slate-500">
            Research
          </p>
          <p className="mt-2 text-3xl font-bold text-white">
            {project._count.materials}
          </p>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-800 bg-slate-900/60">
        <div className="flex flex-col gap-3 border-b border-slate-800 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-semibold text-white">Linked Books</h2>
            <p className="mt-1 text-sm text-slate-400">
              Publishing records connected to this project.
            </p>
          </div>

<Link
  href={`/writer/projects/${project.id}/books/new`}
  className="text-sm font-semibold text-blue-400 hover:text-blue-300"
>
  Add Linked Book
</Link>

        </div>

        {project.books.length === 0 ? (
          <div className="p-8 text-center">
            <p className="text-sm text-slate-400">
              No books are linked to this project.
            </p>

            <Link
href={`/writer/projects/${project.id}/books/${book.id}`}
              className="mt-4 inline-flex rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
            >
              Create Linked Book
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-slate-800">
            {project.books.map((book) => (
              <article
                key={book.id}
                className="flex flex-col gap-4 p-6 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="flex min-w-0 items-center gap-4">
                  <div className="flex h-16 w-12 shrink-0 items-center justify-center overflow-hidden rounded-md border border-slate-700 bg-slate-950">
                    {book.coverImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={book.coverImageUrl}
                        alt=""
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="text-xs text-slate-600">No cover</span>
                    )}
                  </div>

                  <div className="min-w-0">
                    <h3 className="truncate font-semibold text-white">
                      {book.title}
                    </h3>

                    {book.subtitle ? (
                      <p className="truncate text-sm text-slate-400">
                        {book.subtitle}
                      </p>
                    ) : null}

                    <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-slate-500">
                      <span>{formatStatus(book.status)}</span>
                      <span>Updated {formatDate(book.updatedAt)}</span>
                      {book.publishedAt ? (
                        <span>Published {formatDate(book.publishedAt)}</span>
                      ) : null}
                    </div>
                  </div>
                </div>

                <Link
href={`/writer/projects/${project.id}/books/${book.id}`}
                  className="shrink-0 text-sm font-semibold text-blue-400 hover:text-blue-300"
                >
                  Manage Book
                </Link>
              </article>
            ))}
          </div>
        )}
      </section>
    </main>
  );
}