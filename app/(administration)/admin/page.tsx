import type { Metadata } from "next";
import type { ReactNode } from "react";

import { prisma } from "@/lib/db/prisma";
import { requireAdmin } from "@/lib/auth/require-admin";

export const metadata: Metadata = {
  title: "Dashboard",
};

export const dynamic = "force-dynamic";

type DashboardData = {
  totalUsers: number;
  totalAdmins: number;
  regularUsers: number;
  totalBooks: number;
  recentUsers: Array<{
    id: string;
    name: string | null;
    email: string;
    role: string;
    createdAt: Date;
  }>;
};

async function getDashboardData(): Promise<DashboardData> {
  const [
    totalUsers,
    totalAdmins,
    regularUsers,
    totalBooks,
    recentUsers,
  ] = await prisma.$transaction([
    prisma.user.count(),

    prisma.user.count({
      where: {
        role: "ADMIN",
      },
    }),

    prisma.user.count({
      where: {
        role: {
          not: "ADMIN",
        },
      },
    }),

    prisma.book.count(),

    prisma.user.findMany({
      orderBy: {
        createdAt: "desc",
      },

      take: 5,

      select: {
        id: true,
        name: true,
        email: true,
        role: true,
        createdAt: true,
      },
    }),
  ]);

  return {
    totalUsers,
    totalAdmins,
    regularUsers,
    totalBooks,
    recentUsers,
  };
}

export default async function AdminDashboardPage() {
  const session = await requireAdmin();
  const dashboard = await getDashboardData();

  const administratorName =
    session.user.name?.trim() ||
    session.user.email?.split("@")[0] ||
    "Administrator";

  return (
    <div className="space-y-8">
      <DashboardHeading
        administratorName={administratorName}
      />

      <section
        aria-label="Platform statistics"
        className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4"
      >
        <MetricCard
          title="Total users"
          value={dashboard.totalUsers}
          description="All registered platform accounts."
          icon="👥"
          tone="blue"
        />

        <MetricCard
          title="Administrators"
          value={dashboard.totalAdmins}
          description="Accounts with full administration access."
          icon="🛡️"
          tone="amber"
        />

        <MetricCard
          title="Regular users"
          value={dashboard.regularUsers}
          description="All non-administrator accounts."
          icon="🙍"
          tone="green"
        />

        <MetricCard
          title="Books"
          value={dashboard.totalBooks}
          description="All books currently held in the catalogue."
          icon="📚"
          tone="purple"
        />
      </section>

      <RecentUsersTable
        users={dashboard.recentUsers}
      />
    </div>
  );
}

type DashboardHeadingProps = {
  administratorName: string;
};

function DashboardHeading({
  administratorName,
}: DashboardHeadingProps) {
  return (
    <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div>
        <p className="text-sm font-bold uppercase tracking-[0.16em] text-amber-700">
          Administration overview
        </p>

        <h1 className="mt-2 text-3xl font-bold tracking-tight text-slate-950 sm:text-4xl">
          Welcome back, {administratorName}
        </h1>

        <p className="mt-3 max-w-2xl text-sm leading-6 text-slate-600 sm:text-base">
          Review the latest platform statistics and recently
          registered users.
        </p>
      </div>

      <div className="w-fit rounded-xl border border-slate-200 bg-white px-4 py-3 shadow-sm">
        <p className="text-xs font-semibold uppercase tracking-wider text-slate-400">
          Dashboard status
        </p>

        <div className="mt-1 flex items-center gap-2">
          <span
            aria-hidden="true"
            className="h-2.5 w-2.5 rounded-full bg-emerald-500"
          />

          <span className="text-sm font-bold text-slate-900">
            Live
          </span>
        </div>
      </div>
    </header>
  );
}

type MetricTone =
  | "blue"
  | "amber"
  | "green"
  | "purple";

type MetricCardProps = {
  title: string;
  value: number;
  description: string;
  icon: ReactNode;
  tone: MetricTone;
};

const metricToneClasses: Record<
  MetricTone,
  string
> = {
  blue: "bg-blue-100 text-blue-700",
  amber: "bg-amber-100 text-amber-700",
  green: "bg-emerald-100 text-emerald-700",
  purple: "bg-purple-100 text-purple-700",
};

function MetricCard({
  title,
  value,
  description,
  icon,
  tone,
}: MetricCardProps) {
  return (
    <article
      className={[
        "rounded-2xl border border-slate-200",
        "bg-white p-5 shadow-sm",
        "transition duration-200",
        "hover:-translate-y-0.5 hover:shadow-md",
      ].join(" ")}
    >
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-slate-500">
            {title}
          </p>

          <p className="mt-2 text-3xl font-bold tracking-tight text-slate-950">
            {value.toLocaleString("en-GB")}
          </p>
        </div>

        <span
          aria-hidden="true"
          className={[
            "grid h-12 w-12 shrink-0 place-items-center",
            "rounded-xl text-xl",
            metricToneClasses[tone],
          ].join(" ")}
        >
          {icon}
        </span>
      </div>

      <p className="mt-4 text-sm leading-6 text-slate-500">
        {description}
      </p>
    </article>
  );
}

