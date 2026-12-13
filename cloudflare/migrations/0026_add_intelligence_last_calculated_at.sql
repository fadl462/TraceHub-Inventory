-- Intentionally a no-op.
-- The intelligence timestamp was included in the original Sequelize schema,
-- but it is not required by the Cloudflare Worker inspection flow.
-- Adding it to existing D1 assets tables can fail on Cloudflare's table-alter
-- path when the table is already wide. Keep intelligence calculation state
-- in the existing calculated metrics and updatedAt; do not alter assets here.
SELECT 1;
