-- Distinguish a removed team member from a temporarily disabled account.
-- Historical assignments and audit references remain intact.
ALTER TABLE users ADD COLUMN deletedAt DATETIME;
CREATE INDEX IF NOT EXISTS idx_users_company_deleted
  ON users(companyId, deletedAt);
