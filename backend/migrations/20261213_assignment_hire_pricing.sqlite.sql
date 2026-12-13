-- Apply to a local SQLite database if it is used for development/testing.
ALTER TABLE assignments ADD COLUMN startDate DATE;
ALTER TABLE assignments ADD COLUMN hireFeeUnitPrice DECIMAL(10,2);
ALTER TABLE assignments ADD COLUMN hireFeeDays INTEGER;

UPDATE assignments
SET startDate = date(assignedAt)
WHERE startDate IS NULL AND assignedAt IS NOT NULL;
