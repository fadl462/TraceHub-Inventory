import { verifyJwt } from "../auth/jwt.js";
import { accessSessionIsActive } from "../auth/session-tokens.js";
import { handleAssetsApi } from "./assets.js";

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
});

async function authenticatedUser(request, env) {
  const header = request.headers.get("authorization") || "";
  if (!header.startsWith("Bearer ")) return null;
  try {
    const payload = await verifyJwt(header.slice(7), env.JWT_SECRET);
    if (payload.typ !== "access" || !payload.sub || !payload.sid) return null;
    if (!await accessSessionIsActive(env.DB, payload.sid, payload.sub)) return null;
    const user = await env.DB.prepare(
      "SELECT id, companyId, firstName, lastName, email, role, isActive FROM users WHERE id = ? LIMIT 1"
    ).bind(payload.sub).first();
    if (!user || !Number(user.isActive)) return null;
    return { ...user, companyId: user.companyId || payload.companyId || null };
  } catch {
    return null;
  }
}

const asNumber = value => Number(value || 0);
const today = () => new Date().toISOString().slice(0, 10);
const dateInDays = days => new Date(Date.now() + days * 86400000).toISOString().slice(0, 10);

async function reportOverview(env, companyId) {
  const [counts, values, assignments, overdue, disposals] = await Promise.all([
    env.DB.prepare(`SELECT
      COUNT(*) AS total,
      SUM(CASE WHEN status = 'available' THEN 1 ELSE 0 END) AS available,
      SUM(CASE WHEN status = 'assigned' THEN 1 ELSE 0 END) AS assigned,
      SUM(CASE WHEN status IN ('in_maintenance','maintenance') THEN 1 ELSE 0 END) AS maintenance,
      SUM(CASE WHEN status = 'disposed' THEN 1 ELSE 0 END) AS disposed
      FROM assets WHERE companyId = ? AND COALESCE(isArchived,0) = 0`).bind(companyId).first(),
    env.DB.prepare(`SELECT COALESCE(SUM(purchasePrice),0) AS totalPurchaseValue,
      COALESCE(SUM(aiEstimatedCurrentValue),0) AS totalCurrentValue
      FROM assets WHERE companyId = ? AND COALESCE(isArchived,0) = 0`).bind(companyId).first(),
    env.DB.prepare("SELECT COUNT(*) AS count FROM assignments WHERE companyId = ? AND status = 'active'").bind(companyId).first(),
    env.DB.prepare("SELECT COUNT(*) AS count FROM assignments WHERE companyId = ? AND status = 'active' AND expectedReturnDate < ?").bind(companyId, today()).first(),
    env.DB.prepare("SELECT COUNT(*) AS count FROM assets WHERE companyId = ? AND COALESCE(isArchived,0) = 0 AND aiSuggestedDisposalDate BETWEEN ? AND ?")
      .bind(companyId, today(), dateInDays(90)).first(),
  ]);
  return {
    assetCounts: {
      total: asNumber(counts?.total), available: asNumber(counts?.available),
      assigned: asNumber(counts?.assigned), maintenance: asNumber(counts?.maintenance),
      disposed: asNumber(counts?.disposed),
    },
    totalPurchaseValue: asNumber(values?.totalPurchaseValue),
    totalCurrentValue: asNumber(values?.totalCurrentValue),
    activeAssignments: asNumber(assignments?.count),
    overdueAssignments: asNumber(overdue?.count),
    upcomingDisposals: asNumber(disposals?.count),
  };
}

