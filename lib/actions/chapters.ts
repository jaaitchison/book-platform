"use server";

import {
  AuditAction,
  ChapterStatus,
  Prisma,
} from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireAdmin } from "@/lib/auth/require-admin";
import { prisma } from "@/lib/db/prisma";

const idSchema = z.string().trim().min(1);

const createChapterSchema = z.object({
  projectId: idSchema,
  bookId: idSchema,
  title: z.string().trim().min(1, "A chapter title is required.").max(250),
  summary: z.string().trim().max(10_000).optional(),
  plainText: z.string().max(500_000).optional(),
  status: z.nativeEnum(ChapterStatus),
  isPreview: z.boolean(),
});

const updateChapterSchema = createChapterSchema.extend({
  chapterId: idSchema,
});

const reorderChapterSchema = z.object({
  projectId: idSchema,
  bookId: idSchema,
  chapterId: idSchema,
  direction: z.enum(["up", "down"]),
});

const deleteChapterSchema = z.object({
  projectId: idSchema,
  bookId: idSchema,
  chapterId: idSchema,
});

export type ChapterListItem = Awaited<
  ReturnType<typeof getChaptersForBook>
>[number];

export async function getChaptersForBook(
  projectId: string,
  bookId: string,
) {
  const session = await requireAdmin();

  const parsedProjectId = idSchema.parse(projectId);
  const parsedBookId = idSchema.parse(bookId);

  await requireOwnedBook(
    session.user.id,
    parsedProjectId,
    parsedBookId,
  );

  return prisma.chapter.findMany({
    where: {
      projectId: parsedProjectId,
      bookId: parsedBookId,
    },
    orderBy: [
      {
        position: "asc",
      },
      {
        createdAt: "asc",
      },
    ],
    select: {
      id: true,
      projectId: true,
      bookId: true,
      title: true,
      slug: true,
      summary: true,
      wordCount: true,
      position: true,
      status: true,
      isPreview: true,
      createdAt: true,
      updatedAt: true,
    },
  });
}

export async function getChapter(
  projectId: string,
  bookId: string,
  chapterId: string,
) {
  const session = await requireAdmin();

  const parsedProjectId = idSchema.parse(projectId);
  const parsedBookId = idSchema.parse(bookId);
  const parsedChapterId = idSchema.parse(chapterId);

  return prisma.chapter.findFirst({
    where: {
      id: parsedChapterId,
      projectId: parsedProjectId,
      bookId: parsedBookId,
      book: {
        projectId: parsedProjectId,
        deletedAt: null,
        project: {
          ownerId: session.user.id,
        },
      },
    },
    include: {
      book: {
        select: {
          id: true,
          title: true,
          projectId: true,
          project: {
            select: {
              id: true,
              title: true,
            },
          },
        },
      },
    },
  });
}

export async function getChapterBookContext(
  projectId: string,
  bookId: string,
) {
  const session = await requireAdmin();

  const parsedProjectId = idSchema.parse(projectId);
  const parsedBookId = idSchema.parse(bookId);

  return requireOwnedBook(
    session.user.id,
    parsedProjectId,
    parsedBookId,
  );
}

export async function createChapter(
  formData: FormData,
): Promise<void> {
  const session = await requireAdmin();

  const parsed = createChapterSchema.safeParse({
    projectId: formData.get("projectId"),
    bookId: formData.get("bookId"),
    title: formData.get("title"),
    summary: optionalString(formData.get("summary")),
    plainText: optionalString(formData.get("plainText")) ?? "",
    status: formData.get("status"),
    isPreview: formData.get("isPreview") === "on",
  });

  if (!parsed.success) {
    throw new Error("Check the chapter details and try again.");
  }

  const book = await requireOwnedBook(
    session.user.id,
    parsed.data.projectId,
    parsed.data.bookId,
  );

  const plainText = normaliseManuscriptText(
    parsed.data.plainText ?? "",
  );

  const wordCount = countWords(plainText);

  const chapter = await prisma.$transaction(
    async (transaction) => {
      const positionResult = await transaction.chapter.aggregate({
        where: {
          bookId: book.id,
        },
        _max: {
          position: true,
        },
      });

      const position =
        (positionResult._max.position ?? 0) + 1;

      const slug = await createUniqueChapterSlug(
        transaction,
        book.projectId,
        parsed.data.title,
      );

      const createdChapter = await transaction.chapter.create({
        data: {
          projectId: book.projectId,
          bookId: book.id,
          title: parsed.data.title,
          slug,
          summary: parsed.data.summary || null,
          plainText,
          contentHtml: plainTextToHtml(plainText),
          contentJson: createContentJson(plainText),
          wordCount,
          position,
          status: parsed.data.status,
          isPreview: parsed.data.isPreview,
        },
      });

      await transaction.auditLog.create({
        data: {
          actorId: session.user.id,
          action: AuditAction.CREATE,
          entityType: "Chapter",
          entityId: createdChapter.id,
          summary: `Created chapter "${createdChapter.title}" in book "${book.title}".`,
          metadata: {
            projectId: book.projectId,
            bookId: book.id,
            position: createdChapter.position,
            status: createdChapter.status,
            wordCount: createdChapter.wordCount,
          },
        },
      });

      return createdChapter;
    },
  );

  revalidateChapterPaths(
    book.projectId,
    book.id,
    chapter.id,
  );

  redirect(
    `/writer/projects/${book.projectId}/books/${book.id}/chapters/${chapter.id}`,
  );
}

