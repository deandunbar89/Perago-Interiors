-- Decisions Log: a Documents category on tenders, and an Operations section on PM projects.
ALTER TYPE "DocCategory" ADD VALUE IF NOT EXISTS 'DECISIONS_LOG';

INSERT INTO "PmDocSubsection" ("id", "pmProjectId", "category", "name", "mode", "sortOrder", "createdAt")
SELECT 'dl' || substr(md5(random()::text || clock_timestamp()::text || p."id"), 1, 23), p."id", 'OPERATIONS', 'Decisions Log', 'MULTIPLE', -1, NOW()
FROM "PmProject" p
ON CONFLICT ("pmProjectId", "category", "name") DO NOTHING;
