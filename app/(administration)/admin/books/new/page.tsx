import { prisma } from "@/lib/db/prisma";
import { requireAdmin } from "@/lib/auth/require-admin";
import { createBook } from "@/lib/actions/books";

export default async function NewBookPage() {
  await requireAdmin();

  // Fetch writers/admins to assign as authors, and available genres
  const [authors, genres] = await prisma.$transaction([
    prisma.user.findMany({
      where: { role: { in: ["WRITER", "ADMIN"] } },
      select: { id: true, name: true, email: true },
      orderBy: { name: "asc" },
    }),
    prisma.genre.findMany({
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    }),
  ]);

  return (
    <div className="mx-auto max-w-3xl space-y-8 p-6 text-slate-100">
      <div>
        <h1 className="text-2xl font-bold text-white">Create New Book</h1>
        <p className="text-sm text-slate-400">Initialize a publishing record for a manuscript.</p>
      </div>

      <form action={createBook} className="space-y-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur">
        {/* Title */}
        <div>
          <label htmlFor="title" className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
            Book Title *
          </label>
          <input
            type="text"
            id="title"
            name="title"
            required
            placeholder="e.g. The Echoes of Eternity"
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
          />
        </div>

        {/* Subtitle */}
        <div>
          <label htmlFor="subtitle" className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
            Subtitle (Optional)
          </label>
          <input
            type="text"
            id="subtitle"
            name="subtitle"
            placeholder="e.g. Book One of the Crystal Chronicles"
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
          />
        </div>

        {/* Author & Genre Grid */}
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label htmlFor="authorId" className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Author *
            </label>
            <select
              id="authorId"
              name="authorId"
              required
              className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
            >
              <option value="">Select an Author</option>
              {authors.map((a) => (
                <option key={a.id} value={a.id}>
                  {a.name || a.email}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="genreId" className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
              Genre
            </label>
            <select
              id="genreId"
              name="genreId"
              className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
            >
              <option value="">Select a Genre</option>
              {genres.map((g) => (
                <option key={g.id} value={g.id}>
                  {g.name}
                </option>
              ))}
            </select>
          </div>
        </div>

        {/* Description */}
        <div>
          <label htmlFor="description" className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
            Description / Blurb *
          </label>
          <textarea
            id="description"
            name="description"
            rows={4}
            required
            placeholder="A compelling synopsis for storefronts and marketing..."
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
          />
        </div>

        {/* Submit */}
        <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
          <a href="/admin/books" className="rounded-xl px-4 py-2 text-sm font-semibold text-slate-400 hover:text-white">
            Cancel
          </a>
          <button
            type="submit"
            className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-500 transition"
          >
            Create Draft Book
          </button>
        </div>
      </form>
    </div>
  );
}
