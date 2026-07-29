import { PublishingStatus } from "@prisma/client";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  getProjectBook,
  updateProjectBook,
} from "@/lib/actions/project-books";
import { prisma } from "@/lib/db/prisma";

type ProjectBookDetailPageProps = {
  params: {
    id: string;
    bookId: string;
  };
};

const publishingStatuses = [
  PublishingStatus.DRAFT,
  PublishingStatus.VALIDATING,
  PublishingStatus.READY,
  PublishingStatus.SCHEDULED,
  PublishingStatus.PUBLISHED,
  PublishingStatus.UNPUBLISHED,
  PublishingStatus.ARCHIVED,
];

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

function formatMoney(pricePence: number, currency: string): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
  }).format(pricePence / 100);
}

export default async function ProjectBookDetailPage({
  params,
}: ProjectBookDetailPageProps) {
  const [book, genres] = await Promise.all([
    getProjectBook(params.id, params.bookId),

    prisma.genre.findMany({
      select: {
        id: true,
        name: true,
      },
      orderBy: {
        name: "asc",
      },
    }),
  ]);

if (!book || !book.project) {
  notFound();
}

  return (
    <main className="mx-auto max-w-7xl space-y-8 p-6 text-slate-100">
      <header>
        <Link
          href={`/writer/projects/${book.project.id}/books`}
          className="text-sm font-medium text-blue-400 hover:text-blue-300"
        >
          ← Back to Project Books
        </Link>

<Link
  href={`/writer/projects/${book.project.id}/books/${book.id}/chapters`}
  className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-500"
>
  Manage Chapters
</Link>

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-bold text-white">
                {book.title}
              </h1>

              <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-medium text-slate-300">
                {formatStatus(book.status)}
              </span>
            </div>

            <p className="mt-2 text-sm text-slate-400">
              Project: {book.project.title}
            </p>
          </div>

          <Link
            href={`/admin/books/${book.id}`}
            className="inline-flex items-center justify-center rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300 hover:border-slate-600 hover:text-white"
          >
            Open Admin Record
          </Link>
        </div>
      </header>

      <section className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <form
          action={updateProjectBook}
          className="space-y-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-6"
        >
          <input type="hidden" name="projectId" value={book.project.id} />
          <input type="hidden" name="bookId" value={book.id} />

          <div>
            <label
              htmlFor="title"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
            >
              Book Title *
            </label>

            <input
              id="title"
              name="title"
              type="text"
              required
              maxLength={200}
              defaultValue={book.title}
              className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="subtitle"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
            >
              Subtitle
            </label>

            <input
              id="subtitle"
              name="subtitle"
              type="text"
              maxLength={250}
              defaultValue={book.subtitle ?? ""}
              className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="grid gap-5 sm:grid-cols-2">
            <div>
              <label
                htmlFor="genreId"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Genre
              </label>

              <select
                id="genreId"
                name="genreId"
                defaultValue={book.genreId ?? ""}
                className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
              >
                <option value="">Select a Genre</option>

                {genres.map((genre) => (
                  <option key={genre.id} value={genre.id}>
                    {genre.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="status"
                className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
              >
                Publishing Status
              </label>

              <select
                id="status"
                name="status"
                defaultValue={book.status}
                className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
              >
                {publishingStatuses.map((status) => (
                  <option key={status} value={status}>
                    {formatStatus(status)}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div>
            <label
              htmlFor="description"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
            >
              Description / Blurb *
            </label>

            <textarea
              id="description"
              name="description"
              rows={9}
              required
              maxLength={20000}
              defaultValue={book.description}
              className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="coverImageUrl"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
            >
              Cover Image URL
            </label>

            <input
              id="coverImageUrl"
              name="coverImageUrl"
              type="url"
              defaultValue={book.coverImageUrl ?? ""}
              className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end border-t border-slate-800 pt-5">
            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
            >
              Save Book
            </button>
          </div>
        </form>

        <aside className="space-y-6">
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <h2 className="text-lg font-semibold text-white">
              Book Metadata
            </h2>

            <dl className="mt-5 space-y-4">
              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Slug
                </dt>
                <dd className="mt-1 break-all font-mono text-sm text-slate-300">
                  {book.slug}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Published
                </dt>
                <dd className="mt-1 text-sm text-slate-200">
                  {formatDate(book.publishedAt)}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Created
                </dt>
                <dd className="mt-1 text-sm text-slate-200">
                  {formatDate(book.createdAt)}
                </dd>
              </div>

              <div>
                <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Updated
                </dt>
                <dd className="mt-1 text-sm text-slate-200">
                  {formatDate(book.updatedAt)}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <h2 className="text-lg font-semibold text-white">
              Activity
            </h2>

            <dl className="mt-5 grid grid-cols-3 gap-3">
              <div className="rounded-xl bg-slate-950 p-3 text-center">
                <dt className="text-xs text-slate-500">Formats</dt>
                <dd className="mt-1 text-xl font-semibold text-white">
                  {book._count.formats}
                </dd>
              </div>

              <div className="rounded-xl bg-slate-950 p-3 text-center">
                <dt className="text-xs text-slate-500">Purchases</dt>
                <dd className="mt-1 text-xl font-semibold text-white">
                  {book._count.purchases}
                </dd>
              </div>

              <div className="rounded-xl bg-slate-950 p-3 text-center">
                <dt className="text-xs text-slate-500">Reviews</dt>
                <dd className="mt-1 text-xl font-semibold text-white">
                  {book._count.reviews}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <h2 className="text-lg font-semibold text-white">
              Active Formats
            </h2>

            {book.formats.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">
                No book formats have been added.
              </p>
            ) : (
              <div className="mt-4 space-y-3">
                {book.formats.map((format) => (
                  <div
                    key={format.id}
                    className="flex items-center justify-between rounded-xl bg-slate-950 p-3"
                  >
                    <div>
                      <p className="text-sm font-semibold text-white">
                        {format.type}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        SKU: {format.sku}
                      </p>
                    </div>

                    <span className="text-sm font-semibold text-slate-200">
                      {formatMoney(
                        format.pricePence,
                        format.currency,
                      )}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </aside>
      </section>
    </main>
  );
}