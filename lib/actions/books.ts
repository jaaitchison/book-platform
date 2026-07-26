"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { prisma } from "@/lib/db/prisma";
import { requireAdmin } from "@/lib/auth/require-admin";
import { PublishingStatus } from "@prisma/client";

export async function createBook(formData: FormData) {
  const admin = await requireAdmin();

  const title = formData.get("title") as string;
  const subtitle = (formData.get("subtitle") as string) || null;
  const description = formData.get("description") as string;
  const authorId = formData.get("authorId") as string;
  const genreId = (formData.get("genreId") as string) || null;
  const status = (formData.get("status") as PublishingStatus) || PublishingStatus.DRAFT;
  const coverImageUrl = (formData.get("coverImageUrl") as string) || null;

  if (!title || !description || !authorId) {
    throw new Error("Missing required fields");
  }

  "use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireAdmin } from "@/lib/auth/require-admin";
import { prisma } from "@/lib/db/prisma";

const bookIdSchema = z
  .string()
  .trim()
  .min(1, "A book ID is required.");

const softDeleteBookSchema = z.object({
  bookId: bookIdSchema,

  confirmationTitle: z
    .string()
    .trim()
    .min(1, "Enter the book title to confirm deletion."),
});

const restoreBookSchema = z.object({
  bookId: bookIdSchema,
});

export type BookActionState = {
  status: "idle" | "success" | "error";
  message?: string;
  fieldErrors?: {
    confirmationTitle?: string[];
  };
};

export const initialBookActionState: BookActionState = {
  status: "idle",
};

/**
 * Soft-deletes a Book publishing product.
 *
 * Safety controls:
 * - ADMIN session required.
 * - Exact title confirmation required.
 * - Already deleted records cannot be deleted again.
 * - The Book row is retained.
 * - An audit event is written in the same transaction.
 */
export async function softDeleteBook(
  _previousState: BookActionState,
  formData: FormData,
): Promise<BookActionState> {
  const session = await requireAdmin();

  const parsed = softDeleteBookSchema.safeParse({
    bookId: formData.get("bookId"),
    confirmationTitle: formData.get("confirmationTitle"),
  });

  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the deletion confirmation and try again.",
      fieldErrors:
        parsed.error.flatten().fieldErrors,
    };
  }

  const book = await prisma.book.findUnique({
    where: {
      id: parsed.data.bookId,
    },
    select: {
      id: true,
      title: true,
      slug: true,
      publishingStatus: true,
      deletedAt: true,
    },
  });

  if (!book) {
    return {
      status: "error",
      message: "The selected book could not be found.",
    };
  }

  if (book.deletedAt) {
    return {
      status: "error",
      message: "This book has already been deleted.",
    };
  }

  if (
    parsed.data.confirmationTitle !==
    book.title
  ) {
    return {
      status: "error",
      message:
        "The confirmation title does not exactly match the book title.",
      fieldErrors: {
        confirmationTitle: [
          `Enter exactly: ${book.title}`,
        ],
      },
    };
  }

  const deletedAt = new Date();

  await prisma.$transaction([
    prisma.book.update({
      where: {
        id: book.id,
      },
      data: {
        deletedAt,
        deletedById: session.user.id,
      },
    }),

    prisma.auditLog.create({
      data: {
        action: "DELETE",
        entityType: "Book",
        entityId: book.id,
        actorId: session.user.id,
        summary: `Soft-deleted book "${book.title}".`,
        metadata: {
          title: book.title,
          slug: book.slug,
          publishingStatus:
            book.publishingStatus,
          deletionType: "SOFT_DELETE",
          deletedAt:
            deletedAt.toISOString(),
        },
      },
    }),
  ]);

  revalidatePath("/admin");
  revalidatePath("/admin/books");
  revalidatePath(`/admin/books/${book.id}`);
  revalidatePath("/books");
  revalidatePath(`/books/${book.slug}`);

  return {
    status: "success",
    message: `"${book.title}" was moved to deleted books.`,
  };
}

/**
 * Restores a previously soft-deleted Book.
 */
export async function restoreBook(
  formData: FormData,
): Promise<void> {
  const session = await requireAdmin();

  const parsed = restoreBookSchema.safeParse({
    bookId: formData.get("bookId"),
  });

  if (!parsed.success) {
    redirect(
      "/admin/books?view=deleted&error=invalid-book",
    );
  }

  const book = await prisma.book.findUnique({
    where: {
      id: parsed.data.bookId,
    },
    select: {
      id: true,
      title: true,
      slug: true,
      deletedAt: true,
    },
  });

  if (!book) {
    redirect(
      "/admin/books?view=deleted&error=book-not-found",
    );
  }

  if (!book.deletedAt) {
    redirect(
      "/admin/books?error=book-not-deleted",
    );
  }

  await prisma.$transaction([
    prisma.book.update({
      where: {
        id: book.id,
      },
      data: {
        deletedAt: null,
        deletedById: null,
      },
    }),

    prisma.auditLog.create({
      data: {
        action: "UPDATE",
        entityType: "Book",
        entityId: book.id,
        actorId: session.user.id,
        summary: `Restored book "${book.title}".`,
        metadata: {
          title: book.title,
          slug: book.slug,
          restorationType:
            "SOFT_DELETE_RESTORE",
          restoredAt:
            new Date().toISOString(),
        },
      },
    }),
  ]);

  revalidatePath("/admin");
  revalidatePath("/admin/books");
  revalidatePath(`/admin/books/${book.id}`);
  revalidatePath("/books");
  revalidatePath(`/books/${book.slug}`);

  redirect(
    `/admin/books?restored=${encodeURIComponent(
      book.title,
    )}`,
  );
}

  // Create slug from title
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "") + `-${Date.now().toString().slice(-4)}`;

  const book = await prisma.book.create({
    data: {
      title,
      slug,
      subtitle,
      description,
      authorId,
      genreId,
      status,
      coverImageUrl,
    },
  });

  // Write audit log
  await prisma.auditLog.create({
    data: {
      actorId: admin.id,
      action: "CREATE",
      entityType: "Book",
      entityId: book.id,
      summary: `Created book "${title}"`,
    },
  });

  revalidatePath("/admin/books");
  redirect("/admin/books");
}

export async function updateBookStatus(bookId: string, status: PublishingStatus) {
  const admin = await requireAdmin();

  const updatedBook = await prisma.book.update({
    where: { id: bookId },
    data: {
      status,
      publishedAt: status === PublishingStatus.PUBLISHED ? new Date() : undefined,
    },
  });

  await prisma.auditLog.create({
    data: {
      actorId: admin.id,
      action: "STATUS_CHANGED",
      entityType: "Book",
      entityId: bookId,
      summary: `Updated book "${updatedBook.title}" status to ${status}`,
    },
  });

  revalidatePath("/admin/books");
  return { success: true };
}

export async function deleteBook(bookId: string) {
  const admin = await requireAdmin();

  const deletedBook = await prisma.book.delete({
    where: { id: bookId },
  });

  await prisma.auditLog.create({
    data: {
      actorId: admin.id,
      action: "DELETE",
      entityType: "Book",
      entityId: bookId,
      summary: `Deleted book "${deletedBook.title}"`,
    },
  });

  revalidatePath("/admin/books");
  redirect("/admin/books");
}