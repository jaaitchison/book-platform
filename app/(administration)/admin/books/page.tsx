import type {
  Prisma,
  PublishingStatus,
} from "@prisma/client";
import type { Metadata } from "next";
import Link from "next/link";

import { DeleteBookControl } from "@/components/admin/books/delete-book-control";
import { restoreBook } from "@/lib/actions/books";
import { requireAdmin } from "@/lib/auth/require-admin";
import { prisma } from "@/lib/db/prisma";

export const metadata: Metadata = {
  title: "Books",
};

export const dynamic = "force-dynamic";

const PAGE_SIZE = 20;

const publishingStatuses = [
  "DRAFT",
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

type SortOption =
  (typeof sortOptions)[number];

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

  const filters =
    parseBookFilters(searchParams);

  const where = buildBookWhere(filters);
  const orderBy =
    buildBookOrderBy(filters.sort);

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
      skip:
        (filters.page - 1) *
        PAGE_SIZE,
      take: PAGE_SIZE,
      select: {
        id: true,
        title: true,
        slug: true,
        publishingStatus: true,
        createdAt: true,
        updatedAt: true,
        deletedAt: true,

        author: {
          select: {
            id: true,
            name: true,
          },
        },

        genre: {
          select: {
            id: true,
            name: true,
          },
        },

        _count: {
          select: {
            formats: true,
          },
        },
      },
    }),

    prisma.book.count({
      where,
    }),

    prisma.book.count({
      where: {
        deletedAt: null,
      },
    }),

    prisma.book.count({
      where: {
        deletedAt: {
          not: null,
        },
      },
    }),

    prisma.book.count({
      where: {
        deletedAt: null,
        publishingStatus: "DRAFT",
      },
    }),

    prisma.book.count({
      where: {
        deletedAt: null,
        publishingStatus: "PUBLISHED",
      },
    }),
  ]);

  const totalPages = Math.max(
    1,
    Math.ceil(
      filteredCount / PAGE_SIZE,
    ),
  );

  /*
   * A stale or hand-edited page number should not
   * result in a permanently empty screen.
   */
  const currentPage = Math.min(
    filters.page,
    totalPages,
  );

  const firstResult =
    filteredCount === 0
      ? 0
      : (currentPage - 1) *
          PAGE_SIZE +
        1;

  const lastResult = Math.min(
    currentPage * PAGE_SIZE,
    filteredCount,
  );

  const restoredTitle = getSingleParam(
    searchParams.restored,
  );

  const errorCode = getSingleParam(
    searchParams.error,
  );

  return (
    <div className="space-y-6">
      <PageHeader />

      {restoredTitle ? (
        <Notice
          tone="success"
          message={`"${restoredTitle}" was restored successfully.`}
        />
      ) : null}

      {errorCode ? (
        <Notice
          tone="error"
          message={getErrorMessage(errorCode)}
        />
      ) : null}

      <BookMetricCards
        activeCount={activeCount}
        deletedCount={deletedCount}
        draftCount={draftCount}
        publishedCount={publishedCount}
      />

      <BookViewTabs
        activeCount={activeCount}
        deletedCount={deletedCount}
        filters={filters}
      />

      <BookFilters
        filters={filters}
      />

      <section
        className={[
          "overflow-hidden rounded-2xl",
          "border border-slate-200",
          "bg-white shadow-sm",
        ].join(" ")}
      >
        <div className="flex flex-col gap-2 border-b border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="font-bold text-slate-950">
              {filters.view === "deleted"
                ? "Deleted books"
                : "Book catalogue"}
            </h2>

            <p className="mt-1 text-sm text-slate-500">
              {filteredCount === 0
                ? "No matching records"
                : `Showing ${firstResult}–${lastResult} of ${filteredCount}`}
            </p>
          </div>

          {hasActiveFilters(filters) ? (
            <Link
              href={
                filters.view === "deleted"
                  ? "/admin/books?view=deleted"
                  : "/admin/books"
              }
              className="text-sm font-semibold text-slate-600 underline-offset-4 hover:text-slate-950 hover:underline"
            >
              Clear filters
            </Link>
          ) : null}
        </div>

        {books.length === 0 ? (
          <EmptyBooksState
            view={filters.view}
            filtered={hasActiveFilters(filters)}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-slate-200">
              <thead className="bg-slate-50">
                <tr>
                  <TableHeading>Book</TableHeading>
                  <TableHeading>Author</TableHeading>
                  <TableHeading>Status</TableHeading>
                  <TableHeading>Genre</TableHeading>
                  <TableHeading>Formats</TableHeading>
                  <TableHeading>
                    {filters.view === "deleted"
                      ? "Deleted"
                      : "Updated"}
                  </TableHeading>
                  <TableHeading>
                    <span className="sr-only">
                      Actions
                    </span>
                  </TableHeading>
                </tr>
              </thead>

              <tbody className="divide-y divide-slate-100 bg-white">
                {books.map((book) => (
                  <tr
                    key={book.id}
                    className="align-top transition-colors hover:bg-slate-50"
                  >
                    <td className="min-w-64 px-5 py-4">
                      <Link
                        href={`/admin/books/${book.id}`}
                        className="font-semibold text-slate-950 hover:text-blue-700 hover:underline"
                      >
                        {book.title}
                      </Link>

                      <p className="mt-1 text-xs text-slate-500">
                        /{book.slug}
                      </p>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-600">
                      {book.author?.name ??
                        "Not assigned"}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4">
                      <PublishingStatusBadge
                        status={
                          book.publishingStatus
                        }
                      />
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-600">
                      {book.genre?.name ??
                        "Not assigned"}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-600">
                      {book._count.formats}
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-600">
                      <time
                        dateTime={(
                          book.deletedAt ??
                          book.updatedAt
                        ).toISOString()}
                      >
                        {formatDateTime(
                          book.deletedAt ??
                            book.updatedAt,
                        )}
                      </time>
                    </td>

                    <td className="whitespace-nowrap px-5 py-4 text-right">
                      {filters.view ===
                      "deleted" ? (
                        <form
                          action={restoreBook}
                        >
                          <input
                            type="hidden"
                            name="bookId"
                            value={book.id}
                          />

                          <button
                            type="submit"
                            className={[
                              "rounded-lg border",
                              "border-emerald-200",
                              "bg-white px-3 py-2",
                              "text-sm font-semibold",
                              "text-emerald-700",
                              "transition",
                              "hover:bg-emerald-50",
                              "focus:outline-none",
                              "focus:ring-2",
                              "focus:ring-emerald-500",
                              "focus:ring-offset-2",
                            ].join(" ")}
                          >
                            Restore
                          </button>
                        </form>
                      ) : (
                        <div className="flex justify-end gap-2">
                          <Link
                            href={`/admin/books/${book.id}`}
                            className={[
                              "rounded-lg border",
                              "border-slate-300",
                              "bg-white px-3 py-2",
                              "text-sm font-semibold",
                              "text-slate-700",
                              "transition",
                              "hover:bg-slate-50",
                              "focus:outline-none",
                              "focus:ring-2",
                              "focus:ring-blue-500",
                              "focus:ring-offset-2",
                            ].join(" ")}
                          >
                            Manage
                          </Link>

                          <DeleteBookControl
                            bookId={book.id}
                            bookTitle={
                              book.title
                            }
                          />
                        </div>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {filteredCount > PAGE_SIZE ? (
          <Pagination
            currentPage={currentPage}
            totalPages={totalPages}
            filters={filters}
          />
        ) : null}
      </section>
    </div>
  );
}

function parseBookFilters(
  searchParams: SearchParams,
): ParsedBookFilters {
  const query = getSingleParam(
    searchParams.q,
  ).slice(0, 100);

  const rawStatus = getSingleParam(
    searchParams.status,
  );

  const status =
    publishingStatuses.includes(
      rawStatus as PublishingStatus,
    )
      ? (rawStatus as PublishingStatus)
      : null;

  const rawSort = getSingleParam(
    searchParams.sort,
  );

  const sort = sortOptions.includes(
    rawSort as SortOption,
  )
    ? (rawSort as SortOption)
    : "updated-desc";

  const rawView = getSingleParam(
    searchParams.view,
  );

  const view: BooksView =
    rawView === "deleted"
      ? "deleted"
      : "active";

  const rawPage = Number.parseInt(
    getSingleParam(
      searchParams.page,
    ),
    10,
  );

  const page =
    Number.isSafeInteger(rawPage) &&
    rawPage > 0
      ? rawPage
      : 1;

  return {
    query,
    status,
    sort,
    view,
    page,
  };
}

function buildBookWhere(
  filters: ParsedBookFilters,
): Prisma.BookWhereInput {
  return {
    deletedAt:
      filters.view === "deleted"
        ? {
            not: null,
          }
        : null,

    ...(filters.status
      ? {
          publishingStatus:
            filters.status,
        }
      : {}),

    ...(filters.query
      ? {
          OR: [
            {
              title: {
                contains:
                  filters.query,
                mode: "insensitive",
              },
            },
            {
              slug: {
                contains:
                  filters.query,
                mode: "insensitive",
              },
            },
          ],
        }
      : {}),
  };
}

function buildBookOrderBy(
  sort: SortOption,
): Prisma.BookOrderByWithRelationInput[] {
  switch (sort) {
    case "updated-asc":
      return [
        {
          updatedAt: "asc",
        },
        {
          id: "asc",
        },
      ];

    case "created-desc":
      return [
        {
          createdAt: "desc",
        },
        {
          id: "desc",
        },
      ];

    case "created-asc":
      return [
        {
          createdAt: "asc",
        },
        {
          id: "asc",
        },
      ];

    case "title-asc":
      return [
        {
          title: "asc",
        },
        {
          id: "asc",
        },
      ];

    case "title-desc":
      return [
        {
          title: "desc",
        },
        {
          id: "desc",
        },
      ];

    case "updated-desc":
    default:
      return [
        {
          updatedAt: "desc",
        },
        {
          id: "desc",
        },
      ];
  }
}

function PageHeader() {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-amber-700">
          Publishing catalogue
        </p>

        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
          Books
        </h1>

        <p className="mt-2 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
          Search, filter and manage the publishing
          products connected to your writing projects.
        </p>
      </div>

      <Link
        href="/admin/books/new"
        className={[
          "inline-flex w-fit items-center",
          "justify-center rounded-xl",
          "bg-slate-950 px-4 py-3",
          "text-sm font-semibold text-white",
          "shadow-sm transition",
          "hover:bg-slate-800",
          "focus:outline-none focus:ring-2",
          "focus:ring-slate-500",
          "focus:ring-offset-2",
        ].join(" ")}
      >
        Create book
      </Link>
    </header>
  );
}

type BookMetricCardsProps = {
  activeCount: number;
  deletedCount: number;
  draftCount: number;
  publishedCount: number;
};

function BookMetricCards({
  activeCount,
  deletedCount,
  draftCount,
  publishedCount,
}: BookMetricCardsProps) {
  const metrics = [
    {
      label: "Active books",
      value: activeCount,
    },
    {
      label: "Drafts",
      value: draftCount,
    },
    {
      label: "Published",
      value: publishedCount,
    },
    {
      label: "Deleted",
      value: deletedCount,
    },
  ];

  return (
    <section
      aria-label="Book statistics"
      className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
    >
      {metrics.map((metric) => (
        <article
          key={metric.label}
          className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
        >
          <p className="text-sm font-semibold text-slate-500">
            {metric.label}
          </p>

          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
            {metric.value.toLocaleString(
              "en-GB",
            )}
          </p>
        </article>
      ))}
    </section>
  );
}

type BookViewTabsProps = {
  activeCount: number;
  deletedCount: number;
  filters: ParsedBookFilters;
};

function BookViewTabs({
  activeCount,
  deletedCount,
  filters,
}: BookViewTabsProps) {
  return (
    <nav
      aria-label="Book record state"
      className="flex w-fit rounded-xl border border-slate-200 bg-white p-1 shadow-sm"
    >
      <Link
        href={buildBooksUrl({
          ...filters,
          view: "active",
          page: 1,
        })}
        className={getTabClasses(
          filters.view === "active",
        )}
      >
        Active
        <span className="ml-2 text-xs opacity-70">
          {activeCount}
        </span>
      </Link>

      <Link
        href={buildBooksUrl({
          ...filters,
          view: "deleted",
          page: 1,
        })}
        className={getTabClasses(
          filters.view === "deleted",
        )}
      >
        Deleted
        <span className="ml-2 text-xs opacity-70">
          {deletedCount}
        </span>
      </Link>
    </nav>
  );
}

type BookFiltersProps = {
  filters: ParsedBookFilters;
};

function BookFilters({
  filters,
}: BookFiltersProps) {
  return (
    <form
      action="/admin/books"
      method="get"
      className={[
        "grid gap-4 rounded-2xl",
        "border border-slate-200",
        "bg-white p-5 shadow-sm",
        "md:grid-cols-[minmax(0,2fr)_minmax(12rem,1fr)_minmax(12rem,1fr)_auto]",
        "md:items-end",
      ].join(" ")}
    >
      <input
        type="hidden"
        name="view"
        value={filters.view}
      />

      <div>
        <label
          htmlFor="book-search"
          className="block text-sm font-semibold text-slate-800"
        >
          Search books
        </label>

        <input
          id="book-search"
          name="q"
          type="search"
          defaultValue={filters.query}
          placeholder="Title or slug"
          maxLength={100}
          className={fieldClasses}
        />
      </div>

      <div>
        <label
          htmlFor="book-status"
          className="block text-sm font-semibold text-slate-800"
        >
          Publishing status
        </label>

        <select
          id="book-status"
          name="status"
          defaultValue={
            filters.status ?? ""
          }
          className={fieldClasses}
        >
          <option value="">
            All statuses
          </option>

          {publishingStatuses.map(
            (status) => (
              <option
                key={status}
                value={status}
              >
                {formatEnumLabel(status)}
              </option>
            ),
          )}
        </select>
      </div>

      <div>
        <label
          htmlFor="book-sort"
          className="block text-sm font-semibold text-slate-800"
        >
          Sort
        </label>

        <select
          id="book-sort"
          name="sort"
          defaultValue={filters.sort}
          className={fieldClasses}
        >
          <option value="updated-desc">
            Recently updated
          </option>
          <option value="updated-asc">
            Least recently updated
          </option>
          <option value="created-desc">
            Newest created
          </option>
          <option value="created-asc">
            Oldest created
          </option>
          <option value="title-asc">
            Title A–Z
          </option>
          <option value="title-desc">
            Title Z–A
          </option>
        </select>
      </div>

      <button
        type="submit"
        className={[
          "rounded-lg bg-slate-950",
          "px-5 py-2.5",
          "text-sm font-semibold text-white",
          "transition hover:bg-slate-800",
          "focus:outline-none focus:ring-2",
          "focus:ring-slate-500",
          "focus:ring-offset-2",
        ].join(" ")}
      >
        Apply
      </button>
    </form>
  );
}

type PaginationProps = {
  currentPage: number;
  totalPages: number;
  filters: ParsedBookFilters;
};

function Pagination({
  currentPage,
  totalPages,
  filters,
}: PaginationProps) {
  const pageNumbers =
    getVisiblePageNumbers(
      currentPage,
      totalPages,
    );

  return (
    <nav
      aria-label="Books pagination"
      className="flex flex-col gap-3 border-t border-slate-200 px-5 py-4 sm:flex-row sm:items-center sm:justify-between"
    >
      <p className="text-sm text-slate-500">
        Page {currentPage} of{" "}
        {totalPages}
      </p>

      <div className="flex flex-wrap items-center gap-2">
        <PaginationLink
          label="Previous"
          page={currentPage - 1}
          disabled={currentPage <= 1}
          filters={filters}
        />

        {pageNumbers.map((page) => (
          <Link
            key={page}
            href={buildBooksUrl({
              ...filters,
              page,
            })}
            aria-current={
              page === currentPage
                ? "page"
                : undefined
            }
            className={[
              "grid h-9 min-w-9 place-items-center",
              "rounded-lg border px-2",
              "text-sm font-semibold",
              page === currentPage
                ? "border-slate-950 bg-slate-950 text-white"
                : "border-slate-300 bg-white text-slate-700 hover:bg-slate-50",
            ].join(" ")}
          >
            {page}
          </Link>
        ))}

        <PaginationLink
          label="Next"
          page={currentPage + 1}
          disabled={
            currentPage >= totalPages
          }
          filters={filters}
        />
      </div>
    </nav>
  );
}

type PaginationLinkProps = {
  label: string;
  page: number;
  disabled: boolean;
  filters: ParsedBookFilters;
};

function PaginationLink({
  label,
  page,
  disabled,
  filters,
}: PaginationLinkProps) {
  if (disabled) {
    return (
      <span
        aria-disabled="true"
        className="rounded-lg border border-slate-200 bg-slate-100 px-3 py-2 text-sm font-semibold text-slate-400"
      >
        {label}
      </span>
    );
  }

  return (
    <Link
      href={buildBooksUrl({
        ...filters,
        page,
      })}
      className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50"
    >
      {label}
    </Link>
  );
}

type PublishingStatusBadgeProps = {
  status: PublishingStatus;
};

function PublishingStatusBadge({
  status,
}: PublishingStatusBadgeProps) {
  const classes: Record<
    PublishingStatus,
    string
  > = {
    DRAFT:
      "bg-slate-100 text-slate-700",
    SCHEDULED:
      "bg-blue-100 text-blue-800",
    PUBLISHED:
      "bg-emerald-100 text-emerald-800",
    UNPUBLISHED:
      "bg-amber-100 text-amber-800",
    ARCHIVED:
      "bg-purple-100 text-purple-800",
  };

  return (
    <span
      className={[
        "inline-flex rounded-full px-2.5 py-1",
        "text-xs font-bold uppercase",
        "tracking-wider",
        classes[status],
      ].join(" ")}
    >
      {formatEnumLabel(status)}
    </span>
  );
}

type TableHeadingProps = {
  children:
    React.ReactNode;
};

function TableHeading({
  children,
}: TableHeadingProps) {
  return (
    <th
      scope="col"
      className="whitespace-nowrap px-5 py-3.5 text-left text-xs font-bold uppercase tracking-wider text-slate-500"
    >
      {children}
    </th>
  );
}

type EmptyBooksStateProps = {
  view: BooksView;
  filtered: boolean;
};

function EmptyBooksState({
  view,
  filtered,
}: EmptyBooksStateProps) {
  return (
    <div className="px-5 py-16 text-center">
      <p className="text-lg font-bold text-slate-900">
        {filtered
          ? "No books match these filters"
          : view === "deleted"
            ? "There are no deleted books"
            : "No books have been created"}
      </p>

      <p className="mt-2 text-sm text-slate-500">
        {filtered
          ? "Try changing or clearing the current filters."
          : view === "deleted"
            ? "Soft-deleted books will appear here."
            : "Create the first publishing product to begin."}
      </p>
    </div>
  );
}

type NoticeProps = {
  tone: "success" | "error";
  message: string;
};

function Notice({
  tone,
  message,
}: NoticeProps) {
  return (
    <div
      role={
        tone === "error"
          ? "alert"
          : "status"
      }
      className={[
        "rounded-xl border px-4 py-3 text-sm",
        tone === "success"
          ? "border-emerald-200 bg-emerald-50 text-emerald-800"
          : "border-red-200 bg-red-50 text-red-800",
      ].join(" ")}
    >
      {message}
    </div>
  );
}

const fieldClasses = [
  "mt-2 block w-full rounded-lg",
  "border border-slate-300 bg-white",
  "px-3 py-2.5 text-sm text-slate-950",
  "shadow-sm outline-none transition",
  "focus:border-blue-500",
  "focus:ring-2 focus:ring-blue-200",
].join(" ");

function buildBooksUrl(
  filters: ParsedBookFilters,
): string {
  const params =
    new URLSearchParams();

  if (filters.query) {
    params.set("q", filters.query);
  }

  if (filters.status) {
    params.set(
      "status",
      filters.status,
    );
  }

  if (
    filters.sort !== "updated-desc"
  ) {
    params.set("sort", filters.sort);
  }

  if (filters.view === "deleted") {
    params.set("view", "deleted");
  }

  if (filters.page > 1) {
    params.set(
      "page",
      filters.page.toString(),
    );
  }

  const queryString =
    params.toString();

  return queryString
    ? `/admin/books?${queryString}`
    : "/admin/books";
}

function hasActiveFilters(
  filters: ParsedBookFilters,
): boolean {
  return Boolean(
    filters.query ||
      filters.status ||
      filters.sort !==
        "updated-desc",
  );
}

function getSingleParam(
  value:
    | string
    | string[]
    | undefined,
): string {
  if (Array.isArray(value)) {
    return value[0]?.trim() ?? "";
  }

  return value?.trim() ?? "";
}

function getVisiblePageNumbers(
  currentPage: number,
  totalPages: number,
): number[] {
  const start = Math.max(
    1,
    currentPage - 2,
  );

  const end = Math.min(
    totalPages,
    currentPage + 2,
  );

  return Array.from(
    {
      length: end - start + 1,
    },
    (_, index) => start + index,
  );
}

function getTabClasses(
  active: boolean,
): string {
  return [
    "rounded-lg px-4 py-2",
    "text-sm font-semibold transition",
    active
      ? "bg-slate-950 text-white"
      : "text-slate-600 hover:bg-slate-100 hover:text-slate-950",
  ].join(" ");
}

function formatEnumLabel(
  value: string,
): string {
  return value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) =>
      letter.toUpperCase(),
    );
}

function formatDateTime(
  date: Date,
): string {
  return new Intl.DateTimeFormat(
    "en-GB",
    {
      dateStyle: "medium",
      timeStyle: "short",
    },
  ).format(date);
}

function getErrorMessage(
  code: string,
): string {
  switch (code) {
    case "invalid-book":
      return "The submitted book identifier was invalid.";

    case "book-not-found":
      return "The selected book could not be found.";

    case "book-not-deleted":
      return "That book is not currently deleted.";

    default:
      return "The requested book operation could not be completed.";
  }
}