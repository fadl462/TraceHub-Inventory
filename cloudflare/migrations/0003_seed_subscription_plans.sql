-- TraceHub subscription plan reconciliation for the existing staging database.
-- Preserves the existing Free Trial primary key and existing subscription references.
-- Safe to re-run: the four paid tiers upsert by their unique plan code.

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

-- 2. Also enforce the same canonical values if the plan was already called trial.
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

-- 3. Insert or update the four paid tiers.
INSERT INTO subscription_plans
(id,name,code,description,assetLimit,userLimit,priceMonthly,priceAnnual,currency,regionalPricing,features,isActive,sortOrder,createdAt,updatedAt)
VALUES
('10000000-0000-4000-8000-000000000002','Essential','essential','For small businesses getting off spreadsheets',250,5,29,296,'USD','{"ghana":{"monthly":19,"annual":194},"africa":{"monthly":24,"annual":245}}','["reporting","qr_scanning"]',1,1,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
('10000000-0000-4000-8000-000000000003','Professional','professional','For growing companies with multiple locations',2500,25,69,704,'USD','{"ghana":{"monthly":45,"annual":459},"africa":{"monthly":55,"annual":561}}','["reporting","qr_scanning","api_access","custom_fields","multi_location"]',1,2,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
('10000000-0000-4000-8000-000000000004','Business','business','For organizations running multiple sites at real scale',10000,100,179,1825,'USD','{"ghana":{"monthly":99,"annual":1010},"africa":{"monthly":135,"annual":1377}}','["reporting","qr_scanning","api_access","custom_fields","multi_location","priority_support"]',1,3,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
('10000000-0000-4000-8000-000000000005','Enterprise','enterprise','Unlimited scale, custom domain, and a dedicated account team',-1,-1,499,5090,'USD','{"ghana":{"monthly":299,"annual":3050},"africa":{"monthly":399,"annual":4070}}','["reporting","qr_scanning","api_access","custom_fields","multi_location","custom_domain","priority_support"]',1,4,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP)
ON CONFLICT(code) DO UPDATE SET
 name=excluded.name,
 description=excluded.description,
 assetLimit=excluded.assetLimit,
 userLimit=excluded.userLimit,
 priceMonthly=excluded.priceMonthly,
 priceAnnual=excluded.priceAnnual,
 currency=excluded.currency,
 regionalPricing=excluded.regionalPricing,
 features=excluded.features,
 isActive=excluded.isActive,
 sortOrder=excluded.sortOrder,
 updatedAt=CURRENT_TIMESTAMP;
