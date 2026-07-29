"use server";

import {
  AuditAction,
  OrderStatus,
  PublishingStatus,
  Prisma,
  PurchaseStatus,
} from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";

const identifierSchema = z
  .string()
  .trim()
  .min(1, "A valid identifier is required.");

const createPurchaseSchema = z.object({
  bookId: identifierSchema,
  formatId: identifierSchema,
});

export type CreateBookPurchaseInput = z.infer<
  typeof createPurchaseSchema
>;

export type BookEntitlement = {
  hasAccess: boolean;
  reason:
    | "AUTHOR"
    | "PROJECT_OWNER"
    | "PURCHASE"
    | "NONE";
  purchaseId: string | null;
};

export type CheckoutBook = {
  id: string;
  slug: string;
  title: string;
  subtitle: string | null;
  description: string;
  coverImageUrl: string | null;
  authorName: string;
  formats: Array<{
    id: string;
    type: string;
    pricePence: number;
    currency: string;
    pageCount: number | null;
  }>;
};

export type PurchaseConfirmation = {
  orderId: string;
  orderNumber: string;
  status: OrderStatus;
  currency: string;
  subtotalPence: number;
  totalPence: number;
  paidAt: Date | null;
  createdAt: Date;
  customerEmail: string;
  book: {
    id: string;
    slug: string;
    title: string;
    coverImageUrl: string | null;
  };
  format: {
    id: string;
    type: string;
  };
  purchase: {
    id: string;
    status: PurchaseStatus;
    purchasedAt: Date;
  };
};

const checkoutBookSelect = {
  id: true,
  slug: true,
  title: true,
  subtitle: true,
  description: true,
  coverImageUrl: true,
  status: true,
  deletedAt: true,

  author: {
    select: {
      name: true,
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
      isActive: true,
    },
  },
} satisfies Prisma.BookSelect;

type CheckoutBookRecord = Prisma.BookGetPayload<{
  select: typeof checkoutBookSelect;
}>;

async function requireAuthenticatedUser(): Promise<{
  id: string;
  email: string;
  name: string | null;
}> {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  if (!session.user.email) {
    throw new Error(
      "Your account must have an email address before a purchase can be completed.",
    );
  }

  return {
    id: session.user.id,
    email: session.user.email,
    name: session.user.name ?? null,
  };
}

function generateOrderNumber(): string {
  const datePart = new Date()
    .toISOString()
    .slice(0, 10)
    .replaceAll("-", "");

  const randomPart = crypto
    .randomUUID()
    .replaceAll("-", "")
    .slice(0, 10)
    .toUpperCase();

  return `BW-${datePart}-${randomPart}`;
}

function isUniqueConstraintError(
  error: unknown,
): error is Prisma.PrismaClientKnownRequestError {
  return (
    error instanceof
      Prisma.PrismaClientKnownRequestError &&
    error.code === "P2002"
  );
}

async function getCheckoutBookRecord(
  bookId: string,
): Promise<CheckoutBookRecord | null> {
  const parsedBookId =
    identifierSchema.parse(bookId);

  return prisma.book.findFirst({
    where: {
      id: parsedBookId,
      status: PublishingStatus.PUBLISHED,
      deletedAt: null,
    },
    select: checkoutBookSelect,
  });
}

export function formatCommercePrice(
  pricePence: number,
  currency: string,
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
  const parsedUserId =
    identifierSchema.parse(userId);

  const parsedBookId =
    identifierSchema.parse(bookId);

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

  return purchase !== null;
}

export async function getBookEntitlement(
  userId: string,
  bookId: string,
): Promise<BookEntitlement> {
  const parsedUserId =
    identifierSchema.parse(userId);

  const parsedBookId =
    identifierSchema.parse(bookId);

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

      purchases: {
        where: {
          userId: parsedUserId,
          status: PurchaseStatus.ACTIVE,
        },
        take: 1,
        select: {
          id: true,
        },
      },
    },
  });

  if (!book) {
    return {
      hasAccess: false,
      reason: "NONE",
      purchaseId: null,
    };
  }

  if (book.authorId === parsedUserId) {
    return {
      hasAccess: true,
      reason: "AUTHOR",
      purchaseId: null,
    };
  }

  if (book.project?.ownerId === parsedUserId) {
    return {
      hasAccess: true,
      reason: "PROJECT_OWNER",
      purchaseId: null,
    };
  }

  const purchase = book.purchases[0] ?? null;

  if (purchase) {
    return {
      hasAccess: true,
      reason: "PURCHASE",
      purchaseId: purchase.id,
    };
  }

  return {
    hasAccess: false,
    reason: "NONE",
    purchaseId: null,
  };
}

export async function getCheckoutBook(
  slug: string,
): Promise<CheckoutBook | null> {
  const parsedSlug =
    identifierSchema.parse(slug);

  const book = await prisma.book.findFirst({
    where: {
      slug: parsedSlug,
      status: PublishingStatus.PUBLISHED,
      deletedAt: null,
    },
    select: checkoutBookSelect,
  });

  if (!book) {
    return null;
  }

  return {
    id: book.id,
    slug: book.slug,
    title: book.title,
    subtitle: book.subtitle,
    description: book.description,
    coverImageUrl: book.coverImageUrl,
    authorName:
      book.author.name ?? "Unknown Author",
    formats: book.formats.map((format) => ({
      id: format.id,
      type: format.type,
      pricePence: format.pricePence,
      currency: format.currency,
      pageCount: format.pageCount,
    })),
  };
}

