"use server";

import { PublishingStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { BookActionState } from "@/lib/actions/book-action-state";
import { z } from "zod";

import { requireAdmin } from "@/lib/auth/require-admin";
import { prisma } from "@/lib/db/prisma";

const bookIdSchema = z.string().trim().min(1, "A book ID is required.");
const publishingStatusSchema = z.nativeEnum(PublishingStatus);

const createBookSchema = z.object({
  title: z.string().trim().min(1, "A title is required."),
  subtitle: z.string().trim().optional(),
  description: z.string().trim().min(1, "A description is required."),
  projectId: z.string().trim().optional(),
  authorId: z.string().trim().min(1, "An author is required."),
  genreId: z.string().trim().optional(),
  status: publishingStatusSchema.default(PublishingStatus.DRAFT),
  coverImageUrl: z.string().trim().url().optional().or(z.literal("")),
});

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



export async function createBook(formData: FormData): Promise<void> {
  const session = await requireAdmin();

const parsed = createBookSchema.safeParse({
  title: formData.get("title"),
  subtitle: formData.get("subtitle"),
  description: formData.get("description"),
  projectId: formData.get("projectId"),
  authorId: formData.get("authorId"),
  genreId: formData.get("genreId"),
  status: formData.get("status") || PublishingStatus.DRAFT,
  coverImageUrl: formData.get("coverImageUrl"),
});

if (!parsed.success) {
  throw new Error("Check the book details and try again.");
}

if (parsed.data.projectId) {
  const project = await prisma.project.findFirst({
    where: {
      id: parsed.data.projectId,
      ownerId: session.user.id,
    },
    select: {
      id: true,
    },
  });

  if (!project) {
    throw new Error("The selected project could not be found.");
  }
}

const slug = await createUniqueSlug(parsed.data.title);

  const book = await prisma.$transaction(async (transaction) => {
    const createdBook = await transaction.book.create({
      data: {
        projectId: parsed.data.projectId || null,
        title: parsed.data.title,
        slug,
        subtitle: parsed.data.subtitle || null,
        description: parsed.data.description,
        authorId: parsed.data.authorId,
        genreId: parsed.data.genreId || null,
        status: parsed.data.status,
        coverImageUrl: parsed.data.coverImageUrl || null,
        publishedAt:
          parsed.data.status === PublishingStatus.PUBLISHED
            ? new Date()
            : null,
      },
    });

    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "CREATE",
        entityType: "Book",
        entityId: createdBook.id,
        summary: `Created book "${createdBook.title}".`,
        metadata: {
          slug: createdBook.slug,
          status: createdBook.status,
          projectId: createdBook.projectId,
        },
      },
    });

    return createdBook;
  });

  revalidateBookPaths(book.id, book.slug);

  if (book.projectId) {
    revalidatePath("/writer/projects");
    revalidatePath(`/writer/projects/${book.projectId}`);
  }

  redirect(`/admin/books/${book.id}`);
}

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
      fieldErrors: parsed.error.flatten().fieldErrors,
    };
  }

  const book = await prisma.book.findUnique({
    where: { id: parsed.data.bookId },
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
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

  if (parsed.data.confirmationTitle !== book.title) {
    return {
      status: "error",
      message: "The confirmation title does not exactly match the book title.",
      fieldErrors: {
        confirmationTitle: [`Enter exactly: ${book.title}`],
      },
    };
  }

  const deletedAt = new Date();

  await prisma.$transaction([
    prisma.book.update({
      where: { id: book.id },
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
          status: book.status,
          deletionType: "SOFT_DELETE",
          deletedAt: deletedAt.toISOString(),
        },
      },
    }),
  ]);

  revalidateBookPaths(book.id, book.slug);

  return {
    status: "success",
    message: `"${book.title}" was moved to deleted books.`,
  };
}

