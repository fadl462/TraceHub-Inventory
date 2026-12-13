-- Apply to the Sequelize/PostgreSQL database before deploying the updated API.
ALTER TABLE "assignments" ADD COLUMN IF NOT EXISTS "startDate" DATE;
ALTER TABLE "assignments" ADD COLUMN IF NOT EXISTS "hireFeeUnitPrice" DECIMAL(10,2);
ALTER TABLE "assignments" ADD COLUMN IF NOT EXISTS "hireFeeDays" INTEGER;

UPDATE "assignments"
SET "startDate" = CAST("assignedAt" AS DATE)
WHERE "startDate" IS NULL AND "assignedAt" IS NOT NULL;
