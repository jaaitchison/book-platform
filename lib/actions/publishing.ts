"use server";

import {
  AuditAction,
  ChapterStatus,
  PublishingStatus,
  Prisma,
} from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";

const bookIdSchema = z.string().trim().min(1, "Book ID is required.");

const chapterIdSchema = z
  .string()
  .trim()
  .min(1, "Chapter ID is required.");

const slugSchema = z
  .string()
  .trim()
  .min(1, "A valid slug is required.");

const publishableChapterStatuses = [
  ChapterStatus.DRAFTING,
  ChapterStatus.REVISION,
  ChapterStatus.COMPLETE,
] as const;

const MINIMUM_DESCRIPTION_LENGTH = 20;

export type PublishingValidationKey =
  | "title"
  | "description"
  | "chapter";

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
  previewChapterCount: number;
  totalWordCount: number;
  items: PublishingValidationItem[];
};

export type PublishingActionResult = {
  success: boolean;
  status: PublishingStatus;
  message: string;
  validation: PublishingValidationResult;
};

const ownedBookSelect = {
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
} satisfies Prisma.BookSelect;

type OwnedBook = Prisma.BookGetPayload<{
  select: typeof ownedBookSelect;
}>;

async function requireWriter(): Promise<{
  id: string;
  email: string | null;
  name: string | null;
}> {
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
): Promise<OwnedBook> {
  const parsedBookId = bookIdSchema.parse(bookId);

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
    select: ownedBookSelect,
  });

  if (!book) {
    throw new Error(
      "Book not found or you do not have permission to manage it.",
    );
  }

  return book;
}

function chapterHasContent(chapter: {
  wordCount: number;
  contentHtml: string;
  plainText: string;
}): boolean {
  return (
    chapter.wordCount > 0 ||
    chapter.contentHtml.trim().length > 0 ||
    chapter.plainText.trim().length > 0
  );
}

function isPublishableChapter(chapter: {
  status: ChapterStatus;
  wordCount: number;
  contentHtml: string;
  plainText: string;
}): boolean {
  return (
    publishableChapterStatuses.includes(
      chapter.status as (typeof publishableChapterStatuses)[number],
    ) && chapterHasContent(chapter)
  );
}

function validateBookForPublishing(
  book: Pick<OwnedBook, "title" | "description" | "chapters">,
): PublishingValidationResult {
  const title = book.title.trim();
  const description = book.description.trim();

  const publishableChapters = book.chapters.filter(
    isPublishableChapter,
  );

  const previewChapters = publishableChapters.filter(
    (chapter) => chapter.isPreview,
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
          : "Add a book title before publishing.",
    },
    {
      key: "description",
      label: "Public summary",
      passed:
        description.length >= MINIMUM_DESCRIPTION_LENGTH,
      message:
        description.length >= MINIMUM_DESCRIPTION_LENGTH
          ? `${description.length.toLocaleString(
              "en-GB",
            )} summary characters provided.`
          : `Add a public summary of at least ${MINIMUM_DESCRIPTION_LENGTH} characters.`,
    },
    {
      key: "chapter",
      label: "Publishable chapter",
      passed: publishableChapters.length > 0,
      message:
        publishableChapters.length > 0
          ? `${publishableChapters.length.toLocaleString(
              "en-GB",
            )} publishable ${
              publishableChapters.length === 1
                ? "chapter"
                : "chapters"
            } found.`
          : "Add at least one chapter containing written content.",
    },
  ];

  return {
    valid: items.every((item) => item.passed),
    chapterCount: book.chapters.length,
    publishableChapterCount: publishableChapters.length,
    previewChapterCount: previewChapters.length,
    totalWordCount,
    items,
  };
}

function revalidatePublishingPaths(
  book: Pick<OwnedBook, "id" | "projectId" | "slug">,
): void {
  revalidatePath("/books");
  revalidatePath(`/books/${book.slug}`);
  revalidatePath("/library");

  if (book.projectId) {
    revalidatePath(
      `/writer/projects/${book.projectId}`,
    );

    revalidatePath(
      `/writer/projects/${book.projectId}/books/${book.id}`,
    );
  }
}

