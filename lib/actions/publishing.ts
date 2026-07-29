"use server";

import {
  AuditAction,
  ChapterStatus,
  PublishingStatus,
} from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";

const identifierSchema = z.string().trim().min(1);

const MINIMUM_DESCRIPTION_LENGTH = 20;
const MINIMUM_CHAPTER_WORD_COUNT = 1;

export type PublishingValidationKey =
  | "title"
  | "description"
  | "chapters";

export type PublishingValidationItem = {
  key: PublishingValidationKey;
  label: string;
  passed: boolean;
  message: string;
};

export type PublishingValidationResult = {
  valid: boolean;
  chapterCount: number;
  publishableChapterCount: number;
  totalWordCount: number;
  items: PublishingValidationItem[];
};

type PublishingActionResult = {
  success: boolean;
  status: PublishingStatus;
  message: string;
  validation: PublishingValidationResult;
};

async function requireWriter() {
  const session = await auth();

  if (!session?.user?.id) {
    redirect("/login");
  }

  return {
    id: session.user.id,
    email: session.user.email ?? null,
    name: session.user.name ?? null,
  };
}

async function getOwnedBook(
  bookId: string,
  userId: string,
) {
  const parsedBookId = identifierSchema.parse(bookId);

  const book = await prisma.book.findFirst({
    where: {
      id: parsedBookId,
      deletedAt: null,
      OR: [
        {
          authorId: userId,
        },
        {
          project: {
            ownerId: userId,
          },
        },
      ],
    },
    select: {
      id: true,
      projectId: true,
      authorId: true,
      title: true,
      slug: true,
      subtitle: true,
      description: true,
      coverImageUrl: true,
      status: true,
      publishedAt: true,
      project: {
        select: {
          id: true,
          ownerId: true,
        },
      },
      chapters: {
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
    throw new Error(
      "Book not found or you do not have permission to manage it.",
    );
  }

  return book;
}

function isPublishableChapter(chapter: {
  status: ChapterStatus;
  wordCount: number;
  contentHtml: string;
  plainText: string;
}): boolean {
  const hasContent =
    chapter.wordCount >= MINIMUM_CHAPTER_WORD_COUNT ||
    chapter.contentHtml.trim().length > 0 ||
    chapter.plainText.trim().length > 0;

  const hasPublishableStatus = [
    ChapterStatus.DRAFTING,
    ChapterStatus.REVISION,
    ChapterStatus.COMPLETE,
  ].includes(chapter.status);

  return hasContent && hasPublishableStatus;
}

function validateBookForPublishing(book: {
  title: string;
  description: string;
  chapters: Array<{
    status: ChapterStatus;
    wordCount: number;
    contentHtml: string;
    plainText: string;
  }>;
}): PublishingValidationResult {
  const title = book.title.trim();
  const description = book.description.trim();

  const publishableChapters = book.chapters.filter(
    isPublishableChapter,
  );

  const totalWordCount = publishableChapters.reduce(
    (total, chapter) => total + chapter.wordCount,
    0,
  );

  const items: PublishingValidationItem[] = [
    {
      key: "title",
      label: "Book title",
      passed: title.length > 0,
      message:
        title.length > 0
          ? "The book has a public title."
          : "Add a title before publishing.",
    },
    {
      key: "description",
      label: "Book summary",
      passed:
        description.length >=
        MINIMUM_DESCRIPTION_LENGTH,
      message:
        description.length >=
        MINIMUM_DESCRIPTION_LENGTH
          ? `${description.length.toLocaleString(
              "en-GB",
            )} summary characters provided.`
          : `Add a public summary of at least ${MINIMUM_DESCRIPTION_LENGTH} characters.`,
    },
    {
      key: "chapters",
      label: "Publishable chapters",
      passed: publishableChapters.length >= 1,
      message:
        publishableChapters.length >= 1
          ? `${publishableChapters.length.toLocaleString(
              "en-GB",
            )} publishable ${
              publishableChapters.length === 1
                ? "chapter"
                : "chapters"
            }.`
          : "Add at least one chapter with written content.",
    },
  ];

  return {
    valid: items.every((item) => item.passed),
    chapterCount: book.chapters.length,
    publishableChapterCount:
      publishableChapters.length,
    totalWordCount,
    items,
  };
}

function revalidatePublishingPaths(
  projectId: string | null,
  bookId: string,
  slug: string,
) {
  revalidatePath("/books");
  revalidatePath(`/books/${slug}`);
  revalidatePath("/library");

  if (projectId) {
    revalidatePath(
      `/writer/projects/${projectId}/books`,
    );

    revalidatePath(
      `/writer/projects/${projectId}/books/${bookId}`,
    );
  }
}

export async function getPublishingState(
  bookId: string,
) {
  const user = await requireWriter();

  const book = await getOwnedBook(bookId, user.id);
  const validation = validateBookForPublishing(book);

  return {
    bookId: book.id,
    projectId: book.projectId,
    title: book.title,
    slug: book.slug,
    status: book.status,
    publishedAt: book.publishedAt,
    validation,
    previewChapterCount: book.chapters.filter(
      (chapter) =>
        chapter.isPreview &&
        isPublishableChapter(chapter),
    ).length,
  };
}

export async function validatePublishingPrerequisites(
  bookId: string,
): Promise<PublishingValidationResult> {
  const user = await requireWriter();
  const book = await getOwnedBook(bookId, user.id);

  return validateBookForPublishing(book);
}

export async function publishBook(
  bookId: string,
): Promise<PublishingActionResult> {
  const user = await requireWriter();
  const book = await getOwnedBook(bookId, user.id);

  const validation = validateBookForPublishing(book);

  if (!validation.valid) {
    return {
      success: false,
      status: book.status,
      message:
        "The book does not yet meet all publishing requirements.",
      validation,
    };
  }

  if (book.status === PublishingStatus.PUBLISHED) {
    return {
      success: true,
      status: PublishingStatus.PUBLISHED,
      message: "The book is already published.",
      validation,
    };
  }

  const publishedAt = new Date();

  await prisma.$transaction([
    prisma.book.update({
      where: {
        id: book.id,
      },
      data: {
        status: PublishingStatus.PUBLISHED,
        publishedAt,
      },
    }),

    prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: AuditAction.PUBLISH,
        entityType: "Book",
        entityId: book.id,
        summary: `Published book: ${book.title}`,
        metadata: {
          slug: book.slug,
          previousStatus: book.status,
          newStatus: PublishingStatus.PUBLISHED,
          chapterCount:
            validation.publishableChapterCount,
          totalWordCount:
            validation.totalWordCount,
          publishedAt:
            publishedAt.toISOString(),
        },
      },
    }),
  ]);

  revalidatePublishingPaths(
    book.projectId,
    book.id,
    book.slug,
  );

  return {
    success: true,
    status: PublishingStatus.PUBLISHED,
    message: "The book is now publicly visible.",
    validation,
  };
}

