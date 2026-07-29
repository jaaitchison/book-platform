import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getPublicBookBySlug } from "@/lib/actions/publishing";

type PublicBookPageProps = {
  params: Promise<{
    slug: string;
  }>;
};

export async function generateMetadata({
  params,
}: PublicBookPageProps): Promise<Metadata> {
  const { slug } = await params;
  const book = await getPublicBookBySlug(slug);

  if (!book) {
    return {
      title: "Book not found",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  return {
    title: `${book.title} by ${book.authorName}`,
    description: book.description,
    openGraph: {
      title: book.title,
      description: book.description,
      type: "book",
      images: book.coverImageUrl
        ? [
            {
              url: book.coverImageUrl,
              alt: `Cover of ${book.title}`,
            },
          ]
        : [],
    },
  };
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

export default async function PublicBookPage({
  params,
}: PublicBookPageProps) {
  const { slug } = await params;
  const book = await getPublicBookBySlug(slug);

  if (!book) {
    notFound();
  }

  const lowestPrice = book.formats[0] ?? null;

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <section className="border-b border-slate-800 bg-gradient-to-b from-slate-900 to-slate-950">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-12 lg:grid-cols-[22rem_1fr] lg:gap-16 lg:py-20">
          <div className="mx-auto w-full max-w-sm">
            <div className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
              {book.coverImageUrl ? (
                <Image
                  src={book.coverImageUrl}
                  alt={`Cover of ${book.title}`}
                  fill
                  priority
                  sizes="(max-width: 1024px) 90vw, 352px"
                  className="object-cover"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center p-8 text-center">
                  <div className="h-px w-24 bg-slate-700" />

                  <p className="mt-10 text-xs font-semibold uppercase tracking-[0.3em] text-slate-500">
                    Book
                  </p>

                  <h1 className="mt-5 text-3xl font-extrabold leading-tight text-white">
                    {book.title}
                  </h1>

                  {book.subtitle ? (
                    <p className="mt-4 text-sm leading-6 text-slate-400">
                      {book.subtitle}
                    </p>
                  ) : null}

                  <p className="mt-10 text-sm font-semibold text-slate-300">
                    {book.authorName}
                  </p>

                  <div className="mt-10 h-px w-24 bg-slate-700" />
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col justify-center">
            <div className="flex flex-wrap gap-2">
              {book.genreName ? (
                <span className="rounded-full border border-blue-500/20 bg-blue-500/10 px-3 py-1 text-xs font-semibold text-blue-300">
                  {book.genreName}
                </span>
              ) : null}

              <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-semibold text-slate-400">
                {book.chapters.length.toLocaleString(
                  "en-GB",
                )}{" "}
                {book.chapters.length === 1
                  ? "chapter"
                  : "chapters"}
              </span>

              <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-semibold text-slate-400">
                About{" "}
                {book.estimatedReadingMinutes.toLocaleString(
                  "en-GB",
                )}{" "}
                minutes
              </span>
            </div>

            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
              {book.title}
            </h1>

            {book.subtitle ? (
              <p className="mt-4 text-xl leading-8 text-slate-400">
                {book.subtitle}
              </p>
            ) : null}

            <p className="mt-6 text-base font-semibold text-slate-300">
              By {book.authorName}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3 text-sm text-slate-400">
              {book.reviewCount > 0 ? (
                <>
                  <span className="font-semibold text-amber-300">
                    ★ {book.averageRating.toFixed(1)}
                  </span>

                  <span>
                    {book.reviewCount.toLocaleString(
                      "en-GB",
                    )}{" "}
                    {book.reviewCount === 1
                      ? "review"
                      : "reviews"}
                  </span>
                </>
              ) : (
                <span>Not yet reviewed</span>
              )}

              <span aria-hidden="true">•</span>

              <span>
                {book.totalWordCount.toLocaleString(
                  "en-GB",
                )}{" "}
                words
              </span>
            </div>

            <p className="mt-8 max-w-3xl whitespace-pre-line text-base leading-8 text-slate-300">
              {book.description}
            </p>

            <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              {book.previewChapterSlug ? (
                <Link
                  href={`/books/${book.slug}/read/${book.previewChapterSlug}`}
                  className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-blue-500"
                >
                  Read Free Preview
                </Link>
              ) : null}

              {lowestPrice ? (
                <Link
                  href={`/books/${
                    book.slug
                  }/checkout?formatId=${encodeURIComponent(
                    lowestPrice.id,
                  )}`}
                  className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-emerald-500"
                >
                  Buy from{" "}
                  {formatPrice(
                    lowestPrice.pricePence,
                    lowestPrice.currency,
                  )}
                </Link>
              ) : (
                <Link
                  href={`/login?callbackUrl=${encodeURIComponent(
                    `/books/${book.slug}`,
                  )}`}
                  className="inline-flex items-center justify-center rounded-xl border border-slate-700 bg-slate-900 px-6 py-3.5 text-sm font-semibold text-slate-200 transition hover:border-slate-600 hover:text-white"
                >
                  Sign In to Read
                </Link>
              )}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-14 lg:py-20">
        <div className="grid gap-12 lg:grid-cols-[1fr_20rem]">
          <div>
            <header>
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-blue-400">
                Inside the book
              </p>

              <h2 className="mt-3 text-3xl font-bold text-white">
                Chapter outline
              </h2>

              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">
                Preview chapters can be read by guests.
                Other chapters become available through
                the full reader experience.
              </p>
            </header>

            {book.chapters.length > 0 ? (
              <div className="mt-8 space-y-3">
                {book.chapters.map((chapter) => (
                  <article
                    key={chapter.id}
                    className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Chapter {chapter.position}
                          </span>

                          {chapter.isPreview ? (
                            <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-300">
                              Free preview
                            </span>
                          ) : (
                            <span className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-semibold text-slate-500">
                              Full book
                            </span>
                          )}
                        </div>

                        <h3 className="mt-2 text-lg font-bold text-white">
                          {chapter.title}
                        </h3>

                        {chapter.summary ? (
                          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
                            {chapter.summary}
                          </p>
                        ) : null}

                        <p className="mt-3 text-xs text-slate-500">
                          {chapter.wordCount.toLocaleString(
                            "en-GB",
                          )}{" "}
                          {chapter.wordCount === 1
                            ? "word"
                            : "words"}
                        </p>
                      </div>

                      {chapter.isPreview ? (
                        <Link
                          href={`/books/${book.slug}/read/${chapter.slug}`}
                          className="inline-flex shrink-0 items-center justify-center rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-2.5 text-sm font-semibold text-blue-200 transition hover:bg-blue-500/20"
                        >
                          Read Preview
                        </Link>
                      ) : lowestPrice ? (
                        <Link
                          href={`/books/${
                            book.slug
                          }/checkout?formatId=${encodeURIComponent(
                            lowestPrice.id,
                          )}`}
                          className="inline-flex shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
                        >
                          Purchase to Read
                        </Link>
                      ) : (
                        <span className="inline-flex shrink-0 rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5 text-xs font-semibold text-slate-500">
                          Full book only
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <section className="mt-8 rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 p-10 text-center">
                <h3 className="text-lg font-semibold text-white">
                  No chapters available
                </h3>

                <p className="mt-2 text-sm text-slate-400">
                  This book does not currently contain
                  any publicly listed chapters.
                </p>
              </section>
            )}
          </div>

          <aside className="space-y-6">
            <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
              <h2 className="text-lg font-bold text-white">
                Available formats
              </h2>

              {book.formats.length > 0 ? (
                <div className="mt-4 space-y-3">
                  {book.formats.map((format) => (
                    <div
                      key={format.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/60 p-4"
                    >
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-sm font-semibold text-slate-300">
                          {formatBookFormat(
                            format.type,
                          )}
                        </span>

                        <span className="text-sm font-bold text-white">
                          {formatPrice(
                            format.pricePence,
                            format.currency,
                          )}
                        </span>
                      </div>

                      {format.pageCount ? (
                        <p className="mt-2 text-xs text-slate-500">
                          {format.pageCount.toLocaleString(
                            "en-GB",
                          )}{" "}
                          pages
                        </p>
                      ) : null}

                      <Link
                        href={`/books/${
                          book.slug
                        }/checkout?formatId=${encodeURIComponent(
                          format.id,
                        )}`}
                        className="mt-4 inline-flex w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500"
                      >
                        Purchase
                      </Link>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm leading-6 text-slate-400">
                  No purchasable formats are currently
                  available.
                </p>
              )}
            </section>

            <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
              <h2 className="text-lg font-bold text-white">
                Book details
              </h2>

              <dl className="mt-4 space-y-4 text-sm">
                <div>
                  <dt className="text-slate-500">
                    Author
                  </dt>

                  <dd className="mt-1 font-semibold text-slate-200">
                    {book.authorName}
                  </dd>
                </div>

                {book.genreName ? (
                  <div>
                    <dt className="text-slate-500">
                      Genre
                    </dt>

                    <dd className="mt-1 font-semibold text-slate-200">
                      {book.genreName}
                    </dd>
                  </div>
                ) : null}

                <div>
                  <dt className="text-slate-500">
                    Chapters
                  </dt>

                  <dd className="mt-1 font-semibold text-slate-200">
                    {book.chapters.length.toLocaleString(
                      "en-GB",
                    )}
                  </dd>
                </div>

                <div>
                  <dt className="text-slate-500">
                    Word count
                  </dt>

                  <dd className="mt-1 font-semibold text-slate-200">
                    {book.totalWordCount.toLocaleString(
                      "en-GB",
                    )}
                  </dd>
                </div>

                <div>
                  <dt className="text-slate-500">
                    Estimated reading time
                  </dt>

                  <dd className="mt-1 font-semibold text-slate-200">
                    {book.estimatedReadingMinutes.toLocaleString(
                      "en-GB",
                    )}{" "}
                    minutes
                  </dd>
                </div>

                {book.publishedAt ? (
                  <div>
                    <dt className="text-slate-500">
                      Published
                    </dt>

                    <dd className="mt-1 font-semibold text-slate-200">
                      {new Intl.DateTimeFormat(
                        "en-GB",
                        {
                          dateStyle: "long",
                        },
                      ).format(book.publishedAt)}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </section>
          </aside>
        </div>
      </section>
    </main>
  );
}import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import { getPublicBookBySlug } from "@/lib/actions/publishing";

type PublicBookPageProps = {
  params: Promise<{
    slug: string;
  }>;
};

export async function generateMetadata({
  params,
}: PublicBookPageProps): Promise<Metadata> {
  const { slug } = await params;
  const book = await getPublicBookBySlug(slug);

  if (!book) {
    return {
      title: "Book not found",
      robots: {
        index: false,
        follow: false,
      },
    };
  }

  return {
    title: `${book.title} by ${book.authorName}`,
    description: book.description,
    openGraph: {
      title: book.title,
      description: book.description,
      type: "book",
      images: book.coverImageUrl
        ? [
            {
              url: book.coverImageUrl,
              alt: `Cover of ${book.title}`,
            },
          ]
        : [],
    },
  };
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

export default async function PublicBookPage({
  params,
}: PublicBookPageProps) {
  const { slug } = await params;
  const book = await getPublicBookBySlug(slug);

  if (!book) {
    notFound();
  }

  const lowestPrice = book.formats[0] ?? null;

  return (
    <main className="min-h-screen bg-slate-950 text-slate-100">
      <section className="border-b border-slate-800 bg-gradient-to-b from-slate-900 to-slate-950">
        <div className="mx-auto grid max-w-7xl gap-10 px-6 py-12 lg:grid-cols-[22rem_1fr] lg:gap-16 lg:py-20">
          <div className="mx-auto w-full max-w-sm">
            <div className="relative aspect-[3/4] overflow-hidden rounded-2xl border border-slate-700 bg-slate-900 shadow-2xl">
              {book.coverImageUrl ? (
                <Image
                  src={book.coverImageUrl}
                  alt={`Cover of ${book.title}`}
                  fill
                  priority
                  sizes="(max-width: 1024px) 90vw, 352px"
                  className="object-cover"
                />
              ) : (
                <div className="flex h-full flex-col items-center justify-center p-8 text-center">
                  <div className="h-px w-24 bg-slate-700" />

                  <p className="mt-10 text-xs font-semibold uppercase tracking-[0.3em] text-slate-500">
                    Book
                  </p>

                  <h1 className="mt-5 text-3xl font-extrabold leading-tight text-white">
                    {book.title}
                  </h1>

                  {book.subtitle ? (
                    <p className="mt-4 text-sm leading-6 text-slate-400">
                      {book.subtitle}
                    </p>
                  ) : null}

                  <p className="mt-10 text-sm font-semibold text-slate-300">
                    {book.authorName}
                  </p>

                  <div className="mt-10 h-px w-24 bg-slate-700" />
                </div>
              )}
            </div>
          </div>

          <div className="flex flex-col justify-center">
            <div className="flex flex-wrap gap-2">
              {book.genreName ? (
                <span className="rounded-full border border-blue-500/20 bg-blue-500/10 px-3 py-1 text-xs font-semibold text-blue-300">
                  {book.genreName}
                </span>
              ) : null}

              <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-semibold text-slate-400">
                {book.chapters.length.toLocaleString(
                  "en-GB",
                )}{" "}
                {book.chapters.length === 1
                  ? "chapter"
                  : "chapters"}
              </span>

              <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs font-semibold text-slate-400">
                About{" "}
                {book.estimatedReadingMinutes.toLocaleString(
                  "en-GB",
                )}{" "}
                minutes
              </span>
            </div>

            <h1 className="mt-6 text-4xl font-extrabold tracking-tight text-white sm:text-5xl lg:text-6xl">
              {book.title}
            </h1>

            {book.subtitle ? (
              <p className="mt-4 text-xl leading-8 text-slate-400">
                {book.subtitle}
              </p>
            ) : null}

            <p className="mt-6 text-base font-semibold text-slate-300">
              By {book.authorName}
            </p>

            <div className="mt-6 flex flex-wrap items-center gap-3 text-sm text-slate-400">
              {book.reviewCount > 0 ? (
                <>
                  <span className="font-semibold text-amber-300">
                    ★ {book.averageRating.toFixed(1)}
                  </span>

                  <span>
                    {book.reviewCount.toLocaleString(
                      "en-GB",
                    )}{" "}
                    {book.reviewCount === 1
                      ? "review"
                      : "reviews"}
                  </span>
                </>
              ) : (
                <span>Not yet reviewed</span>
              )}

              <span aria-hidden="true">•</span>

              <span>
                {book.totalWordCount.toLocaleString(
                  "en-GB",
                )}{" "}
                words
              </span>
            </div>

            <p className="mt-8 max-w-3xl whitespace-pre-line text-base leading-8 text-slate-300">
              {book.description}
            </p>

            <div className="mt-10 flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              {book.previewChapterSlug ? (
                <Link
                  href={`/books/${book.slug}/read/${book.previewChapterSlug}`}
                  className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-blue-500"
                >
                  Read Free Preview
                </Link>
              ) : null}

              {lowestPrice ? (
                <Link
                  href={`/books/${
                    book.slug
                  }/checkout?formatId=${encodeURIComponent(
                    lowestPrice.id,
                  )}`}
                  className="inline-flex items-center justify-center rounded-xl bg-emerald-600 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-emerald-500"
                >
                  Buy from{" "}
                  {formatPrice(
                    lowestPrice.pricePence,
                    lowestPrice.currency,
                  )}
                </Link>
              ) : null}
            </div>
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-6 py-14 lg:py-20">
        <div className="grid gap-12 lg:grid-cols-[1fr_20rem]">
          <div>
            <header>
              <p className="text-sm font-semibold uppercase tracking-[0.2em] text-blue-400">
                Inside the book
              </p>

              <h2 className="mt-3 text-3xl font-bold text-white">
                Chapter outline
              </h2>

              <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-400">
                Preview chapters can be read by guests.
                Other chapters are available with the
                full book.
              </p>
            </header>

            {book.chapters.length > 0 ? (
              <div className="mt-8 space-y-3">
                {book.chapters.map((chapter) => (
                  <article
                    key={chapter.id}
                    className="rounded-2xl border border-slate-800 bg-slate-900/50 p-5"
                  >
                    <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <div className="flex flex-wrap items-center gap-3">
                          <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                            Chapter {chapter.position}
                          </span>

                          {chapter.isPreview ? (
                            <span className="rounded-full border border-amber-500/20 bg-amber-500/10 px-2.5 py-1 text-xs font-semibold text-amber-300">
                              Free preview
                            </span>
                          ) : (
                            <span className="rounded-full border border-slate-700 bg-slate-950 px-2.5 py-1 text-xs font-semibold text-slate-500">
                              Full book
                            </span>
                          )}
                        </div>

                        <h3 className="mt-2 text-lg font-bold text-white">
                          {chapter.title}
                        </h3>

                        {chapter.summary ? (
                          <p className="mt-2 max-w-3xl text-sm leading-6 text-slate-400">
                            {chapter.summary}
                          </p>
                        ) : null}

                        <p className="mt-3 text-xs text-slate-500">
                          {chapter.wordCount.toLocaleString(
                            "en-GB",
                          )}{" "}
                          {chapter.wordCount === 1
                            ? "word"
                            : "words"}
                        </p>
                      </div>

                      {chapter.isPreview ? (
                        <Link
                          href={`/books/${book.slug}/read/${chapter.slug}`}
                          className="inline-flex shrink-0 items-center justify-center rounded-xl border border-blue-500/30 bg-blue-500/10 px-4 py-2.5 text-sm font-semibold text-blue-200 transition hover:bg-blue-500/20"
                        >
                          Read Preview
                        </Link>
                      ) : lowestPrice ? (
                        <Link
                          href={`/books/${
                            book.slug
                          }/checkout?formatId=${encodeURIComponent(
                            lowestPrice.id,
                          )}`}
                          className="inline-flex shrink-0 items-center justify-center rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-4 py-2.5 text-sm font-semibold text-emerald-200 transition hover:bg-emerald-500/20"
                        >
                          Buy to Read
                        </Link>
                      ) : (
                        <span className="inline-flex shrink-0 rounded-xl border border-slate-800 bg-slate-950 px-4 py-2.5 text-xs font-semibold text-slate-500">
                          Full book only
                        </span>
                      )}
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <section className="mt-8 rounded-2xl border border-dashed border-slate-700 bg-slate-900/40 p-10 text-center">
                <h3 className="text-lg font-semibold text-white">
                  No chapters available
                </h3>

                <p className="mt-2 text-sm text-slate-400">
                  This book does not currently contain
                  any publicly listed chapters.
                </p>
              </section>
            )}
          </div>

          <aside className="space-y-6">
            <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
              <h2 className="text-lg font-bold text-white">
                Available formats
              </h2>

              {book.formats.length > 0 ? (
                <div className="mt-4 space-y-3">
                  {book.formats.map((format) => (
                    <div
                      key={format.id}
                      className="rounded-xl border border-slate-800 bg-slate-950/60 p-4"
                    >
                      <div className="flex items-center justify-between gap-4">
                        <span className="text-sm font-semibold text-slate-300">
                          {formatBookFormat(
                            format.type,
                          )}
                        </span>

                        <span className="text-sm font-bold text-white">
                          {formatPrice(
                            format.pricePence,
                            format.currency,
                          )}
                        </span>
                      </div>

                      {format.pageCount ? (
                        <p className="mt-2 text-xs text-slate-500">
                          {format.pageCount.toLocaleString(
                            "en-GB",
                          )}{" "}
                          pages
                        </p>
                      ) : null}

                      <Link
                        href={`/books/${
                          book.slug
                        }/checkout?formatId=${encodeURIComponent(
                          format.id,
                        )}`}
                        className="mt-4 inline-flex w-full items-center justify-center rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-emerald-500"
                      >
                        Buy
                      </Link>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="mt-3 text-sm leading-6 text-slate-400">
                  No purchasable formats are currently
                  available.
                </p>
              )}
            </section>

            <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6">
              <h2 className="text-lg font-bold text-white">
                Book details
              </h2>

              <dl className="mt-4 space-y-4 text-sm">
                <div>
                  <dt className="text-slate-500">
                    Author
                  </dt>

                  <dd className="mt-1 font-semibold text-slate-200">
                    {book.authorName}
                  </dd>
                </div>

                {book.genreName ? (
                  <div>
                    <dt className="text-slate-500">
                      Genre
                    </dt>

                    <dd className="mt-1 font-semibold text-slate-200">
                      {book.genreName}
                    </dd>
                  </div>
                ) : null}

                <div>
                  <dt className="text-slate-500">
                    Chapters
                  </dt>

                  <dd className="mt-1 font-semibold text-slate-200">
                    {book.chapters.length.toLocaleString(
                      "en-GB",
                    )}
                  </dd>
                </div>

                <div>
                  <dt className="text-slate-500">
                    Word count
                  </dt>

                  <dd className="mt-1 font-semibold text-slate-200">
                    {book.totalWordCount.toLocaleString(
                      "en-GB",
                    )}
                  </dd>
                </div>

                <div>
                  <dt className="text-slate-500">
                    Estimated reading time
                  </dt>

                  <dd className="mt-1 font-semibold text-slate-200">
                    {book.estimatedReadingMinutes.toLocaleString(
                      "en-GB",
                    )}{" "}
                    minutes
                  </dd>
                </div>

                {book.publishedAt ? (
                  <div>
                    <dt className="text-slate-500">
                      Published
                    </dt>

                    <dd className="mt-1 font-semibold text-slate-200">
                      {new Intl.DateTimeFormat(
                        "en-GB",
                        {
                          dateStyle: "long",
                        },
                      ).format(book.publishedAt)}
                    </dd>
                  </div>
                ) : null}
              </dl>
            </section>
          </aside>
        </div>
      </section>
    </main>
  );
}