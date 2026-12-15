-- Compatibility migration: no schema change is required by the Cloudflare Worker.
-- The inspection route updates inspectionScore, condition, and updatedAt.
-- Depreciation uses the existing aiLastCalculatedAt column.
-- Do not add another column to the wide assets table for this Worker release.
SELECT 1;
