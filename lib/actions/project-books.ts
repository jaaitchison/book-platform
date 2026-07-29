"use server";

import { PublishingStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireAdmin } from "@/lib/auth/require-admin";
import { prisma } from "@/lib/db/prisma";

const projectIdSchema = z.string().trim().min(1, "A project ID is required.");
const bookIdSchema = z.string().trim().min(1, "A book ID is required.");

const createProjectBookSchema = z.object({
  projectId: projectIdSchema,
  title: z.string().trim().min(1, "A title is required.").max(200),
  subtitle: z.string().trim().max(250).optional(),
  description: z.string().trim().min(1, "A description is required.").max(20_000),
  genreId: z.string().trim().optional(),
  coverImageUrl: z.string().trim().url().optional().or(z.literal("")),
});

const updateProjectBookSchema = z.object({
  projectId: projectIdSchema,
  bookId: bookIdSchema,
  title: z.string().trim().min(1, "A title is required.").max(200),
  subtitle: z.string().trim().max(250).optional(),
  description: z.string().trim().min(1, "A description is required.").max(20_000),
  genreId: z.string().trim().optional(),
  coverImageUrl: z.string().trim().url().optional().or(z.literal("")),
  status: z.nativeEnum(PublishingStatus),
});

export async function getProjectBooks(projectId: string) {
  const session = await requireAdmin();
  const parsedProjectId = projectIdSchema.parse(projectId);

  const project = await prisma.project.findFirst({
    where: {
      id: parsedProjectId,
      ownerId: session.user.id,
    },
    select: {
      id: true,
      title: true,
      subtitle: true,
      status: true,
      books: {
        where: {
          deletedAt: null,
        },
        orderBy: [
          {
            updatedAt: "desc",
          },
          {
            title: "asc",
          },
        ],
        include: {
          genre: {
            select: {
              id: true,
              name: true,
            },
          },
          formats: {
            where: {
              isActive: true,
            },
            orderBy: {
              type: "asc",
            },
            select: {
              id: true,
              type: true,
              pricePence: true,
              currency: true,
            },
          },
          _count: {
            select: {
              formats: true,
              purchases: true,
              reviews: true,
            },
          },
        },
      },
    },
  });

  return project;
}

export async function getProjectBook(projectId: string, bookId: string) {
  const session = await requireAdmin();
  const parsedProjectId = projectIdSchema.parse(projectId);
  const parsedBookId = bookIdSchema.parse(bookId);

  return prisma.book.findFirst({
    where: {
      id: parsedBookId,
      projectId: parsedProjectId,
      deletedAt: null,
      project: {
        ownerId: session.user.id,
      },
    },
    include: {
      project: {
        select: {
          id: true,
          title: true,
          subtitle: true,
        },
      },
      genre: {
        select: {
          id: true,
          name: true,
        },
      },
      formats: {
        orderBy: {
          type: "asc",
        },
      },
      _count: {
        select: {
          formats: true,
          purchases: true,
          reviews: true,
        },
      },
    },
  });
}

export async function createProjectBook(formData: FormData): Promise<void> {
  const session = await requireAdmin();

  const parsed = createProjectBookSchema.safeParse({
    projectId: formData.get("projectId"),
    title: formData.get("title"),
    subtitle: emptyStringToUndefined(formData.get("subtitle")),
    description: formData.get("description"),
    genreId: emptyStringToUndefined(formData.get("genreId")),
    coverImageUrl: formData.get("coverImageUrl"),
  });

  if (!parsed.success) {
    throw new Error("Check the book details and try again.");
  }

  const project = await prisma.project.findFirst({
    where: {
      id: parsed.data.projectId,
      ownerId: session.user.id,
    },
    select: {
      id: true,
      title: true,
    },
  });

  if (!project) {
    throw new Error("The selected project could not be found.");
  }

  const slug = await createUniqueBookSlug(parsed.data.title);

  const book = await prisma.$transaction(async (transaction) => {
    const createdBook = await transaction.book.create({
      data: {
        projectId: project.id,
        authorId: session.user.id,
        genreId: parsed.data.genreId || null,
        title: parsed.data.title,
        slug,
        subtitle: parsed.data.subtitle || null,
        description: parsed.data.description,
        coverImageUrl: parsed.data.coverImageUrl || null,
        status: PublishingStatus.DRAFT,
      },
    });

    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "CREATE",
        entityType: "Book",
        entityId: createdBook.id,
        summary: `Created book "${createdBook.title}" inside project "${project.title}".`,
        metadata: {
          projectId: project.id,
          projectTitle: project.title,
          slug: createdBook.slug,
          status: createdBook.status,
        },
      },
    });

    return createdBook;
  });

  revalidateProjectBookPaths(project.id, book.id, book.slug);

  redirect(`/writer/projects/${project.id}/books/${book.id}`);
}

