-- TraceHub Inventory is USD-only. Existing non-USD values were confirmed by the
-- product owner to be test/demo data, so standardize their currency labels.
-- Monetary amounts are intentionally unchanged.

UPDATE companies SET currency = 'USD', updatedAt = CURRENT_TIMESTAMP;
UPDATE assets SET currency = 'USD', updatedAt = CURRENT_TIMESTAMP;
UPDATE assignments
SET hireFeeCurrency = CASE WHEN hireFeeAmount IS NULL THEN NULL ELSE 'USD' END,
    updatedAt = CURRENT_TIMESTAMP;
UPDATE disposal_cases
SET finalSaleCurrency = CASE WHEN finalSaleAmount IS NULL THEN NULL ELSE 'USD' END,
    updatedAt = CURRENT_TIMESTAMP;
UPDATE payments SET currency = 'USD', updatedAt = CURRENT_TIMESTAMP;
UPDATE subscription_plans SET currency = 'USD', updatedAt = CURRENT_TIMESTAMP;
