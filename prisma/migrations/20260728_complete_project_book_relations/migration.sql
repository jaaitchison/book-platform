CREATE INDEX IF NOT EXISTS "projects_status_updatedAt_idx"
ON "projects"("status", "updatedAt");

CREATE INDEX IF NOT EXISTS "books_projectId_status_idx"
ON "books"("projectId", "status");