export async function updateProjectBook(formData: FormData): Promise<void> {
  const session = await requireAdmin();

  const parsed = updateProjectBookSchema.safeParse({
    projectId: formData.get("projectId"),
    bookId: formData.get("bookId"),
    title: formData.get("title"),
    subtitle: emptyStringToUndefined(formData.get("subtitle")),
    description: formData.get("description"),
    genreId: emptyStringToUndefined(formData.get("genreId")),
    coverImageUrl: formData.get("coverImageUrl"),
    status: formData.get("status"),
  });

  if (!parsed.success) {
    throw new Error("Check the book details and try again.");
  }

  const existingBook = await prisma.book.findFirst({
    where: {
      id: parsed.data.bookId,
      projectId: parsed.data.projectId,
      deletedAt: null,
      project: {
        ownerId: session.user.id,
      },
    },
    select: {
      id: true,
      title: true,
      slug: true,
      status: true,
      publishedAt: true,
      projectId: true,
    },
  });

  if (!existingBook || !existingBook.projectId) {
    throw new Error("The selected book could not be found.");
  }

  const titleChanged = parsed.data.title !== existingBook.title;

  const slug = titleChanged
    ? await createUniqueBookSlug(parsed.data.title, existingBook.id)
    : existingBook.slug;

  const publishedAt =
    parsed.data.status === PublishingStatus.PUBLISHED
      ? existingBook.publishedAt ?? new Date()
      : null;

  const updatedBook = await prisma.$transaction(async (transaction) => {
    const book = await transaction.book.update({
      where: {
        id: existingBook.id,
      },
      data: {
        title: parsed.data.title,
        slug,
        subtitle: parsed.data.subtitle || null,
        description: parsed.data.description,
        genreId: parsed.data.genreId || null,
        coverImageUrl: parsed.data.coverImageUrl || null,
        status: parsed.data.status,
        publishedAt,
      },
    });

    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "UPDATE",
        entityType: "Book",
        entityId: book.id,
        summary: `Updated book "${book.title}".`,
        metadata: {
          projectId: existingBook.projectId,
          previousTitle: existingBook.title,
          previousStatus: existingBook.status,
          title: book.title,
          status: book.status,
          slug: book.slug,
        },
      },
    });

    return book;
  });

  revalidateProjectBookPaths(
    existingBook.projectId,
    updatedBook.id,
    updatedBook.slug,
  );

  if (existingBook.slug !== updatedBook.slug) {
    revalidatePath(`/books/${existingBook.slug}`);
  }

  redirect(
    `/writer/projects/${existingBook.projectId}/books/${updatedBook.id}`,
  );
}

async function createUniqueBookSlug(
  title: string,
  excludedBookId?: string,
): Promise<string> {
  const baseSlug =
    title
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "book";

  let candidate = baseSlug;
  let suffix = 2;

  while (
    await prisma.book.findFirst({
      where: {
        slug: candidate,
        ...(excludedBookId
          ? {
              id: {
                not: excludedBookId,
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

function emptyStringToUndefined(value: FormDataEntryValue | null) {
  if (typeof value !== "string") {
    return undefined;
  }

  const trimmed = value.trim();

  return trimmed.length > 0 ? trimmed : undefined;
}

function revalidateProjectBookPaths(
  projectId: string,
  bookId: string,
  slug: string,
): void {
  revalidatePath("/writer");
  revalidatePath("/writer/projects");
  revalidatePath(`/writer/projects/${projectId}`);
  revalidatePath(`/writer/projects/${projectId}/books`);
  revalidatePath(`/writer/projects/${projectId}/books/${bookId}`);

  revalidatePath("/admin");
  revalidatePath("/admin/books");
  revalidatePath(`/admin/books/${bookId}`);

  revalidatePath("/books");
  revalidatePath(`/books/${slug}`);
}