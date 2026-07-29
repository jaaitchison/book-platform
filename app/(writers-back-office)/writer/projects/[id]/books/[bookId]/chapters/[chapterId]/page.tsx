import { ChapterStatus } from "@prisma/client";
import Link from "next/link";
import { notFound } from "next/navigation";

import {
  deleteChapter,
  getChapter,
  updateChapter,
} from "@/lib/actions/chapters";

type EditChapterPageProps = {
  params: {
    id: string;
    bookId: string;
    chapterId: string;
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

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(date);
}

export default async function EditChapterPage({
  params,
}: EditChapterPageProps) {
  const chapter = await getChapter(
    params.id,
    params.bookId,
    params.chapterId,
  );

  if (!chapter || !chapter.book || !chapter.book.project) {
    notFound();
  }

  return (
    <main className="mx-auto max-w-7xl space-y-8 p-6 text-slate-100">
      <header>
        <Link
          href={`/writer/projects/${params.id}/books/${params.bookId}/chapters`}
          className="text-sm font-medium text-blue-400 hover:text-blue-300"
        >
          ← Back to Chapters
        </Link>

        <div className="mt-4 flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <div className="flex flex-wrap items-center gap-3">
              <h1 className="text-3xl font-bold text-white">
                {chapter.title}
              </h1>

              <span className="rounded-full border border-slate-700 bg-slate-900 px-3 py-1 text-xs text-slate-300">
                Chapter {chapter.position}
              </span>
            </div>

            <p className="mt-2 text-sm text-slate-400">
              {chapter.book.project.title} ·{" "}
              {chapter.book.title}
            </p>
          </div>

          <div className="text-right text-xs text-slate-500">
            <p>
              {chapter.wordCount.toLocaleString("en-GB")} words
            </p>
            <p className="mt-1">
              Last saved {formatDate(chapter.updatedAt)}
            </p>
          </div>
        </div>
      </header>

      <section className="grid gap-6 xl:grid-cols-[1fr_300px]">
        <form
          id="chapter-editor"
          action={updateChapter}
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
          <input
            type="hidden"
            name="chapterId"
            value={chapter.id}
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
              maxLength={250}
              defaultValue={chapter.title}
              className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white focus:border-blue-500 focus:outline-none"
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
              defaultValue={chapter.summary ?? ""}
              className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-3 text-white focus:border-blue-500 focus:outline-none"
            />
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
              rows={30}
              spellCheck
              defaultValue={chapter.plainText}
              className="mt-2 w-full resize-y rounded-xl border border-slate-700 bg-slate-950 px-5 py-4 font-serif text-base leading-8 text-slate-100 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div className="flex justify-end border-t border-slate-800 pt-5">
            <button
              type="submit"
              className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
            >
              Save Chapter
            </button>
          </div>
        </form>

        <aside className="space-y-6">
          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <h2 className="text-lg font-semibold text-white">
              Chapter Settings
            </h2>

            <div className="mt-5 space-y-5">
              <div>
                <label
                  htmlFor="status"
                  className="block text-xs font-semibold uppercase tracking-wider text-slate-400"
                >
                  Status
                </label>

                <select
                  id="status"
                  name="status"
                  form="chapter-editor"
                  defaultValue={chapter.status}
                  className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
                >
                  {chapterStatuses.map((status) => (
                    <option key={status} value={status}>
                      {formatStatus(status)}
                    </option>
                  ))}
                </select>
              </div>

              <label className="flex items-start gap-3 rounded-xl border border-slate-700 bg-slate-950 p-4">
                <input
                  type="checkbox"
                  name="isPreview"
                  form="chapter-editor"
                  defaultChecked={chapter.isPreview}
                  className="mt-0.5 h-4 w-4 rounded border-slate-600"
                />

                <span>
                  <span className="block text-sm font-medium text-slate-200">
                    Reader Preview
                  </span>

                  <span className="mt-1 block text-xs leading-5 text-slate-500">
                    Permit this chapter to be displayed as a
                    public sample.
                  </span>
                </span>
              </label>
            </div>
          </section>

          <section className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5">
            <h2 className="text-lg font-semibold text-white">
              Chapter Information
            </h2>

            <dl className="mt-5 space-y-4">
              <div>
                <dt className="text-xs uppercase tracking-wider text-slate-500">
                  Position
                </dt>
                <dd className="mt-1 text-sm text-slate-200">
                  {chapter.position}
                </dd>
              </div>

              <div>
                <dt className="text-xs uppercase tracking-wider text-slate-500">
                  Words
                </dt>
                <dd className="mt-1 text-sm text-slate-200">
                  {chapter.wordCount.toLocaleString("en-GB")}
                </dd>
              </div>

              <div>
                <dt className="text-xs uppercase tracking-wider text-slate-500">
                  Slug
                </dt>
                <dd className="mt-1 break-all font-mono text-xs text-slate-300">
                  {chapter.slug}
                </dd>
              </div>

              <div>
                <dt className="text-xs uppercase tracking-wider text-slate-500">
                  Created
                </dt>
                <dd className="mt-1 text-sm text-slate-200">
                  {formatDate(chapter.createdAt)}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-2xl border border-red-900/60 bg-red-950/20 p-5">
            <h2 className="text-lg font-semibold text-red-200">
              Delete Chapter
            </h2>

            <p className="mt-2 text-sm leading-6 text-red-300/70">
              This permanently removes the chapter manuscript.
            </p>

            <form action={deleteChapter} className="mt-4">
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
              <input
                type="hidden"
                name="chapterId"
                value={chapter.id}
              />

              <button
                type="submit"
                className="w-full rounded-xl border border-red-800 px-4 py-2.5 text-sm font-semibold text-red-300 hover:bg-red-950/60"
              >
                Delete Chapter
              </button>
            </form>
          </section>
        </aside>
      </section>
    </main>
  );
}