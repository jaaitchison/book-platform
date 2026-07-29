import Image from "next/image";
import Link from "next/link";

import { getUserLibrary } from "@/lib/actions/reader";

function formatLastReadDate(date: Date | null): string | null {
  if (!date) {
    return null;
  }

  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export default async function LibraryPage() {
  const books = await getUserLibrary();

  return (
    <main className="mx-auto max-w-7xl space-y-8 p-6 text-slate-100">
      <header>
        <h1 className="text-3xl font-bold text-white">
          Your Library
        </h1>

        <p className="mt-2 text-sm text-slate-400">
          Books you own, are writing, or are currently reading.
        </p>
      </header>

      {books.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 p-12 text-center">
          <h2 className="text-xl font-semibold text-white">
            No books in your library
          </h2>

          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-slate-400">
            Once you purchase a book or create one as an author,
            it will appear here.
          </p>

          <Link
            href="/writer/projects"
            className="mt-6 inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
          >
            Go to Author Studio
          </Link>
        </section>
      ) : (
        <section className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {books.map((book) => {
            const targetSlug = book.resumeChapterSlug;

            const buttonText =
              book.progressPercent >= 100
                ? "Read Again"
                : book.lastReadChapter
                  ? "Continue Reading"
                  : "Start Reading";

            const lastReadDate = formatLastReadDate(
              book.lastReadAt,
            );

            return (
              <article
                key={book.id}
                className="flex flex-col justify-between overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60 shadow-sm transition hover:border-slate-700"
              >
                <div>
                  <div className="relative aspect-[3/4] w-full overflow-hidden border-b border-slate-800 bg-slate-950">
                    {book.coverImageUrl ? (
                      <Image
                        src={book.coverImageUrl}
                        alt={`Cover of ${book.title}`}
                        fill
                        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                        className="object-cover"
                      />
                    ) : (
                      <div className="flex h-full flex-col items-center justify-center p-8 text-center">
                        <div className="h-px w-20 bg-slate-700" />

                        <p className="mt-8 text-xs font-semibold uppercase tracking-[0.3em] text-slate-500">
                          Book
                        </p>

                        <h2 className="mt-4 text-2xl font-bold leading-tight text-slate-100">
                          {book.title}
                        </h2>

                        {book.subtitle ? (
                          <p className="mt-3 text-sm leading-6 text-slate-400">
                            {book.subtitle}
                          </p>
                        ) : null}

                        <p className="mt-8 text-sm font-medium text-slate-300">
                          {book.authorName}
                        </p>

                        <div className="mt-8 h-px w-20 bg-slate-700" />
                      </div>
                    )}
                  </div>

                  <div className="space-y-5 p-6">
                    <div>
                      <h2 className="line-clamp-2 text-xl font-bold text-white">
                        {book.title}
                      </h2>

                      {book.subtitle ? (
                        <p className="mt-1 line-clamp-2 text-sm text-slate-400">
                          {book.subtitle}
                        </p>
                      ) : null}

                      <p className="mt-2 text-sm text-slate-300">
                        {book.authorName}
                      </p>

                      <p className="mt-1 text-xs text-slate-500">
                        {book.chapterCount}{" "}
                        {book.chapterCount === 1
                          ? "chapter"
                          : "chapters"}
                      </p>
                    </div>

                    <div className="space-y-2">
                      <div className="flex items-center justify-between text-xs text-slate-400">
                        <span>Reading progress</span>
                        <span>{book.progressPercent}%</span>
                      </div>

                      <div
                        className="h-2 w-full overflow-hidden rounded-full bg-slate-950"
                        role="progressbar"
                        aria-label={`Reading progress for ${book.title}`}
                        aria-valuemin={0}
                        aria-valuemax={100}
                        aria-valuenow={book.progressPercent}
                      >
                        <div
                          className="h-full rounded-full bg-blue-500 transition-all duration-300"
                          style={{
                            width: `${book.progressPercent}%`,
                          }}
                        />
                      </div>

                      {book.lastReadChapter ? (
                        <p className="text-xs text-slate-500">
                          Last read: {book.lastReadChapter.title}
                        </p>
                      ) : (
                        <p className="text-xs text-slate-500">
                          Not started
                        </p>
                      )}

                      {lastReadDate ? (
                        <p className="text-xs text-slate-600">
                          Updated {lastReadDate}
                        </p>
                      ) : null}
                    </div>
                  </div>
                </div>

                <div className="border-t border-slate-800/80 p-6 pt-4">
                  {targetSlug ? (
                    <Link
                      href={`/read/${book.id}/${targetSlug}`}
                      className="inline-flex w-full items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
                    >
                      {buttonText}
                    </Link>
                  ) : (
                    <span className="block text-center text-xs italic text-slate-500">
                      No completed chapters are available yet
                    </span>
                  )}
                </div>
              </article>
            );
          })}
        </section>
      )}
    </main>
  );
}