export async function createBookPurchase(
  input: CreateBookPurchaseInput,
): Promise<never> {
  const user = await requireAuthenticatedUser();

  const parsedInput =
    createPurchaseSchema.parse(input);

  const book = await getCheckoutBookRecord(
    parsedInput.bookId,
  );

  if (!book) {
    throw new Error(
      "This book is not currently available for purchase.",
    );
  }

  const selectedFormat = book.formats.find(
    (format) => format.id === parsedInput.formatId,
  );

  if (!selectedFormat) {
    throw new Error(
      "The selected book format is not available.",
    );
  }

  const entitlement = await getBookEntitlement(
    user.id,
    book.id,
  );

  if (entitlement.hasAccess) {
    redirect("/library");
  }

  const existingPurchase =
    await prisma.purchase.findFirst({
      where: {
        userId: user.id,
        bookId: book.id,
        status: PurchaseStatus.ACTIVE,
      },
      select: {
        id: true,
      },
    });

  if (existingPurchase) {
    redirect("/library");
  }

  const orderNumber = generateOrderNumber();
  const purchasedAt = new Date();

  let orderId: string;

  try {
    const result = await prisma.$transaction(
      async (transaction) => {
        const order = await transaction.order.create({
          data: {
            orderNumber,
            userId: user.id,
            customerEmail: user.email,
            status: OrderStatus.PAID,
            currency: selectedFormat.currency,
            subtotalPence:
              selectedFormat.pricePence,
            totalPence: selectedFormat.pricePence,
            paidAt: purchasedAt,
          },
          select: {
            id: true,
          },
        });

        const orderItem =
          await transaction.orderItem.create({
            data: {
              orderId: order.id,
              bookId: book.id,
              bookFormatId: selectedFormat.id,
              title: book.title,
              formatType: selectedFormat.type,
              unitPricePence:
                selectedFormat.pricePence,
              quantity: 1,
              totalPence:
                selectedFormat.pricePence,
            },
            select: {
              id: true,
            },
          });

        const purchase =
          await transaction.purchase.create({
            data: {
              userId: user.id,
              bookId: book.id,
              bookFormatId: selectedFormat.id,
              orderId: order.id,
              orderItemId: orderItem.id,
              status: PurchaseStatus.ACTIVE,
              purchasedAt,
            },
            select: {
              id: true,
            },
          });

        await transaction.auditLog.create({
          data: {
            actorId: user.id,
            action: AuditAction.CREATE,
            entityType: "Purchase",
            entityId: purchase.id,
            summary: `Purchased book: ${book.title}`,
            metadata: {
              orderId: order.id,
              orderNumber,
              bookId: book.id,
              bookSlug: book.slug,
              bookFormatId: selectedFormat.id,
              formatType: selectedFormat.type,
              pricePence:
                selectedFormat.pricePence,
              currency: selectedFormat.currency,
              paymentProvider: "MOCK",
              purchasedAt:
                purchasedAt.toISOString(),
            },
          },
        });

        return {
          orderId: order.id,
        };
      },
    );

    orderId = result.orderId;
  } catch (error: unknown) {
    /*
     * The Purchase model should have a unique constraint
     * preventing duplicate active ownership for the same
     * user and book. Treat a duplicate submission as an
     * already completed entitlement rather than charging
     * or creating another order.
     */
    if (isUniqueConstraintError(error)) {
      const purchase =
        await prisma.purchase.findFirst({
          where: {
            userId: user.id,
            bookId: book.id,
            status: PurchaseStatus.ACTIVE,
          },
          select: {
            orderId: true,
          },
        });

      if (purchase?.orderId) {
        redirect(
          `/checkout/success?orderId=${encodeURIComponent(
            purchase.orderId,
          )}`,
        );
      }
    }

    throw error;
  }

  revalidatePath("/library");
  revalidatePath(`/books/${book.slug}`);
  revalidatePath(`/read/${book.id}`);

  redirect(
    `/checkout/success?orderId=${encodeURIComponent(
      orderId,
    )}`,
  );
}

export async function getPurchaseConfirmation(
  orderId: string,
): Promise<PurchaseConfirmation | null> {
  const user = await requireAuthenticatedUser();

  const parsedOrderId =
    identifierSchema.parse(orderId);

  const order = await prisma.order.findFirst({
    where: {
      id: parsedOrderId,
      userId: user.id,
    },
    select: {
      id: true,
      orderNumber: true,
      status: true,
      currency: true,
      subtotalPence: true,
      totalPence: true,
      paidAt: true,
      createdAt: true,
      customerEmail: true,

      items: {
        take: 1,
        orderBy: {
          createdAt: "asc",
        },
        select: {
          book: {
            select: {
              id: true,
              slug: true,
              title: true,
              coverImageUrl: true,
            },
          },

          bookFormat: {
            select: {
              id: true,
              type: true,
            },
          },

          purchase: {
            select: {
              id: true,
              status: true,
              purchasedAt: true,
            },
          },
        },
      },
    },
  });

  if (!order) {
    return null;
  }

  const item = order.items[0];

  if (
    !item?.book ||
    !item.bookFormat ||
    !item.purchase
  ) {
    return null;
  }

  return {
    orderId: order.id,
    orderNumber: order.orderNumber,
    status: order.status,
    currency: order.currency,
    subtotalPence: order.subtotalPence,
    totalPence: order.totalPence,
    paidAt: order.paidAt,
    createdAt: order.createdAt,
    customerEmail: order.customerEmail,
    book: item.book,
    format: item.bookFormat,
    purchase: item.purchase,
  };
}