async function reportIntelligence(env, companyId) {
  const t = today();
  const [counts, flagged, upcoming, depreciation, rankings] = await Promise.all([
    env.DB.prepare(`SELECT
      SUM(CASE WHEN healthScore >= 75 THEN 1 ELSE 0 END) AS healthyCount,
      SUM(CASE WHEN healthScore >= 40 AND healthScore < 75 THEN 1 ELSE 0 END) AS needsAttentionCount,
      SUM(CASE WHEN healthScore < 40 AND healthScore IS NOT NULL THEN 1 ELSE 0 END) AS criticalCount,
      SUM(CASE WHEN healthScore IS NULL THEN 1 ELSE 0 END) AS unassessedCount,
      SUM(CASE WHEN disposalReadinessScore >= 65 THEN 1 ELSE 0 END) AS nearDisposalCount,
      SUM(CASE WHEN calibrationStatus IN ('due_soon','overdue') OR nextServiceDate <= ? THEN 1 ELSE 0 END) AS dueMaintenanceCount,
      SUM(CASE WHEN warrantyExpiry BETWEEN ? AND ? THEN 1 ELSE 0 END) AS warrantyExpiringCount,
      SUM(CASE WHEN status = 'available' AND idleTimeHours >= 200 THEN 1 ELSE 0 END) AS idleCount
      FROM assets WHERE companyId = ? AND COALESCE(isArchived,0) = 0`)
      .bind(dateInDays(60), t, dateInDays(60), companyId).first(),
    env.DB.prepare(`SELECT COALESCE(SUM(COALESCE(currentReplacementCost,purchasePrice,0)),0) AS amount
      FROM assets WHERE companyId = ? AND COALESCE(isArchived,0) = 0 AND disposalRecommendation IN ('SELL','SCRAP','REPLACE')`)
      .bind(companyId).first(),
    env.DB.prepare(`SELECT COALESCE(SUM(COALESCE(currentReplacementCost,purchasePrice,0)),0) AS amount
      FROM assets WHERE companyId = ? AND COALESCE(isArchived,0) = 0
      AND (disposalRecommendation IS NULL OR disposalRecommendation NOT IN ('SELL','SCRAP','REPLACE'))
      AND aiSuggestedDisposalDate IS NOT NULL AND aiSuggestedDisposalDate <= ?`)
      .bind(companyId, dateInDays(365)).first(),
    env.DB.prepare(`SELECT purchasePrice, aiScrapValue, aiUsefulLifeYears FROM assets
      WHERE companyId = ? AND COALESCE(isArchived,0) = 0`).bind(companyId).all(),
    env.DB.prepare(`SELECT id, name, assetTag, aiEstimatedCurrentValue, repairCount,
      maintenanceCostTotal, repairCostTotal
      FROM assets WHERE companyId = ? AND COALESCE(isArchived,0) = 0`).bind(companyId).all(),
  ]);
  const annual = (depreciation.results || []).reduce((sum, a) => {
    const life = asNumber(a.aiUsefulLifeYears);
    return life > 0 ? sum + Math.max(0, (asNumber(a.purchasePrice) - asNumber(a.aiScrapValue)) / life) : sum;
  }, 0);
  const roundMoney = (value) => Math.round((asNumber(value) + Number.EPSILON) * 100) / 100;
  const replacementBudget = roundMoney(flagged?.amount);
  const assets = rankings.results || [];
  const mostValuable = assets
    .filter(a => a.aiEstimatedCurrentValue !== null && a.aiEstimatedCurrentValue !== undefined && asNumber(a.aiEstimatedCurrentValue) > 0)
    .sort((a, b) => asNumber(b.aiEstimatedCurrentValue) - asNumber(a.aiEstimatedCurrentValue))
    .slice(0, 5);
  const mostRepaired = assets
    .filter(a => asNumber(a.repairCount) > 0)
    .sort((a, b) => asNumber(b.repairCount) - asNumber(a.repairCount))
    .slice(0, 5);
  const mostExpensiveToMaintain = assets
    .map(a => ({ ...a, maintenanceCostTotal: asNumber(a.maintenanceCostTotal), repairCostTotal: asNumber(a.repairCostTotal) }))
    .filter(a => a.maintenanceCostTotal + a.repairCostTotal > 0)
    .sort((a, b) => (b.maintenanceCostTotal + b.repairCostTotal) - (a.maintenanceCostTotal + a.repairCostTotal))
    .slice(0, 5);
  return {
    healthyCount: asNumber(counts?.healthyCount), needsAttentionCount: asNumber(counts?.needsAttentionCount),
    criticalCount: asNumber(counts?.criticalCount), unassessedCount: asNumber(counts?.unassessedCount),
    nearDisposalCount: asNumber(counts?.nearDisposalCount), dueMaintenanceCount: asNumber(counts?.dueMaintenanceCount),
    warrantyExpiringCount: asNumber(counts?.warrantyExpiringCount), idleCount: asNumber(counts?.idleCount),
    mostValuable, mostRepaired, mostExpensiveToMaintain,
    replacementBudget, projectedDisposalCost: roundMoney(replacementBudget * 0.05),
    projectedReplacementCost: roundMoney(upcoming?.amount),
    depreciationToday: Math.round((annual / 365) * 100) / 100,
    monthlyAssetLoss: Math.round((annual / 12) * 100) / 100,
  };
}