type RecentUsersTableProps = {
  users: DashboardData["recentUsers"];
};

function RecentUsersTable({
  users,
}: RecentUsersTableProps) {
  return (
    <section
      aria-labelledby="recent-users-heading"
      className={[
        "overflow-hidden rounded-2xl",
        "border border-slate-200 bg-white shadow-sm",
      ].join(" ")}
    >
      <div className="flex flex-col gap-3 border-b border-slate-200 px-5 py-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2
            id="recent-users-heading"
            className="text-lg font-bold text-slate-950"
          >
            Recent users
          </h2>

          <p className="mt-1 text-sm text-slate-500">
            The five most recently registered accounts.
          </p>
        </div>

        <a
          href="/admin/users"
          className={[
            "inline-flex w-fit items-center justify-center",
            "rounded-lg border border-slate-300",
            "bg-white px-3.5 py-2",
            "text-sm font-semibold text-slate-700",
            "transition hover:bg-slate-50",
            "focus:outline-none focus:ring-2 focus:ring-amber-500",
          ].join(" ")}
        >
          View all users
        </a>
      </div>

      {users.length === 0 ? (
        <div className="px-5 py-14 text-center">
          <div
            aria-hidden="true"
            className="text-4xl"
          >
            👥
          </div>

          <p className="mt-4 font-semibold text-slate-800">
            No users found
          </p>

          <p className="mt-1 text-sm text-slate-500">
            New accounts will appear here after registration.
          </p>
        </div>
      ) : (
        <div className="overflow-x-auto">
          <table className="min-w-full divide-y divide-slate-200">
            <thead className="bg-slate-50">
              <tr>
                <TableHeading>User</TableHeading>
                <TableHeading>Email</TableHeading>
                <TableHeading>Role</TableHeading>
                <TableHeading>Registered</TableHeading>
              </tr>
            </thead>

            <tbody className="divide-y divide-slate-100 bg-white">
              {users.map((user) => (
                <tr
                  key={user.id}
                  className="transition-colors hover:bg-slate-50"
                >
                  <td className="whitespace-nowrap px-5 py-4">
                    <div className="flex items-center gap-3">
                      <span
                        aria-hidden="true"
                        className={[
                          "grid h-10 w-10 shrink-0",
                          "place-items-center rounded-full",
                          "bg-slate-800 text-xs",
                          "font-bold text-white",
                        ].join(" ")}
                      >
                        {getInitials(
                          user.name || user.email,
                        )}
                      </span>

                      <span className="font-semibold text-slate-900">
                        {user.name?.trim() || "No name supplied"}
                      </span>
                    </div>
                  </td>

                  <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-600">
                    {user.email}
                  </td>

                  <td className="whitespace-nowrap px-5 py-4">
                    <RoleBadge role={user.role} />
                  </td>

                  <td className="whitespace-nowrap px-5 py-4 text-sm text-slate-600">
                    <time dateTime={user.createdAt.toISOString()}>
                      {formatDate(user.createdAt)}
                    </time>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

type TableHeadingProps = {
  children: ReactNode;
};

function TableHeading({
  children,
}: TableHeadingProps) {
  return (
    <th
      scope="col"
      className={[
        "whitespace-nowrap px-5 py-3.5 text-left",
        "text-xs font-bold uppercase",
        "tracking-wider text-slate-500",
      ].join(" ")}
    >
      {children}
    </th>
  );
}

type RoleBadgeProps = {
  role: string;
};

function RoleBadge({
  role,
}: RoleBadgeProps) {
  const admin = role === "ADMIN";

  return (
    <span
      className={[
        "inline-flex rounded-full px-2.5 py-1",
        "text-xs font-bold uppercase tracking-wider",
        admin
          ? "bg-amber-100 text-amber-800"
          : "bg-slate-100 text-slate-700",
      ].join(" ")}
    >
      {role.replaceAll("_", " ")}
    </span>
  );
}

function formatDate(date: Date): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(date);
}

function getInitials(value: string): string {
  const parts = value
    .trim()
    .split(/[\s@._-]+/)
    .filter(Boolean)
    .slice(0, 2);

  if (parts.length === 0) {
    return "U";
  }

  return parts
    .map((part) => part.charAt(0).toUpperCase())
    .join("");
}