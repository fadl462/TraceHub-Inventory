-- Restore the intelligence timestamp column expected by the asset inspection API.
-- The production/staging D1 database currently lacks this column, although the
-- current initial schema and API code expect it to exist.
ALTER TABLE assets ADD COLUMN intelligenceLastCalculatedAt DATETIME;
