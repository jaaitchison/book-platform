import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";

import { auth } from "@/auth";
import {
  formatCommercePrice,
  getCheckoutBook,
  processMockCheckout,
} from "@/lib/actions/commerce";

type CheckoutPageProps = {
  params: Promise<{
    slug: string;
  }>;

  searchParams: Promise<{
    formatId?: string;
  }>;
};

export const metadata: Metadata = {
  title: "Checkout",
  robots: {
    index: false,
    follow: false,
  },
};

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

export default async function CheckoutPage({
  params,
  searchParams,
}: CheckoutPageProps) {
  const { slug } = await params;
  const { formatId } = await searchParams;

  const session = await auth();

  if (!session?.user?.id) {
    redirect(
      `/login?callbackUrl=${encodeURIComponent(
        `/books/${slug}/checkout${
          formatId
            ? `?formatId=${encodeURIComponent(
                formatId,
              )}`
            : ""
        }`,
      )}`,
    );
  }

  const book = await getCheckoutBook(slug);

  if (!book) {
    notFound();
  }

  if (book.hasEntitlement) {
    if (book.firstChapterSlug) {
      redirect(
        `/read/${book.id}/${book.firstChapterSlug}`,
      );
    }

    redirect(`/books/${book.slug}`);
  }

  const selectedFormat =
    book.formats.find(
      (format) => format.id === formatId,
    ) ??
    book.formats[0] ??
    null;

  if (!selectedFormat) {
    return (
      <main className="min-h-screen bg-slate-950 px-6 py-16 text-slate-100">
        <section className="mx-auto max-w-2xl rounded-2xl border border-slate-800 bg-slate-900/60 p-8 text-center">
          <h1 className="text-2xl font-bold text-white">
            No formats available
          </h1>

          <p className="mt-3 text-sm leading-6 text-slate-400">
            This book does not currently have an
            active format available for purchase.
          </p>

          <Link
            href={`/books/${book.slug}`}
            className="mt-6 inline-flex rounded-xl border border-slate-700 px-5 py-2.5 text-sm font-semibold text-slate-200 transition hover:border-slate-600 hover:text-white"
          >
            Return to Book
          </Link>
        </section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-slate-950 px-5 py-10 text-slate-100 sm:px-6 sm:py-16">
      <div className="mx-auto max-w-6xl">
        <nav className="mb-8 text-sm">
          <Link
            href={`/books/${book.slug}`}
            className="text-slate-400 transition hover:text-white"
          >
            ← Back to {book.title}
          </Link>
        </nav>

        <div className="grid gap-8 lg:grid-cols-[1fr_24rem]">
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 sm:p-8">
            <header>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-blue-400">
                Secure checkout
              </p>

              <h1 className="mt-3 text-3xl font-bold text-white">
                Complete your purchase
              </h1>

              <p className="mt-3 text-sm leading-6 text-slate-400">
                Your purchased book will be added
                immediately to your library.
              </p>
            </header>

            <div className="mt-8 border-t border-slate-800 pt-8">
              <h2 className="text-sm font-semibold uppercase tracking-wider text-slate-300">
                Choose a format
              </h2>

              <div className="mt-4 space-y-3">
                {book.formats.map((format) => {
                  const isSelected =
                    format.id === selectedFormat.id;

                  return (
                    <Link
                      key={format.id}
                      href={`/books/${
                        book.slug
                      }/checkout?formatId=${encodeURIComponent(
                        format.id,
                      )}`}
                      className={[
                        "flex items-center justify-between gap-4 rounded-xl border p-4 transition",
                        isSelected
                          ? "border-blue-500 bg-blue-500/10"
                          : "border-slate-800 bg-slate-950/50 hover:border-slate-700",
                      ].join(" ")}
                    >
                      <div>
                        <p className="font-semibold text-white">
                          {formatBookFormat(
                            format.type,
                          )}
                        </p>

                        {format.pageCount ? (
                          <p className="mt-1 text-xs text-slate-500">
                            {format.pageCount.toLocaleString(
                              "en-GB",
                            )}{" "}
                            pages
                          </p>
                        ) : (
                          <p className="mt-1 text-xs text-slate-500">
                            Digital book access
                          </p>
                        )}
                      </div>

                      <div className="text-right">
                        <p className="font-bold text-white">
                          {formatCommercePrice(
                            format.pricePence,
                            format.currency,
                          )}
                        </p>

                        {isSelected ? (
                          <p className="mt-1 text-xs font-semibold text-blue-300">
                            Selected
                          </p>
                        ) : null}
                      </div>
                    </Link>
                  );
                })}
              </div>
            </div>

            <form
              action={processMockCheckout}
              className="mt-8 border-t border-slate-800 pt-8"
            >
              <input
                type="hidden"
                name="bookId"
                value={book.id}
              />

              <input
                type="hidden"
                name="bookFormatId"
                value={selectedFormat.id}
              />

              <div className="rounded-xl border border-amber-500/20 bg-amber-500/10 p-4">
                <p className="text-sm font-semibold text-amber-100">
                  Development payment mode
                </p>

                <p className="mt-1 text-xs leading-5 text-amber-100/70">
                  This button simulates a successful
                  payment and creates a real order and
                  entitlement in the database. No card
                  will be charged.
                </p>
              </div>

              <button
                type="submit"
                className="mt-6 inline-flex w-full items-center justify-center rounded-xl bg-emerald-600 px-6 py-3.5 text-sm font-semibold text-white transition hover:bg-emerald-500"
              >
                Pay{" "}
                {formatCommercePrice(
                  selectedFormat.pricePence,
                  selectedFormat.currency,
                )}
              </button>

              <p className="mt-3 text-center text-xs text-slate-500">
                By completing this purchase, the book
                will be permanently linked to your
                account unless the entitlement is
                refunded or revoked.
              </p>
            </form>
          </section>

          <aside className="h-fit rounded-2xl border border-slate-800 bg-slate-900/60 p-6 lg:sticky lg:top-6">
            <h2 className="text-lg font-bold text-white">
              Order summary
            </h2>

            <div className="mt-5 flex gap-4">
              <div className="relative h-32 w-24 shrink-0 overflow-hidden rounded-lg border border-slate-800 bg-slate-950">
                {book.coverImageUrl ? (
                  <Image
                    src={book.coverImageUrl}
                    alt={`Cover of ${book.title}`}
                    fill
                    sizes="96px"
                    className="object-cover"
                  />
                ) : (
                  <div className="flex h-full items-center justify-center p-2 text-center text-xs font-semibold text-slate-500">
                    {book.title}
                  </div>
                )}
              </div>

              <div className="min-w-0">
                <h3 className="font-bold leading-6 text-white">
                  {book.title}
                </h3>

                {book.subtitle ? (
                  <p className="mt-1 line-clamp-2 text-xs leading-5 text-slate-400">
                    {book.subtitle}
                  </p>
                ) : null}

                <p className="mt-2 text-sm text-slate-400">
                  By {book.authorName}
                </p>

                <p className="mt-2 text-xs text-slate-500">
                  {book.chapterCount.toLocaleString(
                    "en-GB",
                  )}{" "}
                  {book.chapterCount === 1
                    ? "chapter"
                    : "chapters"}
                </p>
              </div>
            </div>

            <dl className="mt-6 space-y-4 border-t border-slate-800 pt-6 text-sm">
              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-400">
                  Format
                </dt>

                <dd className="font-semibold text-slate-200">
                  {formatBookFormat(
                    selectedFormat.type,
                  )}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-400">
                  Subtotal
                </dt>

                <dd className="font-semibold text-slate-200">
                  {formatCommercePrice(
                    selectedFormat.pricePence,
                    selectedFormat.currency,
                  )}
                </dd>
              </div>

              <div className="flex items-center justify-between gap-4">
                <dt className="text-slate-400">
                  Delivery
                </dt>

                <dd className="font-semibold text-slate-200">
                  Digital
                </dd>
              </div>

              <div className="flex items-center justify-between gap-4 border-t border-slate-800 pt-4">
                <dt className="font-semibold text-white">
                  Total
                </dt>

                <dd className="text-xl font-bold text-white">
                  {formatCommercePrice(
                    selectedFormat.pricePence,
                    selectedFormat.currency,
                  )}
                </dd>
              </div>
            </dl>

            <div className="mt-6 rounded-xl border border-slate-800 bg-slate-950/60 p-4">
              <p className="text-xs leading-5 text-slate-400">
                Signed in as{" "}
                <strong className="font-semibold text-slate-200">
                  {session.user.email}
                </strong>
              </p>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}