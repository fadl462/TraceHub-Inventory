-- TraceHub subscription plan reconciliation for the existing staging database.
-- IMPORTANT: subscription_plans.code is NOT UNIQUE in the current staging schema.
-- This migration therefore avoids ON CONFLICT(code) and preserves the existing Free Trial ID.

-- 1. Canonicalize the existing free-trial plan code without changing its ID.
UPDATE subscription_plans
SET code = 'trial',
    name = 'Free',
    description = '10 assets free for 30 days, evaluate before you commit',
    assetLimit = 10,
    userLimit = 2,
    priceMonthly = 0,
    priceAnnual = 0,
    currency = 'USD',
    regionalPricing = '{}',
    features = '["reporting","qr_scanning"]',
    isActive = 1,
    sortOrder = 0,
    updatedAt = CURRENT_TIMESTAMP
WHERE code = 'free_trial';

-- 2. Enforce canonical values if the Free plan already uses code 'trial'.
UPDATE subscription_plans
SET name = 'Free',
    description = '10 assets free for 30 days, evaluate before you commit',
    assetLimit = 10,
    userLimit = 2,
    priceMonthly = 0,
    priceAnnual = 0,
    currency = 'USD',
    regionalPricing = '{}',
    features = '["reporting","qr_scanning"]',
    isActive = 1,
    sortOrder = 0,
    updatedAt = CURRENT_TIMESTAMP
WHERE code = 'trial';

-- 3. Update paid plans if they already exist.
UPDATE subscription_plans SET
 name='Essential', description='For small businesses getting off spreadsheets',
 assetLimit=250, userLimit=5, priceMonthly=29, priceAnnual=296, currency='USD',
 regionalPricing='{"ghana":{"monthly":19,"annual":194},"africa":{"monthly":24,"annual":245}}',
 features='["reporting","qr_scanning"]', isActive=1, sortOrder=1, updatedAt=CURRENT_TIMESTAMP
WHERE code='essential';

UPDATE subscription_plans SET
 name='Professional', description='For growing companies with multiple locations',
 assetLimit=2500, userLimit=25, priceMonthly=69, priceAnnual=704, currency='USD',
 regionalPricing='{"ghana":{"monthly":45,"annual":459},"africa":{"monthly":55,"annual":561}}',
 features='["reporting","qr_scanning","api_access","custom_fields","multi_location"]',
 isActive=1, sortOrder=2, updatedAt=CURRENT_TIMESTAMP
WHERE code='professional';

UPDATE subscription_plans SET
 name='Business', description='For organizations running multiple sites at real scale',
 assetLimit=10000, userLimit=100, priceMonthly=179, priceAnnual=1825, currency='USD',
 regionalPricing='{"ghana":{"monthly":99,"annual":1010},"africa":{"monthly":135,"annual":1377}}',
 features='["reporting","qr_scanning","api_access","custom_fields","multi_location","priority_support"]',
 isActive=1, sortOrder=3, updatedAt=CURRENT_TIMESTAMP
WHERE code='business';

UPDATE subscription_plans SET
 name='Enterprise', description='Unlimited scale, custom domain, and a dedicated account team',
 assetLimit=-1, userLimit=-1, priceMonthly=499, priceAnnual=5090, currency='USD',
 regionalPricing='{"ghana":{"monthly":299,"annual":3050},"africa":{"monthly":399,"annual":4070}}',
 features='["reporting","qr_scanning","api_access","custom_fields","multi_location","custom_domain","priority_support"]',
 isActive=1, sortOrder=4, updatedAt=CURRENT_TIMESTAMP
WHERE code='enterprise';

-- 4. Insert missing paid plans only. Explicit IDs are used only for newly inserted rows.
INSERT INTO subscription_plans
(id,name,code,description,assetLimit,userLimit,priceMonthly,priceAnnual,currency,regionalPricing,features,isActive,sortOrder,createdAt,updatedAt)
SELECT '10000000-0000-4000-8000-000000000002','Essential','essential',
 'For small businesses getting off spreadsheets',250,5,29,296,'USD',
 '{"ghana":{"monthly":19,"annual":194},"africa":{"monthly":24,"annual":245}}',
 '["reporting","qr_scanning"]',1,1,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM subscription_plans WHERE code='essential');

INSERT INTO subscription_plans
(id,name,code,description,assetLimit,userLimit,priceMonthly,priceAnnual,currency,regionalPricing,features,isActive,sortOrder,createdAt,updatedAt)
SELECT '10000000-0000-4000-8000-000000000003','Professional','professional',
 'For growing companies with multiple locations',2500,25,69,704,'USD',
 '{"ghana":{"monthly":45,"annual":459},"africa":{"monthly":55,"annual":561}}',
 '["reporting","qr_scanning","api_access","custom_fields","multi_location"]',1,2,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM subscription_plans WHERE code='professional');

INSERT INTO subscription_plans
(id,name,code,description,assetLimit,userLimit,priceMonthly,priceAnnual,currency,regionalPricing,features,isActive,sortOrder,createdAt,updatedAt)
SELECT '10000000-0000-4000-8000-000000000004','Business','business',
 'For organizations running multiple sites at real scale',10000,100,179,1825,'USD',
 '{"ghana":{"monthly":99,"annual":1010},"africa":{"monthly":135,"annual":1377}}',
 '["reporting","qr_scanning","api_access","custom_fields","multi_location","priority_support"]',1,3,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM subscription_plans WHERE code='business');

INSERT INTO subscription_plans
(id,name,code,description,assetLimit,userLimit,priceMonthly,priceAnnual,currency,regionalPricing,features,isActive,sortOrder,createdAt,updatedAt)
SELECT '10000000-0000-4000-8000-000000000005','Enterprise','enterprise',
 'Unlimited scale, custom domain, and a dedicated account team',-1,-1,499,5090,'USD',
 '{"ghana":{"monthly":299,"annual":3050},"africa":{"monthly":399,"annual":4070}}',
 '["reporting","qr_scanning","api_access","custom_fields","multi_location","custom_domain","priority_support"]',1,4,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP
WHERE NOT EXISTS (SELECT 1 FROM subscription_plans WHERE code='enterprise');
