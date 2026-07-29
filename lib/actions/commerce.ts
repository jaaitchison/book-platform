"use server";

import {
  AuditAction,
  BookFormatType,
  OrderStatus,
  PaymentStatus,
  PublishingStatus,
  PurchaseStatus,
} from "@prisma/client";
import { randomUUID } from "crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";

const idSchema = z.string().trim().min(1);

const checkoutSchema = z.object({
  bookId: idSchema,
  bookFormatId: idSchema,
});

async function requireAuthenticatedUser() {
  const session = await auth();

  if (!session?.user?.id || !session.user.email) {
    redirect("/login");
  }

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name ?? null,
  };
}

function createOrderNumber(): string {
  const datePart = new Date()
    .toISOString()
    .slice(0, 10)
    .replaceAll("-", "");

  const randomPart = randomUUID()
    .replaceAll("-", "")
    .slice(0, 10)
    .toUpperCase();

  return `ORD-${datePart}-${randomPart}`;
}

export function formatCommercePrice(
  pricePence: number,
  currency = "GBP",
): string {
  return new Intl.NumberFormat("en-GB", {
    style: "currency",
    currency,
  }).format(pricePence / 100);
}

export async function hasUserPurchasedBook(
  userId: string,
  bookId: string,
): Promise<boolean> {
  const parsedUserId = idSchema.parse(userId);
  const parsedBookId = idSchema.parse(bookId);

  const purchase = await prisma.purchase.findFirst({
    where: {
      userId: parsedUserId,
      bookId: parsedBookId,
      status: PurchaseStatus.ACTIVE,
    },
    select: {
      id: true,
    },
  });

  return Boolean(purchase);
}

export async function userHasBookEntitlement(
  bookId: string,
): Promise<boolean> {
  const parsedBookId = idSchema.parse(bookId);
  const session = await auth();

  if (!session?.user?.id) {
    return false;
  }

  const book = await prisma.book.findFirst({
    where: {
      id: parsedBookId,
      deletedAt: null,
    },
    select: {
      authorId: true,
      project: {
        select: {
          ownerId: true,
        },
      },
    },
  });

  if (!book) {
    return false;
  }

  const isAuthor =
    book.authorId === session.user.id ||
    book.project?.ownerId === session.user.id;

  if (isAuthor) {
    return true;
  }

  return hasUserPurchasedBook(
    session.user.id,
    parsedBookId,
  );
}

export async function getCheckoutBook(
  slug: string,
) {
  const parsedSlug = z.string().trim().min(1).parse(slug);
  const session = await auth();

  const book = await prisma.book.findFirst({
    where: {
      slug: parsedSlug,
      status: PublishingStatus.PUBLISHED,
      deletedAt: null,
    },
    select: {
      id: true,
      slug: true,
      title: true,
      subtitle: true,
      description: true,
      coverImageUrl: true,
      authorId: true,

      author: {
        select: {
          name: true,
        },
      },

      project: {
        select: {
          ownerId: true,
        },
      },

      formats: {
        where: {
          isActive: true,
        },
        orderBy: [
          {
            pricePence: "asc",
          },
          {
            createdAt: "asc",
          },
        ],
        select: {
          id: true,
          type: true,
          pricePence: true,
          currency: true,
          pageCount: true,
        },
      },

      chapters: {
        where: {
          status: "COMPLETE",
        },
        orderBy: {
          position: "asc",
        },
        select: {
          id: true,
          slug: true,
          title: true,
          position: true,
          wordCount: true,
          isPreview: true,
        },
      },
    },
  });

  if (!book) {
    return null;
  }

  const userId = session?.user?.id ?? null;

  const isAuthor = Boolean(
    userId &&
      (book.authorId === userId ||
        book.project?.ownerId === userId),
  );

  const hasPurchased = userId
    ? await hasUserPurchasedBook(userId, book.id)
    : false;

  const firstChapter = book.chapters[0] ?? null;

  return {
    id: book.id,
    slug: book.slug,
    title: book.title,
    subtitle: book.subtitle,
    description: book.description,
    coverImageUrl: book.coverImageUrl,
    authorName: book.author.name ?? "Unknown Author",
    formats: book.formats,
    chapterCount: book.chapters.length,
    totalWordCount: book.chapters.reduce(
      (total, chapter) => total + chapter.wordCount,
      0,
    ),
    firstChapterSlug: firstChapter?.slug ?? null,
    isAuthenticated: Boolean(userId),
    isAuthor,
    hasPurchased,
    hasEntitlement: isAuthor || hasPurchased,
  };
}

