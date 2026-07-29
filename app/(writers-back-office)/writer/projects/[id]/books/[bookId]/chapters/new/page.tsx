import { ChapterStatus } from "@prisma/client";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  createChapter,
  getChapterBookContext,
} from "@/lib/actions/chapters";

type NewChapterPageProps = {
  params: {
    id: string;
    bookId: string;
  };
};

const chapterStatuses = [
  ChapterStatus.PLANNED,
  ChapterStatus.OUTLINED,
  ChapterStatus.DRAFTING,
  ChapterStatus.REVISION,
  ChapterStatus.COMPLETE,
];

function formatStatus(status: string): string {
  return status
    .toLowerCase()
    .split("_")
    .map(
      (word) =>
        word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(" ");
}

export default async function NewChapterPage({
  params,
}: NewChapterPageProps) {
  const book = await getChapterBookContext(
    params.id,
    params.bookId,
  );

  if (!book) {
    notFound();
  }

  return (
    <main className="mx-auto max-w-5xl space-y-8 p-6 text-slate-100">
      <header>
        <Link
          href={`/writer/projects/${params.id}/books/${params.bookId}/chapters`}
          className="text-sm font-medium text-blue-400 hover:text-blue-300"
        >
          ← Back to Chapters
        </Link>

        <h1 className="mt-4 text-3xl font-bold text-white">
          New Chapter
        </h1>

        <p className="mt-2 text-sm text-slate-400">
          {book.project.title} · {book.title}
        </p>
      </header>

      <form
        action={createChapter}
        className="space-y-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-6"
      >
        <input
          type="hidden"
          name="projectId"
          value={params.id}
        />
        <input
          type="hidden"
          name="bookId"
          value={params.bookId}
        />

        <div>
          <label
            htmlFor="title"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
          >
            Chapter Title *
          </label>

          <input
            id="title"
            name="title"
            type="text"
            required
            autoFocus
            maxLength={250}
            placeholder="Chapter One"
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white placeholder:text-slate-600 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="summary"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
          >
            Chapter Summary
          </label>

          <textarea
            id="summary"
            name="summary"
            rows={4}
            maxLength={10000}
            placeholder="A short outline of what happens in this chapter."
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white placeholder:text-slate-600 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="status"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
            >
              Status
            </label>

            <select
              id="status"
              name="status"
              defaultValue={ChapterStatus.DRAFTING}
              className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white focus:border-blue-500 focus:outline-none"
            >
              {chapterStatuses.map((status) => (
                <option key={status} value={status}>
                  {formatStatus(status)}
                </option>
              ))}
            </select>
          </div>

          <label className="mt-7 flex items-center gap-3 rounded-xl border border-slate-700 bg-slate-950 px-4 py-3">
            <input
              type="checkbox"
              name="isPreview"
              className="h-4 w-4 rounded border-slate-600"
            />

            <span className="text-sm text-slate-300">
              Allow this chapter as a reader preview
            </span>
          </label>
        </div>

        <div>
          <label
            htmlFor="plainText"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
          >
            Manuscript
          </label>

          <textarea
            id="plainText"
            name="plainText"
            rows={24}
            spellCheck
            placeholder="Begin writing the chapter here…"
            className="mt-2 w-full resize-y rounded-xl border border-slate-700 bg-slate-950 px-5 py-4 font-serif text-base leading-8 text-slate-100 placeholder:text-slate-600 focus:border-blue-500 focus:outline-none"
          />

          <p className="mt-2 text-xs text-slate-500">
            Paragraph spacing and line breaks will be preserved.
          </p>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-5">
          <Link
            href={`/writer/projects/${params.id}/books/${params.bookId}/chapters`}
            className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-400 hover:text-white"
          >
            Cancel
          </Link>

          <button
            type="submit"
            className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
          >
            Create Chapter
          </button>
        </div>
      </form>
    </main>
  );
}