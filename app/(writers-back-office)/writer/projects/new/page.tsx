import { ProjectStatus } from "@prisma/client";
import Link from "next/link";

import { createProject } from "@/lib/actions/projects";

const projectStatuses = [
  ProjectStatus.IDEA,
  ProjectStatus.IN_DEVELOPMENT,
  ProjectStatus.DRAFTING,
  ProjectStatus.REVISION,
  ProjectStatus.READY_TO_PUBLISH,
];

function formatStatus(status: ProjectStatus): string {
  return status
    .toLowerCase()
    .split("_")
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(" ");
}

export default function NewProjectPage() {
  return (
    <main className="mx-auto max-w-3xl space-y-8 p-6 text-slate-100">
      <header>
        <Link
          href="/writer/projects"
          className="text-sm font-medium text-blue-400 hover:text-blue-300"
        >
          ← Back to Projects
        </Link>

        <h1 className="mt-4 text-3xl font-bold text-white">
          Create New Project
        </h1>

        <p className="mt-2 text-sm text-slate-400">
          Create the main workspace for a manuscript and its published books.
        </p>
      </header>

      <form
        action={createProject}
        className="space-y-6 rounded-2xl border border-slate-800 bg-slate-900/60 p-6 backdrop-blur"
      >
        <div>
          <label
            htmlFor="title"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
          >
            Project Title *
          </label>

          <input
            id="title"
            name="title"
            type="text"
            required
            maxLength={200}
            autoFocus
            placeholder="e.g. The Seven Trumpets"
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
            placeholder="Optional subtitle or series description"
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div>
          <label
            htmlFor="description"
            className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
          >
            Description
          </label>

          <textarea
            id="description"
            name="description"
            rows={6}
            maxLength={10000}
            placeholder="Outline the project, story or publishing objective."
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-blue-500 focus:outline-none"
          />
        </div>

        <div className="grid gap-5 sm:grid-cols-2">
          <div>
            <label
              htmlFor="genre"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
            >
              Genre
            </label>

            <input
              id="genre"
              name="genre"
              type="text"
              maxLength={100}
              placeholder="e.g. Fantasy"
              className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-blue-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="targetWords"
              className="block text-xs font-semibold uppercase tracking-wider text-slate-300"
            >
              Target Word Count
            </label>

            <input
              id="targetWords"
              name="targetWords"
              type="number"
              min={1}
              max={10000000}
              step={1000}
              placeholder="e.g. 90000"
              className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white placeholder:text-slate-600 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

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
            defaultValue={ProjectStatus.IN_DEVELOPMENT}
            className="mt-2 w-full rounded-xl border border-slate-700 bg-slate-950 px-4 py-2.5 text-sm text-white focus:border-blue-500 focus:outline-none"
          >
            {projectStatuses.map((status) => (
              <option key={status} value={status}>
                {formatStatus(status)}
              </option>
            ))}
          </select>
        </div>

        <div className="flex items-center justify-end gap-3 border-t border-slate-800 pt-5">
          <Link
            href="/writer/projects"
            className="rounded-xl px-4 py-2.5 text-sm font-semibold text-slate-400 hover:text-white"
          >
            Cancel
          </Link>

          <button
            type="submit"
            className="rounded-xl bg-blue-600 px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-500"
          >
            Create Project
          </button>
        </div>
      </form>
    </main>
  );
}