export async function restoreBook(formData: FormData): Promise<void> {
  const session = await requireAdmin();

  const parsed = restoreBookSchema.safeParse({
    bookId: formData.get("bookId"),
  });

  if (!parsed.success) {
    redirect("/admin/books?view=deleted&error=invalid-book");
  }

  const book = await prisma.book.findUnique({
    where: { id: parsed.data.bookId },
    select: {
      id: true,
      title: true,
      slug: true,
      deletedAt: true,
    },
  });

  if (!book) {
    redirect("/admin/books?view=deleted&error=book-not-found");
  }

  if (!book.deletedAt) {
    redirect("/admin/books?error=book-not-deleted");
  }

  await prisma.$transaction([
    prisma.book.update({
      where: { id: book.id },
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
          restorationType: "SOFT_DELETE_RESTORE",
          restoredAt: new Date().toISOString(),
        },
      },
    }),
  ]);

  revalidateBookPaths(book.id, book.slug);
  redirect(`/admin/books?restored=${encodeURIComponent(book.title)}`);
}

export async function updateBookStatus(
  bookId: string,
  status: PublishingStatus,
): Promise<{ success: true }> {
  const session = await requireAdmin();
  const parsedBookId = bookIdSchema.parse(bookId);
  const parsedStatus = publishingStatusSchema.parse(status);

  const existingBook = await prisma.book.findFirst({
    where: {
      id: parsedBookId,
      deletedAt: null,
    },
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      publishedAt: true,
    },
  });

  if (!existingBook) {
    throw new Error("The selected book could not be found.");
  }

  const publishedAt =
    parsedStatus === PublishingStatus.PUBLISHED
      ? existingBook.publishedAt ?? new Date()
      : null;

  const updatedBook = await prisma.$transaction(async (transaction) => {
    const updated = await transaction.book.update({
      where: { id: existingBook.id },
      data: {
        status: parsedStatus,
        publishedAt,
      },
    });

    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "STATUS_CHANGED",
        entityType: "Book",
        entityId: updated.id,
        summary: `Updated book "${updated.title}" status to ${parsedStatus}.`,
        metadata: {
          fromStatus: existingBook.status,
          toStatus: parsedStatus,
        },
      },
    });

    return updated;
  });

  revalidateBookPaths(updatedBook.id, updatedBook.slug);
  return { success: true };
}

/**
 * Compatibility action for older callers. New UI should use softDeleteBook,
 * which requires exact-title confirmation.
 */
export async function deleteBook(bookId: string): Promise<void> {
  const session = await requireAdmin();
  const parsedBookId = bookIdSchema.parse(bookId);

  const book = await prisma.book.findFirst({
    where: {
      id: parsedBookId,
      deletedAt: null,
    },
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
    },
  });

  if (!book) {
    redirect("/admin/books?error=book-not-found");
  }

  const deletedAt = new Date();

  await prisma.$transaction([
    prisma.book.update({
      where: { id: book.id },
      data: {
        deletedAt,
        deletedById: session.user.id,
      },
    }),
    prisma.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "DELETE",
        entityType: "Book",
        entityId: book.id,
        summary: `Soft-deleted book "${book.title}".`,
        metadata: {
          status: book.status,
          deletionType: "SOFT_DELETE",
          deletedAt: deletedAt.toISOString(),
        },
      },
    }),
  ]);

  revalidateBookPaths(book.id, book.slug);
  redirect("/admin/books");
}

async function createUniqueSlug(title: string): Promise<string> {
  const baseSlug =
    title
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "book";

  let candidate = baseSlug;
  let suffix = 2;

  while (
    await prisma.book.findUnique({
      where: { slug: candidate },
      select: { id: true },
    })
  ) {
    candidate = `${baseSlug}-${suffix}`;
    suffix += 1;
  }

  return candidate;
}

function revalidateBookPaths(bookId: string, slug: string): void {
  revalidatePath("/admin");
  revalidatePath("/admin/books");
  revalidatePath(`/admin/books/${bookId}`);
  revalidatePath("/books");
  revalidatePath(`/books/${slug}`);
}

