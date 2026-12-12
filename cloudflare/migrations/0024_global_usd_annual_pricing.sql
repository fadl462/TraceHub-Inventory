-- TraceHub global pricing: one USD price list, no geography-based overrides.
-- Annual billing is priced at ten monthly payments (two months free).
UPDATE subscription_plans SET
  priceAnnual = CASE code
    WHEN 'trial' THEN 0
    WHEN 'essential' THEN 290
    WHEN 'professional' THEN 690
    WHEN 'business' THEN 1790
    WHEN 'enterprise' THEN 4990
    ELSE ROUND(priceMonthly * 10, 2)
  END,
  regionalPricing = '{}',
  currency = 'USD',
  updatedAt = CURRENT_TIMESTAMP;

UPDATE platform_settings SET appName='TraceHub Inventory', logoLightUrl='/branding/tracehub-logo-horizontal.png', logoDarkUrl='/branding/tracehub-logo-horizontal-white.png', faviconUrl='/branding/tracehub-icon.png', updatedAt=CURRENT_TIMESTAMP WHERE id='default';
