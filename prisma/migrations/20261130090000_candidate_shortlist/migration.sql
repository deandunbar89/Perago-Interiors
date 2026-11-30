ALTER TABLE "Candidate" ADD COLUMN "shortlisted" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Candidate" ADD COLUMN "shortlistedAt" TIMESTAMP(3);