export async function unpublishBook(
  bookId: string,
): Promise<PublishingActionResult> {
  const user = await requireWriter();
  const book = await getOwnedBook(bookId, user.id);

  const validation = validateBookForPublishing(book);

  if (book.status !== PublishingStatus.PUBLISHED) {
    return {
      success: true,
      status: PublishingStatus.DRAFT,
      message: "The book is already in draft.",
      validation,
    };
  }

  await prisma.$transaction([
    prisma.book.update({
      where: {
        id: book.id,
      },
      data: {
        status: PublishingStatus.DRAFT,
        publishedAt: null,
      },
    }),

    prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: AuditAction.UNPUBLISH,
        entityType: "Book",
        entityId: book.id,
        summary: `Returned book to draft: ${book.title}`,
        metadata: {
          slug: book.slug,
          previousStatus:
            PublishingStatus.PUBLISHED,
          newStatus: PublishingStatus.DRAFT,
        },
      },
    }),
  ]);

  revalidatePublishingPaths(
    book.projectId,
    book.id,
    book.slug,
  );

  return {
    success: true,
    status: PublishingStatus.DRAFT,
    message:
      "The book has been removed from public view.",
    validation,
  };
}

export async function toggleBookPublishingStatus(
  bookId: string,
): Promise<PublishingActionResult> {
  const user = await requireWriter();
  const book = await getOwnedBook(bookId, user.id);

  if (book.status === PublishingStatus.PUBLISHED) {
    return unpublishBook(book.id);
  }

  return publishBook(book.id);
}

