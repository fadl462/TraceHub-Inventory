-- Tenant-managed category and location hierarchies.
ALTER TABLE asset_categories ADD COLUMN parentId TEXT REFERENCES asset_categories(id) ON DELETE SET NULL;
ALTER TABLE asset_categories ADD COLUMN isActive INTEGER NOT NULL DEFAULT 1;
ALTER TABLE asset_categories ADD COLUMN sortOrder INTEGER NOT NULL DEFAULT 0;
ALTER TABLE locations ADD COLUMN parentId TEXT REFERENCES locations(id) ON DELETE SET NULL;
ALTER TABLE locations ADD COLUMN locationType TEXT NOT NULL DEFAULT 'site';
CREATE INDEX IF NOT EXISTS idx_asset_categories_company_parent ON asset_categories(companyId, parentId, isActive);
CREATE INDEX IF NOT EXISTS idx_locations_company_parent ON locations(companyId, parentId, isActive);
