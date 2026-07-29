import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  formatCommercePrice,
  getPurchaseConfirmation,
} from "@/lib/actions/commerce";

type CheckoutSuccessPageProps = {
  searchParams: Promise<{
    orderId?: string;
  }>;
};

export const metadata: Metadata = {
  title: "Purchase Complete",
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

export default async function CheckoutSuccessPage({
  searchParams,
}: CheckoutSuccessPageProps) {
  const { orderId } = await searchParams;

  if (!orderId) {
    notFound();
  }

  const order =
    await getPurchaseConfirmation(orderId);

  if (!order) {
    notFound();
  }

  const primaryItem = order.items[0] ?? null;

  const startReadingUrl =
    order.primaryBookId && order.firstChapterSlug
      ? `/read/${order.primaryBookId}/${order.firstChapterSlug}`
      : "/library";

  return (
    <main className="min-h-screen bg-slate-950 px-5 py-12 text-slate-100 sm:px-6 sm:py-20">
      <div className="mx-auto max-w-3xl">
        <section className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/60">
          <header className="border-b border-slate-800 bg-emerald-500/10 px-6 py-10 text-center sm:px-10">
            <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-500 text-3xl font-bold text-slate-950">
              ✓
            </div>

            <p className="mt-6 text-xs font-semibold uppercase tracking-[0.2em] text-emerald-300">
              Payment successful
            </p>

            <h1 className="mt-3 text-3xl font-bold text-white sm:text-4xl">
              Your book is ready
            </h1>

            <p className="mx-auto mt-3 max-w-xl text-sm leading-6 text-slate-300">
              Your purchase has been confirmed and
              access has been added to your library.
            </p>
          </header>

          <div className="p-6 sm:p-10">
            {primaryItem ? (
              <div className="flex flex-col gap-6 sm:flex-row">
                <div className="relative mx-auto aspect-[3/4] w-36 shrink-0 overflow-hidden rounded-xl border border-slate-800 bg-slate-950 sm:mx-0">
                  {primaryItem.book.coverImageUrl ? (
                    <Image
                      src={
                        primaryItem.book.coverImageUrl
                      }
                      alt={`Cover of ${primaryItem.book.title}`}
                      fill
                      sizes="144px"
                      className="object-cover"
                    />
                  ) : (
                    <div className="flex h-full items-center justify-center p-4 text-center text-sm font-semibold text-slate-400">
                      {primaryItem.book.title}
                    </div>
                  )}
                </div>

                <div className="flex-1">
                  <p className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                    Purchased book
                  </p>

                  <h2 className="mt-2 text-2xl font-bold text-white">
                    {primaryItem.book.title}
                  </h2>

                  <p className="mt-3 text-sm text-slate-400">
                    {formatBookFormat(
                      primaryItem.formatSnapshot,
                    )}
                  </p>

                  <p className="mt-2 text-lg font-bold text-white">
                    {formatCommercePrice(
                      primaryItem.lineTotalPence,
                      order.currency,
                    )}
                  </p>

                  <div className="mt-6 flex flex-col gap-3 sm:flex-row">
                    <Link
                      href={startReadingUrl}
                      className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-500"
                    >
                      Start Reading
                    </Link>

                    <Link
                      href="/library"
                      className="inline-flex items-center justify-center rounded-xl border border-slate-700 px-6 py-3 text-sm font-semibold text-slate-200 transition hover:border-slate-600 hover:text-white"
                    >
                      View Your Library
                    </Link>
                  </div>
                </div>
              </div>
            ) : null}

            <section className="mt-10 rounded-2xl border border-slate-800 bg-slate-950/50 p-5 sm:p-6">
              <h2 className="text-lg font-bold text-white">
                Purchase summary
              </h2>

              <dl className="mt-5 space-y-4 text-sm">
                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <dt className="text-slate-500">
                    Order number
                  </dt>

                  <dd className="font-mono text-slate-200">
                    {order.orderNumber}
                  </dd>
                </div>

                <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                  <dt className="text-slate-500">
                    Confirmation email
                  </dt>

                  <dd className="text-slate-200">
                    {order.email}
                  </dd>
                </div>

                {order.paidAt ? (
                  <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between">
                    <dt className="text-slate-500">
                      Purchased
                    </dt>

                    <dd className="text-slate-200">
                      {new Intl.DateTimeFormat(
                        "en-GB",
                        {
                          dateStyle: "long",
                          timeStyle: "short",
                        },
                      ).format(order.paidAt)}
                    </dd>
                  </div>
                ) : null}

                <div className="flex items-center justify-between border-t border-slate-800 pt-4">
                  <dt className="font-semibold text-white">
                    Total paid
                  </dt>

                  <dd className="text-xl font-bold text-white">
                    {formatCommercePrice(
                      order.totalPence,
                      order.currency,
                    )}
                  </dd>
                </div>
              </dl>
            </section>

            <p className="mt-6 text-center text-xs leading-5 text-slate-500">
              This purchase is linked to your account.
              You can return to your library and
              continue reading at any time.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}