export async function getPurchaseConfirmation(
  orderId: string,
) {
  const parsedOrderId = idSchema.parse(orderId);
  const user = await requireAuthenticatedUser();

  const order = await prisma.order.findFirst({
    where: {
      id: parsedOrderId,
      userId: user.id,
      paymentStatus: PaymentStatus.SUCCEEDED,
      status: {
        in: [
          OrderStatus.PAID,
          OrderStatus.PROCESSING,
          OrderStatus.FULFILLED,
        ],
      },
    },
    select: {
      id: true,
      orderNumber: true,
      email: true,
      currency: true,
      subtotalPence: true,
      shippingPence: true,
      taxPence: true,
      discountPence: true,
      totalPence: true,
      paidAt: true,

      items: {
        orderBy: {
          createdAt: "asc",
        },
        select: {
          id: true,
          bookId: true,
          titleSnapshot: true,
          formatSnapshot: true,
          unitPricePence: true,
          quantity: true,
          lineTotalPence: true,

          book: {
            select: {
              id: true,
              slug: true,
              title: true,
              coverImageUrl: true,

              chapters: {
                where: {
                  status: "COMPLETE",
                },
                orderBy: {
                  position: "asc",
                },
                take: 1,
                select: {
                  slug: true,
                },
              },
            },
          },
        },
      },
    },
  });

  if (!order) {
    return null;
  }

  const firstItem = order.items[0] ?? null;
  const firstChapterSlug =
    firstItem?.book.chapters[0]?.slug ?? null;

  return {
    id: order.id,
    orderNumber: order.orderNumber,
    email: order.email,
    currency: order.currency,
    subtotalPence: order.subtotalPence,
    shippingPence: order.shippingPence,
    taxPence: order.taxPence,
    discountPence: order.discountPence,
    totalPence: order.totalPence,
    paidAt: order.paidAt,
    items: order.items,
    primaryBookId: firstItem?.bookId ?? null,
    primaryBookSlug: firstItem?.book.slug ?? null,
    primaryBookTitle:
      firstItem?.book.title ?? null,
    firstChapterSlug,
  };
}

