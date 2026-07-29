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
  const session = await auth();

  const book = await prisma.book.findFirst({
    where: {
      id: bookId,
      deletedAt: null,
    },
    select: {
      id: true,
      slug: true,
      title: true,
      subtitle: true,
      coverImageUrl: true,
      status: true,
      authorId: true,

      project: {
        select: {
          ownerId: true,
        },
      },

      chapters: {
        where: {
          status: {
            in: [
              ChapterStatus.DRAFTING,
              ChapterStatus.REVISION,
              ChapterStatus.COMPLETE,
            ],
          },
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
          status: true,
          isPreview: true,
        },
      },
    },
  });

  if (!book) {
    return null;
  }

  const chapterIndex = book.chapters.findIndex(
    (chapter) =>
      chapter.slug === chapterSlug,
  );

  if (chapterIndex < 0) {
    return null;
  }

  const chapter = book.chapters[chapterIndex];

  const userId = session?.user?.id ?? null;

  const isAuthor =
    userId !== null && book.authorId === userId;

  const isProjectOwner =
    userId !== null &&
    book.project?.ownerId === userId;

  const isOwner = isAuthor || isProjectOwner;

  /*
   * Authors and project owners may read their own draft
   * books. Everybody else may only access books whose
   * publication state is PUBLISHED.
   */
  if (
    book.status !== PublishingStatus.PUBLISHED &&
    !isOwner
  ) {
    return null;
  }

  let hasPurchaseEntitlement = false;

  if (userId && !isOwner) {
    const entitlement = await getBookEntitlement(
      userId,
      book.id,
    );

    hasPurchaseEntitlement =
      entitlement.reason === "PURCHASE";
  }

  const canReadFullBook =
    isOwner || hasPurchaseEntitlement;

  /*
   * Preview chapters may be read through the public
   * preview route without authentication. The standard
   * reader also permits previews, but redirects guests
   * to the dedicated public URL to avoid creating
   * reading progress for anonymous visitors.
   */
  if (!chapter.isPreview && !canReadFullBook) {
    if (!userId) {
      const callbackUrl = `/read/${book.id}/${chapter.slug}`;

      redirect(
        `/login?callbackUrl=${encodeURIComponent(
          callbackUrl,
        )}`,
      );
    }

    redirect(
      `/books/${book.slug}/checkout`,
    );
  }

  if (chapter.isPreview && !userId) {
    redirect(
      `/books/${book.slug}/read/${chapter.slug}`,
    );
  }

  const previousChapter =
    chapterIndex > 0
      ? book.chapters[chapterIndex - 1]
      : null;

  const nextChapter =
    chapterIndex < book.chapters.length - 1
      ? book.chapters[chapterIndex + 1]
      : null;

  let progress:
    | {
        chapterId: string | null;
        percentComplete: number;
      }
    | null = null;

  if (userId) {
    progress =
      await prisma.readingProgress.findUnique({
        where: {
          userId_bookId: {
            userId,
            bookId: book.id,
          },
        },
        select: {
          chapterId: true,
          percentComplete: true,
        },
      });
  }

  const calculatedPercent =
    book.chapters.length > 0
      ? Math.min(
          100,
          Math.max(
            0,
            Math.round(
              ((chapterIndex + 1) /
                book.chapters.length) *
                100,
            ),
          ),
        )
      : 0;

  return {
    book: {
      id: book.id,
      slug: book.slug,
      title: book.title,
      subtitle: book.subtitle,
      coverImageUrl: book.coverImageUrl,
      status: book.status,
    },

    chapter,

    previousChapter: previousChapter
      ? {
          id: previousChapter.id,
          title: previousChapter.title,
          slug: previousChapter.slug,
          position: previousChapter.position,
          isPreview: previousChapter.isPreview,
          isLocked:
            !previousChapter.isPreview &&
            !canReadFullBook,
        }
      : null,

    nextChapter: nextChapter
      ? {
          id: nextChapter.id,
          title: nextChapter.title,
          slug: nextChapter.slug,
          position: nextChapter.position,
          isPreview: nextChapter.isPreview,
          isLocked:
            !nextChapter.isPreview &&
            !canReadFullBook,
        }
      : null,

    chapterCount: book.chapters.length,
    currentChapterNumber: chapterIndex + 1,

    calculatedPercent,
    savedPercent:
      progress?.percentComplete ?? 0,

    hasPurchased: hasPurchaseEntitlement,
    isAuthor,
    isProjectOwner,
    isOwner,
    canReadFullBook,
    isPreview: chapter.isPreview,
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

  const purchases = await prisma.purchase.findMany({
  where: {
    userId: session.user.id,
    status: PurchaseStatus.ACTIVE,
    book: {
      deletedAt: null,
    },
  },
  orderBy: {
    purchasedAt: "desc",
  },
  select: {
    id: true,
    purchasedAt: true,

    book: {
      select: {
        id: true,
        slug: true,
        title: true,
        subtitle: true,
        coverImageUrl: true,
        status: true,

        chapters: {
          where: {
            status: {
              in: [
                ChapterStatus.DRAFTING,
                ChapterStatus.REVISION,
                ChapterStatus.COMPLETE,
              ],
            },
          },
          orderBy: {
            position: "asc",
          },
          select: {
            id: true,
            slug: true,
            title: true,
            position: true,
          },
        },

        readingProgress: {
          where: {
            userId: session.user.id,
          },
          take: 1,
          select: {
            chapterId: true,
            percentComplete: true,
            lastReadAt: true,
          },
        },
      },
    },
  },
});

const purchasedBooks = purchases.map(
  (purchase) => {
    const progress =
      purchase.book.readingProgress[0] ?? null;

    const savedChapter =
      purchase.book.chapters.find(
        (chapter) =>
          chapter.id === progress?.chapterId,
      ) ?? null;

    const firstChapter =
      purchase.book.chapters[0] ?? null;

    const resumeChapter =
      savedChapter ?? firstChapter;

    return {
      id: purchase.book.id,
      slug: purchase.book.slug,
      title: purchase.book.title,
      subtitle: purchase.book.subtitle,
      coverImageUrl:
        purchase.book.coverImageUrl,
      purchasedAt: purchase.purchasedAt,
      chapterCount:
        purchase.book.chapters.length,
      progressPercent:
        progress?.percentComplete ?? 0,
      lastReadAt:
        progress?.lastReadAt ?? null,
      resumeChapterSlug:
        resumeChapter?.slug ?? null,
    };
  },
);


}