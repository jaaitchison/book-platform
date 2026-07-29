import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();

type ColumnResult = {
  column_name: string;
  data_type: string;
  is_nullable: string;
};

type IndexResult = {
  indexname: string;
  indexdef: string;
};

async function main(): Promise<void> {
  const columns = await prisma.$queryRaw<ColumnResult[]>`
    SELECT
      column_name,
      data_type,
      is_nullable
    FROM information_schema.columns
    WHERE table_schema = 'public'
      AND table_name = 'books'
      AND column_name IN (
        'id',
        'projectId',
        'deletedAt',
        'deletedById',
        'updatedAt'
      )
    ORDER BY column_name;
  `;

  const indexes = await prisma.$queryRaw<IndexResult[]>`
    SELECT
      indexname,
      indexdef
    FROM pg_indexes
    WHERE schemaname = 'public'
      AND tablename = 'books'
    ORDER BY indexname;
  `;

  console.log("\nBOOK COLUMNS");
  console.table(columns);

  console.log("\nBOOK INDEXES");
  console.table(indexes);

  const columnNames = new Set(columns.map((column) => column.column_name));

  const requiredColumns = [
    "id",
    "projectId",
    "deletedAt",
    "deletedById",
    "updatedAt",
  ];

  const missingColumns = requiredColumns.filter(
    (column) => !columnNames.has(column),
  );

  const requiredIndexes = [
    "books_projectId_idx",
    "books_projectId_status_idx",
    "books_deletedAt_idx",
    "books_updatedAt_idx",
  ];

  const indexNames = new Set(indexes.map((index) => index.indexname));

  const missingIndexes = requiredIndexes.filter(
    (index) => !indexNames.has(index),
  );

  if (missingColumns.length > 0 || missingIndexes.length > 0) {
    if (missingColumns.length > 0) {
      console.error("\nMissing columns:", missingColumns.join(", "));
    }

    if (missingIndexes.length > 0) {
      console.error("\nMissing indexes:", missingIndexes.join(", "));
    }

    process.exitCode = 1;
    return;
  }

  console.log("\nBooks table is fully synchronised.");
}

main()
  .catch((error: unknown) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });