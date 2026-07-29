import { PublishingStatus } from "@prisma/client";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { auth } from "@/auth";
import { getPublishingState } from "@/lib/actions/publishing";
import { prisma } from "@/lib/db/prisma";
import { PublishingControlPanel } from "./publishing-control-panel";

type BookPageProps = {
  params: Promise<{
    id: string;
    bookId: string;
  }>;
};

function formatDate(date: Date | null): string {
  if (!date) {
    return "Not published";
  }

  return new Intl.DateTimeFormat("en-GB", {
    dateStyle: "long",
    timeStyle: "short",
  }).format(date);
}

function formatStatus(
  status: PublishingStatus,
): string {
  return status
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) =>
      character.toUpperCase(),
    );
}

function getStatusClasses(
  status: PublishingStatus,
): string {
  switch (status) {
    case PublishingStatus.PUBLISHED:
      return "border-emerald-500/30 bg-emerald-500/10 text-emerald-300";

    case PublishingStatus.READY:
      return "border-blue-500/30 bg-blue-500/10 text-blue-300";

    case PublishingStatus.VALIDATING:
      return "border-violet-500/30 bg-violet-500/10 text-violet-300";

    case PublishingStatus.SCHEDULED:
      return "border-cyan-500/30 bg-cyan-500/10 text-cyan-300";

    case PublishingStatus.UNPUBLISHED:
      return "border-orange-500/30 bg-orange-500/10 text-orange-300";

    case PublishingStatus.ARCHIVED:
      return "border-slate-600 bg-slate-800 text-slate-300";

    case PublishingStatus.DRAFT:
    default:
      return "border-amber-500/30 bg-amber-500/10 text-amber-300";
  }
}

function formatChapterStatus(
  status: string,
): string {
  return status
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) =>
      character.toUpperCase(),
    );
}

function formatBookFormat(
  format: string,
): string {
  return format
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (character) =>
      character.toUpperCase(),
    );
}

function formatPrice(
  pricePence: number,
  currency: string,
): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
  }).format(pricePence / 100);
}

