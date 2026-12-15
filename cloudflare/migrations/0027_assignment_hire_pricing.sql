-- Store the rental period and the daily rate used to calculate the hire total.
-- Existing hireFeeAmount values are preserved as historical totals.
ALTER TABLE assignments ADD COLUMN startDate DATE;
ALTER TABLE assignments ADD COLUMN hireFeeUnitPrice DECIMAL(10,2);
ALTER TABLE assignments ADD COLUMN hireFeeDays INTEGER;

-- Backfill startDate for existing records from the original assignment timestamp.
UPDATE assignments
SET startDate = date(assignedAt)
WHERE startDate IS NULL AND assignedAt IS NOT NULL;
