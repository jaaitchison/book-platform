import type { Prisma, PublishingStatus } from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";
import { DeleteBookControl } from "@/components/admin/books/delete-book-control";
import { restoreBook } from "@/lib/actions/books";
import { requireAdmin } from "@/lib/auth/require-admin";
import { prisma } from "@/lib/db/prisma";

export const metadata: Metadata = {
  title: "Books Management",
};

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

const publishingStatuses = [
  "DRAFT",
  "VALIDATING",
  "READY",
  "SCHEDULED",
  "PUBLISHED",
  "UNPUBLISHED",
  "ARCHIVED",
] as const satisfies readonly PublishingStatus[];

const sortOptions = [
  "updated-desc",
  "updated-asc",
  "created-desc",
  "created-asc",
  "title-asc",
  "title-desc",
] as const;

type SortOption = (typeof sortOptions)[number];
type BooksView = "active" | "deleted";

type SearchParams = {
  q?: string | string[];
  status?: string | string[];
  sort?: string | string[];
  view?: string | string[];
  page?: string | string[];
  restored?: string | string[];
  error?: string | string[];
};

type AdminBooksPageProps = {
  searchParams?: SearchParams;
};

type ParsedBookFilters = {
  query: string;
  status: PublishingStatus | null;
  sort: SortOption;
  view: BooksView;
  page: number;
};

