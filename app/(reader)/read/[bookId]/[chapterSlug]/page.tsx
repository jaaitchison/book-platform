import Link from "next/link";
import { notFound } from "next/navigation";

import { getChapterForReading } from "@/lib/actions/reader";
import { ReadingProgressTracker } from "./reading-progress-tracker";

type ReaderPageProps = {
  params: Promise<{
    bookId: string;
    chapterSlug: string;
  }>;
};

export default async function ReaderPage({
  params,
}: ReaderPageProps) {
  const { bookId, chapterSlug } = await params;

  const data = await getChapterForReading(
    bookId,
    chapterSlug,
  ).catch(() => {
    notFound();
  });

  const {
    book,
    chapter,
    previousChapter,
    nextChapter,
    totalChapters,
    currentChapterNumber,
    calculatedPercent,
    canReadFullBook,
  } = data;

  const chapterContent =
    chapter.contentHtml.trim().length > 0
      ? chapter.contentHtml
      : chapter.plainText
          .split(/\n{2,}/)
          .filter(Boolean)
          .map(
            (paragraph) =>
              `<p>${escapeHtml(paragraph)}</p>`,
          )
          .join("");

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <ReadingProgressTracker
        bookId={book.id}
        chapterId={chapter.id}
        progressPercent={calculatedPercent}
      />

      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link
            href="/library"
            className="shrink-0 rounded-lg px-2 py-2 text-sm font-medium text-slate-400 transition hover:bg-slate-900 hover:text-white"
          >
            <span aria-hidden="true">←</span>{" "}
            <span className="hidden sm:inline">
              Back to Library
            </span>
            <span className="sm:hidden">Library</span>
          </Link>

          <div className="min-w-0 flex-1 text-center">
            <p className="truncate text-xs font-semibold uppercase tracking-wider text-slate-500">
              {book.title}
            </p>

            <p className="truncate text-sm font-bold text-slate-200">
              Chapter {currentChapterNumber}:{" "}
              {chapter.title}
            </p>
          </div>

          <div className="shrink-0 text-right">
            <p className="font-mono text-xs text-slate-400">
              {calculatedPercent}%
            </p>

            <p className="hidden text-xs text-slate-600 sm:block">
              {currentChapterNumber} of {totalChapters}
            </p>
          </div>
        </div>

        <div
          className="h-1 w-full bg-slate-900"
          role="progressbar"
          aria-label={`Reading progress for ${book.title}`}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={calculatedPercent}
        >
          <div
            className="h-full bg-blue-500 transition-all duration-500"
            style={{
              width: `${calculatedPercent}%`,
            }}
          />
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
        <article>
          <header className="mb-12 text-center">
            {chapter.isPreview ? (
              <span className="mb-5 inline-flex rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-amber-300">
                Preview chapter
              </span>
            ) : null}

            <p className="text-sm font-semibold uppercase tracking-[0.2em] text-blue-400">
              Chapter {currentChapterNumber}
            </p>

            <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
              {chapter.title}
            </h1>

            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span>
                {chapter.wordCount.toLocaleString("en-GB")}{" "}
                {chapter.wordCount === 1
                  ? "word"
                  : "words"}
              </span>

              <span aria-hidden="true">•</span>

              <span>
                Approximately{" "}
                {Math.max(
                  1,
                  Math.ceil(chapter.wordCount / 225),
                )}{" "}
                min read
              </span>

              <span aria-hidden="true">•</span>

              <span>{book.authorName}</span>
            </div>
          </header>

          {chapterContent ? (
            <div
              className={[
                "prose prose-lg prose-invert max-w-none",
                "prose-headings:font-sans prose-headings:text-slate-100",
                "prose-p:font-serif prose-p:text-[1.125rem] prose-p:leading-9 prose-p:text-slate-200",
                "prose-p:my-6",
                "prose-blockquote:border-slate-700 prose-blockquote:text-slate-300",
                "prose-strong:text-white",
                "prose-a:text-blue-400 prose-a:no-underline hover:prose-a:underline",
              ].join(" ")}
              dangerouslySetInnerHTML={{
                __html: chapterContent,
              }}
            />
          ) : (
            <section className="rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 p-10 text-center">
              <h2 className="text-lg font-semibold text-white">
                Chapter content unavailable
              </h2>

              <p className="mt-2 text-sm text-slate-400">
                This chapter does not currently contain any
                readable text.
              </p>
            </section>
          )}
        </article>

        {!canReadFullBook && chapter.isPreview ? (
          <aside className="mt-14 rounded-2xl border border-amber-500/20 bg-amber-500/10 p-6 text-center">
            <h2 className="text-lg font-semibold text-amber-100">
              You are reading a preview
            </h2>

            <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-amber-100/70">
              Purchase the book to unlock every completed
              chapter and continue reading.
            </p>

            <Link
              href={`/books/${book.id}`}
              className="mt-5 inline-flex rounded-xl bg-amber-500 px-5 py-2.5 text-sm font-semibold text-slate-950 transition hover:bg-amber-400"
            >
              View Book
            </Link>
          </aside>
        ) : null}

        <nav
          className="mt-16 grid gap-4 border-t border-slate-800 pt-8 sm:grid-cols-2"
          aria-label="Chapter navigation"
        >
          <div>
            {previousChapter ? (
              <Link
                href={`/read/${book.id}/${previousChapter.slug}`}
                className="group flex h-full flex-col rounded-2xl border border-slate-800 bg-slate-900/60 px-5 py-4 transition hover:border-slate-700 hover:bg-slate-900"
              >
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Previous chapter
                </span>

                <span className="mt-2 font-semibold text-slate-200 transition group-hover:text-white">
                  <span aria-hidden="true">←</span>{" "}
                  {previousChapter.title}
                </span>
              </Link>
            ) : (
              <div className="hidden sm:block" />
            )}
          </div>

          <div>
            {nextChapter ? (
              <Link
                href={`/read/${book.id}/${nextChapter.slug}`}
                className="group flex h-full flex-col rounded-2xl bg-blue-600 px-5 py-4 text-right transition hover:bg-blue-500"
              >
                <span className="text-xs font-semibold uppercase tracking-wider text-blue-100/70">
                  Next chapter
                </span>

                <span className="mt-2 font-semibold text-white">
                  {nextChapter.title}{" "}
                  <span aria-hidden="true">→</span>
                </span>
              </Link>
            ) : (
              <Link
                href="/library"
                className="flex h-full flex-col rounded-2xl bg-emerald-600 px-5 py-4 text-right transition hover:bg-emerald-500"
              >
                <span className="text-xs font-semibold uppercase tracking-wider text-emerald-100/70">
                  Book complete
                </span>

                <span className="mt-2 font-semibold text-white">
                  Return to Library{" "}
                  <span aria-hidden="true">✓</span>
                </span>
              </Link>
            )}
          </div>
        </nav>

        <footer className="mt-12 text-center">
          <Link
            href="/library"
            className="text-sm text-slate-500 transition hover:text-slate-300"
          >
            Return to your library
          </Link>
        </footer>
      </main>
    </div>
  );
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;")
    .replaceAll("\n", "<br />");
}