export async function updateChapter(
  formData: FormData,
): Promise<void> {
  const session = await requireAdmin();

  const parsed = updateChapterSchema.safeParse({
    projectId: formData.get("projectId"),
    bookId: formData.get("bookId"),
    chapterId: formData.get("chapterId"),
    title: formData.get("title"),
    summary: optionalString(formData.get("summary")),
    plainText: optionalString(formData.get("plainText")) ?? "",
    status: formData.get("status"),
    isPreview: formData.get("isPreview") === "on",
  });

  if (!parsed.success) {
    throw new Error("Check the chapter details and try again.");
  }

  const existingChapter = await requireOwnedChapter(
    session.user.id,
    parsed.data.projectId,
    parsed.data.bookId,
    parsed.data.chapterId,
  );

  const plainText = normaliseManuscriptText(
    parsed.data.plainText ?? "",
  );

  const wordCount = countWords(plainText);

  const titleChanged =
    parsed.data.title !== existingChapter.title;

  const updatedChapter = await prisma.$transaction(
    async (transaction) => {
      const slug = titleChanged
        ? await createUniqueChapterSlug(
            transaction,
            parsed.data.projectId,
            parsed.data.title,
            existingChapter.id,
          )
        : existingChapter.slug;

      const chapter = await transaction.chapter.update({
        where: {
          id: existingChapter.id,
        },
        data: {
          title: parsed.data.title,
          slug,
          summary: parsed.data.summary || null,
          plainText,
          contentHtml: plainTextToHtml(plainText),
          contentJson: createContentJson(plainText),
          wordCount,
          status: parsed.data.status,
          isPreview: parsed.data.isPreview,
        },
      });

      await transaction.auditLog.create({
        data: {
          actorId: session.user.id,
          action: AuditAction.UPDATE,
          entityType: "Chapter",
          entityId: chapter.id,
          summary: `Updated chapter "${chapter.title}".`,
          metadata: {
            projectId: chapter.projectId,
            bookId: chapter.bookId,
            previousTitle: existingChapter.title,
            title: chapter.title,
            previousStatus: existingChapter.status,
            status: chapter.status,
            wordCount: chapter.wordCount,
          },
        },
      });

      return chapter;
    },
  );

  revalidateChapterPaths(
    parsed.data.projectId,
    parsed.data.bookId,
    updatedChapter.id,
  );

  redirect(
    `/writer/projects/${parsed.data.projectId}/books/${parsed.data.bookId}/chapters/${updatedChapter.id}`,
  );
}

export async function reorderChapter(
  formData: FormData,
): Promise<void> {
  const session = await requireAdmin();

  const parsed = reorderChapterSchema.safeParse({
    projectId: formData.get("projectId"),
    bookId: formData.get("bookId"),
    chapterId: formData.get("chapterId"),
    direction: formData.get("direction"),
  });

  if (!parsed.success) {
    throw new Error("The chapter could not be reordered.");
  }

  const chapter = await requireOwnedChapter(
    session.user.id,
    parsed.data.projectId,
    parsed.data.bookId,
    parsed.data.chapterId,
  );

  const targetChapter = await prisma.chapter.findFirst({
    where: {
      bookId: parsed.data.bookId,
      position:
        parsed.data.direction === "up"
          ? {
              lt: chapter.position,
            }
          : {
              gt: chapter.position,
            },
    },
    orderBy: {
      position:
        parsed.data.direction === "up" ? "desc" : "asc",
    },
    select: {
      id: true,
      position: true,
      title: true,
    },
  });

  if (!targetChapter) {
    return;
  }

  await prisma.$transaction(async (transaction) => {
    /*
     * Move the target chapter temporarily out of the way.
     * This avoids violating the unique bookId/position constraint.
     */
    await transaction.chapter.update({
      where: {
        id: targetChapter.id,
      },
      data: {
        position: -1,
      },
    });

    await transaction.chapter.update({
      where: {
        id: chapter.id,
      },
      data: {
        position: targetChapter.position,
      },
    });

    await transaction.chapter.update({
      where: {
        id: targetChapter.id,
      },
      data: {
        position: chapter.position,
      },
    });

    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: AuditAction.UPDATE,
        entityType: "Chapter",
        entityId: chapter.id,
        summary: `Moved chapter "${chapter.title}" ${parsed.data.direction}.`,
        metadata: {
          projectId: parsed.data.projectId,
          bookId: parsed.data.bookId,
          direction: parsed.data.direction,
          previousPosition: chapter.position,
          newPosition: targetChapter.position,
        },
      },
    });
  });

  revalidateChapterPaths(
    parsed.data.projectId,
    parsed.data.bookId,
    chapter.id,
  );
}