async function reportAiInsights(env, user, companyId, locale) {
  const overview = await reportOverview(env, companyId);
  const total = overview.assetCounts.total;
  const assigned = overview.assetCounts.assigned;
  const overdue = overview.overdueAssignments;
  const disposals = overview.upcomingDisposals;
  const language = ["en", "fr", "es"].includes(locale) ? locale : "en";
  const messages = {
    en: total === 0
      ? "No assets registered yet — add your first asset to start tracking value, condition and location."
      : `${total} assets tracked, ${assigned} currently assigned${overdue ? `, ${overdue} overdue for return` : ""}${disposals ? `, and ${disposals} approaching their suggested disposal date` : ""}.`,
    fr: total === 0
      ? "Aucun actif enregistré pour l’instant — ajoutez votre premier actif pour suivre sa valeur, son état et son emplacement."
      : `${total} actifs suivis, ${assigned} actuellement affectés${overdue ? `, ${overdue} en retard de retour` : ""}${disposals ? `, et ${disposals} approchent de leur date de mise au rebut suggérée` : ""}.`,
    es: total === 0
      ? "Aún no hay activos registrados — agregue su primer activo para comenzar a seguir su valor, estado y ubicación."
      : `${total} activos registrados, ${assigned} actualmente asignados${overdue ? `, ${overdue} con devolución vencida` : ""}${disposals ? `, y ${disposals} se acercan a su fecha de baja sugerida` : ""}.`,
  };
  return { insight: messages[language], generatedAt: new Date().toISOString() };
}

