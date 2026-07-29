"use client";

import { PublishingStatus } from "@prisma/client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  useState,
  useTransition,
} from "react";

import {
  publishBook,
  unpublishBook,
  type PublishingValidationResult,
} from "@/lib/actions/publishing";

type PublishingControlPanelProps = {
  bookId: string;
  slug: string;
  initialStatus: PublishingStatus;
  publishedAt: Date | null;
  validation: PublishingValidationResult;
  previewChapterCount: number;
};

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

export function PublishingControlPanel({
  bookId,
  slug,
  initialStatus,
  publishedAt,
  validation,
  previewChapterCount,
}: PublishingControlPanelProps) {
  const router = useRouter();

  const [status, setStatus] =
    useState<PublishingStatus>(initialStatus);

  const [message, setMessage] =
    useState<string | null>(null);

  const [errorMessage, setErrorMessage] =
    useState<string | null>(null);

  const [isPending, startTransition] =
    useTransition();

  const isPublished =
    status === PublishingStatus.PUBLISHED;

  function handlePublish(): void {
    setMessage(null);
    setErrorMessage(null);

    startTransition(async () => {
      try {
        const result = await publishBook(bookId);

        if (!result.success) {
          setErrorMessage(result.message);
          return;
        }

        setStatus(result.status);
        setMessage(result.message);
        router.refresh();
      } catch (error: unknown) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "The book could not be published.",
        );
      }
    });
  }

  function handleUnpublish(): void {
    setMessage(null);
    setErrorMessage(null);

    startTransition(async () => {
      try {
        const result = await unpublishBook(bookId);

        if (!result.success) {
          setErrorMessage(result.message);
          return;
        }

        setStatus(result.status);
        setMessage(result.message);
        router.refresh();
      } catch (error: unknown) {
        setErrorMessage(
          error instanceof Error
            ? error.message
            : "The book could not be returned to draft.",
        );
      }
    });
  }

  return (
    <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60">
      <header className="flex flex-col gap-4 border-b border-slate-800 p-6 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h2 className="text-xl font-bold text-white">
              Publishing
            </h2>

            <span
              className={[
                "inline-flex rounded-full border px-3 py-1 text-xs font-semibold uppercase tracking-wider",
                isPublished
                  ? "border-emerald-500/30 bg-emerald-500/10 text-emerald-300"
                  : "border-amber-500/30 bg-amber-500/10 text-amber-300",
              ].join(" ")}
            >
              {formatStatus(status)}
            </span>
          </div>

          <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-400">
            Validate the public book information and
            control whether the showcase and preview
            pages are publicly accessible.
          </p>

          {isPublished && publishedAt ? (
            <p className="mt-2 text-xs text-slate-500">
              Published{" "}
              {new Intl.DateTimeFormat("en-GB", {
                dateStyle: "long",
                timeStyle: "short",
              }).format(new Date(publishedAt))}
            </p>
          ) : null}
        </div>

        {isPublished ? (
          <Link
            href={`/books/${slug}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex shrink-0 items-center justify-center rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-slate-600 hover:text-white"
          >
            View Public Page ↗
          </Link>
        ) : null}
      </header>

      <div className="grid gap-8 p-6 lg:grid-cols-[1fr_19rem]">
        <div>
          <h3 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
            Publishing requirements
          </h3>

          <div className="mt-4 space-y-3">
            {validation.items.map((item) => (
              <article
                key={item.key}
                className={[
                  "flex gap-3 rounded-xl border p-4",
                  item.passed
                    ? "border-emerald-500/20 bg-emerald-500/5"
                    : "border-amber-500/20 bg-amber-500/5",
                ].join(" ")}
              >
                <span
                  className={[
                    "mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full text-xs font-bold text-slate-950",
                    item.passed
                      ? "bg-emerald-500"
                      : "bg-amber-500",
                  ].join(" ")}
                  aria-hidden="true"
                >
                  {item.passed ? "✓" : "!"}
                </span>

                <div>
                  <h4 className="text-sm font-semibold text-slate-100">
                    {item.label}
                  </h4>

                  <p className="mt-1 text-xs leading-5 text-slate-400">
                    {item.message}
                  </p>
                </div>
              </article>
            ))}
          </div>
        </div>

        <aside className="h-fit rounded-2xl border border-slate-800 bg-slate-950/60 p-5">
          <dl className="grid grid-cols-2 gap-5 lg:grid-cols-1">
            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Chapters
              </dt>

              <dd className="mt-1 text-2xl font-bold text-white">
                {validation.chapterCount.toLocaleString(
                  "en-GB",
                )}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Publishable
              </dt>

              <dd className="mt-1 text-2xl font-bold text-white">
                {validation.publishableChapterCount.toLocaleString(
                  "en-GB",
                )}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Written words
              </dt>

              <dd className="mt-1 text-2xl font-bold text-white">
                {validation.totalWordCount.toLocaleString(
                  "en-GB",
                )}
              </dd>
            </div>

            <div>
              <dt className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                Free previews
              </dt>

              <dd className="mt-1 text-2xl font-bold text-white">
                {previewChapterCount.toLocaleString(
                  "en-GB",
                )}
              </dd>
            </div>
          </dl>

          {message ? (
            <div
              role="status"
              className="mt-5 rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-sm leading-5 text-emerald-200"
            >
              {message}
            </div>
          ) : null}

          {errorMessage ? (
            <div
              role="alert"
              className="mt-5 rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm leading-5 text-red-200"
            >
              {errorMessage}
            </div>
          ) : null}

          <div className="mt-6 space-y-3">
            {isPublished ? (
              <button
                type="button"
                onClick={handleUnpublish}
                disabled={isPending}
                className="inline-flex w-full items-center justify-center rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm font-semibold text-red-200 transition hover:bg-red-500/20 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {isPending
                  ? "Returning to Draft…"
                  : "Return to Draft"}
              </button>
            ) : (
              <button
                type="button"
                onClick={handlePublish}
                disabled={
                  isPending || !validation.valid
                }
                className="inline-flex w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400"
              >
                {isPending
                  ? "Publishing…"
                  : validation.valid
                    ? "Publish Book"
                    : "Requirements Incomplete"}
              </button>
            )}

            {isPublished ? (
              <Link
                href={`/books/${slug}`}
                target="_blank"
                rel="noreferrer"
                className="inline-flex w-full items-center justify-center rounded-xl border border-slate-700 px-4 py-3 text-sm font-semibold text-slate-300 transition hover:border-slate-600 hover:text-white"
              >
                Open Public Showcase
              </Link>
            ) : null}
          </div>

          <p className="mt-4 text-xs leading-5 text-slate-500">
            Returning a book to draft removes its
            showcase and public previews. It does not
            delete chapters, formats or purchases.
          </p>
        </aside>
      </div>
    </section>
  );
}