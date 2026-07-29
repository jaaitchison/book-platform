"use server";

import { ChapterStatus, PublishingStatus, PurchaseStatus, } from "@prisma/client";
import { redirect } from "next/navigation";
import { z } from "zod";

import { auth } from "@/auth";
import { hasUserPurchasedBook } from "@/lib/actions/commerce";
import { prisma } from "@/lib/db/prisma";

const idSchema = z.string().trim().min(1);
const chapterSlugSchema = z.string().trim().min(1);

async function requireAuthenticatedUser() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  return session;
}

export async function getUserLibrary() {
  const session = await requireAuthenticatedUser();
  const userId = session.user.id;

  const books = await prisma.book.findMany({
    where: {
      deletedAt: null,
      OR: [
        {
          authorId: userId,
        },
        {
          purchases: {
            some: {
              userId,
              status: PurchaseStatus.ACTIVE,
            },
          },
        },
      ],
    },

    select: {
      id: true,
      title: true,
      subtitle: true,
      coverImageUrl: true,
      updatedAt: true,

      author: {
        select: {
          name: true,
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
          title: true,
          slug: true,
          position: true,
        },
      },

      readingProgress: {
        where: {
          userId,
        },
        take: 1,
        select: {
          progressPercent: true,
          updatedAt: true,

          lastChapter: {
            select: {
              id: true,
              title: true,
              slug: true,
              position: true,
            },
          },
        },
      },
    },

    orderBy: {
      updatedAt: "desc",
    },
  });

  return books.map((book) => {
    const progress = book.readingProgress[0] ?? null;
    const firstChapter = book.chapters[0] ?? null;

    return {
      id: book.id,
      title: book.title,
      subtitle: book.subtitle,
      coverImageUrl: book.coverImageUrl,
      authorName: book.author.name ?? "Unknown Author",

      chapterCount: book.chapters.length,

      progressPercent: progress?.progressPercent ?? 0,
      lastReadChapter: progress?.lastChapter ?? null,
      lastReadAt: progress?.updatedAt ?? null,

      firstChapter: firstChapter
        ? {
            id: firstChapter.id,
            title: firstChapter.title,
            slug: firstChapter.slug,
            position: firstChapter.position,
          }
        : null,

      resumeChapterSlug:
        progress?.lastChapter?.slug ??
        firstChapter?.slug ??
        null,
    };
  });
}

export type LibraryItem = Awaited<
  ReturnType<typeof getUserLibrary>
>[number];