export async function getPublishingState(
  bookId: string,
): Promise<{
  bookId: string;
  projectId: string | null;
  title: string;
  slug: string;
  status: PublishingStatus;
  publishedAt: Date | null;
  validation: PublishingValidationResult;
  previewChapterCount: number;
}> {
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
    previewChapterCount:
      validation.previewChapterCount,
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
        "The book does not meet all publishing requirements.",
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
          publishableChapterCount:
            validation.publishableChapterCount,
          previewChapterCount:
            validation.previewChapterCount,
          totalWordCount: validation.totalWordCount,
          publishedAt: publishedAt.toISOString(),
        },
      },
    }),
  ]);

  revalidatePublishingPaths(book);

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
      message: "The book is already private.",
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

  revalidatePublishingPaths(book);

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

  const parsedBookId = bookIdSchema.parse(bookId);
  const parsedChapterId =
    chapterIdSchema.parse(chapterId);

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
      "Only chapters containing written content can be made public previews.",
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
          chapterSlug: chapter.slug,
          isPreview,
        },
      },
    }),
  ]);

  revalidatePublishingPaths(book);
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
  const parsedSlug = slugSchema.parse(slug);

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
            in: [...publishableChapterStatuses],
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
          contentHtml: true,
          plainText: true,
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

  const chapters = book.chapters
    .filter(chapterHasContent)
    .map(
      ({
        contentHtml: _contentHtml,
        plainText: _plainText,
        ...chapter
      }) => chapter,
    );

  const firstPreview =
    chapters.find((chapter) => chapter.isPreview) ??
    null;

  const totalWordCount = chapters.reduce(
    (total, chapter) => total + chapter.wordCount,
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
    chapters,
    formats: book.formats,
    previewChapterSlug:
      firstPreview?.slug ?? null,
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
  const parsedBookSlug = slugSchema.parse(bookSlug);
  const parsedChapterSlug =
    slugSchema.parse(chapterSlug);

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
            in: [...publishableChapterStatuses],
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

  const previewChapters =
    book.chapters.filter(chapterHasContent);

  const chapterIndex = previewChapters.findIndex(
    (chapter) =>
      chapter.slug === parsedChapterSlug,
  );

  if (chapterIndex < 0) {
    return null;
  }

  const chapter = previewChapters[chapterIndex];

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
    previousChapter:
      chapterIndex > 0"use server";

import {
  AuditAction,
  ChapterStatus,
  PublishingStatus,
  Prisma,
} from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { auth } from "@/auth";
import { prisma } from "@/lib/db/prisma";

const bookIdSchema = z
  .string()
  .trim()
  .min(1, "Book ID is required.");

const chapterIdSchema = z
  .string()
  .trim()
  .min(1, "Chapter ID is required.");

const slugSchema = z
  .string()
  .trim()
  .min(1, "Book slug is required.");

const MINIMUM_SUMMARY_LENGTH = 20;

const PUBLIC_CHAPTER_STATUSES = [
  ChapterStatus.DRAFTING,
  ChapterStatus.REVISION,
  ChapterStatus.COMPLETE,
] as const;

export type PublishingValidationKey =
  | "title"
  | "summary"
  | "chapter";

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
  previewChapterCount: number;
  totalWordCount: number;
  items: PublishingValidationItem[];
};

export type PublishingActionResult = {
  success: boolean;
  status: PublishingStatus;
  message: string;
  validation: PublishingValidationResult;
};

const ownedBookSelect = {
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
} satisfies Prisma.BookSelect;

type OwnedBook = Prisma.BookGetPayload<{
  select: typeof ownedBookSelect;
}>;

async function requireWriter(): Promise<{
  id: string;
  email: string | null;
  name: string | null;
}> {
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
): Promise<OwnedBook> {
  const parsedBookId = bookIdSchema.parse(bookId);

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
    select: ownedBookSelect,
  });

  if (!book) {
    throw new Error(
      "Book not found or you do not have permission to manage it.",
    );
  }

  return book;
}

