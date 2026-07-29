import Link from "next/link";
import { notFound } from "next/navigation";

import { getProjectBooks } from "@/lib/actions/project-books";

type ProjectBooksPageProps = {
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

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

function formatMoney(pricePence: number, currency: string): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
  }).format(pricePence / 100);
}

export default async function ProjectBooksPage({
  params,
}: ProjectBooksPageProps) {
  const project = await getProjectBooks(params.id);

  if (!project) {
    notFound();
  }

  return (
    <main className="mx-auto max-w-7xl space-y-8 p-6 text-slate-100">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href={`/writer/projects/${project.id}`}
            className="text-sm font-medium text-blue-400 hover:text-blue-300"
          >
            ← Back to {project.title}
          </Link>

          <h1 className="mt-4 text-3xl font-bold text-white">
            Project Books
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            {project.title}
            {project.subtitle ? ` — ${project.subtitle}` : ""}
          </p>
        </div>

        <Link
          href={`/writer/projects/${project.id}/books/new`}
          className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
        >
          New Book
        </Link>
      </header>

      {project.books.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 p-10 text-center">
          <h2 className="text-xl font-semibold text-white">
            No books in this project
          </h2>

          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-400">
            Create the first publishing record for this project.
          </p>

          <Link
            href={`/writer/projects/${project.id}/books/new`}
            className="mt-6 inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
          >
            Create First Book
          </Link>
        </section>
      ) : (
        <section className="space-y-4">
          {project.books.map((book) => (
            <article
              key={book.id}
              className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6"
            >
              <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex min-w-0 gap-5">
                  <div className="flex h-28 w-20 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-slate-700 bg-slate-950">
                    {book.coverImageUrl ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={book.coverImageUrl}
                        alt={`Cover for ${book.title}`}
                        className="h-full w-full object-cover"
                      />
                    ) : (
                      <span className="px-2 text-center text-xs text-slate-600">
                        No cover
                      </span>
                    )}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-xl font-semibold text-white">
                        <Link
                          href={`/writer/projects/${project.id}/books/${book.id}`}
                          className="hover:text-blue-400"
                        >
                          {book.title}
                        </Link>
                      </h2>

                      <span className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1 text-xs font-medium text-slate-300">
                        {formatStatus(book.status)}
                      </span>
                    </div>

                    {book.subtitle ? (
                      <p className="mt-1 text-sm text-slate-400">
                        {book.subtitle}
                      </p>
                    ) : null}

                    <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
                      <span>
                        Genre: {book.genre?.name ?? "Not set"}
                      </span>

                      <span>
                        Formats: {book._count.formats}
                      </span>

                      <span>
                        Purchases: {book._count.purchases}
                      </span>

                      <span>
                        Reviews: {book._count.reviews}
                      </span>

                      <span>
                        Updated {formatDate(book.updatedAt)}
                      </span>
                    </div>

                    {book.formats.length > 0 ? (
                      <div className="mt-4 flex flex-wrap gap-2">
                        {book.formats.map((format) => (
                          <span
                            key={format.id}
                            className="rounded-lg border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs text-slate-300"
                          >
                            {format.type} ·{" "}
                            {formatMoney(
                              format.pricePence,
                              format.currency,
                            )}
                          </span>
                        ))}
                      </div>
                    ) : null}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-3">
                  <Link
                    href={`/admin/books/${book.id}`}
                    className="rounded-xl border border-slate-700 px-4 py-2 text-sm font-semibold text-slate-300 hover:border-slate-600 hover:text-white"
                  >
                    Admin View
                  </Link>

                  <Link
                    href={`/writer/projects/${project.id}/books/${book.id}`}
                    className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
                  >
                    Manage Book
                  </Link>
                </div>
              </div>
            </article>
          ))}
        </section>
      )}
    </main>
  );
}