-- Key Docs card (pinned files) and pricing restriction.
ALTER TABLE "User" ADD COLUMN "canSeePricing" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Document" ADD COLUMN "pinned" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "PmDocument" ADD COLUMN "pinned" BOOLEAN NOT NULL DEFAULT false;

-- Tenders: add a "Priced BOQ" section right after "BOQ".
UPDATE "CrmCommercialSection" s SET "sortOrder" = s."sortOrder" + 1
FROM "CrmCommercialSection" b
WHERE b."projectId" = s."projectId" AND b."name" = 'BOQ' AND s."sortOrder" > b."sortOrder"
  AND NOT EXISTS (SELECT 1 FROM "CrmCommercialSection" x WHERE x."projectId" = s."projectId" AND x."name" = 'Priced BOQ');

INSERT INTO "CrmCommercialSection" ("id", "projectId", "name", "mode", "sortOrder", "createdAt")
SELECT 'pb' || substr(md5(random()::text || clock_timestamp()::text || p."id"), 1, 23), p."id", 'Priced BOQ', 'MULTIPLE',
       COALESCE((SELECT b."sortOrder" + 1 FROM "CrmCommercialSection" b WHERE b."projectId" = p."id" AND b."name" = 'BOQ' LIMIT 1), 100), NOW()
FROM "Project" p
ON CONFLICT ("projectId", "name") DO NOTHING;

-- PM projects: add "BOQ" and "Priced BOQ" under Commercial.
INSERT INTO "PmDocSubsection" ("id", "pmProjectId", "category", "name", "mode", "sortOrder", "createdAt")
SELECT 'bq' || substr(md5(random()::text || clock_timestamp()::text || p."id"), 1, 23), p."id", 'COMMERCIAL', 'BOQ', 'MULTIPLE', 100, NOW()
FROM "PmProject" p
ON CONFLICT ("pmProjectId", "category", "name") DO NOTHING;

INSERT INTO "PmDocSubsection" ("id", "pmProjectId", "category", "name", "mode", "sortOrder", "createdAt")
SELECT 'pq' || substr(md5(random()::text || clock_timestamp()::text || p."id"), 1, 23), p."id", 'COMMERCIAL', 'Priced BOQ', 'MULTIPLE', 101, NOW()
FROM "PmProject" p
ON CONFLICT ("pmProjectId", "category", "name") DO NOTHING;
