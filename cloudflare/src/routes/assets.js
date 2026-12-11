const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
});
const makeTag = () => `TH-${new Date().getUTCFullYear()}-${crypto.randomUUID().slice(0, 8).toUpperCase()}`;
// D1 limits a result set to 100 columns. The assets table currently has
// more than 100 columns, so never select a.* together with joined metadata.
// Fetch at most 90 asset columns alongside the four category/location fields,
// then fetch any remaining asset columns in a second, bounded query.
async function selectAssetRows(env, whereSql, binds = [], suffix = "") {
  const schema = await env.DB.prepare("PRAGMA table_info(assets)").all();
  const assetColumns = (schema.results || []).map(column => column.name);
  if (!assetColumns.length) return [];
  const primaryColumns = assetColumns.slice(0, 90);
  const extraColumns = assetColumns.slice(90);
  const selectList = primaryColumns.map(column => `a."${column.replace(/"/g, '""')}"`).join(", ");
  const query = `SELECT ${selectList},
      c.name AS categoryName, c.description AS categoryDescription,
      l.name AS locationName, l.address AS locationAddress
    FROM assets a
    LEFT JOIN asset_categories c ON c.id = a.categoryId
    LEFT JOIN locations l ON l.id = a.currentLocationId
    WHERE ${whereSql} ${suffix}`;
  const result = await env.DB.prepare(query).bind(...binds).all();
  const rows = result.results || [];
  if (rows.length && extraColumns.length) {
    const ids = rows.map(row => row.id);
    const placeholders = ids.map(() => "?").join(",");
    const extras = await env.DB.prepare(
      `SELECT id, ${extraColumns.map(column => `"${column.replace(/"/g, '""')}"`).join(", ")}
       FROM assets WHERE id IN (${placeholders})`
    ).bind(...ids).all();
    const byId = new Map((extras.results || []).map(row => [row.id, row]));
    for (const row of rows) {
      const extra = byId.get(row.id);
      if (extra) for (const column of extraColumns) row[column] = extra[column];
    }
  }
  return rows;
}
function presentAsset(row) {
  if (!row) return null;
  const { categoryName, categoryDescription, locationName, locationAddress, ...asset } = row;
  return {
    ...asset,
    AssetCategory: asset.categoryId ? { id: asset.categoryId, name: categoryName, description: categoryDescription } : null,
    Location: asset.currentLocationId ? { id: asset.currentLocationId, name: locationName, address: locationAddress } : null,
  };
}
async function listCategories(env, user) {
  const { results = [] } = await env.DB.prepare(`SELECT c.id,c.companyId,c.name,c.description,c.isGlobal,c.parentId,
    COALESCE(c.isActive,1) AS isActive,c.sortOrder,p.usefulLifeYears,p.scrapValuePercent
    FROM asset_categories c LEFT JOIN depreciation_profiles p ON p.categoryId=c.id
    WHERE (c.companyId=? OR c.isGlobal=1) AND COALESCE(c.isActive,1)=1
    ORDER BY c.sortOrder ASC,c.name COLLATE NOCASE`).bind(user.companyId).all();
  return json({ categories: results.map(c => ({
    id: c.id, companyId: c.companyId, name: c.name, description: c.description,
    isGlobal: Boolean(c.isGlobal), parentId: c.parentId || null, isActive: Boolean(c.isActive), sortOrder: Number(c.sortOrder || 0),
    DepreciationProfile: c.usefulLifeYears == null ? null : {
      usefulLifeYears: Number(c.usefulLifeYears), scrapValuePercent: Number(c.scrapValuePercent),
    },
  })) });
}
async function manageCategories(request, env, user, url) {
  if (!user.companyId) return json({ error: "Company context required" }, 403);
  if (user.role !== "company_admin") return json({ error: "Company administrator permission required" }, 403);
  const now = new Date().toISOString();
  if (url.pathname === "/api/categories/seed-defaults" && request.method === "POST") {
    const defaults = {
      "IT & Technology Equipment": ["Laptops","Desktop Computers","Servers","Tablets","Smartphones","Monitors & Displays","Printers & Scanners","Projectors","Computer Accessories","Networking Equipment","Storage Devices","UPS & Power Backup","Telecommunications Equipment"],
      "Office Equipment & Electronics": ["Photocopiers","Telephones","Television Sets","Audio Equipment","Video Conferencing Equipment","Cameras & Photography Equipment","Shredders","Presentation Equipment"],
      "Furniture & Fixtures": ["Office Desks","Office Chairs","Conference Tables","Filing Cabinets","Storage Cabinets","Shelving Units","Workstations","Partitions","Safes"],
      "Vehicles & Transport": ["Cars","SUVs","Pickup Trucks","Buses & Minibuses","Trucks","Motorcycles","Bicycles","Trailers","Forklifts"],
      "Machinery & Industrial Equipment": ["Manufacturing Machinery","Processing Equipment","Packaging Machinery","Generators","Compressors","Pumps","Welding Equipment","Workshop Machinery"],
      "Electrical & Power Equipment": ["Transformers","Solar Panels","Inverters","Batteries","Voltage Regulators","Electrical Panels","Power Distribution Units","Lighting Equipment"],
      "Tools & Maintenance Equipment": ["Hand Tools","Power Tools","Measuring Instruments","Diagnostic Tools","Workshop Tools","Gardening Equipment","Safety & Protective Equipment"],
      "Medical & Laboratory Equipment": ["Diagnostic Equipment","Medical Devices","Laboratory Equipment","Testing Instruments","Medical Furniture","Patient Monitoring Equipment","First Aid Equipment"],
      "Communication & Media Equipment": ["Digital Cameras","Video Cameras","Microphones","Speakers","Audio Mixers","Broadcasting Equipment","Radio Equipment","Recording Equipment"],
      "Security & Safety Equipment": ["CCTV Cameras","Access Control Systems","Biometric Devices","Fire Extinguishers","Fire Detection Systems","Alarm Systems","Safety Signage","Personal Protective Equipment"],
      "Building, Facilities & Infrastructure": ["Air Conditioners","Refrigerators & Freezers","Water Dispensers","Water Pumps","HVAC Equipment","Elevators & Lifts","Building Installations","Sanitary Equipment"],
      "Kitchen & Household Equipment": ["Cookers","Microwaves","Kettles","Blenders","Coffee Machines","Washing Machines","Dryers","Vacuum Cleaners"],
      "Agriculture & Outdoor Equipment": ["Tractors","Agricultural Machinery","Irrigation Equipment","Sprayers","Harvesting Equipment","Farm Tools","Lawn Mowers"],
      "Education, Recreation & General Assets": ["Books & Reference Materials","Sports Equipment","Musical Instruments","Training Equipment","Educational Materials","Signage & Branding Materials","Other Tangible Assets"],
      "Inventory, Stock & Consumables": ["Stationery","Printing Materials","Toner & Ink","Cleaning Supplies","Maintenance Supplies","Spare Parts","Packaging Materials","Uniforms","General Consumables"],
    };
    let inserted = 0;
    for (const [parentName, children] of Object.entries(defaults)) {
      let parent = await env.DB.prepare("SELECT id FROM asset_categories WHERE companyId=? AND lower(name)=lower(?) LIMIT 1").bind(user.companyId,parentName).first();
      if (!parent) {
        const id = crypto.randomUUID();
        await env.DB.prepare(`INSERT INTO asset_categories (id,companyId,name,description,isGlobal,parentId,isActive,sortOrder,createdAt,updatedAt) VALUES (?,?,?,NULL,0,NULL,1,0,?,?)`).bind(id,user.companyId,parentName,now,now).run();
        parent = { id }; inserted++;
      }
      for (const childName of children) {
        const exists = await env.DB.prepare("SELECT id FROM asset_categories WHERE companyId=? AND lower(name)=lower(?) LIMIT 1").bind(user.companyId,childName).first();
        if (exists) continue;
        await env.DB.prepare(`INSERT INTO asset_categories (id,companyId,name,description,isGlobal,parentId,isActive,sortOrder,createdAt,updatedAt) VALUES (?,?,?,NULL,0,?,1,0,?,?)`).bind(crypto.randomUUID(),user.companyId,childName,parent.id,now,now).run();
        inserted++;
      }
    }
    return json({ success:true, inserted, message: inserted ? `${inserted} recommended categories added.` : "Recommended categories are already present." });
  }
  if (url.pathname === "/api/categories" && request.method === "POST") {
    let body; try { body = await request.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }
    const name = String(body?.name || "").trim().slice(0, 120);
    const description = String(body?.description || "").trim().slice(0, 255) || null;
    const parentId = body?.parentId || null;
    if (!name) return json({ error: "Category name is required" }, 400);
    if (parentId) {
      const parent = await env.DB.prepare("SELECT id FROM asset_categories WHERE id=? AND companyId=? AND COALESCE(isActive,1)=1").bind(parentId, user.companyId).first();
      if (!parent) return json({ error: "Parent category is unavailable" }, 400);
    }
    const duplicate = await env.DB.prepare("SELECT id FROM asset_categories WHERE companyId=? AND lower(name)=lower(?)").bind(user.companyId, name).first();
    if (duplicate) return json({ error: "A category with this name already exists" }, 409);
    const id = crypto.randomUUID();
    await env.DB.prepare(`INSERT INTO asset_categories (id,companyId,name,description,isGlobal,parentId,isActive,sortOrder,createdAt,updatedAt)
      VALUES (?,?,?,?,0,?,1,0,?,?)`).bind(id, user.companyId, name, description, parentId, now, now).run();
    return json({ category: { id, companyId: user.companyId, name, description, parentId, isGlobal: false, isActive: true } }, 201);
  }
  const match = url.pathname.match(/^\/api\/categories\/([^/]+)$/);
  if (match && request.method === "PATCH") {
    let body; try { body = await request.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }
    const current = await env.DB.prepare("SELECT id FROM asset_categories WHERE id=? AND companyId=? AND isGlobal=0").bind(match[1], user.companyId).first();
    if (!current) return json({ error: "Category not found" }, 404);
    const name = String(body?.name || "").trim().slice(0, 120);
    if (!name) return json({ error: "Category name is required" }, 400);
    const duplicate = await env.DB.prepare("SELECT id FROM asset_categories WHERE companyId=? AND lower(name)=lower(?) AND id<>? LIMIT 1").bind(user.companyId,name,match[1]).first();
    if (duplicate) return json({ error: "A category with this name already exists" }, 409);
    const parentId = body.parentId || null;
    if (parentId === match[1]) return json({ error: "A category cannot be its own parent" }, 400);
    if (parentId) {
      const parent = await env.DB.prepare("SELECT id FROM asset_categories WHERE id=? AND companyId=? AND isGlobal=0").bind(parentId, user.companyId).first();
      if (!parent) return json({ error: "Parent category is unavailable" }, 400);
      const cycle = await env.DB.prepare(`WITH RECURSIVE descendants(id) AS (
        SELECT id FROM asset_categories WHERE parentId=? AND companyId=?
        UNION ALL SELECT c.id FROM asset_categories c JOIN descendants d ON c.parentId=d.id WHERE c.companyId=?
      ) SELECT id FROM descendants WHERE id=? LIMIT 1`).bind(match[1],user.companyId,user.companyId,parentId).first();
      if (cycle) return json({ error: "A category cannot be moved beneath one of its own subcategories" }, 400);
    }
    await env.DB.prepare(`UPDATE asset_categories SET name=?,description=?,parentId=?,updatedAt=? WHERE id=? AND companyId=?`)
      .bind(name, String(body.description || "").trim().slice(0,255) || null, parentId, now, match[1], user.companyId).run();
    return json({ success: true });
  }
  if (match && request.method === "DELETE") {
    const used = await env.DB.prepare("SELECT COUNT(*) AS count FROM assets WHERE categoryId=? AND companyId=?").bind(match[1], user.companyId).first();
    const children = await env.DB.prepare("SELECT COUNT(*) AS count FROM asset_categories WHERE parentId=? AND companyId=? AND COALESCE(isActive,1)=1").bind(match[1], user.companyId).first();
    if (Number(used?.count || 0) || Number(children?.count || 0)) {
      await env.DB.prepare("UPDATE asset_categories SET isActive=0,updatedAt=? WHERE id=? AND companyId=?").bind(now, match[1], user.companyId).run();
      return json({ success: true, archived: true, message: "Category deactivated because assets or subcategories depend on it." });
    }
    await env.DB.prepare("DELETE FROM asset_categories WHERE id=? AND companyId=? AND isGlobal=0").bind(match[1], user.companyId).run();
    return json({ success: true });
  }
  return json({ error: "Not found" }, 404);
}
async function listLocations(env, user) {
  const { results = [] } = await env.DB.prepare(`SELECT * FROM locations
    WHERE companyId=? AND COALESCE(isActive,1)=1 ORDER BY name COLLATE NOCASE`).bind(user.companyId).all();
  return json({ locations: results });
}
async function manageLocations(request, env, user, url) {
  if (!user.companyId) return json({ error: "Company context required" }, 403);
  if (user.role !== "company_admin") return json({ error: "Company administrator permission required" }, 403);
  const now = new Date().toISOString();
  const match = url.pathname.match(/^\/api\/locations\/([^/]+)$/);
  if (request.method === "POST" && url.pathname === "/api/locations") {
    let body; try { body = await request.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }
    const name = String(body?.name || "").trim().slice(0, 120);
    if (!name) return json({ error: "Location name is required" }, 400);
    const parentId = body.parentId || null;
    if (parentId && !await env.DB.prepare("SELECT id FROM locations WHERE id=? AND companyId=? AND COALESCE(isActive,1)=1").bind(parentId,user.companyId).first()) return json({ error: "Parent location is unavailable" }, 400);
    const id = crypto.randomUUID();
    const lat = body.latitude == null || body.latitude === "" ? null : Number(body.latitude);
    const lng = body.longitude == null || body.longitude === "" ? null : Number(body.longitude);
    if ((lat !== null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) || (lng !== null && (!Number.isFinite(lng) || lng < -180 || lng > 180))) return json({ error: "Invalid map coordinates" }, 400);
    await env.DB.prepare(`INSERT INTO locations (id,companyId,name,address,latitude,longitude,geofenceRadiusMeters,isActive,parentId,locationType,createdAt,updatedAt)
      VALUES (?,?,?,?,?,?,100,1,?,?,?,?)`).bind(id,user.companyId,name,String(body.address||"").trim()||null,lat,lng,parentId,String(body.locationType||"site").slice(0,40),now,now).run();
    return json({ location: { id, companyId:user.companyId, name, address:body.address||null, latitude:lat, longitude:lng, parentId, locationType:body.locationType||"site", isActive:1 } }, 201);
  }
  if (match && request.method === "PATCH") {
    let body; try { body = await request.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }
    const current = await env.DB.prepare("SELECT id FROM locations WHERE id=? AND companyId=?").bind(match[1],user.companyId).first();
    if (!current) return json({ error: "Location not found" }, 404);
    const name = String(body?.name||"").trim().slice(0,120);
    if (!name) return json({ error: "Location name is required" }, 400);
    const parentId = body.parentId || null;
    if (parentId === match[1]) return json({ error: "A location cannot be its own parent" }, 400);
    if (parentId && !await env.DB.prepare("SELECT id FROM locations WHERE id=? AND companyId=?").bind(parentId,user.companyId).first()) return json({ error: "Parent location is unavailable" }, 400);
    if (parentId) {
      const cycle = await env.DB.prepare(`WITH RECURSIVE descendants(id) AS (
        SELECT id FROM locations WHERE parentId=? AND companyId=?
        UNION ALL SELECT l.id FROM locations l JOIN descendants d ON l.parentId=d.id WHERE l.companyId=?
      ) SELECT id FROM descendants WHERE id=? LIMIT 1`).bind(match[1],user.companyId,user.companyId,parentId).first();
      if (cycle) return json({ error: "A location cannot be moved beneath one of its own sublocations" }, 400);
    }
    const lat = body.latitude == null || body.latitude === "" ? null : Number(body.latitude);
    const lng = body.longitude == null || body.longitude === "" ? null : Number(body.longitude);
    if ((lat !== null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) || (lng !== null && (!Number.isFinite(lng) || lng < -180 || lng > 180))) return json({ error: "Invalid map coordinates" }, 400);
    await env.DB.prepare(`UPDATE locations SET name=?,address=?,latitude=?,longitude=?,parentId=?,locationType=?,updatedAt=? WHERE id=? AND companyId=?`)
      .bind(name,String(body.address||"").trim()||null,lat,lng,parentId,String(body.locationType||"site").slice(0,40),now,match[1],user.companyId).run();
    return json({ success:true });
  }
  if (match && request.method === "DELETE") {
    const linked = await env.DB.prepare("SELECT COUNT(*) AS count FROM assets WHERE currentLocationId=? AND companyId=?").bind(match[1],user.companyId).first();
    const children = await env.DB.prepare("SELECT COUNT(*) AS count FROM locations WHERE parentId=? AND companyId=? AND COALESCE(isActive,1)=1").bind(match[1],user.companyId).first();
    if (Number(linked?.count||0) || Number(children?.count||0)) {
      await env.DB.prepare("UPDATE locations SET isActive=0,updatedAt=? WHERE id=? AND companyId=?").bind(now,match[1],user.companyId).run();
      return json({ success:true, archived:true, message:"Location deactivated to preserve linked assets and location history." });
    }
    await env.DB.prepare("DELETE FROM locations WHERE id=? AND companyId=?").bind(match[1],user.companyId).run();
    return json({ success:true });
  }
  return json({ error:"Not found" },404);
}
async function listAssets(env, url, user) {
  if (!user?.companyId) return json({ error: "Company context required" }, 403);
  const clauses = ["a.companyId=?", "COALESCE(a.isArchived,0)=0"];
  const values = [user.companyId];
  for (const [key, column] of [["status", "a.status"], ["categoryId", "a.categoryId"], ["locationId", "a.currentLocationId"]]) {
    const value = url.searchParams.get(key);
    if (value) { clauses.push(`${column}=?`); values.push(value); }
  }
  const search = url.searchParams.get("search");
  if (search) {
    clauses.push("(a.name LIKE ? OR a.assetTag LIKE ? OR a.serialNumber LIKE ? OR a.brand LIKE ? OR a.model LIKE ?)");
    const term = `%${search.slice(0, 100)}%`;
    values.push(term, term, term, term, term);
  }
  const page = Math.max(1, Number(url.searchParams.get("page")) || 1);
  const pageSize = Math.min(100, Math.max(1, Number(url.searchParams.get("pageSize")) || 25));
  const offset = (page - 1) * pageSize;
  const where = clauses.join(" AND ");

  // Keep the listing query deliberately narrow. The assets table contains well
  // over 100 intelligence/telemetry columns; selecting the whole record can hit
  // D1's result-column limit and make the UI look like there are no assets.
  // Detail pages can still use selectAssetRows for the full asset record.
  const [rows, count] = await Promise.all([
    env.DB.prepare(`SELECT a.id,a.name,a.brand,a.model,a.assetTag,a.categoryId,
      a.currentLocationId,a.freeTextLocation,a.status,a.healthScore,
      a.failureProbability180d,a.disposalRecommendation,a.aiEstimatedCurrentValue,
      a.currency,a.createdAt,a.updatedAt,
      c.name AS categoryName,c.description AS categoryDescription,
      l.name AS locationName,l.address AS locationAddress
      FROM assets a
      LEFT JOIN asset_categories c ON c.id=a.categoryId
      LEFT JOIN locations l ON l.id=a.currentLocationId
      WHERE ${where} ORDER BY a.createdAt DESC LIMIT ? OFFSET ?`)
      .bind(...values, pageSize, offset).all(),
    env.DB.prepare(`SELECT COUNT(*) AS total FROM assets a WHERE ${where}`).bind(...values).first(),
  ]);
  const total = Number(count?.total || 0);
  const assets = (rows.results || []).map(row => ({
    id: row.id, name: row.name, brand: row.brand, model: row.model,
    assetTag: row.assetTag, categoryId: row.categoryId,
    currentLocationId: row.currentLocationId, freeTextLocation: row.freeTextLocation,
    status: row.status || "available", healthScore: row.healthScore,
    failureProbability180d: row.failureProbability180d,
    disposalRecommendation: row.disposalRecommendation,
    aiEstimatedCurrentValue: row.aiEstimatedCurrentValue,
    currency: row.currency || "USD", createdAt: row.createdAt, updatedAt: row.updatedAt,
    AssetCategory: row.categoryId ? { id: row.categoryId, name: row.categoryName, description: row.categoryDescription } : null,
    Location: row.currentLocationId ? { id: row.currentLocationId, name: row.locationName, address: row.locationAddress } : null,
  }));
  return json({ assets, total, page, pageSize, totalPages: Math.ceil(total / pageSize) });
}
async function createAsset(request, env, user) {
  if (!user.companyId) return json({ error: "Company context required" }, 403);
  if (!["company_admin", "manager", "staff", "super_admin"].includes(user.role)) return json({ error: "Not authorized" }, 403);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }
  if (!body || !String(body.name || "").trim()) return json({ error: "Asset name is required" }, 400);
  const plan = await env.DB.prepare(`SELECT p.assetLimit FROM subscriptions s
    JOIN subscription_plans p ON p.id=s.planId WHERE s.companyId=?
    AND s.status IN ('trialing','active') ORDER BY s.createdAt DESC LIMIT 1`).bind(user.companyId).first();
  // A negative plan limit means unlimited. Do not clamp -1 to one asset.
  const limit = Number(plan?.assetLimit ?? env.TRIAL_ASSET_LIMIT ?? 10);
  if (Number.isFinite(limit) && limit >= 0) {
    const count = await env.DB.prepare("SELECT COUNT(*) AS total FROM assets WHERE companyId=? AND COALESCE(isArchived,0)=0")
      .bind(user.companyId).first();
    if (Number(count?.total || 0) >= limit) return json({ error: `Your current plan allows ${limit} assets. Upgrade your plan to register more.` }, 403);
  }
  let profile = null;
  if (body.categoryId) {
    const category = await env.DB.prepare("SELECT id FROM asset_categories WHERE id=? AND (companyId=? OR isGlobal=1) LIMIT 1")
      .bind(body.categoryId, user.companyId).first();
    if (!category) return json({ error: "Selected category is unavailable" }, 400);
    profile = await env.DB.prepare("SELECT usefulLifeYears,scrapValuePercent FROM depreciation_profiles WHERE categoryId=? LIMIT 1")
      .bind(body.categoryId).first();
  }
  if (body.currentLocationId) {
    const location = await env.DB.prepare("SELECT id FROM locations WHERE id=? AND companyId=? AND COALESCE(isActive,1)=1 LIMIT 1")
      .bind(body.currentLocationId, user.companyId).first();
    if (!location) return json({ error: "Selected location is unavailable" }, 400);
  }
  const now = new Date().toISOString();
  const id = crypto.randomUUID();
  const price = body.purchasePrice === "" || body.purchasePrice == null ? null : Number(body.purchasePrice);
  if (price !== null && (!Number.isFinite(price) || price < 0)) return json({ error: "Purchase price must be valid" }, 400);
  const rawYear = body.manufactureYear === "" || body.manufactureYear == null ? null : Number(body.manufactureYear);
  const manufactureYear = Number.isFinite(rawYear) ? rawYear : null;
  const life = Math.max(0.1, Number(profile?.usefulLifeYears) || 5);
  const scrap = price === null ? null : price * Math.min(100, Math.max(0, Number(profile?.scrapValuePercent ?? 10))) / 100;
  const age = manufactureYear ? Math.max(0, new Date().getUTCFullYear() - manufactureYear) : 0;
  const currentValue = price === null ? null : Math.max(scrap, price - (price - scrap) * Math.min(age / life, 1));
  const disposalDate = manufactureYear ? `${manufactureYear + Math.ceil(life)}-12-31` : (body.purchaseDate ? new Date(new Date(body.purchaseDate).getTime() + life * 31557600000).toISOString().slice(0, 10) : null);
  const fields = {
    id, companyId: user.companyId, categoryId: body.categoryId || null,
    assetTag: makeTag(), qrToken: crypto.randomUUID(), name: String(body.name).trim(),
    description: body.description || null, serialNumber: body.serialNumber || null,
    brand: body.brand || null, model: body.model || null, color: body.color || null,
    manufactureYear, purchaseDate: body.purchaseDate || null, purchasePrice: price, currency: "USD",
    condition: body.condition || "good", currentLocationId: body.currentLocationId || null,
    freeTextLocation: body.freeTextLocation || null, supplier: body.supplier || null,
    warrantyExpiry: body.warrantyExpiry || null, depreciationMethod: body.depreciationMethod || "straight_line",
    unitsProductionCapacity: body.unitsProductionCapacity || null, customDepreciationFormula: body.customDepreciationFormula || null,
    hoursUsed: body.hoursUsed || 0, usageIntensity: body.usageIntensity || "normal", maintenanceCount: body.maintenanceCount || 0,
    repairCount: body.repairCount || 0, failureCount: body.failureCount || 0,
    inspectionScore: body.inspectionScore || null, lastMaintenanceDate: body.lastMaintenanceDate || null,
    maintenanceIntervalDaysOverride: body.maintenanceIntervalDaysOverride || null,
    maintenanceCostTotal: body.maintenanceCostTotal || 0, repairCostTotal: body.repairCostTotal || 0,
    currentMarketValue: body.currentMarketValue || null, currentReplacementCost: body.currentReplacementCost || null,
    assetReliability: body.assetReliability || null, maintenanceCompliance: body.maintenanceCompliance || null,
    criticalityScore: body.criticalityScore || 50, corrosionRisk: body.corrosionRisk || "low",
    dustExposure: body.dustExposure || "low", resaleDemand: body.resaleDemand || "moderate",
    aiUsefulLifeYears: life, aiScrapValue: scrap, aiEstimatedCurrentValue: currentValue,
    aiSuggestedDisposalDate: disposalDate, aiLastCalculatedAt: now,
    status: "available", isArchived: 0, createdAt: now, updatedAt: now,
  };
  // Staging and production databases may be on different migration levels.
  // Introspect the live D1 table and include only columns that actually exist,
  // while refusing to proceed if any essential registration column is absent.
  const schema = await env.DB.prepare("PRAGMA table_info(assets)").all();
  const availableColumns = new Set((schema.results || []).map(column => column.name));
  const requiredColumns = ["id", "companyId", "assetTag", "qrToken", "name", "createdAt", "updatedAt"];
  const missingRequired = requiredColumns.filter(column => !availableColumns.has(column));
  if (missingRequired.length) {
    console.error("Asset registration schema mismatch", { missingRequired });
    return json({ code: "ASSET_SCHEMA_MISMATCH", error: "The asset database is missing required fields. Please contact the system administrator." }, 503);
  }
  const columns = Object.keys(fields).filter(column => availableColumns.has(column));
  await env.DB.prepare(`INSERT INTO assets (${columns.join(",")}) VALUES (${columns.map(() => "?").join(",")})`)
    .bind(...columns.map(key => fields[key])).run();

  // The asset record is the primary operation. A missing or outdated location
  // history table must never turn a successful asset insert into a false failure.
  if (fields.currentLocationId) {
    try {
      await env.DB.prepare(`INSERT INTO asset_location_events
        (id,assetId,locationId,scannedByUserId,eventType,note,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?,?)`)
        .bind(crypto.randomUUID(), id, fields.currentLocationId, user.id, "manual_update", "Initial registration location", now, now).run();
    } catch (error) {
      console.error("Initial asset location history could not be recorded", { assetId: id, message: error?.message || "unknown error" });
    }
  }
  try {
    await env.DB.prepare(`INSERT INTO audit_logs (id,companyId,userId,action,entityType,entityId,after,createdAt)
      VALUES (?,?,?,?,?,?,?,?)`).bind(crypto.randomUUID(), user.companyId, user.id, "asset.create", "Asset", id,
      JSON.stringify({ name: fields.name, assetTag: fields.assetTag }), now).run();
  } catch (error) { console.warn("Asset audit log skipped", error?.message || ""); }
  const [row] = await selectAssetRows(env, "a.id=? AND a.companyId=?", [id, user.companyId], "LIMIT 1");
  return json({ asset: presentAsset(row || fields) }, 201);
}

async function importAssetsBulk(request, env, user) {
  if (!user.companyId) return json({ error: "Company context required" }, 403);
  if (!["company_admin", "manager", "staff", "super_admin"].includes(user.role)) return json({ error: "Not authorized" }, 403);
  let body;
  try { body = await request.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }
  const rows = Array.isArray(body?.rows) ? body.rows : [];
  if (!rows.length) return json({ error: "Upload a completed template containing at least one asset row." }, 400);
  if (rows.length > 100) return json({ error: "A maximum of 100 assets can be imported in one batch. Split larger files into separate uploads." }, 400);

  const serialsInFile = new Set();
  const results = [];
  let imported = 0;
  for (let index = 0; index < rows.length; index += 1) {
    const rowNumber = Number(rows[index]?.rowNumber) || index + 2;
    const row = rows[index]?.data || {};
    const name = String(row.name || "").trim();
    if (!name) {
      results.push({ row: rowNumber, status: "rejected", error: "Asset name is required." });
      continue;
    }
    const purchasePriceText = String(row.purchasePrice || "").trim();
    if (purchasePriceText && (!Number.isFinite(Number(purchasePriceText)) || Number(purchasePriceText) < 0)) {
      results.push({ row: rowNumber, status: "rejected", error: "Purchase price must be a non-negative number in USD." });
      continue;
    }
    const yearText = String(row.manufactureYear || "").trim();
    if (yearText && (!/^\d{4}$/.test(yearText) || Number(yearText) < 1800 || Number(yearText) > new Date().getUTCFullYear() + 1)) {
      results.push({ row: rowNumber, status: "rejected", error: "Manufacture year must be a valid four-digit year." });
      continue;
    }
    const dateFields = ["purchaseDate", "warrantyExpiry"];
    const invalidDate = dateFields.find(key => {
      if (!row[key]) return false;
      const value = String(row[key]).trim();
      const parsed = new Date(`${value}T00:00:00.000Z`);
      return !/^\d{4}-\d{2}-\d{2}$/.test(value) || !Number.isFinite(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== value;
    });
    if (invalidDate) {
      results.push({ row: rowNumber, status: "rejected", error: `${invalidDate} must use YYYY-MM-DD format.` });
      continue;
    }
    const serialNumber = String(row.serialNumber || "").trim();
    if (serialNumber) {
      const key = serialNumber.toLowerCase();
      if (serialsInFile.has(key)) {
        results.push({ row: rowNumber, status: "rejected", error: "Duplicate serial number in this upload." });
        continue;
      }
      serialsInFile.add(key);
      const existing = await env.DB.prepare(
        "SELECT id FROM assets WHERE companyId=? AND lower(trim(serialNumber))=lower(trim(?)) AND COALESCE(isArchived,0)=0 LIMIT 1"
      ).bind(user.companyId, serialNumber).first();
      if (existing) {
        results.push({ row: rowNumber, status: "rejected", error: "This serial number is already registered for your organisation." });
        continue;
      }
    }

    const categoryName = String(row.category || "").trim();
    let categoryId = null;
    if (categoryName) {
      const category = await env.DB.prepare(
        "SELECT id FROM asset_categories WHERE (companyId=? OR isGlobal=1) AND lower(trim(name))=lower(trim(?)) AND COALESCE(isActive,1)=1 LIMIT 1"
      ).bind(user.companyId, categoryName).first();
      if (!category) {
        results.push({ row: rowNumber, status: "rejected", error: `Category "${categoryName}" was not found. Use an existing category name or leave it blank.` });
        continue;
      }
      categoryId = category.id;
    }

    const locationName = String(row.currentLocation || "").trim();
    let currentLocationId = null;
    if (locationName) {
      const location = await env.DB.prepare(
        "SELECT id FROM locations WHERE companyId=? AND lower(trim(name))=lower(trim(?)) AND COALESCE(isActive,1)=1 LIMIT 1"
      ).bind(user.companyId, locationName).first();
      if (!location) {
        results.push({ row: rowNumber, status: "rejected", error: `Location "${locationName}" was not found. Use an existing location name or leave it blank.` });
        continue;
      }
      currentLocationId = location.id;
    }

    const payload = {
      name, categoryId, brand: row.brand || "", model: row.model || "",
      color: row.color || "", serialNumber, manufactureYear: row.manufactureYear || "",
      purchaseDate: row.purchaseDate || "", purchasePrice: row.purchasePrice || "",
      condition: row.condition || "good", currentLocationId,
      freeTextLocation: row.freeTextLocation || "", supplier: row.supplier || "",
      warrantyExpiry: row.warrantyExpiry || "", description: row.description || "",
    };
    try {
      const response = await createAsset(new Request("https://tracehub.internal/api/assets", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(payload),
      }), env, user);
      let responseBody = {};
      try { responseBody = await response.json(); } catch { /* handled below */ }
      if (response.status >= 200 && response.status < 300) {
        imported += 1;
        results.push({ row: rowNumber, status: "imported", assetTag: responseBody.asset?.assetTag || "" });
      } else {
        results.push({ row: rowNumber, status: "rejected", error: responseBody.error || `Registration failed (${response.status}).` });
      }
    } catch (error) {
      console.error("Bulk asset row failed", { companyId: user.companyId, row: rowNumber, message: error?.message || "unknown error" });
      results.push({ row: rowNumber, status: "rejected", error: "The system could not process this row. Please retry after checking the other reported errors." });
    }
  }
  return json({
    success: true, total: rows.length, imported,
    rejected: results.filter(item => item.status === "rejected").length,
    results,
  }, 200);
}

function toBase64(bytes) {
  let binary = "";
  for (let offset = 0; offset < bytes.length; offset += 32768) binary += String.fromCharCode(...bytes.subarray(offset, offset + 32768));
  return btoa(binary);
}
function parseModelJson(value) {
  const text = String(value || "").trim().replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/, "");
  const start = text.indexOf("{");
  const end = text.lastIndexOf("}");
  if (start < 0 || end <= start) throw new Error("The AI model returned no structured asset details.");
  return JSON.parse(text.slice(start, end + 1));
}
function modelResponseText(result) {
  if (typeof result === "string") return result;
  if (typeof result?.response === "string") return result.response;
  if (typeof result?.result === "string") return result.result;
  if (typeof result?.generated_text === "string") return result.generated_text;
  if (typeof result?.result?.response === "string") return result.result.response;
  if (Array.isArray(result?.choices)) return result.choices[0]?.message?.content || result.choices[0]?.text || "";
  return "";
}
function aiFailureMessage(error) {
  const message = String(error?.message || error || "");
  if (/license|acceptable use|meta.*agree|agree.*meta|terms of service/i.test(message)) {
    return {
      status: 424,
      code: "AI_MODEL_LICENSE_REQUIRED",
      error: "TraceHub's image-reading model has not yet been enabled for this Cloudflare account. In Cloudflare, open Workers AI and accept Meta's licence for Llama 3.2 11B Vision Instruct, then retry the scan. Your selected images are still available.",
    };
  }
  if (/binding|not enabled|not found/i.test(message)) {
    return {
      status: 503,
      code: "AI_SERVICE_UNAVAILABLE",
      error: "The image-reading service is not available on this staging Worker. Check that the Workers AI binding is enabled, then retry.",
    };
  }
  return {
    status: 502,
    code: "AI_EXTRACTION_FAILED",
    error: "TraceHub could not extract readable asset details from these images this time. Your images remain selected. Please retry, or complete the fields manually.",
  };
}
async function extractFromImages(request, env) {
  if (!env.AI) return json({ code: "AI_SERVICE_UNAVAILABLE", error: "Workers AI is not enabled for this staging Worker." }, 503);
  let form;
  try { form = await request.formData(); } catch { return json({ error: "Send images using multipart form data." }, 400); }
  const files = form.getAll("images").filter(file => file && typeof file.arrayBuffer === "function" && file.size > 0);
  if (!files.length) return json({ error: "Select at least one asset image or receipt." }, 400);
  if (files.length > 5) return json({ error: "A maximum of 5 images can be scanned at once." }, 400);

  let totalBytes = 0;
  const imageParts = [];
  for (const file of files) {
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) return json({ error: "Supported formats are JPG, PNG and WebP." }, 415);
    if (file.size > 4 * 1024 * 1024) return json({ error: "Each image must be 4 MB or smaller." }, 413);
    totalBytes += file.size;
    if (totalBytes > 15 * 1024 * 1024) return json({ error: "Combined image size must not exceed 15 MB." }, 413);
    const base64 = toBase64(new Uint8Array(await file.arrayBuffer()));
    imageParts.push({ dataUri: `data:${file.type};base64,${base64}` });
  }

  const allowed = ["imageAssessment", "name", "categoryName", "brand", "model", "color", "serialNumber", "manufactureYear", "purchaseDate", "purchasePrice", "purchasePriceCurrency", "condition", "supplier", "warrantyExpiry", "description", "confidence", "notes"];
  const prompt = [
    "You are TraceHub Inventory's AI asset identification and data-extraction assistant. Your task is to READ uploaded photographs and extract factual information for an asset registration form. You must NOT generate, edit, describe imagined, or create images.",
    "FIRST classify the evidence in each image. Decide whether it shows a physical asset, product packaging, receipt/invoice, nameplate/serial label, screenshot/screen capture, document, or unrelated content. Return imageAssessment as one of: physical_asset, packaging, receipt, label, screenshot, document, mixed, unrelated.",
    "CRITICAL SCREENSHOT RULE: If an image is a screenshot or photograph of a computer/phone screen showing code, an API response, a website, a prompt, an AI model name, or software interface, identify it as a screenshot. Never treat text, code, product names, model names, or descriptions displayed on that screen as the physical asset. Do not infer a physical asset from screen content.",
    "If the images show a physical asset, identify the real-world object itself. Use visible physical appearance and clearly readable labels. Do not confuse a USB hub, adapter, cable, laptop, or other photographed object with a software/model name shown on a screen.",
    "PRODUCT NAME QUALITY: Choose a precise, useful asset name that identifies what the physical product actually is and what it does (for example, USB-C multiport HDMI adapter, not merely Adapter or USB-C). Use the clearest product/packaging text together with visible ports, connectors, shape and function. Include a brand in the name only when the brand is clearly confirmed; otherwise keep the brand separate as White Label. Do not copy marketing slogans, compatibility lists, colour names or generic packaging headings as the product name. If the exact model is unclear, use a descriptive product type rather than inventing a model. If images disagree, favour the clearest direct view of the item or its product packaging and add a note about uncertainty.",
    "If the images show packaging, use its printed product name and claims as packaging evidence, not as independently verified specifications. Clearly label packaging claims in description or notes. Do not claim that packaging specifications have been tested or verified.",
    "If images include several views of the same item, combine evidence. If they include supporting receipt, invoice, warranty card, or serial label, use those only for the fields they directly support. Ignore screenshot contents when extracting physical asset details.",
    "Manufacturer/brand: populate only when a manufacturer name or logo is clearly visible on the physical item or its packaging. A generic product description is not a manufacturer. Terms such as USB-C, Type-C, HDMI, Bluetooth, Wi-Fi, 8-in-1, adapter, hub, charger and connector names are product/technology descriptors, NEVER brands. If the actual manufacturer is absent, unreadable, ambiguous or not confidently identifiable, set brand to exactly White Label. Do not guess a manufacturer.",
    "Missing values: use null, never write phrases such as Not visible, Unknown, N/A, Cannot determine or Not applicable. Never turn a guess into a populated field.",
    "Model and serial number: copy only if clearly visible and readable. Do not turn a product type, AI model name, port label, or packaging slogan into a model number or serial number.",
    "Category: use a concise real-world asset category such as Computer Accessories, IT Equipment, Furniture, Vehicle, or Office Equipment. Do not use software, AI model, or screenshot as an asset category.",
    "Visible features: describe only what can actually be seen. For ports/connectors, list only visible or clearly depicted ports. Do not infer hidden components.",
    "Condition: report condition only when visible evidence supports it. Mention visible damage only when clearly present. A photograph cannot establish whether an item powers on, works, or is functional. If condition cannot be assessed, return null.",
    "Purchase information: use a receipt/invoice only when the amount and date are clearly readable. purchasePrice must be the final paid total, not subtotal, tax, discount, deposit, or balance due. If uncertain, return null. Return currency as an ISO code where possible.",
    "Never invent details. Use null for every field not supported by the uploaded evidence. Use an empty notes array when there are no relevant notes. If images conflict, do not choose arbitrarily; explain the conflict in notes.",
    "Confidence: provide one conservative overall confidence score for the reliability of the extracted fields, based on the weakest important populated field and the clarity of the evidence. Do not use 100. Use 90-95 only when all important populated values are directly legible and unambiguous; lower the score when any value is inferred, partially obscured or uncertain. This is an estimate, not a guarantee.",
    "If the image set contains only screenshots, documents, or unrelated images and no physical asset or relevant product packaging/label, do not fabricate an asset name or any asset fields. Set imageAssessment accordingly, set all unsupported asset fields to null, and explain that a clear photograph of the physical asset is needed.",
    "Return ONLY one valid JSON object with exactly these keys: imageAssessment, name, categoryName, brand, model, color, serialNumber, manufactureYear, purchaseDate (YYYY-MM-DD), purchasePrice (number or null), purchasePriceCurrency (ISO code or null), condition (new/good/fair/poor/damaged or null), supplier, warrantyExpiry (YYYY-MM-DD), description, confidence (0-100), notes (array of strings). No markdown, no code fences, and no text outside the JSON object."
  ].join("\n");

  // Cloudflare's documented Llama Vision binding accepts the image as the
  // top-level `image` input. Send one image per inference for predictable
  // compatibility; do not depend on multi-image chat content parts.
  const runVision = async (imagePart, extraPrompt = "") => {
    const result = await env.AI.run("@cf/meta/llama-3.2-11b-vision-instruct", {
      messages: [
        { role: "system", content: "You are TraceHub Inventory’s evidence-based physical asset identification assistant. Follow the user instructions exactly. Screenshots are not physical assets. Never invent details. Return exactly one valid JSON object and no markdown." },
        { role: "user", content: `${prompt}\n${extraPrompt}` },
      ],
      image: imagePart.dataUri,
      max_tokens: 1200,
      temperature: 0.1,
    });
    return parseModelJson(modelResponseText(result));
  };

  let extracted = null;
  let usedFallback = false;
  const failures = [];
  const merged = { notes: [], confidence: null };
  const fieldSources = new Map();
  const assessments = new Set();
  let successfulImages = 0;

  // Analyse every photograph independently. This prevents a receipt, blurry
  // close-up, or unsupported second image from invalidating readable evidence
  // in another photograph. White Label is applied only after all evidence is
  // merged, so a generic view cannot override a clearly visible manufacturer.
  for (let index = 0; index < imageParts.length; index += 1) {
    try {
      const single = await runVision(
        imageParts[index],
        `Analyse ONLY this individual image (${index + 1} of ${imageParts.length}). It may be rotated, a close-up, product packaging, a receipt or a label. Extract only details genuinely readable in this image. Return partial results when some fields are unavailable. For brand, return null unless a manufacturer name or logo is clearly identifiable in this image.`
      );
      successfulImages += 1;
      const assessment = String(single?.imageAssessment || "").trim().toLowerCase();
      if (assessment) assessments.add(assessment);
      for (const key of allowed) {
        if (["imageAssessment", "notes", "confidence", "brand"].includes(key)) continue;
        const value = single?.[key];
        if (value === undefined || value === null || value === "") continue;
        if (merged[key] === undefined || merged[key] === null || merged[key] === "") {
          merged[key] = value;
          fieldSources.set(key, index + 1);
        } else if (String(merged[key]).trim().toLowerCase() !== String(value).trim().toLowerCase()) {
          merged.notes.push(`Images ${fieldSources.get(key)} and ${index + 1} show different values for ${key}. Please confirm the correct value.`);
        }
      }
      const candidateBrand = String(single?.brand || "").trim();
      const genericBrandTerms = /^(?:white label|type[- ]?c|usb[- ]?c|usb|hdmi|displayport|bluetooth|wi[- ]?fi|8[- ]in[- ]1|adapter|hub|charger|connector|unbranded|generic)$/i;
      if (candidateBrand && !genericBrandTerms.test(candidateBrand)) {
        if (!merged.brand) merged.brand = candidateBrand;
        else if (merged.brand.toLowerCase() !== candidateBrand.toLowerCase()) {
          merged.notes.push(`Images show different possible manufacturers: ${merged.brand} and ${candidateBrand}. Please verify the brand.`);
        }
      }
      if (Number.isFinite(Number(single?.confidence))) merged.confidence = merged.confidence == null ? Number(single.confidence) : Math.min(merged.confidence, Number(single.confidence));
      if (Array.isArray(single?.notes)) merged.notes.push(...single.notes);
    } catch (error) {
      failures.push(error);
      console.warn(`Asset image ${index + 1} analysis failed`, error?.message || "unknown error");
    }
  }

  if (successfulImages > 0) {
    const hasAssetEvidence = [...assessments].some(value => ["physical_asset", "packaging", "label", "mixed"].includes(value));
    const hasSupportingEvidence = [...assessments].some(value => ["receipt", "document"].includes(value));
    merged.imageAssessment = hasAssetEvidence && hasSupportingEvidence ? "mixed" : hasAssetEvidence ? "physical_asset" : assessments.has("screenshot") ? "screenshot" : assessments.has("document") ? "document" : assessments.has("unrelated") ? "unrelated" : "mixed";
    extracted = merged;
  }

  if (!extracted) {
    const failure = aiFailureMessage(failures[failures.length - 1]);
    console.error("Asset image extraction failed", failures.map(error => error?.message || "unknown error").join(" | "));
    return json({ code: failure.code, error: failure.error }, failure.status);
  }

  const clean = {};
  for (const key of allowed) if (extracted[key] !== undefined) clean[key] = extracted[key];
  clean.notes = Array.isArray(clean.notes) ? clean.notes : [];
  // Normalize common model placeholders so unsupported information remains truly blank.
  const missingValue = value => value == null || (typeof value === "string" && /^(?:not visible|unknown|n\/?a|not applicable|cannot determine|unable to determine|not provided|none|null|undefined|-)$/i.test(value.trim()));
  for (const key of ["name", "categoryName", "brand", "model", "color", "serialNumber", "manufactureYear", "purchaseDate", "purchasePrice", "purchasePriceCurrency", "condition", "supplier", "warrantyExpiry", "description"]) {
    if (missingValue(clean[key])) clean[key] = null;
  }
  const genericBrandTerms = /^(?:type[- ]?c|usb[- ]?c|usb|hdmi|displayport|bluetooth|wi[- ]?fi|8[- ]in[- ]1|adapter|hub|charger|connector|unbranded|generic)$/i;
  if (missingValue(clean.brand) || genericBrandTerms.test(String(clean.brand).trim())) {
    clean.brand = "White Label";
    clean.notes.push("Brand was not clearly identifiable from the supplied images, so it has been classified as White Label.");
  }
  if (Number.isFinite(Number(clean.confidence))) clean.confidence = Math.max(0, Math.min(95, Math.round(Number(clean.confidence))));
  else clean.confidence = null;
  const imageAssessment = String(clean.imageAssessment || "").trim().toLowerCase();
  if (["screenshot", "document", "unrelated"].includes(imageAssessment) && !clean.name && !clean.categoryName) {
    const guidance = imageAssessment === "screenshot"
      ? "The uploaded image appears to be a screenshot, not a photograph of a physical asset. Upload a photograph of the actual item or its packaging."
      : imageAssessment === "document"
        ? "The uploaded image appears to be a document without a clearly identifiable physical asset. Upload a photograph of the actual item or its packaging."
        : "The uploaded image does not appear to show an identifiable physical asset or relevant product packaging. Upload a clear photograph of the item.";
    return json({ code: "IMAGE_NOT_ASSET_PHOTO", error: guidance, imageAssessment }, 422);
  }

  if (clean.purchasePriceCurrency && String(clean.purchasePriceCurrency).toUpperCase() !== "USD" && clean.purchasePrice != null) {
    clean.purchasePriceOriginal = clean.purchasePrice;
    clean.notes.push(`Receipt amount is in ${clean.purchasePriceCurrency}. TraceHub stores values in USD, so the receipt amount was not copied into the USD purchase-price field. Convert it to USD before entering it.`);
    clean.purchasePrice = null;
  }
  const extractedFields = allowed.filter(key => !["imageAssessment", "notes", "confidence"].includes(key) && clean[key] !== undefined && clean[key] !== null && clean[key] !== "");
  if (!extractedFields.length) {
    return json({ code: "NO_READABLE_FIELDS", error: "The images were received, but the AI could not identify any reliable asset details. Try a closer photo of the asset label and a clear receipt showing the amount paid." }, 422);
  }
  return json({ extracted: clean, filesAnalyzed: files.length, extractedFieldCount: extractedFields.length, partial: usedFallback || extractedFields.length < 8 });
}

export async function handleAssetsApi(request, env, url, user) {
  if (url.pathname === "/api/assets/extract" && request.method === "POST") return extractFromImages(request, env);
  if (url.pathname === "/api/categories" && request.method === "GET") return listCategories(env, user);
  if (url.pathname === "/api/categories" || /^\/api\/categories\/[^/]+$/.test(url.pathname)) return manageCategories(request, env, user, url);
  if (url.pathname === "/api/locations" && request.method === "GET") return listLocations(env, user);
  if (url.pathname === "/api/locations" || /^\/api\/locations\/[^/]+$/.test(url.pathname)) return manageLocations(request, env, user, url);
  if (url.pathname === "/api/assets" && request.method === "GET") return listAssets(env, url, user);
  if (url.pathname === "/api/assets" && request.method === "POST") return createAsset(request, env, user);
  if (url.pathname === "/api/assets/bulk" && request.method === "POST") return importAssetsBulk(request, env, user);

  const historyMatch = url.pathname.match(/^\/api\/locations\/history\/([^/]+)$/);
  if (historyMatch && request.method === "GET") {
    const asset = await env.DB.prepare("SELECT id FROM assets WHERE id=? AND companyId=?").bind(historyMatch[1], user.companyId).first();
    if (!asset) return json({ error: "Asset not found" }, 404);
    const { results = [] } = await env.DB.prepare(`SELECT e.*,l.name AS locationName,u.firstName,u.lastName
      FROM asset_location_events e LEFT JOIN locations l ON l.id=e.locationId
      LEFT JOIN users u ON u.id=e.scannedByUserId WHERE e.assetId=? ORDER BY e.createdAt DESC LIMIT 100`).bind(historyMatch[1]).all();
    return json({ events: results.map(e => ({ ...e, Location: e.locationId ? { id: e.locationId, name: e.locationName } : null,
      scannedBy: e.scannedByUserId ? { firstName: e.firstName, lastName: e.lastName } : null })) });
  }
  const qrMatch = url.pathname.match(/^\/api\/assets\/([^/]+)\/qr$/);
  if (qrMatch && request.method === "GET") {
    const asset = await env.DB.prepare("SELECT id,assetTag,qrToken FROM assets WHERE id=? AND companyId=?").bind(qrMatch[1], user.companyId).first();
    return asset ? json({ qrDataUrl: null, assetTag: asset.assetTag, qrToken: asset.qrToken }) : json({ error: "Asset not found" }, 404);
  }
  const inspectionMatch = url.pathname.match(/^\/api\/assets\/([^/]+)\/inspections$/);
  if (inspectionMatch && request.method === "GET") {
    const asset = await env.DB.prepare("SELECT id FROM assets WHERE id=? AND companyId=?").bind(inspectionMatch[1], user.companyId).first();
    if (!asset) return json({ error: "Asset not found" }, 404);
    const { results = [] } = await env.DB.prepare("SELECT * FROM asset_inspections WHERE assetId=? ORDER BY inspectedAt DESC,createdAt DESC").bind(inspectionMatch[1]).all();
    return json({ inspections: results });
  }
  if (inspectionMatch && request.method === "POST") {
    const asset = await env.DB.prepare("SELECT id FROM assets WHERE id=? AND companyId=?").bind(inspectionMatch[1], user.companyId).first();
    if (!asset) return json({ error: "Asset not found" }, 404);
    let body; try { body = await request.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }
    const score = Number(body?.score);
    if (!Number.isFinite(score) || score < 0 || score > 100) return json({ error: "Inspection score must be between 0 and 100" }, 400);
    const now = new Date().toISOString();
    await env.DB.prepare(`INSERT INTO asset_inspections (id,assetId,inspectedByUserId,score,condition,notes,inspectedAt,createdAt,updatedAt)
      VALUES (?,?,?,?,?,?,?,?,?)`).bind(crypto.randomUUID(), inspectionMatch[1], user.id, score, body.condition || null, body.notes || null, now, now, now).run();
    await env.DB.prepare("UPDATE assets SET inspectionScore=?,condition=COALESCE(?,condition),intelligenceLastCalculatedAt=?,updatedAt=? WHERE id=? AND companyId=?")
      .bind(score, body.condition || null, now, now, inspectionMatch[1], user.companyId).run();
    return json({ success: true }, 201);
  }
  const timelineMatch = url.pathname.match(/^\/api\/assets\/([^/]+)\/timeline$/);
  if (timelineMatch && request.method === "GET") {
    const row = await env.DB.prepare("SELECT id,name,status,purchaseDate,purchasePrice,currency,warrantyExpiry,createdAt FROM assets WHERE id=? AND companyId=?").bind(timelineMatch[1], user.companyId).first();
    if (!row) return json({ error: "Asset not found" }, 404);
    const events = [];
    if (row.purchaseDate) events.push({ date: row.purchaseDate, type: "purchased", title: "Purchased", detail: `${row.currency || "USD"} ${new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(row.purchasePrice) || 0)}` });
    if (row.warrantyExpiry) events.push({ date: row.warrantyExpiry, type: "warranty", title: "Warranty expiry", detail: "Recorded warranty expiry date" });
    events.push({ date: row.createdAt || new Date().toISOString(), type: "current", title: "Asset registered", detail: row.status || "available" });
    return json({ events: events.sort((a,b) => new Date(b.date) - new Date(a.date)) });
  }
  const match = url.pathname.match(/^\/api\/assets\/([^/]+)$/);
  if (match && request.method === "GET") {
    const [row] = await selectAssetRows(env, "a.id=? AND a.companyId=? AND COALESCE(a.isArchived,0)=0", [match[1], user.companyId], "LIMIT 1");
    return row ? json({ asset: presentAsset(row) }) : json({ error: "Asset not found" }, 404);
  }
  return null;
}