function chapterHasContent(chapter: {
  wordCount: number;
  contentHtml: string;
  plainText: string;
}): boolean {
  return (
    chapter.wordCount > 0 ||
    chapter.contentHtml.trim().length > 0 ||
    chapter.plainText.trim().length > 0
  );
}

function isPublicChapterStatus(
  status: ChapterStatus,
): boolean {
  return PUBLIC_CHAPTER_STATUSES.some(
    (allowedStatus) => allowedStatus === status,
  );
}

function isPublishableChapter(chapter: {
  status: ChapterStatus;
  wordCount: number;
  contentHtml: string;
  plainText: string;
}): boolean {
  return (
    isPublicChapterStatus(chapter.status) &&
    chapterHasContent(chapter)
  );
}

function validateBookForPublishing(
  book: Pick<
    OwnedBook,
    "title" | "description" | "chapters"
  >,
): PublishingValidationResult {
  const title = book.title.trim();
  const summary = book.description.trim();

  const publishableChapters = book.chapters.filter(
    isPublishableChapter,
  );

  const previewChapters = publishableChapters.filter(
    (chapter) => chapter.isPreview,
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
      key: "summary",
      label: "Public summary",
      passed:
        summary.length >= MINIMUM_SUMMARY_LENGTH,
      message:
        summary.length >= MINIMUM_SUMMARY_LENGTH
          ? `${summary.length.toLocaleString(
              "en-GB",
            )} summary characters provided.`
          : `Add a summary of at least ${MINIMUM_SUMMARY_LENGTH} characters.`,
    },
    {
      key: "chapter",
      label: "Publishable chapter",
      passed: publishableChapters.length > 0,
      message:
        publishableChapters.length > 0
          ? `${publishableChapters.length.toLocaleString(
              "en-GB",
            )} publishable ${
              publishableChapters.length === 1
                ? "chapter"
                : "chapters"
            } found.`
          : "Add at least one chapter containing written content.",
    },
  ];

  return {
    valid: items.every((item) => item.passed),
    chapterCount: book.chapters.length,
    publishableChapterCount:
      publishableChapters.length,
    previewChapterCount: previewChapters.length,
    totalWordCount,
    items,
  };
}

function revalidatePublishingPaths(
  book: Pick<
    OwnedBook,
    "id" | "projectId" | "slug"
  >,
): void {
  revalidatePath("/books");
  revalidatePath(`/books/${book.slug}`);
  revalidatePath("/library");

  if (book.projectId) {
    revalidatePath(
      `/writer/projects/${book.projectId}`,
    );

    revalidatePath(
      `/writer/projects/${book.projectId}/books/${book.id}`,
    );
  }
}

async function publishOwnedBook(
  book: OwnedBook,
  actorId: string,
): Promise<PublishingActionResult> {
  const validation =
    validateBookForPublishing(book);

  if (!validation.valid) {
    return {
      success: false,
      status: book.status,
      message:
        "The book does not meet all publishing requirements.",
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
        actorId,
        action: AuditAction.PUBLISH,
        entityType: "Book",
        entityId: book.id,
        summary: `Published book: ${book.title}`,
        metadata: {
          slug: book.slug,
          previousStatus: book.status,
          newStatus: PublishingStatus.PUBLISHED,
          publishableChapterCount:
            validation.publishableChapterCount,
          previewChapterCount:
            validation.previewChapterCount,
          totalWordCount:
            validation.totalWordCount,
          publishedAt:
            publishedAt.toISOString(),
        },
      },
    }),
  ]);

  revalidatePublishingPaths(book);

  return {
    success: true,
    status: PublishingStatus.PUBLISHED,
    message: "The book is now publicly visible.",
    validation,
  };
}

