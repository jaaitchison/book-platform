import Link from "next/link";
import { notFound } from "next/navigation";

import { createProjectBook } from "@/lib/actions/project-books";
import { requireAdmin } from "@/lib/auth/require-admin";
import { prisma } from "@/lib/db/prisma";

type NewProjectBookPageProps = {
  params: {
    id: string;
  };
};

export default async function NewProjectBookPage({
  params,
}: NewProjectBookPageProps) {
  const session = await requireAdmin();

  const [project, genres] = await prisma.$transaction([
    prisma.project.findFirst({
      where: {
        id: params.id,
        ownerId: session.user.id,
      },
      select: {
        id: true,
        title: true,
        subtitle: true,
      },
    }),

    prisma.genre.findMany({
      select: {
        id: true,
        name: true,
      },
      orderBy: {
        name: "asc",
      },
    }),
  ]);

  if (!project) {
    notFound();
  }

  return (
    <main className="mx-auto max-w-3xl space-y-8 p-6 text-slate-100">
      <header>
        <Link
          href={`/writer/projects/${project.id}/books`}
          className="text-sm font-medium text-blue-400 hover:text-blue-300"
        >
          ← Back to Project Books
        </Link>

        <h1 className="mt-4 text-3xl font-bold text-white">
          Create New Book
        </h1>

        <p className="mt-2 text-sm text-slate-400">
          {project.title}
          {project.subtitle ? ` — ${project.subtitle}` : ""}
        </p>
      </header>

      <form
        action={createProjectBook}
        className="space-y-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-6"
      >
        <input type="hidden" name="projectId" value={project.id} />

        <div>
          <label
            htmlFor="title"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
          >
            Book Title *
          </label>

          <input
            id="title"
            name="title"
            type="text"
            required
            maxLength={200}
            autoFocus
            placeholder="Enter the published book title"
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="subtitle"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
          >
            Subtitle
          </label>

          <input
            id="subtitle"
            name="subtitle"
            type="text"
            maxLength={250}
            placeholder="Optional subtitle"
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="genreId"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
          >
            Genre
          </label>

          <select
            id="genreId"
            name="genreId"
            defaultValue=""
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
          >
            <option value="">Select a Genre</option>

            {genres.map((genre) => (
              <option key={genre.id} value={genre.id}>
                {genre.name}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label
            htmlFor="description"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
          >
            Description / Blurb *
          </label>

          <textarea
            id="description"
            name="description"
            rows={7}
            required
            maxLength={20000}
            placeholder="Enter the storefront description or book blurb."
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="coverImageUrl"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
          >
            Cover Image URL
          </label>

          <input
            id="coverImageUrl"
            name="coverImageUrl"
            type="url"
            placeholder="https://example.com/cover.jpg"
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-5">
          <Link
            href={`/writer/projects/${project.id}/books`}
            className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-400 hover:text-white"
          >
            Cancel
          </Link>

          <button
            type="submit"
            className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
          >
            Create Draft Book
          </button>
        </div>
      </form>
    </main>
  );
}