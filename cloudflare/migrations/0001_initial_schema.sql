-- TraceHub Inventory: initial Cloudflare D1 schema

-- Generated from backend/src/models and backend/src/models/index.js.

-- Review this migration before applying it to a production D1 database.

CREATE TABLE `asset_categories` (`id` UUID PRIMARY KEY, `companyId` UUID REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE, `name` VARCHAR(255) NOT NULL, `description` VARCHAR(255), `isGlobal` TINYINT(1) DEFAULT 0, `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `asset_custom_field_values` (`id` UUID PRIMARY KEY, `assetId` UUID NOT NULL REFERENCES `assets` (`id`) ON DELETE CASCADE ON UPDATE CASCADE, `fieldId` UUID NOT NULL REFERENCES `custom_field_definitions` (`id`) ON DELETE CASCADE ON UPDATE CASCADE, `value` TEXT, `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `asset_inspections` (`id` UUID PRIMARY KEY, `assetId` UUID NOT NULL REFERENCES `assets` (`id`) ON DELETE CASCADE ON UPDATE CASCADE, `inspectedByUserId` UUID REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE, `score` DECIMAL(5,2) NOT NULL, `condition` TEXT, `notes` TEXT, `inspectedAt` DATETIME, `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `asset_location_events` (`id` UUID PRIMARY KEY, `assetId` UUID NOT NULL REFERENCES `assets` (`id`) ON DELETE CASCADE ON UPDATE CASCADE, `locationId` UUID REFERENCES `locations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE, `scannedByUserId` UUID REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE, `eventType` TEXT DEFAULT 'scan_in', `deviceLatitude` FLOAT, `deviceLongitude` FLOAT, `note` VARCHAR(255), `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `assets` (`id` UUID PRIMARY KEY, `companyId` UUID NOT NULL REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE, `categoryId` UUID REFERENCES `asset_categories` (`id`) ON DELETE SET NULL ON UPDATE CASCADE, `assetTag` VARCHAR(255) NOT NULL UNIQUE, `qrToken` VARCHAR(255) NOT NULL UNIQUE, `name` VARCHAR(255) NOT NULL, `description` TEXT, `serialNumber` VARCHAR(255), `brand` VARCHAR(255), `model` VARCHAR(255), `color` VARCHAR(255), `manufactureYear` INTEGER, `purchaseDate` DATE, `purchasePrice` DECIMAL(12,2), `currency` VARCHAR(255) DEFAULT 'USD', `barcode` VARCHAR(255), `rfidTag` VARCHAR(255), `supplier` VARCHAR(255), `warrantyExpiry` DATE, `expectedResidualValue` DECIMAL(12,2), `department` VARCHAR(255), `country` VARCHAR(255), `building` VARCHAR(255), `room` VARCHAR(255), `gpsLat` DECIMAL(9,6), `gpsLng` DECIMAL(9,6), `hoursUsed` DECIMAL(12,2) DEFAULT 0, `operatingCycles` INTEGER DEFAULT 0, `mileage` DECIMAL(12,2) DEFAULT 0, `distanceTravelled` DECIMAL(12,2) DEFAULT 0, `fuelUsage` DECIMAL(12,2) DEFAULT 0, `energyConsumption` DECIMAL(12,2) DEFAULT 0, `maintenanceCount` INTEGER DEFAULT 0, `lastMaintenanceDate` DATE, `maintenanceIntervalDaysOverride` INTEGER, `repairCount` INTEGER DEFAULT 0, `downtimeHours` DECIMAL(12,2) DEFAULT 0, `idleTimeHours` DECIMAL(12,2) DEFAULT 0, `failureCount` INTEGER DEFAULT 0, `accidentCount` INTEGER DEFAULT 0, `inspectionScore` DECIMAL(5,2), `calibrationStatus` TEXT DEFAULT 'not_applicable', `installationCost` DECIMAL(12,2) DEFAULT 0, `transportCost` DECIMAL(12,2) DEFAULT 0, `insuranceCost` DECIMAL(12,2) DEFAULT 0, `taxesCost` DECIMAL(12,2) DEFAULT 0, `importDutiesCost` DECIMAL(12,2) DEFAULT 0, `maintenanceCostTotal` DECIMAL(12,2) DEFAULT 0, `repairCostTotal` DECIMAL(12,2) DEFAULT 0, `operationalCostTotal` DECIMAL(12,2) DEFAULT 0, `currentMarketValue` DECIMAL(12,2), `currentReplacementCost` DECIMAL(12,2), `humidity` DECIMAL(5,2), `temperature` DECIMAL(5,2), `dustExposure` TEXT DEFAULT 'low', `outdoorExposure` TINYINT(1) DEFAULT 0, `chemicalExposure` TEXT DEFAULT 'none', `corrosionRisk` TEXT DEFAULT 'low', `weatherConditions` VARCHAR(255), `userRating` DECIMAL(3,1), `technicianRating` DECIMAL(3,1), `assetReliability` DECIMAL(5,2), `usageIntensity` TEXT DEFAULT 'normal', `abuseScore` DECIMAL(5,2) DEFAULT 0, `criticalityScore` DECIMAL(5,2) DEFAULT 50, `maintenanceCompliance` DECIMAL(5,2), `resaleDemand` TEXT DEFAULT 'moderate', `healthScore` DECIMAL(5,2), `healthBreakdown` JSON, `failureProbability30d` DECIMAL(5,2), `failureProbability60d` DECIMAL(5,2), `failureProbability90d` DECIMAL(5,2), `failureProbability180d` DECIMAL(5,2), `riskScore` DECIMAL(5,2), `failureReasons` JSON, `disposalReadinessScore` DECIMAL(5,2), `disposalRecommendation` VARCHAR(255), `disposalBreakdown` JSON, `executiveRecommendation` TEXT, `executiveConfidence` DECIMAL(5,2), `confidenceDetail` JSON, `nextServiceDate` DATE, `nextServiceReason` TEXT, `intelligenceLastCalculatedAt` DATETIME, `depreciationMethod` TEXT DEFAULT 'straight_line', `unitsProductionCapacity` DECIMAL(14,2), `customDepreciationFormula` TEXT, `lifeExpectancyYearsOverride` FLOAT, `aiUsefulLifeYears` FLOAT, `aiScrapValue` DECIMAL(12,2), `aiSuggestedDisposalDate` DATE, `aiEstimatedCurrentValue` DECIMAL(12,2), `aiLastCalculatedAt` DATETIME, `aiOverridden` TINYINT(1) DEFAULT 0, `status` TEXT DEFAULT 'available', `condition` TEXT DEFAULT 'good', `currentLocationId` UUID REFERENCES `locations` (`id`) ON DELETE SET NULL ON UPDATE CASCADE, `freeTextLocation` VARCHAR(255), `photoUrl` VARCHAR(255), `isArchived` TINYINT(1) DEFAULT 0, `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `assignments` (`id` UUID PRIMARY KEY, `companyId` UUID NOT NULL REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE, `assetId` UUID NOT NULL REFERENCES `assets` (`id`) ON DELETE CASCADE ON UPDATE CASCADE, `assignedToUserId` UUID REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE, `externalAssigneeName` VARCHAR(255), `externalAssigneeEmail` VARCHAR(255), `externalAssigneePhone` VARCHAR(255), `assignedByUserId` UUID NOT NULL REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE, `assignedAt` DATETIME NOT NULL, `expectedReturnDate` DATE, `returnedAt` DATETIME, `status` TEXT DEFAULT 'active', `purpose` VARCHAR(255), `notes` TEXT, `reminder3DaySentAt` DATETIME, `reminderDueDaySentAt` DATETIME, `lastOverdueAlertSentAt` DATE, `returnConfirmationToken` VARCHAR(255) UNIQUE, `returnConfirmedAt` DATETIME, `hireFeeAmount` DECIMAL(10,2), `hireFeeCurrency` VARCHAR(255), `hireFeePaid` TINYINT(1) DEFAULT 0, `hireFeePaidAt` DATETIME, `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `audit_logs` (`id` UUID PRIMARY KEY, `companyId` UUID REFERENCES `companies` (`id`) ON DELETE SET NULL ON UPDATE CASCADE, `userId` UUID REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE, `action` VARCHAR(255) NOT NULL, `entityType` VARCHAR(255), `entityId` VARCHAR(255), `ipAddress` VARCHAR(255), `userAgent` VARCHAR(255), `before` TEXT, `after` TEXT, `createdAt` DATETIME NOT NULL);

CREATE TABLE `blog_comments` (`id` UUID PRIMARY KEY, `blogPostId` UUID NOT NULL REFERENCES `blog_posts` (`id`) ON DELETE CASCADE ON UPDATE CASCADE, `authorName` VARCHAR(255) NOT NULL, `authorEmail` VARCHAR(255), `body` TEXT NOT NULL, `isApproved` TINYINT(1) DEFAULT 1, `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `blog_posts` (`id` UUID PRIMARY KEY, `title` VARCHAR(255) NOT NULL, `slug` VARCHAR(255) NOT NULL, `locale` VARCHAR(255) NOT NULL DEFAULT 'en', `excerpt` VARCHAR(255), `bodyHtml` TEXT, `coverImageUrl` VARCHAR(255), `authorName` VARCHAR(255) DEFAULT 'TraceHub Team', `publishedAt` DATETIME, `isPublished` TINYINT(1) DEFAULT 1, `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `cms_pages` (`id` UUID PRIMARY KEY, `title` VARCHAR(255) NOT NULL, `slug` VARCHAR(255) NOT NULL, `locale` VARCHAR(255) NOT NULL DEFAULT 'en', `bodyHtml` TEXT, `showInNav` TINYINT(1) DEFAULT 0, `showInFooter` TINYINT(1) DEFAULT 1, `isPublished` TINYINT(1) DEFAULT 1, `sortOrder` INTEGER DEFAULT 0, `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `companies` (`id` UUID PRIMARY KEY, `name` VARCHAR(255) NOT NULL, `slug` VARCHAR(255) NOT NULL UNIQUE, `type` TEXT NOT NULL DEFAULT 'company', `industry` VARCHAR(255), `logoUrl` VARCHAR(255), `currency` VARCHAR(255) DEFAULT 'USD', `timezone` VARCHAR(255) DEFAULT 'Africa/Accra', `country` VARCHAR(255), `pricingRegion` TEXT NOT NULL DEFAULT 'ghana', `customDomain` VARCHAR(255), `settings` TEXT DEFAULT '{}', `status` TEXT DEFAULT 'trial', `trialEndsAt` DATETIME, `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `coupons` (`id` UUID PRIMARY KEY, `code` VARCHAR(255) NOT NULL UNIQUE, `name` VARCHAR(255) NOT NULL, `discountType` TEXT NOT NULL DEFAULT 'percentage', `discountValue` DECIMAL(10,2) NOT NULL, `usageLimit` INTEGER, `timesUsed` INTEGER DEFAULT 0, `expiresAt` DATETIME, `isActive` TINYINT(1) DEFAULT 1, `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `custom_field_definitions` (`id` UUID PRIMARY KEY, `companyId` UUID NOT NULL REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE, `label` VARCHAR(255) NOT NULL, `key` VARCHAR(255) NOT NULL, `fieldType` TEXT DEFAULT 'text', `options` TEXT DEFAULT '[]', `isRequired` TINYINT(1) DEFAULT 0, `appliesToCategoryId` UUID, `sortOrder` INTEGER DEFAULT 0, `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `depreciation_profiles` (`id` UUID PRIMARY KEY, `categoryId` UUID NOT NULL UNIQUE REFERENCES `asset_categories` (`id`) ON DELETE CASCADE ON UPDATE CASCADE, `usefulLifeYears` FLOAT NOT NULL DEFAULT '5', `scrapValuePercent` FLOAT NOT NULL DEFAULT '10', `depreciationMethod` TEXT DEFAULT 'straight_line', `source` TEXT DEFAULT 'builtin', `sampleSize` INTEGER DEFAULT 0, `lastEstimatedAt` DATETIME, `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `disposal_cases` (`id` UUID PRIMARY KEY, `companyId` UUID NOT NULL REFERENCES `companies` (`id`) ON DELETE NO ACTION ON UPDATE CASCADE, `assetId` UUID NOT NULL REFERENCES `assets` (`id`) ON DELETE CASCADE ON UPDATE CASCADE, `status` TEXT DEFAULT 'flagged', `disposalMethod` TEXT, `engineRecommendation` VARCHAR(255), `engineScore` DECIMAL(5,2), `initiatedByUserId` UUID REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE, `managerReviewedByUserId` UUID REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE, `managerReviewedAt` DATETIME, `managerNotes` TEXT, `financeReviewedByUserId` UUID REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE, `financeReviewedAt` DATETIME, `financeNotes` TEXT, `approvedByUserId` UUID REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE, `approvedAt` DATETIME, `finalSaleAmount` DECIMAL(12,2), `finalSaleCurrency` VARCHAR(255), `disposedAt` DATETIME, `rejectionReason` TEXT, `incidentCountAtDecision` INTEGER, `outcomeEvaluatedAt` DATETIME, `outcomeFailureOccurred` TINYINT(1), `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `doc_articles` (`id` UUID PRIMARY KEY, `title` VARCHAR(255) NOT NULL, `slug` VARCHAR(255) NOT NULL, `locale` VARCHAR(255) NOT NULL DEFAULT 'en', `category` VARCHAR(255) NOT NULL, `sortOrder` INTEGER DEFAULT 0, `categorySortOrder` INTEGER DEFAULT 0, `excerpt` VARCHAR(255), `bodyHtml` TEXT NOT NULL, `isPublished` TINYINT(1) DEFAULT 1, `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `doc_read_progress` (`id` UUID PRIMARY KEY, `userId` UUID NOT NULL, `articleSlug` VARCHAR(255) NOT NULL, `readAt` DATETIME);

CREATE TABLE `faqs` (`id` UUID PRIMARY KEY, `groupKey` VARCHAR(255), `locale` VARCHAR(255) NOT NULL DEFAULT 'en', `question` VARCHAR(255) NOT NULL, `answer` TEXT NOT NULL, `isPublished` TINYINT(1) DEFAULT 1, `sortOrder` INTEGER DEFAULT 0, `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `feature_request_votes` (`id` UUID PRIMARY KEY, `featureRequestId` UUID NOT NULL REFERENCES `feature_requests` (`id`) ON DELETE CASCADE ON UPDATE CASCADE, `userId` UUID NOT NULL, `createdAt` DATETIME NOT NULL);

CREATE TABLE `feature_requests` (`id` UUID PRIMARY KEY, `title` VARCHAR(255) NOT NULL, `description` TEXT, `createdByUserId` UUID REFERENCES `users` (`id`) ON DELETE SET NULL ON UPDATE CASCADE, `createdByCompanyId` UUID, `status` TEXT DEFAULT 'open', `statusNote` TEXT, `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `footer_links` (`id` UUID PRIMARY KEY, `label` VARCHAR(255) NOT NULL, `url` VARCHAR(255) NOT NULL, `group` TEXT NOT NULL DEFAULT 'nav', `isPublished` TINYINT(1) DEFAULT 1, `sortOrder` INTEGER DEFAULT 0, `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `locations` (`id` UUID PRIMARY KEY, `companyId` UUID NOT NULL REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE, `name` VARCHAR(255) NOT NULL, `address` VARCHAR(255), `latitude` FLOAT, `longitude` FLOAT, `geofenceRadiusMeters` INTEGER DEFAULT 100, `isActive` TINYINT(1) DEFAULT 1, `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `newsletter_subscribers` (`id` UUID PRIMARY KEY, `email` VARCHAR(255) NOT NULL UNIQUE, `isActive` TINYINT(1) DEFAULT 1, `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `notifications` (`id` UUID PRIMARY KEY, `companyId` UUID REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE, `userId` UUID REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE, `type` TEXT NOT NULL, `channel` TEXT DEFAULT 'in_app', `title` VARCHAR(255) NOT NULL, `body` TEXT, `isRead` TINYINT(1) DEFAULT 0, `sentAt` DATETIME, `meta` TEXT DEFAULT '{}', `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `password_resets` (`id` UUID PRIMARY KEY, `userId` UUID NOT NULL REFERENCES `users` (`id`) ON DELETE CASCADE ON UPDATE CASCADE, `tokenHash` VARCHAR(255) NOT NULL, `expiresAt` DATETIME NOT NULL, `usedAt` DATETIME, `createdAt` DATETIME NOT NULL);

CREATE TABLE `payments` (`id` UUID PRIMARY KEY, `companyId` UUID NOT NULL REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE, `subscriptionId` UUID REFERENCES `subscriptions` (`id`) ON DELETE CASCADE ON UPDATE CASCADE, `provider` VARCHAR(255) DEFAULT 'flutterwave', `txRef` VARCHAR(255) NOT NULL UNIQUE, `flwTransactionId` VARCHAR(255), `amount` DECIMAL(10,2) NOT NULL, `currency` VARCHAR(255) DEFAULT 'USD', `status` TEXT DEFAULT 'pending', `paymentMethod` VARCHAR(255), `invoiceNumber` VARCHAR(255) UNIQUE, `invoiceUrl` VARCHAR(255), `meta` TEXT DEFAULT '{}', `paidAt` DATETIME, `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `platform_settings` (`id` VARCHAR(255) DEFAULT 'default' PRIMARY KEY, `appName` VARCHAR(255) DEFAULT 'TraceHub Inventory', `logoLightUrl` VARCHAR(255), `logoDarkUrl` VARCHAR(255), `faviconUrl` VARCHAR(255), `smtpHost` VARCHAR(255), `smtpPort` INTEGER, `smtpSecure` TINYINT(1) DEFAULT 0, `smtpUser` VARCHAR(255), `smtpPasswordEncrypted` TEXT, `smtpSenderName` VARCHAR(255) DEFAULT 'TraceHub Inventory', `lastCronRunAt` DATETIME, `flwMode` TEXT DEFAULT 'sandbox', `flwPublicKey` VARCHAR(255), `flwSecretKeyEncrypted` TEXT, `flwEncryptionKeyEncrypted` TEXT, `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `site_content` (`id` VARCHAR(255) DEFAULT 'default' PRIMARY KEY, `heroEyebrow` VARCHAR(255) DEFAULT 'Asset & inventory management', `heroHeadline` VARCHAR(255) DEFAULT 'Know where every asset is, always.', `heroSubheadline` TEXT DEFAULT 'Register equipment in seconds, let AI propose disposal timelines, assign gear to your team, and track it all with a simple scan — no hardware required.', `heroCtaText` VARCHAR(255) DEFAULT 'Start free — 10 assets, 30 days', `heroCtaLink` VARCHAR(255) DEFAULT '/register', `heroSecondaryCtaText` VARCHAR(255) DEFAULT 'See how it works', `heroImageUrl` VARCHAR(255), `loginTagline` VARCHAR(255) DEFAULT 'Know where every asset is, always.', `loginHighlight1` VARCHAR(255) DEFAULT 'Your first 10 assets are free', `loginHighlight2` VARCHAR(255) DEFAULT 'No hardware, no setup fees', `footerDescription` VARCHAR(255) DEFAULT 'Precision asset tracking, built for real operations.', `footerCopyright` VARCHAR(255) DEFAULT 'TraceHub Inventory. All rights reserved.', `footerNewsletterEnabled` TINYINT(1) DEFAULT 1, `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `subscription_plans` (`id` UUID PRIMARY KEY, `name` VARCHAR(255) NOT NULL, `code` VARCHAR(255) NOT NULL UNIQUE, `description` VARCHAR(255), `assetLimit` INTEGER NOT NULL DEFAULT 10, `userLimit` INTEGER NOT NULL DEFAULT 2, `priceMonthly` DECIMAL(10,2) NOT NULL DEFAULT 0, `priceAnnual` DECIMAL(10,2) NOT NULL DEFAULT 0, `currency` VARCHAR(255) DEFAULT 'USD', `regionalPricing` TEXT DEFAULT '{}', `features` TEXT DEFAULT '[]', `isActive` TINYINT(1) DEFAULT 1, `sortOrder` INTEGER DEFAULT 0, `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `subscriptions` (`id` UUID PRIMARY KEY, `companyId` UUID NOT NULL REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE, `planId` UUID NOT NULL REFERENCES `subscription_plans` (`id`) ON DELETE CASCADE ON UPDATE CASCADE, `billingCycle` TEXT DEFAULT 'trial', `status` TEXT DEFAULT 'trialing', `startDate` DATETIME NOT NULL, `currentPeriodEnd` DATETIME NOT NULL, `cancelAtPeriodEnd` TINYINT(1) DEFAULT 0, `flwPlanId` VARCHAR(255), `flwSubscriptionId` VARCHAR(255), `lastPaymentFailedAt` DATETIME, `paymentFailureCount` INTEGER DEFAULT 0, `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `testimonials` (`id` UUID PRIMARY KEY, `groupKey` VARCHAR(255), `locale` VARCHAR(255) NOT NULL DEFAULT 'en', `quote` TEXT NOT NULL, `authorName` VARCHAR(255) NOT NULL, `authorRole` VARCHAR(255), `companyName` VARCHAR(255), `avatarUrl` VARCHAR(255), `isPublished` TINYINT(1) DEFAULT 1, `sortOrder` INTEGER DEFAULT 0, `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE TABLE `users` (`id` UUID PRIMARY KEY, `companyId` UUID REFERENCES `companies` (`id`) ON DELETE CASCADE ON UPDATE CASCADE, `firstName` VARCHAR(255) NOT NULL, `lastName` VARCHAR(255) NOT NULL, `email` VARCHAR(255) NOT NULL UNIQUE, `phone` VARCHAR(255), `passwordHash` VARCHAR(255) NOT NULL, `role` TEXT NOT NULL DEFAULT 'staff', `permissions` TEXT DEFAULT '{}', `isActive` TINYINT(1) DEFAULT 1, `isEmailVerified` TINYINT(1) DEFAULT 0, `mustChangePassword` TINYINT(1) DEFAULT 0, `lastLoginAt` DATETIME, `avatarUrl` VARCHAR(255), `twoFactorEnabled` TINYINT(1) DEFAULT 0, `twoFactorSecret` VARCHAR(255), `createdAt` DATETIME NOT NULL, `updatedAt` DATETIME NOT NULL);

CREATE UNIQUE INDEX `asset_categories_company_id_name` ON `asset_categories` (`companyId`, `name`);

CREATE UNIQUE INDEX `asset_custom_field_values_asset_id_field_id` ON `asset_custom_field_values` (`assetId`, `fieldId`);

CREATE INDEX `asset_inspections_asset_id` ON `asset_inspections` (`assetId`);

CREATE INDEX `asset_location_events_asset_id` ON `asset_location_events` (`assetId`);

CREATE INDEX `assets_company_id` ON `assets` (`companyId`);

CREATE INDEX `assets_company_id_status` ON `assets` (`companyId`, `status`);

CREATE INDEX `assignments_company_id_status` ON `assignments` (`companyId`, `status`);

CREATE INDEX `blog_comments_blog_post_id` ON `blog_comments` (`blogPostId`);

CREATE UNIQUE INDEX `blog_posts_slug_locale` ON `blog_posts` (`slug`, `locale`);

CREATE UNIQUE INDEX `cms_pages_slug_locale` ON `cms_pages` (`slug`, `locale`);

CREATE UNIQUE INDEX `custom_field_definitions_company_id_key` ON `custom_field_definitions` (`companyId`, `key`);

CREATE INDEX `disposal_cases_asset_id` ON `disposal_cases` (`assetId`);

CREATE INDEX `disposal_cases_company_id` ON `disposal_cases` (`companyId`);

CREATE INDEX `disposal_cases_status` ON `disposal_cases` (`status`);

CREATE INDEX `doc_articles_category` ON `doc_articles` (`category`);

CREATE UNIQUE INDEX `doc_articles_slug_locale` ON `doc_articles` (`slug`, `locale`);

CREATE UNIQUE INDEX `doc_read_progress_user_id_article_slug` ON `doc_read_progress` (`userId`, `articleSlug`);

CREATE UNIQUE INDEX `feature_request_votes_feature_request_id_user_id` ON `feature_request_votes` (`featureRequestId`, `userId`);