export default async function AdminBooksPage({
  searchParams = {},
}: AdminBooksPageProps) {
  await requireAdmin();

  const filters = parseBookFilters(searchParams);
  const where = buildBookWhere(filters);
  const orderBy = buildBookOrderBy(filters.sort);

  const [
    books,
    filteredCount,
    activeCount,
    deletedCount,
    draftCount,
    publishedCount,
  ] = await prisma.$transaction([
    prisma.book.findMany({
      where,
      orderBy,
      skip: (filters.page - 1) * PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        title: true,
        slug: true,
        status: true,
        createdAt: true,
        updatedAt: true,
        deletedAt: true,
        author: { select: { id: true, name: true, email: true } },
        genre: { select: { id: true, name: true } },
        _count: { select: { formats: true } },
      },
    }),
    prisma.book.count({ where }),
    prisma.book.count({ where: { deletedAt: null } }),
    prisma.book.count({ where: { deletedAt: { not: null } } }),
    prisma.book.count({ where: { deletedAt: null, status: "DRAFT" } }),
    prisma.book.count({ where: { deletedAt: null, status: "PUBLISHED" } }),
  ]);

  const totalPages = Math.max(1, Math.ceil(filteredCount / PAGE_SIZE));
  const currentPage = Math.min(filters.page, totalPages);
  const firstResult = filteredCount === 0 ? 0 : (currentPage - 1) * PAGE_SIZE + 1;
  const lastResult = Math.min(currentPage * PAGE_SIZE, filteredCount);

  const restoredTitle = getSingleParam(searchParams.restored);
  const errorCode = getSingleParam(searchParams.error);

  return (
    <div className="space-y-6 p-6 text-slate-100 max-w-7xl mx-auto">
      {/* Header */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-white">Books Management</h1>
          <p className="text-sm text-slate-400">Search, filter, and manage publishing records.</p>
        </div>
        <Link
          href="/admin/books/new"
          className="inline-flex items-center justify-center rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-blue-500 transition"
        >
          + Create Book
        </Link>
      </div>

      {restoredTitle && (
        <div className="rounded-xl bg-emerald-500/10 border border-emerald-500/20 p-4 text-sm text-emerald-400">
          "{restoredTitle}" was restored successfully.
        </div>
      )}

      {errorCode && (
        <div className="rounded-xl bg-red-500/10 border border-red-500/20 p-4 text-sm text-red-400">
          An error occurred: {errorCode}
        </div>
      )}

      {/* Metric Cards */}
      <div className="grid grid-cols-2 gap-4 xl:grid-cols-4">
        <MetricCard label="Active Books" value={activeCount} />
        <MetricCard label="Drafts" value={draftCount} />
        <MetricCard label="Published" value={publishedCount} />
        <MetricCard label="Deleted" value={deletedCount} />
      </div>

      {/* Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800 pb-2">
        <Link
          href={buildBooksUrl({ ...filters, view: "active", page: 1 })}
          className={`px-4 py-2 text-sm font-semibold rounded-lg transition ${
            filters.view === "active" ? "bg-slate-800 text-white" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          Active ({activeCount})
        </Link>
        <Link
          href={buildBooksUrl({ ...filters, view: "deleted", page: 1 })}
          className={`px-4 py-2 text-sm font-semibold rounded-lg transition ${
            filters.view === "deleted" ? "bg-slate-800 text-white" : "text-slate-400 hover:text-slate-200"
          }`}
        >
          Deleted ({deletedCount})
        </Link>
      </div>

      {/* Filter Form */}
      <form method="get" action="/admin/books" className="grid gap-4 rounded-2xl border border-slate-800 bg-slate-900/60 p-4 md:grid-cols-4 md:items-end">
        <input type="hidden" name="view" value={filters.view} />

        <div>
          <label htmlFor="book-search" className="block text-xs font-semibold uppercase text-slate-400">
            Search
          </label>
          <input
            id="book-search"
            name="q"
            type="search"
            defaultValue={filters.query}
            placeholder="Title or slug"
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:outline-none"
          />
        </div>

        <div>
          <label htmlFor="book-status" className="block text-xs font-semibold uppercase text-slate-400">
            Status
          </label>
          <select
            id="book-status"
            name="status"
            defaultValue={filters.status || ""}
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:outline-none"
          >
            <option value="">All Statuses</option>
            {publishingStatuses.map((st) => (
              <option key={st} value={st}>
                {st}
              </option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="book-sort" className="block text-xs font-semibold uppercase text-slate-400">
            Sort
          </label>
          <select
            id="book-sort"
            name="sort"
            defaultValue={filters.sort}
            className="mt-1 w-full rounded-xl border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-white focus:outline-none"
          >
            <option value="updated-desc">Recently Updated</option>
            <option value="updated-asc">Oldest Updated</option>
            <option value="created-desc">Newest First</option>
            <option value="title-asc">Title (A-Z)</option>
            <option value="title-desc">Title (Z-A)</option>
          </select>
        </div>

        <div className="flex gap-2">
          <button
            type="submit"
            className="w-full rounded-xl bg-slate-800 px-4 py-2 text-sm font-semibold text-white border border-slate-700 hover:bg-slate-700"
          >
            Filter
          </button>
          {hasActiveFilters(filters) && (
            <Link
              href={filters.view === "deleted" ? "/admin/books?view=deleted" : "/admin/books"}
              className="rounded-xl border border-slate-800 px-3 py-2 text-xs font-semibold text-slate-400 hover:text-white flex items-center"
            >
              Reset
            </Link>
          )}
        </div>
      </form>

      {/* Books Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-800 bg-slate-900/50">
        <div className="border-b border-slate-800 px-6 py-4 flex justify-between items-center text-xs text-slate-400">
          <span>{filters.view === "deleted" ? "Deleted Catalogue" : "Active Catalogue"}</span>
          <span>
            {filteredCount === 0 ? "No records" : `Showing ${firstResult}–${lastResult} of ${filteredCount}`}
          </span>
        </div>

        {books.length === 0 ? (
          <div className="p-8 text-center text-slate-500 text-sm">No books match your current criteria.</div>
        ) : (
          <table className="w-full text-left text-sm text-slate-300">
            <thead className="border-b border-slate-800 bg-slate-900/80 text-xs uppercase tracking-wider text-slate-400">
              <tr>
                <th className="px-6 py-4">Title</th>
                <th className="px-6 py-4">Author</th>
                <th className="px-6 py-4">Status</th>
                <th className="px-6 py-4">Genre</th>
                <th className="px-6 py-4">Formats</th>
                <th className="px-6 py-4">{filters.view === "deleted" ? "Deleted" : "Updated"}</th>
                <th className="px-6 py-4 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60">
              {books.map((book) => (
                <tr key={book.id} className="hover:bg-slate-800/30">
                  <td className="px-6 py-4 font-semibold text-white">
                    <Link href={`/admin/books/${book.id}`} className="hover:text-blue-400">
                      {book.title}
                    </Link>
                    <span className="block text-xs font-normal text-slate-500">/{book.slug}</span>
                  </td>
                  <td className="px-6 py-4">{book.author.name || book.author.email}</td>
                  <td className="px-6 py-4">
                    <span className="inline-flex rounded-full bg-slate-800 border border-slate-700 px-2.5 py-0.5 text-xs text-slate-300">
                      {book.status}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-slate-400">{book.genre?.name || "—"}</td>
                  <td className="px-6 py-4 text-slate-400">{book._count.formats}</td>
                  <td className="px-6 py-4 text-xs text-slate-400">
                    {new Date(book.deletedAt || book.updatedAt).toLocaleDateString()}
                  </td>
                  <td className="px-6 py-4 text-right">
                    {filters.view === "deleted" ? (
                      <form action={restoreBook} className="inline-block">
                        <input type="hidden" name="bookId" value={book.id} />
                        <button
                          type="submit"
                          className="rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-1.5 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/20"
                        >
                          Restore
                        </button>
                      </form>
                    ) : (
                      <div className="flex justify-end items-center gap-2">
                        <Link
                          href={`/admin/books/${book.id}`}
                          className="rounded-lg border border-slate-700 bg-slate-800 px-3 py-1.5 text-xs font-semibold text-slate-200 hover:bg-slate-700"
                        >
                          Manage
                        </Link>
                        <DeleteBookControl bookId={book.id} bookTitle={book.title} />
                      </div>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}

// Helpers
function getSingleParam(param: string | string[] | undefined): string {
  if (Array.isArray(param)) return param[0] || "";
  return param || "";
}

function parseBookFilters(searchParams: SearchParams): ParsedBookFilters {
  const query = getSingleParam(searchParams.q).slice(0, 100);
  const rawStatus = getSingleParam(searchParams.status);
  const status = publishingStatuses.includes(rawStatus as PublishingStatus) ? (rawStatus as PublishingStatus) : null;
  const rawSort = getSingleParam(searchParams.sort);
  const sort = sortOptions.includes(rawSort as SortOption) ? (rawSort as SortOption) : "updated-desc";
  const view: BooksView = getSingleParam(searchParams.view) === "deleted" ? "deleted" : "active";
  const rawPage = parseInt(getSingleParam(searchParams.page), 10);
  const page = Number.isInteger(rawPage) && rawPage > 0 ? rawPage : 1;

  return { query, status, sort, view, page };
}

function buildBookWhere(filters: ParsedBookFilters): Prisma.BookWhereInput {
  return {
    deletedAt: filters.view === "deleted" ? { not: null } : null,
    ...(filters.status ? { status: filters.status } : {}),
    ...(filters.query
      ? {
          OR: [
            { title: { contains: filters.query, mode: "insensitive" } },
            { slug: { contains: filters.query, mode: "insensitive" } },
          ],
        }
      : {}),
  };
}

function buildBookOrderBy(sort: SortOption): Prisma.BookOrderByWithRelationInput[] {
  switch (sort) {
    case "updated-asc": return [{ updatedAt: "asc" }];
    case "created-desc": return [{ createdAt: "desc" }];
    case "created-asc": return [{ createdAt: "asc" }];
    case "title-asc": return [{ title: "asc" }];
    case "title-desc": return [{ title: "desc" }];
    case "updated-desc":
    default: return [{ updatedAt: "desc" }];
  }
}

function hasActiveFilters(filters: ParsedBookFilters): boolean {
  return Boolean(filters.query || filters.status || filters.sort !== "updated-desc");
}

function buildBooksUrl(filters: ParsedBookFilters): string {
  const params = new URLSearchParams();
  if (filters.query) params.set("q", filters.query);
  if (filters.status) params.set("status", filters.status);
  if (filters.sort !== "updated-desc") params.set("sort", filters.sort);
  if (filters.view === "deleted") params.set("view", "deleted");
  if (filters.page > 1) params.set("page", filters.page.toString());
  const query = params.toString();
  return `/admin/books${query ? `?${query}` : ""}`;
}

function MetricCard({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-4 backdrop-blur">
      <p className="text-xs font-medium uppercase text-slate-400">{label}</p>
      <p className="mt-1 text-2xl font-bold text-white">{value.toLocaleString()}</p>
    </div>
  );
}