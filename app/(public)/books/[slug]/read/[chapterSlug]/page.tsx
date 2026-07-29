import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getPublicPreviewChapter } from "@/lib/actions/publishing";

type PublicPreviewReaderPageProps = {
  params: Promise<{
    slug: string;
    chapterSlug: string;
  }>;
};

export async function generateMetadata({
  params,
}: PublicPreviewReaderPageProps): Promise<Metadata> {
  const { slug, chapterSlug } = await params;

  const data = await getPublicPreviewChapter(
    slug,
    chapterSlug,
  );

  if (!data) {
    return {
      title: "Preview not found",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  return {
    title: `${data.chapter.title} — ${data.book.title}`,
    description:
      data.chapter.summary ??
      `Read a free preview of ${data.book.title} by ${data.book.authorName}.`,
    robots: {
      index: true,
      follow: true,
    },
  };
}

function escapeHtml(value: string): string {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function plainTextToHtml(
  plainText: string,
): string {
  return plainText
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean)
    .map(
      (paragraph) =>
        `<p>${escapeHtml(paragraph).replaceAll(
          "\n",
          "<br />",
        )}</p>`,
    )
    .join("");
}

export default async function PublicPreviewReaderPage({
  params,
}: PublicPreviewReaderPageProps) {
  const { slug, chapterSlug } = await params;

  const data = await getPublicPreviewChapter(
    slug,
    chapterSlug,
  );

  if (!data) {
    notFound();
  }

  const {
    book,
    chapter,
    previousChapter,
    nextChapter,
    previewChapterCount,
    currentPreviewNumber,
  } = data;

  const chapterContent =
    chapter.contentHtml.trim().length > 0
      ? chapter.contentHtml
      : plainTextToHtml(chapter.plainText);

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100">
      <header className="sticky top-0 z-40 border-b border-slate-800/80 bg-slate-950/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4 px-4 py-3 sm:px-6">
          <Link
            href={`/books/${book.slug}`}
            className="shrink-0 rounded-lg px-2 py-2 text-sm font-medium text-slate-400 transition hover:bg-slate-900 hover:text-white"
          >
            <span aria-hidden="true">←</span>{" "}
            <span className="hidden sm:inline">
              Back to Book
            </span>

            <span className="sm:hidden">Book</span>
          </Link>

          <div className="min-w-0 flex-1 text-center">
            <p className="truncate text-xs font-semibold uppercase tracking-wider text-slate-500">
              {book.title}
            </p>

            <p className="truncate text-sm font-bold text-slate-200">
              Chapter {chapter.position}:{" "}
              {chapter.title}
            </p>
          </div>

          <div className="shrink-0 text-right">
            <p className="text-xs font-semibold text-amber-300">
              Free Preview
            </p>

            <p className="hidden text-xs text-slate-600 sm:block">
              {currentPreviewNumber} of{" "}
              {previewChapterCount}
            </p>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-3xl px-5 py-10 sm:px-8 sm:py-14">
        <article>
          <header className="mb-12 text-center">
            <span className="inline-flex rounded-full border border-amber-500/30 bg-amber-500/10 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-amber-300">
              Free preview chapter
            </span>

            <p className="mt-6 text-sm font-semibold uppercase tracking-[0.2em] text-blue-400">
              Chapter {chapter.position}
            </p>

            <h1 className="mt-3 text-4xl font-extrabold tracking-tight text-white sm:text-5xl">
              {chapter.title}
            </h1>

            {chapter.summary ? (
              <p className="mx-auto mt-4 max-w-2xl text-sm leading-6 text-slate-400">
                {chapter.summary}
              </p>
            ) : null}

            <div className="mt-5 flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs text-slate-500">
              <span>
                {chapter.wordCount.toLocaleString(
                  "en-GB",
                )}{" "}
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
                Preview unavailable
              </h2>

              <p className="mt-2 text-sm text-slate-400">
                This preview does not currently contain
                readable content.
              </p>
            </section>
          )}
        </article>

        <aside className="mt-14 rounded-2xl border border-emerald-500/20 bg-emerald-500/10 p-6 text-center">
          <h2 className="text-xl font-bold text-emerald-100">
            Enjoying the preview?
          </h2>

          <p className="mx-auto mt-2 max-w-xl text-sm leading-6 text-emerald-100/70">
            Purchase the full book to unlock all
            available chapters and add it to your
            personal library.
          </p>

          <div className="mt-5 flex flex-col justify-center gap-3 sm:flex-row">
            <Link
              href={`/books/${book.slug}/checkout`}
              className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500"
            >
              Purchase Full Book
            </Link>

            <Link
              href={`/books/${book.slug}`}
              className="inline-flex items-center justify-center rounded-xl border border-emerald-500/30 px-6 py-3 text-sm font-semibold text-emerald-100 transition hover:bg-emerald-500/10"
            >
              View Book Details
            </Link>
          </div>
        </aside>

        <nav
          aria-label="Preview chapter navigation"
          className="mt-12 grid gap-4 border-t border-slate-800 pt-8 sm:grid-cols-2"
        >
          <div>
            {previousChapter ? (
              <Link
                href={`/books/${book.slug}/read/${previousChapter.slug}`}
                className="group flex h-full flex-col rounded-2xl border border-slate-800 bg-slate-900/60 px-5 py-4 transition hover:border-slate-700 hover:bg-slate-900"
              >
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Previous preview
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
                href={`/books/${book.slug}/read/${nextChapter.slug}`}
                className="group flex h-full flex-col rounded-2xl bg-blue-600 px-5 py-4 text-right transition hover:bg-blue-500"
              >
                <span className="text-xs font-semibold uppercase tracking-wider text-blue-100/70">
                  Next preview
                </span>

                <span className="mt-2 font-semibold text-white">
                  {nextChapter.title}{" "}
                  <span aria-hidden="true">→</span>
                </span>
              </Link>
            ) : (
              <Link
                href={`/books/${book.slug}`}
                className="flex h-full flex-col rounded-2xl border border-slate-700 bg-slate-900 px-5 py-4 text-right transition hover:border-slate-600"
              >
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  Preview complete
                </span>

                <span className="mt-2 font-semibold text-white">
                  Return to Book{" "}
                  <span aria-hidden="true">→</span>
                </span>
              </Link>
            )}
          </div>
        </nav>

        <footer className="mt-12 text-center">
          <Link
            href={`/books/${book.slug}`}
            className="text-sm text-slate-500 transition hover:text-slate-300"
          >
            Return to {book.title}
          </Link>
        </footer>
      </main>
    </div>
  );
}