export async function processMockCheckout(
  formData: FormData,
): Promise<never> {
  const user = await requireAuthenticatedUser();

  const parsed = checkoutSchema.safeParse({
    bookId: formData.get("bookId"),
    bookFormatId: formData.get("bookFormatId"),
  });

  if (!parsed.success) {
    throw new Error(
      "The checkout information was incomplete or invalid.",
    );
  }

  const { bookId, bookFormatId } = parsed.data;

  const bookFormat = await prisma.bookFormat.findFirst({
    where: {
      id: bookFormatId,
      bookId,
      isActive: true,
      book: {
        status: PublishingStatus.PUBLISHED,
        deletedAt: null,
      },
    },
    select: {
      id: true,
      type: true,
      pricePence: true,
      currency: true,

      book: {
        select: {
          id: true,
          slug: true,
          title: true,
          authorId: true,

          project: {
            select: {
              ownerId: true,
            },
          },

          chapters: {
            where: {
              status: "COMPLETE",
            },
            orderBy: {
              position: "asc",
            },
            take: 1,
            select: {
              slug: true,
            },
          },
        },
      },
    },
  });

  if (!bookFormat) {
    throw new Error(
      "This book format is no longer available for purchase.",
    );
  }

  const isAuthor =
    bookFormat.book.authorId === user.id ||
    bookFormat.book.project?.ownerId === user.id;

  if (isAuthor) {
    const firstChapterSlug =
      bookFormat.book.chapters[0]?.slug;

    if (firstChapterSlug) {
      redirect(
        `/read/${bookFormat.book.id}/${firstChapterSlug}`,
      );
    }

    redirect(`/books/${bookFormat.book.slug}`);
  }

  const existingPurchase =
    await prisma.purchase.findFirst({
      where: {
        userId: user.id,
        bookId: bookFormat.book.id,
        status: PurchaseStatus.ACTIVE,
      },
      select: {
        id: true,
        orderId: true,
      },
    });

  if (existingPurchase) {
    revalidatePath("/library");
    revalidatePath(
      `/books/${bookFormat.book.slug}`,
    );

    redirect(
      `/checkout/success?orderId=${existingPurchase.orderId}`,
    );
  }

  const orderNumber = createOrderNumber();
  const paidAt = new Date();

  const order = await prisma.$transaction(
    async (transaction) => {
      const createdOrder =
        await transaction.order.create({
          data: {
            userId: user.id,
            orderNumber,
            email: user.email,
            status: OrderStatus.FULFILLED,
            paymentStatus:
              PaymentStatus.SUCCEEDED,
            currency: bookFormat.currency,
            subtotalPence:
              bookFormat.pricePence,
            shippingPence: 0,
            taxPence: 0,
            discountPence: 0,
            totalPence: bookFormat.pricePence,
            paidAt,
            fulfilledAt: paidAt,

            items: {
              create: {
                bookId: bookFormat.book.id,
                bookFormatId: bookFormat.id,
                titleSnapshot:
                  bookFormat.book.title,
                formatSnapshot:
                  bookFormat.type,
                unitPricePence:
                  bookFormat.pricePence,
                quantity: 1,
                lineTotalPence:
                  bookFormat.pricePence,
              },
            },
          },
          select: {
            id: true,
            orderNumber: true,
          },
        });

      await transaction.purchase.create({
        data: {
          userId: user.id,
          orderId: createdOrder.id,
          bookId: bookFormat.book.id,
          bookFormatId: bookFormat.id,
          status: PurchaseStatus.ACTIVE,
          grantedAt: paidAt,
        },
      });

      await transaction.auditLog.create({
        data: {
          actorId: user.id,
          action: AuditAction.PURCHASE,
          entityType: "Order",
          entityId: createdOrder.id,
          summary: `Purchased ${bookFormat.book.title}`,
          metadata: {
            orderNumber:
              createdOrder.orderNumber,
            bookId: bookFormat.book.id,
            bookFormatId: bookFormat.id,
            format: bookFormat.type,
            totalPence:
              bookFormat.pricePence,
            currency: bookFormat.currency,
            paymentProvider: "MOCK",
          },
        },
      });

      await transaction.auditLog.create({
        data: {
          actorId: user.id,
          action: AuditAction.ACCESS_GRANTED,
          entityType: "Book",
          entityId: bookFormat.book.id,
          summary: `Granted access to ${bookFormat.book.title}`,
          metadata: {
            orderId: createdOrder.id,
            bookFormatId: bookFormat.id,
          },
        },
      });

      return createdOrder;
    },
  );

  revalidatePath("/library");
  revalidatePath("/books");
  revalidatePath(`/books/${bookFormat.book.slug}`);

  redirect(`/checkout/success?orderId=${order.id}`);
}

export async function createStripeCheckoutSession(
  bookId: string,
  bookFormatId: string,
): Promise<{
  checkoutUrl: string;
}> {
  const user = await requireAuthenticatedUser();

  const parsed = checkoutSchema.parse({
    bookId,
    bookFormatId,
  });

  const bookFormat = await prisma.bookFormat.findFirst({
    where: {
      id: parsed.bookFormatId,
      bookId: parsed.bookId,
      isActive: true,
      book: {
        status: PublishingStatus.PUBLISHED,
        deletedAt: null,
      },
    },
    select: {
      id: true,
      pricePence: true,
      currency: true,
      book: {
        select: {
          id: true,
          slug: true,
          title: true,
        },
      },
    },
  });

  if (!bookFormat) {
    throw new Error(
      "The selected book format is unavailable.",
    );
  }

  void user;

  throw new Error(
    "Stripe checkout is not configured. Use the mock checkout flow until STRIPE_SECRET_KEY and the Stripe webhook are implemented.",
  );
}

export type CheckoutBook = Awaited<
  ReturnType<typeof getCheckoutBook>
>;

export type PurchaseConfirmation = Awaited<
  ReturnType<typeof getPurchaseConfirmation>
>;

export type CommerceBookFormat = {
  id: string;
  type: BookFormatType;
  pricePence: number;
  currency: string;
  pageCount: number | null;
};