async function handleReports(request, env, url, user) {
  if (!user.companyId) return json({ error: "Company context required" }, 403);
  if (request.method !== "GET") return json({ error: "Method not allowed" }, 405);
  const path = url.pathname.replace(/^\/api\/reports\/?/, "");
  if (path === "overview") return json(await reportOverview(env, user.companyId));
  if (path === "intelligence-overview") return json(await reportIntelligence(env, user.companyId));
  if (path === "ai-insights") return json(await reportAiInsights(env, user, user.companyId, url.searchParams.get("locale")));
  if (path === "fleet-insights") {
    const overview = await reportOverview(env, user.companyId);
    const items = [];
    if (overview.assetCounts.total === 0) items.push({ text: "Register assets to begin generating fleet insights." });
    if (overview.overdueAssignments) items.push({ text: `${overview.overdueAssignments} assignment(s) are overdue for return.` });
    if (overview.upcomingDisposals) items.push({ text: `${overview.upcomingDisposals} asset(s) are approaching their suggested disposal date.` });
    if (!items.length) items.push({ text: "No urgent fleet patterns were identified from the available asset records." });
    return json({ insights: items });
  }
  if (path === "hiring-performance") {
    const monthStart = new Date();
    monthStart.setUTCDate(1);
    monthStart.setUTCMonth(monthStart.getUTCMonth() - 5);
    const firstMonth = monthStart.toISOString().slice(0, 10);
    const [totals, monthly] = await Promise.all([
      env.DB.prepare(`SELECT
        SUM(CASE WHEN status IN ('active','overdue') THEN 1 ELSE 0 END) AS activeHires,
        SUM(CASE WHEN status != 'cancelled' THEN COALESCE(hireFeeAmount,0) ELSE 0 END) AS bookedHireCharges,
        SUM(CASE WHEN status != 'cancelled' AND COALESCE(hireFeePaid,0) = 1 THEN COALESCE(hireFeeAmount,0) ELSE 0 END) AS amountCollected,
        SUM(CASE WHEN status != 'cancelled' AND COALESCE(hireFeePaid,0) = 0 THEN COALESCE(hireFeeAmount,0) ELSE 0 END) AS outstandingHireFees,
        SUM(CASE WHEN status IN ('active','overdue') AND expectedReturnDate >= ? AND expectedReturnDate <= ? THEN 1 ELSE 0 END) AS upcomingReturns,
        COUNT(*) AS hireRecordCount
        FROM assignments WHERE companyId = ? AND COALESCE(hireFeeAmount,0) > 0 AND status != 'cancelled'`).bind(today(), dateInDays(7), user.companyId).first(),
      env.DB.prepare(`SELECT strftime('%Y-%m', COALESCE(startDate, substr(assignedAt,1,10))) AS month,
        COALESCE(SUM(hireFeeAmount),0) AS amount
        FROM assignments
        WHERE companyId = ? AND COALESCE(hireFeeAmount,0) > 0 AND status != 'cancelled'
          AND COALESCE(startDate, substr(assignedAt,1,10)) >= ?
        GROUP BY strftime('%Y-%m', COALESCE(startDate, substr(assignedAt,1,10)))`).bind(user.companyId, firstMonth).all(),
    ]);
    const monthlyMap = new Map((monthly.results || []).map(row => [row.month, asNumber(row.amount)]));
    const monthlyBookedHireCharges = Array.from({ length: 6 }, (_, index) => {
      const date = new Date();
      date.setUTCDate(1);
      date.setUTCMonth(date.getUTCMonth() - (5 - index));
      const month = date.toISOString().slice(0, 7);
      return { month, label: date.toLocaleDateString('en-US', { month: 'short', timeZone: 'UTC' }), amount: monthlyMap.get(month) || 0 };
    });
    return json({
      activeHires: asNumber(totals?.activeHires),
      bookedHireCharges: asNumber(totals?.bookedHireCharges),
      amountCollected: asNumber(totals?.amountCollected),
      outstandingHireFees: asNumber(totals?.outstandingHireFees),
      upcomingReturns: asNumber(totals?.upcomingReturns),
      hasHireRecords: asNumber(totals?.hireRecordCount) > 0,
      currency: 'USD',
      monthlyBookedHireCharges,
    });
  }
  if (path === "assignment-tracking") {
    const { results = [] } = await env.DB.prepare(`SELECT a.id, a.assignedAt, a.expectedReturnDate, a.status, a.purpose,
      a.externalAssigneeName, a.externalAssigneeEmail, a.externalAssigneePhone,
      x.id AS assetId, x.name AS assetName, x.assetTag,
      u.firstName, u.lastName, u.email AS userEmail, u.phone AS userPhone, u.role
      FROM assignments a LEFT JOIN assets x ON x.id = a.assetId
      LEFT JOIN users u ON u.id = a.assignedToUserId
      WHERE a.companyId = ? AND a.status IN ('active','overdue') ORDER BY a.expectedReturnDate ASC`)
      .bind(user.companyId).all();
    const now = Date.now();
    return json({ assignments: results.map(a => {
      const daysHeld = Math.max(0, Math.floor((now - new Date(a.assignedAt).getTime()) / 86400000));
      const daysOverdue = a.expectedReturnDate ? Math.max(0, Math.floor((now - new Date(a.expectedReturnDate).getTime()) / 86400000)) : 0;
      return {
        id: a.id, asset: a.assetId ? { id: a.assetId, name: a.assetName, assetTag: a.assetTag } : null,
        assigneeName: a.firstName ? `${a.firstName} ${a.lastName}` : a.externalAssigneeName,
        assigneeType: a.firstName ? "staff" : "external", assigneeRole: a.role || null,
        contactEmail: a.userEmail || a.externalAssigneeEmail || null,
        contactPhone: a.userPhone || a.externalAssigneePhone || null,
        assignedAt: a.assignedAt, expectedReturnDate: a.expectedReturnDate, daysHeld,
        isOverdue: a.status === "overdue" || (a.expectedReturnDate && a.expectedReturnDate < today()),
        daysOverdue, purpose: a.purpose,
      };
    }) });
  }
  return json({ error: "Not found" }, 404);
}

