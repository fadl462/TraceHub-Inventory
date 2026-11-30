-- TraceHub subscription plan seed data for Cloudflare D1.
-- Idempotent: rerunning updates the plan definitions by unique code.
-- Prices are USD base prices; regionalPricing retains Ghana/Africa overrides.

INSERT INTO subscription_plans
(id,name,code,description,assetLimit,userLimit,priceMonthly,priceAnnual,currency,regionalPricing,features,isActive,sortOrder,createdAt,updatedAt)
VALUES
('10000000-0000-4000-8000-000000000001','Free','trial','10 assets free for 30 days, evaluate before you commit',10,2,0,0,'USD','{}','["reporting","qr_scanning"]',1,0,CURRENT_TIMESTAMP,CURRENT_TIMESTAMP),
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