export async function deleteChapter(
  formData: FormData,
): Promise<void> {
  const session = await requireAdmin();

  const parsed = deleteChapterSchema.safeParse({
    projectId: formData.get("projectId"),
    bookId: formData.get("bookId"),
    chapterId: formData.get("chapterId"),
  });

  if (!parsed.success) {
    throw new Error("The chapter could not be deleted.");
  }

  const chapter = await requireOwnedChapter(
    session.user.id,
    parsed.data.projectId,
    parsed.data.bookId,
    parsed.data.chapterId,
  );

  await prisma.$transaction(async (transaction) => {
    await transaction.chapter.delete({
      where: {
        id: chapter.id,
      },
    });

    /*
     * Close the numbering gap left by the deleted chapter.
     */
    await transaction.chapter.updateMany({
      where: {
        bookId: parsed.data.bookId,
        position: {
          gt: chapter.position,
        },
      },
      data: {
        position: {
          decrement: 1,
        },
      },
    });

    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: AuditAction.DELETE,
        entityType: "Chapter",
        entityId: chapter.id,
        summary: `Deleted chapter "${chapter.title}".`,
        metadata: {
          projectId: parsed.data.projectId,
          bookId: parsed.data.bookId,
          position: chapter.position,
          wordCount: chapter.wordCount,
        },
      },
    });
  });

  revalidateChapterPaths(
    parsed.data.projectId,
    parsed.data.bookId,
  );

  redirect(
    `/writer/projects/${parsed.data.projectId}/books/${parsed.data.bookId}/chapters`,
  );
}

async function requireOwnedBook(
  userId: string,
  projectId: string,
  bookId: string,
) {
  const book = await prisma.book.findFirst({
    where: {
      id: bookId,
      projectId,
      deletedAt: null,
      project: {
        ownerId: userId,
      },
    },
    select: {
      id: true,
      title: true,
      projectId: true,
      project: {
        select: {
          id: true,
          title: true,
        },
      },
    },
  });

  if (!book || !book.projectId || !book.project) {
    throw new Error("The selected book could not be found.");
  }

  return {
    ...book,
    projectId: book.projectId,
    project: book.project,
  };
}

async function requireOwnedChapter(
  userId: string,
  projectId: string,
  bookId: string,
  chapterId: string,
) {
  const chapter = await prisma.chapter.findFirst({
    where: {
      id: chapterId,
      projectId,
      bookId,
      book: {
        projectId,
        deletedAt: null,
        project: {
          ownerId: userId,
        },
      },
    },
    select: {
      id: true,
      projectId: true,
      bookId: true,
      title: true,
      slug: true,
      position: true,
      status: true,
      wordCount: true,
    },
  });

  if (!chapter) {
    throw new Error("The selected chapter could not be found.");
  }

  return chapter;
}

async function createUniqueChapterSlug(
  transaction: Prisma.TransactionClient,
  projectId: string,
  title: string,
  excludedChapterId?: string,
): Promise<string> {
  const baseSlug = slugify(title) || "chapter";

  let candidate = baseSlug;
  let suffix = 2;

  while (
    await transaction.chapter.findFirst({
      where: {
        projectId,
        slug: candidate,
        ...(excludedChapterId
          ? {
              id: {
                not: excludedChapterId,
              },
            }
          : {}),
      },
      select: {
        id: true,
      },
    })
  ) {
    candidate = `${baseSlug}-${suffix}`;
    suffix += 1;
  }

  return candidate;
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function optionalString(
  value: FormDataEntryValue | null,
): string | undefined {
  if (typeof value !== "string") {
    return undefined;
  }

  const trimmed = value.trim();

  return trimmed.length > 0 ? trimmed : undefined;
}

function normaliseManuscriptText(value: string): string {
  return value.replace(/\r\n/g, "\n").trim();
}

function countWords(value: string): number {
  const trimmed = value.trim();

  if (!trimmed) {
    return 0;
  }

  return trimmed.split(/\s+/u).length;
}

function plainTextToHtml(value: string): string {
  if (!value.trim()) {
    return "";
  }

  return value
    .split(/\n{2,}/u)
    .map((paragraph) => {
      const escaped = escapeHtml(paragraph).replace(
        /\n/g,
        "<br />",
      );

      return `<p>${escaped}</p>`;
    })
    .join("\n");
}

function createContentJson(value: string): Prisma.InputJsonValue {
  return {
    type: "document",
    version: 1,
    paragraphs: value
      ? value.split(/\n{2,}/u).map((text) => ({
          type: "paragraph",
          text,
        }))
      : [],
  };
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function revalidateChapterPaths(
  projectId: string,
  bookId: string,
  chapterId?: string,
): void {
  revalidatePath("/writer/projects");
  revalidatePath(`/writer/projects/${projectId}`);
  revalidatePath(`/writer/projects/${projectId}/books`);
  revalidatePath(
    `/writer/projects/${projectId}/books/${bookId}`,
  );
  revalidatePath(
    `/writer/projects/${projectId}/books/${bookId}/chapters`,
  );

  if (chapterId) {
    revalidatePath(
      `/writer/projects/${projectId}/books/${bookId}/chapters/${chapterId}`,
    );
  }
}