export async function setChapterPreviewVisibility(
  bookId: string,
  chapterId: string,
  isPreview: boolean,
): Promise<{
  success: true;
  isPreview: boolean;
}> {
  const user = await requireWriter();

  const parsedBookId = identifierSchema.parse(bookId);
  const parsedChapterId =
    identifierSchema.parse(chapterId);

  const book = await getOwnedBook(
    parsedBookId,
    user.id,
  );

  const chapter = book.chapters.find(
    (candidate) => candidate.id === parsedChapterId,
  );

  if (!chapter) {
    throw new Error(
      "The selected chapter could not be found.",
    );
  }

  if (isPreview && !isPublishableChapter(chapter)) {
    throw new Error(
      "Only chapters containing written content can be used as public previews.",
    );
  }

  await prisma.$transaction([
    prisma.chapter.update({
      where: {
        id: chapter.id,
      },
      data: {
        isPreview,
      },
    }),

    prisma.auditLog.create({
      data: {
        actorId: user.id,
        action: AuditAction.UPDATE,
        entityType: "Chapter",
        entityId: chapter.id,
        summary: isPreview
          ? `Enabled public preview: ${chapter.title}`
          : `Disabled public preview: ${chapter.title}`,
        metadata: {
          bookId: book.id,
          slug: chapter.slug,
          isPreview,
        },
      },
    }),
  ]);

  revalidatePublishingPaths(
    book.projectId,
    book.id,
    book.slug,
  );

  revalidatePath(
    `/books/${book.slug}/read/${chapter.slug}`,
  );

  return {
    success: true,
    isPreview,
  };
}

export async function getPublicBookBySlug(
  slug: string,
) {
  const parsedSlug = identifierSchema.parse(slug);

  const book = await prisma.book.findFirst({
    where: {
      slug: parsedSlug,
      status: PublishingStatus.PUBLISHED,
      deletedAt: null,
    },
    select: {
      id: true,
      title: true,
      slug: true,
      subtitle: true,
      description: true,
      coverImageUrl: true,
      publishedAt: true,
      averageRating: true,
      reviewCount: true,

      author: {
        select: {
          name: true,
        },
      },

      genre: {
        select: {
          name: true,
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
          wordCount: true,
          position: true,
          status: true,
          isPreview: true,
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
    },
  });

  if (!book) {
    return null;
  }

  const visibleChapters = book.chapters.filter(
    (chapter) => chapter.wordCount > 0,
  );

  const previewChapter =
    visibleChapters.find(
      (chapter) => chapter.isPreview,
    ) ?? null;

  const totalWordCount = visibleChapters.reduce(
    (total, chapter) =>
      total + chapter.wordCount,
    0,
  );

  return {
    id: book.id,
    title: book.title,
    slug: book.slug,
    subtitle: book.subtitle,
    description: book.description,
    coverImageUrl: book.coverImageUrl,
    publishedAt: book.publishedAt,
    averageRating: Number(book.averageRating),
    reviewCount: book.reviewCount,
    authorName:
      book.author.name ?? "Unknown Author",
    genreName: book.genre?.name ?? null,
    chapters: visibleChapters,
    formats: book.formats,
    previewChapterSlug:
      previewChapter?.slug ?? null,
    totalWordCount,
    estimatedReadingMinutes: Math.max(
      1,
      Math.ceil(totalWordCount / 225),
    ),
  };
}

export async function getPublicPreviewChapter(
  bookSlug: string,
  chapterSlug: string,
) {
  const parsedBookSlug =
    identifierSchema.parse(bookSlug);

  const parsedChapterSlug =
    identifierSchema.parse(chapterSlug);

  const book = await prisma.book.findFirst({
    where: {
      slug: parsedBookSlug,
      status: PublishingStatus.PUBLISHED,
      deletedAt: null,
    },
    select: {
      id: true,
      title: true,
      slug: true,
      subtitle: true,

      author: {
        select: {
          name: true,
        },
      },

      chapters: {
        where: {
          isPreview: true,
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
      chapter.slug === parsedChapterSlug,
  );

  if (chapterIndex === -1) {
    return null;
  }

  const chapter = book.chapters[chapterIndex];

  const previousChapter =
    chapterIndex > 0
      ? book.chapters[chapterIndex - 1]
      : null;

  const nextChapter =
    chapterIndex < book.chapters.length - 1
      ? book.chapters[chapterIndex + 1]
      : null;

  return {
    book: {
      id: book.id,
      title: book.title,
      slug: book.slug,
      subtitle: book.subtitle,
      authorName:
        book.author.name ?? "Unknown Author",
    },
    chapter,
    previousChapter,
    nextChapter,
    previewChapterCount: book.chapters.length,
    currentPreviewNumber: chapterIndex + 1,
  };
}