export default async function BookPage({
  params,
}: BookPageProps) {
  const { id: projectId, bookId } = await params;

  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  const book = await prisma.book.findFirst({
    where: {
      id: bookId,
      projectId,
      deletedAt: null,
      OR: [
        {
          authorId: session.user.id,
        },
        {
          project: {
            ownerId: session.user.id,
          },
        },
      ],
    },

    select: {
      id: true,
      projectId: true,
      title: true,
      slug: true,
      subtitle: true,
      description: true,
      coverImageUrl: true,
      status: true,
      publishedAt: true,
      averageRating: true,
      reviewCount: true,
      createdAt: true,
      updatedAt: true,

      author: {
        select: {
          id: true,
          name: true,
          email: true,
        },
      },

      genre: {
        select: {
          id: true,
          name: true,
        },
      },

      project: {
        select: {
          id: true,
          title: true,
          slug: true,
          ownerId: true,
        },
      },

      chapters: {
        orderBy: {
          position: "asc",
        },
        select: {
          id: true,
          title: true,
          slug: true,
          summary: true,
          position: true,
          status: true,
          wordCount: true,
          isPreview: true,
          createdAt: true,
          updatedAt: true,
        },
      },

      formats: {
        orderBy: {
          createdAt: "asc",
        },
        select: {
          id: true,
          type: true,
          sku: true,
          pricePence: true,
          currency: true,
          pageCount: true,
          isActive: true,
          createdAt: true,
          updatedAt: true,
        },
      },
    },
  });

  if (!book || !book.project) {
    notFound();
  }

  const publishingState = await getPublishingState(
    book.id,
  );

  const totalWordCount = book.chapters.reduce(
    (total, chapter) => total + chapter.wordCount,
    0,
  );

  const completedChapters = book.chapters.filter(
    (chapter) => chapter.status === "COMPLETE",
  );

  const publishableChapters = book.chapters.filter(
    (chapter) =>
      chapter.wordCount > 0 &&
      ["DRAFTING", "REVISION", "COMPLETE"].includes(
        chapter.status,
      ),
  );

  const previewChapters = book.chapters.filter(
    (chapter) =>
      chapter.isPreview &&
      chapter.wordCount > 0 &&
      ["DRAFTING", "REVISION", "COMPLETE"].includes(
        chapter.status,
      ),
  );

  const activeFormats = book.formats.filter(
    (format) => format.isActive,
  );

  const lowestActiveFormat =
    activeFormats
      .slice()
      .sort(
        (first, second) =>
          first.pricePence - second.pricePence,
      )[0] ?? null;

  return (
    <main className="mx-auto max-w-7xl space-y-8 px-6 py-8 text-slate-100">
      <nav
        aria-label="Breadcrumb"
        className="flex flex-wrap items-center gap-2 text-sm text-slate-500"
      >
        <Link
          href="/writer/projects"
          className="transition hover:text-slate-200"
        >
          Projects
        </Link>

        <span aria-hidden="true">/</span>

        <Link
          href={`/writer/projects/${book.project.id}`}
          className="transition hover:text-slate-200"
        >
          {book.project.title}
        </Link>

        <span aria-hidden="true">/</span>

        <span className="text-slate-300">
          {book.title}
        </span>
      </nav>

      <header className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60">
        <div className="flex flex-col gap-6 p-6 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-3">
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-400">
                Book
              </p>

              <span
                className={[
                  "inline-flex rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wider",
                  getStatusClasses(book.status),
                ].join(" ")}
              >
                {formatStatus(book.status)}
              </span>
            </div>

            <h1 className="mt-4 text-3xl font-bold tracking-tight text-white sm:text-4xl">
              {book.title}
            </h1>

            {book.subtitle ? (
              <p className="mt-2 max-w-3xl text-lg leading-7 text-slate-400">
                {book.subtitle}
              </p>
            ) : null}

            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-slate-500">
              <span>
                By{" "}
                <strong className="font-semibold text-slate-300">
                  {book.author.name ??
                    book.author.email}
                </strong>
              </span>

              {book.genre ? (
                <>
                  <span aria-hidden="true">•</span>
                  <span>{book.genre.name}</span>
                </>
              ) : null}

              <span aria-hidden="true">•</span>

              <span>
                Updated{" "}
                {new Intl.DateTimeFormat("en-GB", {
                  dateStyle: "medium",
                }).format(book.updatedAt)}
              </span>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap gap-3">
            <Link
              href={`/writer/projects/${projectId}/books/${book.id}/chapters`}
              className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
            >
              Manage Chapters
            </Link>

            <Link
              href={`/writer/projects/${projectId}/books/${book.id}/edit`}
              className="inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-950 px-5 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-slate-600 hover:text-white"
            >
              Edit Book
            </Link>

            {book.status ===
            PublishingStatus.PUBLISHED ? (
              <Link
                href={`/books/${book.slug}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-5 py-2.5 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
              >
                View Public Page ↗
              </Link>
            ) : null}
          </div>
        </div>
      </header>

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <article className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Chapters
          </p>

          <p className="mt-2 text-3xl font-bold text-white">
            {book.chapters.length.toLocaleString(
              "en-GB",
            )}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            {completedChapters.length.toLocaleString(
              "en-GB",
            )}{" "}
            completed
          </p>
        </article>

        <article className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Word count
          </p>

          <p className="mt-2 text-3xl font-bold text-white">
            {totalWordCount.toLocaleString("en-GB")}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Across all chapters
          </p>
        </article>

        <article className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Preview chapters
          </p>

          <p className="mt-2 text-3xl font-bold text-white">
            {previewChapters.length.toLocaleString(
              "en-GB",
            )}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Publicly readable samples
          </p>
        </article>

        <article className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
          <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
            Active formats
          </p>

          <p className="mt-2 text-3xl font-bold text-white">
            {activeFormats.length.toLocaleString(
              "en-GB",
            )}
          </p>

          <p className="mt-1 text-xs text-slate-500">
            Available for purchase
          </p>
        </article>
      </section>

      <section className="grid gap-8 lg:grid-cols-[1fr_22rem]">
        <article className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
            <div>
              <h2 className="text-xl font-bold text-white">
                Book details
              </h2>

              <p className="mt-2 text-sm text-slate-400">
                Public-facing information associated
                with this edition.
              </p>
            </div>

            <Link
              href={`/writer/projects/${projectId}/books/${book.id}/edit`}
              className="inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300 transition hover:border-slate-600 hover:text-white"
            >
              Edit Book
            </Link>
          </div>

          <dl className="mt-8 grid gap-6 sm:grid-cols-2">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Title
              </dt>

              <dd className="mt-2 text-sm font-semibold text-slate-200">
                {book.title}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Subtitle
              </dt>

              <dd className="mt-2 text-sm text-slate-300">
                {book.subtitle || "No subtitle"}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Public URL
              </dt>

              <dd className="mt-2 break-all font-mono text-sm text-blue-300">
                /books/{book.slug}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Genre
              </dt>

              <dd className="mt-2 text-sm text-slate-300">
                {book.genre?.name ||
                  "No genre selected"}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Created
              </dt>

              <dd className="mt-2 text-sm text-slate-300">
                {new Intl.DateTimeFormat("en-GB", {
                  dateStyle: "long",
                }).format(book.createdAt)}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Published
              </dt>

              <dd className="mt-2 text-sm text-slate-300">
                {formatDate(book.publishedAt)}
              </dd>
            </div>
          </dl>

          <div className="mt-8 border-t border-slate-800 pt-6">
            <h3 className="text-xs font-semibold uppercase tracking-wider text-slate-500">
              Description
            </h3>

            <p className="mt-3 whitespace-pre-line text-sm leading-7 text-slate-300">
              {book.description ||
                "No description has been provided."}
            </p>
          </div>
        </article>

        <aside className="space-y-6">
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <h2 className="text-lg font-bold text-white">
              Quick actions
            </h2>

            <div className="mt-5 space-y-3">
              <Link
                href={`/writer/projects/${projectId}/books/${book.id}/chapters`}
                className="inline-flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-sm font-semibold text-slate-300 transition hover:border-slate-700 hover:text-white"
              >
                <span>Manage chapters</span>
                <span aria-hidden="true">→</span>
              </Link>

              <Link
                href={`/writer/projects/${projectId}/books/${book.id}/chapters/new`}
                className="inline-flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-sm font-semibold text-slate-300 transition hover:border-slate-700 hover:text-white"
              >
                <span>Add chapter</span>
                <span aria-hidden="true">＋</span>
              </Link>

              <Link
                href={`/writer/projects/${projectId}/books/${book.id}/edit`}
                className="inline-flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-sm font-semibold text-slate-300 transition hover:border-slate-700 hover:text-white"
              >
                <span>Edit details</span>
                <span aria-hidden="true">→</span>
              </Link>

              {book.status ===
              PublishingStatus.PUBLISHED ? (
                <Link
                  href={`/books/${book.slug}`}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex w-full items-center justify-between rounded-xl border border-slate-800 bg-slate-950/60 px-4 py-3 text-sm font-semibold text-slate-300 transition hover:border-slate-700 hover:text-white"
                >
                  <span>Public showcase</span>
                  <span aria-hidden="true">↗</span>
                </Link>
              ) : null}
            </div>
          </section>

          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <h2 className="text-lg font-bold text-white">
              Publishing summary
            </h2>

            <dl className="mt-5 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-sm text-slate-500">
                  Current status
                </dt>

                <dd
                  className={[
                    "rounded-full border px-2.5 py-1 text-xs font-semibold",
                    getStatusClasses(book.status),
                  ].join(" ")}
                >
                  {formatStatus(book.status)}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-4">
                <dt className="text-sm text-slate-500">
                  Publishable chapters
                </dt>

                <dd className="font-semibold text-slate-200">
                  {publishableChapters.length.toLocaleString(
                    "en-GB",
                  )}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-4">
                <dt className="text-sm text-slate-500">
                  Preview chapters
                </dt>

                <dd className="font-semibold text-slate-200">
                  {previewChapters.length.toLocaleString(
                    "en-GB",
                  )}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-4">
                <dt className="text-sm text-slate-500">
                  Published date
                </dt>

                <dd className="text-right text-sm font-semibold text-slate-200">
                  {book.publishedAt
                    ? new Intl.DateTimeFormat(
                        "en-GB",
                        {
                          dateStyle: "medium",
                        },
                      ).format(book.publishedAt)
                    : "Not published"}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
            <h2 className="text-lg font-bold text-white">
              Reader feedback
            </h2>

            <dl className="mt-5 space-y-4">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-sm text-slate-500">
                  Average rating
                </dt>

                <dd className="font-semibold text-amber-300">
                  {book.reviewCount > 0
                    ? `★ ${Number(
                        book.averageRating,
                      ).toFixed(1)}`
                    : "No rating"}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-4">
                <dt className="text-sm text-slate-500">
                  Reviews
                </dt>

                <dd className="font-semibold text-slate-200">
                  {book.reviewCount.toLocaleString(
                    "en-GB",
                  )}
                </dd>
              </div>
            </dl>
          </section>
        </aside>
      </section>

      <PublishingControlPanel
        bookId={publishingState.bookId}
        slug={publishingState.slug}
        initialStatus={publishingState.status}
        publishedAt={
          publishingState.publishedAt
        }
        validation={publishingState.validation}
        previewChapterCount={
          publishingState.previewChapterCount
        }
      />

      <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60">
        <header className="flex flex-col gap-4 border-b border-slate-800 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-white">
              Chapters
            </h2>

            <p className="mt-2 text-sm text-slate-400">
              Review chapter status, word counts and
              public preview visibility.
            </p>
          </div>

          <div className="flex flex-wrap gap-3">
            <Link
              href={`/writer/projects/${projectId}/books/${book.id}/chapters/new`}
              className="inline-flex shrink-0 items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
            >
              Add Chapter
            </Link>

            <Link
              href={`/writer/projects/${projectId}/books/${book.id}/chapters`}
              className="inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300 transition hover:border-slate-600 hover:text-white"
            >
              Open Chapter Manager
            </Link>
          </div>
        </header>

        {book.chapters.length === 0 ? (
          <div className="p-10 text-center">
            <h3 className="text-lg font-semibold text-white">
              No chapters yet
            </h3>

            <p className="mt-2 text-sm text-slate-400">
              Add the first chapter to begin building
              this book.
            </p>

            <Link
              href={`/writer/projects/${projectId}/books/${book.id}/chapters/new`}
              className="mt-5 inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
            >
              Create Chapter
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-slate-800">
            {book.chapters.map((chapter) => (
              <article
                key={chapter.id}
                className="flex flex-col gap-4 p-5 transition hover:bg-slate-900 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                      Chapter {chapter.position}
                    </span>

                    <span className="rounded-full border border-slate-700 px-2.5 py-1 text-xs font-semibold text-slate-300">
                      {formatChapterStatus(
                        chapter.status,
                      )}
                    </span>

                    {chapter.isPreview ? (
                      <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-300">
                        Public preview
                      </span>
                    ) : null}

                    {chapter.wordCount === 0 ? (
                      <span className="rounded-full border border-red-500/20 bg-red-500/10 px-2.5 py-1 text-xs font-semibold text-red-300">
                        Empty
                      </span>
                    ) : null}
                  </div>

                  <h3 className="mt-2 truncate font-semibold text-white">
                    {chapter.title}
                  </h3>

                  {chapter.summary ? (
                    <p className="mt-1 line-clamp-2 max-w-3xl text-sm leading-6 text-slate-400">
                      {chapter.summary}
                    </p>
                  ) : null}

                  <p className="mt-2 text-xs text-slate-500">
                    {chapter.wordCount.toLocaleString(
                      "en-GB",
                    )}{" "}
                    {chapter.wordCount === 1
                      ? "word"
                      : "words"}
                    {" • "}
                    Updated{" "}
                    {new Intl.DateTimeFormat("en-GB", {
                      dateStyle: "medium",
                    }).format(chapter.updatedAt)}
                  </p>
                </div>

                <div className="flex shrink-0 flex-wrap gap-3">
                  {chapter.isPreview &&
                  book.status ===
                    PublishingStatus.PUBLISHED ? (
                    <Link
                      href={`/books/${book.slug}/read/${chapter.slug}`}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center justify-center rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-2.5 text-sm font-semibold text-blue-200 transition hover:bg-blue-500/20"
                    >
                      View Preview ↗
                    </Link>
                  ) : null}

                  <Link
                    href={`/writer/projects/${projectId}/books/${book.id}/chapters/${chapter.id}`}
                    className="inline-flex items-center justify-center rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300 transition hover:border-slate-600 hover:text-white"
                  >
                    Edit Chapter
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60">
        <header className="flex flex-col gap-4 border-b border-slate-800 p-6 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-xl font-bold text-white">
              Book formats
            </h2>

            <p className="mt-2 text-sm text-slate-400">
              Digital and print editions available for
              purchase.
            </p>
          </div>

          <Link
            href={`/writer/projects/${projectId}/books/${book.id}/formats`}
            className="inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300 transition hover:border-slate-600 hover:text-white"
          >
            Manage Formats
          </Link>
        </header>

        {book.formats.length === 0 ? (
          <div className="p-10 text-center">
            <h3 className="text-lg font-semibold text-white">
              No formats configured
            </h3>

            <p className="mt-2 text-sm text-slate-400">
              Add a digital or print format before
              offering the book for purchase.
            </p>

            <Link
              href={`/writer/projects/${projectId}/books/${book.id}/formats`}
              className="mt-5 inline-flex rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
            >
              Add Book Format
            </Link>
          </div>
        ) : (
          <div className="divide-y divide-slate-800">
            {book.formats.map((format) => (
              <article
                key={format.id}
                className="flex flex-col gap-4 p-5 transition hover:bg-slate-900 sm:flex-row sm:items-center sm:justify-between"
              >
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <h3 className="font-semibold text-white">
                      {formatBookFormat(format.type)}
                    </h3>

                    <span
                      className={[
                        "rounded-full border px-2.5 py-1 text-xs font-semibold",
                        format.isActive
                          ? "border-emerald-500/20 bg-emerald-500/10 text-emerald-300"
                          : "border-slate-700 bg-slate-950 text-slate-500",
                      ].join(" ")}
                    >
                      {format.isActive
                        ? "Active"
                        : "Inactive"}
                    </span>
                  </div>

                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-500">
                    <span>SKU: {format.sku}</span>

                    {format.pageCount ? (
                      <span>
                        {format.pageCount.toLocaleString(
                          "en-GB",
                        )}{" "}
                        pages
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="flex items-center gap-4">
                  <p className="text-lg font-bold text-white">
                    {formatPrice(
                      format.pricePence,
                      format.currency,
                    )}
                  </p>

                  <Link
                    href={`/writer/projects/${projectId}/books/${book.id}/formats/${format.id}`}
                    className="inline-flex items-center justify-center rounded-xl border border-slate-700 px-4 py-2.5 text-sm font-semibold text-slate-300 transition hover:border-slate-600 hover:text-white"
                  >
                    Edit Format
                  </Link>
                </div>
              </article>
            ))}
          </div>
        )}

        {lowestActiveFormat ? (
          <footer className="border-t border-slate-800 bg-slate-950/40 px-6 py-4">
            <p className="text-sm text-slate-400">
              Lowest active price:{" "}
              <strong className="font-semibold text-slate-200">
                {formatPrice(
                  lowestActiveFormat.pricePence,
                  lowestActiveFormat.currency,
                )}
              </strong>
            </p>
          </footer>
        ) : null}
      </section>
    </main>
  );
}