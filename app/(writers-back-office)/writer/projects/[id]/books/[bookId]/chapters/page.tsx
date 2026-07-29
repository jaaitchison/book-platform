import Link from "next/link";
import { notFound } from "next/navigation";

import {
  getChapterBookContext,
  getChaptersForBook,
  reorderChapter,
} from "@/lib/actions/chapters";

type ChapterListPageProps = {
  params: {
    id: string;
    bookId: string;
  };
};

function formatStatus(status: string): string {
  return status
    .toLowerCase()
    .split("_")
    .map(
      (word) =>
        word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(" ");
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
}

export default async function ChapterListPage({
  params,
}: ChapterListPageProps) {
  const [book, chapters] = await Promise.all([
    getChapterBookContext(params.id, params.bookId),
    getChaptersForBook(params.id, params.bookId),
  ]);

  if (!book) {
    notFound();
  }

  const totalWords = chapters.reduce(
    (sum, chapter) => sum + chapter.wordCount,
    0,
  );

  return (
    <main className="mx-auto max-w-7xl space-y-8 p-6 text-slate-100">
      <header className="flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <Link
            href={`/writer/projects/${params.id}/books/${params.bookId}`}
            className="text-sm font-medium text-blue-400 hover:text-blue-300"
          >
            ← Back to {book.title}
          </Link>

          <h1 className="mt-4 text-3xl font-bold text-white">
            Chapters
          </h1>

          <p className="mt-2 text-sm text-slate-400">
            {book.project.title} · {book.title}
          </p>
        </div>

        <Link
          href={`/writer/projects/${params.id}/books/${params.bookId}/chapters/new`}
          className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
        >
          New Chapter
        </Link>
      </header>

      <section className="grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Chapters
          </p>
          <p className="mt-2 text-3xl font-bold text-white">
            {chapters.length}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Total Words
          </p>
          <p className="mt-2 text-3xl font-bold text-white">
            {totalWords.toLocaleString("en-GB")}
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Complete
          </p>
          <p className="mt-2 text-3xl font-bold text-white">
            {
              chapters.filter(
                (chapter) => chapter.status === "COMPLETE",
              ).length
            }
          </p>
        </div>
      </section>

      {chapters.length === 0 ? (
        <section className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 p-10 text-center">
          <h2 className="text-xl font-semibold text-white">
            No chapters yet
          </h2>

          <p className="mx-auto mt-2 max-w-xl text-sm text-slate-400">
            Create the first chapter and begin writing the
            manuscript for this book.
          </p>

          <Link
            href={`/writer/projects/${params.id}/books/${params.bookId}/chapters/new`}
            className="mt-6 inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
          >
            Create First Chapter
          </Link>
        </section>
      ) : (
        <section className="space-y-4">
          {chapters.map((chapter, index) => (
            <article
              key={chapter.id}
              className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5"
            >
              <div className="flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                <div className="flex min-w-0 gap-4">
                  <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-slate-950 text-lg font-bold text-slate-300">
                    {chapter.position}
                  </div>

                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-3">
                      <h2 className="text-lg font-semibold text-white">
                        <Link
                          href={`/writer/projects/${params.id}/books/${params.bookId}/chapters/${chapter.id}`}
                          className="hover:text-blue-400"
                        >
                          {chapter.title}
                        </Link>
                      </h2>

                      <span className="rounded-full border border-slate-700 bg-slate-950 px-3 py-1 text-xs text-slate-300">
                        {formatStatus(chapter.status)}
                      </span>

                      {chapter.isPreview ? (
                        <span className="rounded-full border border-blue-800 bg-blue-950/50 px-3 py-1 text-xs text-blue-300">
                          Preview
                        </span>
                      ) : null}
                    </div>

                    {chapter.summary ? (
                      <p className="mt-2 line-clamp-2 text-sm text-slate-400">
                        {chapter.summary}
                      </p>
                    ) : null}

                    <div className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-xs text-slate-500">
                      <span>
                        {chapter.wordCount.toLocaleString(
                          "en-GB",
                        )}{" "}
                        words
                      </span>

                      <span>
                        Updated {formatDate(chapter.updatedAt)}
                      </span>
                    </div>
                  </div>
                </div>

                <div className="flex shrink-0 flex-wrap items-center gap-2">
                  <form action={reorderChapter}>
                    <input
                      type="hidden"
                      name="projectId"
                      value={params.id}
                    />
                    <input
                      type="hidden"
                      name="bookId"
                      value={params.bookId}
                    />
                    <input
                      type="hidden"
                      name="chapterId"
                      value={chapter.id}
                    />
                    <input
                      type="hidden"
                      name="direction"
                      value="up"
                    />

                    <button
                      type="submit"
                      disabled={index === 0}
                      className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:border-slate-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                      aria-label={`Move ${chapter.title} up`}
                    >
                      ↑
                    </button>
                  </form>

                  <form action={reorderChapter}>
                    <input
                      type="hidden"
                      name="projectId"
                      value={params.id}
                    />
                    <input
                      type="hidden"
                      name="bookId"
                      value={params.bookId}
                    />
                    <input
                      type="hidden"
                      name="chapterId"
                      value={chapter.id}
                    />
                    <input
                      type="hidden"
                      name="direction"
                      value="down"
                    />

                    <button
                      type="submit"
                      disabled={index === chapters.length - 1}
                      className="rounded-lg border border-slate-700 px-3 py-2 text-sm text-slate-300 hover:border-slate-600 hover:text-white disabled:cursor-not-allowed disabled:opacity-30"
                      aria-label={`Move ${chapter.title} down`}
                    >
                      ↓
                    </button>
                  </form>

                  <Link
                    href={`/writer/projects/${params.id}/books/${params.bookId}/chapters/${chapter.id}`}
                    className="rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-500"
                  >
                    Edit Chapter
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