export async function getChapterForReading(
  bookId: string,
  chapterSlug: string,
) {
  const parsedBookId = z
    .string()
    .trim()
    .min(1)
    .parse(bookId);

  const parsedChapterSlug = z
    .string()
    .trim()
    .min(1)
    .parse(chapterSlug);

  const session = await auth();
  const userId = session?.user?.id ?? null;

  const book = await prisma.book.findFirst({
    where: {
      id: parsedBookId,
      deletedAt: null,
      OR: [
        {
          status: PublishingStatus.PUBLISHED,
        },
        ...(userId
          ? [
              {
                authorId: userId,
              },
              {
                project: {
                  ownerId: userId,
                },
              },
            ]
          : []),
      ],
    },
    select: {
      id: true,
      title: true,
      slug: true,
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

      chapters: {
        where: {
          status: ChapterStatus.COMPLETE,
        },
        orderBy: {
          position: "asc",
        },
        select: {
          id: true,
          title: true,
          slug: true,
          summary: true,
          contentHtml: true,
          plainText: true,
          wordCount: true,
          position: true,
          isPreview: true,
        },
      },
    },
  });

  if (!book) {
    throw new Error("Book not found.");
  }

  const chapterIndex = book.chapters.findIndex(
    (chapter) =>
      chapter.slug === parsedChapterSlug,
  );

  if (chapterIndex === -1) {
    throw new Error("Chapter not found.");
  }

  const chapter = book.chapters[chapterIndex];

  const isAuthor = Boolean(
    userId &&
      (book.authorId === userId ||
        book.project?.ownerId === userId),
  );

  const hasPurchased = userId
    ? await hasUserPurchasedBook(
        userId,
        book.id,
      )
    : false;

  const hasFullAccess =
    isAuthor || hasPurchased;

  if (!chapter.isPreview && !hasFullAccess) {
    if (!userId) {
      redirect(
        `/login?callbackUrl=${encodeURIComponent(
          `/read/${book.id}/${chapter.slug}`,
        )}`,
      );
    }

    redirect(`/books/${book.slug}/checkout`);
  }

  const readableChapters = hasFullAccess
    ? book.chapters
    : book.chapters.filter(
        (candidate) => candidate.isPreview,
      );

  const readableChapterIndex =
    readableChapters.findIndex(
      (candidate) =>
        candidate.id === chapter.id,
    );

  if (readableChapterIndex === -1) {
    throw new Error(
      "You do not have access to this chapter.",
    );
  }

  const previousChapter =
    readableChapterIndex > 0
      ? readableChapters[
          readableChapterIndex - 1
        ]
      : null;

  const nextChapter =
    readableChapterIndex <
    readableChapters.length - 1
      ? readableChapters[
          readableChapterIndex + 1
        ]
      : null;

  const currentChapterNumber =
    chapterIndex + 1;

  const totalChapters =
    book.chapters.length;

  const calculatedPercent =
    totalChapters > 0
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round(
              (currentChapterNumber /
                totalChapters) *
                100,
            ),
          ),
        )
      : 0;

  return {
    book: {
      id: book.id,
      title: book.title,
      slug: book.slug,
      authorName:
        book.author.name ?? "Unknown Author",
    },
    chapter,
    previousChapter,
    nextChapter,
    totalChapters,
    currentChapterNumber,
    calculatedPercent,
    canReadFullBook: hasFullAccess,
    hasPurchased,
    isAuthor,
  };
}

export async function updateReadingProgress(
  bookId: string,
  chapterId: string,
  progressPercent: number,
): Promise<void> {
  const session = await requireAuthenticatedUser();
  const userId = session.user.id;

  const parsedBookId = idSchema.parse(bookId);
  const parsedChapterId = idSchema.parse(chapterId);

  const parsedProgress = z
    .number()
    .finite()
    .parse(progressPercent);

  const clampedPercent = Math.round(
    Math.min(100, Math.max(0, parsedProgress)),
  );

  /*
   * Verify the chapter belongs to the supplied book and that
   * the current user is permitted to read it.
   */
  const chapter = await prisma.chapter.findFirst({
    where: {
      id: parsedChapterId,
      bookId: parsedBookId,
      status: "COMPLETE",
      book: {
        deletedAt: null,
      },
    },

    select: {
      id: true,
      slug: true,
      isPreview: true,

      book: {
        select: {
          id: true,
          authorId: true,

          purchases: {
            where: {
              userId,
              status: PurchaseStatus.ACTIVE,
            },
            select: {
              id: true,
            },
          },
        },
      },
    },
  });

  if (!chapter) {
    throw new Error("The selected chapter could not be found.");
  }

  const isAuthor = chapter.book.authorId === userId;
  const hasPurchased = chapter.book.purchases.length > 0;

  if (!isAuthor && !hasPurchased && !chapter.isPreview) {
    throw new Error(
      "You do not have access to update progress for this chapter.",
    );
  }

  await prisma.readingProgress.upsert({
    where: {
      userId_bookId: {
        userId,
        bookId: parsedBookId,
      },
    },

    create: {
      userId,
      bookId: parsedBookId,
      lastChapterId: parsedChapterId,
      progressPercent: clampedPercent,
    },

    update: {
      lastChapterId: parsedChapterId,
      progressPercent: clampedPercent,
    },
  });

  revalidatePath("/library");
  revalidatePath(`/read/${parsedBookId}`);
  revalidatePath(
    `/read/${parsedBookId}/${chapter.slug}`,
  );
}