async function unpublishOwnedBook(
  book: OwnedBook,
  actorId: string,
): Promise<PublishingActionResult> {
  const validation =
    validateBookForPublishing(book);

  if (book.status !== PublishingStatus.PUBLISHED) {
    return {
      success: true,
      status: PublishingStatus.DRAFT,
      message: "The book is already private.",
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
        actorId,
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

  revalidatePublishingPaths(book);

  return {
    success: true,
    status: PublishingStatus.DRAFT,
    message:
      "The book has been removed from public view.",
    validation,
  };
}

export async function getPublishingState(
  bookId: string,
): Promise<{
  bookId: string;
  projectId: string | null;
  title: string;
  slug: string;
  status: PublishingStatus;
  publishedAt: Date | null;
  validation: PublishingValidationResult;
  previewChapterCount: number;
}> {
  const user = await requireWriter();
  const book = await getOwnedBook(bookId, user.id);
  const validation =
    validateBookForPublishing(book);

  return {
    bookId: book.id,
    projectId: book.projectId,
    title: book.title,
    slug: book.slug,
    status: book.status,
    publishedAt: book.publishedAt,
    validation,
    previewChapterCount:
      validation.previewChapterCount,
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

  return publishOwnedBook(book, user.id);
}

export async function unpublishBook(
  bookId: string,
): Promise<PublishingActionResult> {
  const user = await requireWriter();
  const book = await getOwnedBook(bookId, user.id);

  return unpublishOwnedBook(book, user.id);
}

export async function toggleBookPublishingStatus(
  bookId: string,
): Promise<PublishingActionResult> {
  const user = await requireWriter();
  const book = await getOwnedBook(bookId, user.id);

  if (book.status === PublishingStatus.PUBLISHED) {
    return unpublishOwnedBook(book, user.id);
  }

  return publishOwnedBook(book, user.id);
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

  const parsedBookId = bookIdSchema.parse(bookId);
  const parsedChapterId =
    chapterIdSchema.parse(chapterId);

  const book = await getOwnedBook(
    parsedBookId,
    user.id,
  );

  const chapter = book.chapters.find(
    (candidate) =>
      candidate.id === parsedChapterId,
  );

  if (!chapter) {
    throw new Error(
      "The selected chapter could not be found.",
    );
  }

  if (isPreview && !isPublishableChapter(chapter)) {
    throw new Error(
      "Only chapters containing written content can be made public previews.",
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
          chapterSlug: chapter.slug,
          isPreview,
        },
      },
    }),
  ]);

  revalidatePublishingPaths(book);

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
  const parsedSlug = slugSchema.parse(slug);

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
            in: [...PUBLIC_CHAPTER_STATUSES],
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
          contentHtml: true,
          plainText: true,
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

  const chapters = book.chapters
    .filter(chapterHasContent)
    .map(
      ({
        contentHtml: _contentHtml,
        plainText: _plainText,
        ...chapter
      }) => chapter,
    );

  const firstPreview =
    chapters.find(
      (chapter) => chapter.isPreview,
    ) ?? null;

  const totalWordCount = chapters.reduce(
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
    chapters,
    formats: book.formats,
    previewChapterSlug:
      firstPreview?.slug ?? null,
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
    slugSchema.parse(bookSlug);

  const parsedChapterSlug =
    slugSchema.parse(chapterSlug);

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
            in: [...PUBLIC_CHAPTER_STATUSES],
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

  const previewChapters =
    book.chapters.filter(chapterHasContent);

  const chapterIndex = previewChapters.findIndex(
    (chapter) =>
      chapter.slug === parsedChapterSlug,
  );

  if (chapterIndex < 0) {
    return null;
  }

  const chapter = previewChapters[chapterIndex];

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
    previousChapter:
      chapterIndex > 0
        ? previewChapters[chapterIndex - 1]
        : null,
    nextChapter:
      chapterIndex <
      previewChapters.length - 1
        ? previewChapters[chapterIndex + 1]
        : null,
    previewChapterCount:
      previewChapters.length,
    currentPreviewNumber: chapterIndex + 1,
  };
}
        ? previewChapters[chapterIndex - 1]
        : null,
    nextChapter:
      chapterIndex < previewChapters.length - 1
        ? previewChapters[chapterIndex + 1]
        : null,
    previewChapterCount: previewChapters.length,
    currentPreviewNumber: chapterIndex + 1,
  };
}