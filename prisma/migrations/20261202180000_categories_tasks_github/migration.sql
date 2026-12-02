-- 1. Categories become a table that admins and members can extend.
CREATE TABLE "Category" (
    "id" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "label" TEXT NOT NULL,
    "plural" TEXT NOT NULL,
    "icon" TEXT NOT NULL DEFAULT 'folder',
    "sortOrder" INTEGER NOT NULL DEFAULT 100,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "Category_pkey" PRIMARY KEY ("id")
);
CREATE UNIQUE INDEX "Category_slug_key" ON "Category"("slug");
CREATE UNIQUE INDEX "Category_label_key" ON "Category"("label");

INSERT INTO "Category" ("id", "slug", "label", "plural", "icon", "sortOrder") VALUES
  ('cat_dashboard', 'dashboard', 'Dashboard', 'Dashboards', 'dashboard', 10),
  ('cat_geospatial_tool', 'geospatial-tool', 'Geospatial tool', 'Geospatial tools', 'globe', 20),
  ('cat_research_paper', 'research-paper', 'Research paper', 'Research papers', 'paper', 30),
  ('cat_abstract', 'abstract', 'Abstract', 'Abstracts', 'scroll', 40);

ALTER TABLE "Project" ADD COLUMN "categoryId" TEXT;
UPDATE "Project" SET "categoryId" = CASE "category"
  WHEN 'DASHBOARD' THEN 'cat_dashboard'
  WHEN 'GEOSPATIAL_TOOL' THEN 'cat_geospatial_tool'
  WHEN 'RESEARCH_PAPER' THEN 'cat_research_paper'
  ELSE 'cat_abstract' END;
ALTER TABLE "Project" ALTER COLUMN "categoryId" SET NOT NULL;

DROP INDEX "Project_category_idx";
ALTER TABLE "Project" DROP COLUMN "category";
DROP TYPE "ProjectCategory";

CREATE INDEX "Project_categoryId_idx" ON "Project"("categoryId");
ALTER TABLE "Project" ADD CONSTRAINT "Project_categoryId_fkey" FOREIGN KEY ("categoryId") REFERENCES "Category"("id") ON DELETE RESTRICT ON UPDATE CASCADE;

-- 2. Code repository link on projects.
ALTER TABLE "Project" ADD COLUMN "githubUrl" TEXT;

-- 3. Tasks may stand alone (no project version) and have collaborators.
ALTER TABLE "Task" ALTER COLUMN "versionId" DROP NOT NULL;

CREATE TABLE "TaskCollaborator" (
    "taskId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "addedAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT "TaskCollaborator_pkey" PRIMARY KEY ("taskId","userId")
);
CREATE INDEX "TaskCollaborator_userId_idx" ON "TaskCollaborator"("userId");
ALTER TABLE "TaskCollaborator" ADD CONSTRAINT "TaskCollaborator_taskId_fkey" FOREIGN KEY ("taskId") REFERENCES "Task"("id") ON DELETE CASCADE ON UPDATE CASCADE;
ALTER TABLE "TaskCollaborator" ADD CONSTRAINT "TaskCollaborator_userId_fkey" FOREIGN KEY ("userId") REFERENCES "User"("id") ON DELETE CASCADE ON UPDATE CASCADE;
