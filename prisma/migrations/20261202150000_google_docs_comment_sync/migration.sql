-- Two way comment sync with a version's linked Google Doc.
CREATE TYPE "CommentSource" AS ENUM ('HUB', 'GOOGLE');

ALTER TABLE "ProjectVersion" ADD COLUMN "googleSyncedAt" TIMESTAMP(3),
ADD COLUMN "googleSyncError" TEXT;

ALTER TABLE "ReviewComment" ALTER COLUMN "authorId" DROP NOT NULL,
ADD COLUMN "externalAuthorName" TEXT,
ADD COLUMN "source" "CommentSource" NOT NULL DEFAULT 'HUB',
ADD COLUMN "googleCommentId" TEXT,
ADD COLUMN "googleReplyId" TEXT;

CREATE INDEX "ReviewComment_versionId_googleCommentId_idx" ON "ReviewComment"("versionId", "googleCommentId");
