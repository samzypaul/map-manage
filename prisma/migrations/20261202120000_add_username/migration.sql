-- Add a unique username used for sign in (alongside email).
ALTER TABLE "User" ADD COLUMN "username" TEXT;

-- Backfill existing users from the local part of their email.
-- Duplicates get a short id suffix so the unique index can be created.
WITH ranked AS (
  SELECT id,
         lower(regexp_replace(split_part(email, '@', 1), '[^a-zA-Z0-9._]', '', 'g')) AS base,
         row_number() OVER (PARTITION BY lower(split_part(email, '@', 1)) ORDER BY "createdAt") AS rn
  FROM "User"
)
UPDATE "User" u
SET "username" = CASE WHEN r.rn = 1 THEN r.base ELSE r.base || right(u.id, 4) END
FROM ranked r
WHERE u.id = r.id;

ALTER TABLE "User" ALTER COLUMN "username" SET NOT NULL;

CREATE UNIQUE INDEX "User_username_key" ON "User"("username");