async function handleNotifications(request, env, url, user) {
  if (request.method === "GET" && url.pathname === "/api/notifications") {
    const [list, count] = await Promise.all([
      env.DB.prepare("SELECT * FROM notifications WHERE userId = ? ORDER BY createdAt DESC LIMIT 100").bind(user.id).all(),
      env.DB.prepare("SELECT COUNT(*) AS count FROM notifications WHERE userId = ? AND isRead = 0").bind(user.id).first(),
    ]);
    return json({ notifications: list.results || [], unreadCount: asNumber(count?.count) });
  }
  const readMatch = url.pathname.match(/^\/api\/notifications\/([^/]+)\/read$/);
  if (request.method === "POST" && readMatch) {
    const result = await env.DB.prepare("UPDATE notifications SET isRead = 1, updatedAt = ? WHERE id = ? AND userId = ?")
      .bind(new Date().toISOString(), readMatch[1], user.id).run();
    if (!result.meta?.changes) return json({ error: "Notification not found" }, 404);
    return json({ success: true });
  }
  if (request.method === "POST" && url.pathname === "/api/notifications/read-all") {
    await env.DB.prepare("UPDATE notifications SET isRead = 1, updatedAt = ? WHERE userId = ? AND isRead = 0")
      .bind(new Date().toISOString(), user.id).run();
    return json({ message: "All notifications marked as read" });
  }
  return json({ error: "Not found" }, 404);
}

async function handleFaqs(request, env, url) {
  if (request.method !== "GET" || url.pathname !== "/api/faqs") return json({ error: "Not found" }, 404);
  const raw = String(url.searchParams.get("locale") || "en").toLowerCase().split("-")[0];
  const locale = ["en", "fr", "es"].includes(raw) ? raw : "en";
  const { results = [] } = await env.DB.prepare(
    "SELECT id, groupKey, locale, question, answer, isPublished, sortOrder FROM faqs WHERE isPublished = 1 ORDER BY sortOrder ASC, createdAt ASC"
  ).all();
  let faqs = results.filter(f => f.locale === locale);
  if (locale !== "en") {
    const translated = new Set(faqs.map(f => f.groupKey).filter(Boolean));
    faqs = [...faqs, ...results.filter(f => f.locale === "en" && (!f.groupKey || !translated.has(f.groupKey)))]
      .sort((a,b) => asNumber(a.sortOrder) - asNumber(b.sortOrder));
  }
  return json({ faqs });
}

export async function handleCompanyApi(request, env, url) {
  if (!env.DB) return json({ error: "D1 database binding is not configured" }, 503);
  if (!env.JWT_SECRET) return json({ error: "Authentication secrets are not configured" }, 503);
  const isFaq = url.pathname === "/api/faqs";
  const user = isFaq ? null : await authenticatedUser(request, env);
  if (!isFaq && !user) return json({ error: "Authentication required" }, 401);
  const assetResponse = await handleAssetsApi(request, env, url, user);
  if (assetResponse) return assetResponse;
  if (url.pathname.startsWith("/api/reports/")) return handleReports(request, env, url, user);
  if (url.pathname.startsWith("/api/notifications")) return handleNotifications(request, env, url, user);
  if (isFaq) return handleFaqs(request, env, url);
  return json({ error: "Not found" }, 404);
}
