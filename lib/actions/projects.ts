"use server";

import { ProjectStatus } from "@prisma/client";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";

import { requireAdmin } from "@/lib/auth/require-admin";
import { prisma } from "@/lib/db/prisma";

const projectIdSchema = z.string().trim().min(1, "A project ID is required.");

const createProjectSchema = z.object({
  title: z.string().trim().min(1, "A title is required.").max(200),
  subtitle: z.string().trim().max(250).optional(),
  description: z.string().trim().max(10_000).optional(),
  genre: z.string().trim().max(100).optional(),
  targetWords: z.coerce
    .number()
    .int()
    .positive()
    .max(10_000_000)
    .optional(),
  status: z.nativeEnum(ProjectStatus).default(ProjectStatus.IN_DEVELOPMENT),
});

export async function createProject(formData: FormData): Promise<void> {
  const session = await requireAdmin();

  const parsed = createProjectSchema.safeParse({
    title: formData.get("title"),
    subtitle: emptyStringToUndefined(formData.get("subtitle")),
    description: emptyStringToUndefined(formData.get("description")),
    genre: emptyStringToUndefined(formData.get("genre")),
    targetWords: emptyStringToUndefined(formData.get("targetWords")),
    status: formData.get("status") || ProjectStatus.IN_DEVELOPMENT,
  });

  if (!parsed.success) {
    throw new Error("Check the project details and try again.");
  }

  const slug = await createUniqueProjectSlug(
    session.user.id,
    parsed.data.title,
  );

  const project = await prisma.$transaction(async (transaction) => {
    const createdProject = await transaction.project.create({
      data: {
        ownerId: session.user.id,
        title: parsed.data.title,
        slug,
        subtitle: parsed.data.subtitle || null,
        description: parsed.data.description || null,
        genre: parsed.data.genre || null,
        targetWords: parsed.data.targetWords ?? null,
        status: parsed.data.status,
      },
    });

    await transaction.auditLog.create({
      data: {
        actorId: session.user.id,
        action: "CREATE",
        entityType: "Project",
        entityId: createdProject.id,
        summary: `Created project "${createdProject.title}".`,
        metadata: {
          slug: createdProject.slug,
          status: createdProject.status,
        },
      },
    });

    return createdProject;
  });

  revalidateProjectPaths(project.id);
  redirect(`/writer/projects/${project.id}`);
}

export async function getProject(projectId: string) {
  const session = await requireAdmin();
  const parsedProjectId = projectIdSchema.parse(projectId);

  return prisma.project.findFirst({
    where: {
      id: parsedProjectId,
      ownerId: session.user.id,
    },
    include: {
      books: {
        where: {
          deletedAt: null,
        },
        orderBy: {
          updatedAt: "desc",
        },
        select: {
          id: true,
          title: true,
          slug: true,
          subtitle: true,
          status: true,
          coverImageUrl: true,
          publishedAt: true,
          createdAt: true,
          updatedAt: true,
        },
      },
      _count: {
        select: {
          books: true,
          chapters: true,
          characters: true,
          locations: true,
          materials: true,
        },
      },
    },
  });
}

export async function getProjects() {
  const session = await requireAdmin();

  return prisma.project.findMany({
    where: {
      ownerId: session.user.id,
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
      books: {
        where: {
          deletedAt: null,
        },
        orderBy: {
          updatedAt: "desc",
        },
        take: 5,
        select: {
          id: true,
          title: true,
          slug: true,
          status: true,
          coverImageUrl: true,
          updatedAt: true,
        },
      },
      _count: {
        select: {
          books: true,
          chapters: true,
          characters: true,
          locations: true,
          materials: true,
        },
      },
    },
  });
}
export async function getUserProjects() {
  const session = await requireAdmin();

  return prisma.project.findMany({
    where: {
      ownerId: session.user.id,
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
      books: {
        where: {
          deletedAt: null,
        },
        orderBy: {
          updatedAt: "desc",
        },
        select: {
          id: true,
          title: true,
          slug: true,
          subtitle: true,
          status: true,
          coverImageUrl: true,
          publishedAt: true,
          updatedAt: true,
        },
      },
      _count: {
        select: {
          books: true,
          chapters: true,
          characters: true,
          locations: true,
          materials: true,
        },
      },
    },
  });
}

async function createUniqueProjectSlug(
  ownerId: string,
  title: string,
): Promise<string> {
  const baseSlug =
    title
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "project";

  let candidate = baseSlug;
  let suffix = 2;

  while (
    await prisma.project.findUnique({
      where: {
        ownerId_slug: {
          ownerId,
          slug: candidate,
        },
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

function revalidateProjectPaths(projectId: string): void {
  revalidatePath("/writer");
  revalidatePath("/writer/projects");
  revalidatePath(`/writer/projects/${projectId}`);
}