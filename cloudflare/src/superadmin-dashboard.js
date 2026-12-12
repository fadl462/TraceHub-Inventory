import { verifyJwt } from "./auth/jwt.js";
import { accessSessionIsActive } from "./auth/session-tokens.js";

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "no-store",
  },
});

export async function requireSuperAdmin(request, env) {
  if (!env.DB || !env.JWT_SECRET) {
    return { response: json({ error: "Service authentication is not configured" }, 503) };
  }

  const authorization = request.headers.get("Authorization") || "";
  const token = authorization.startsWith("Bearer ") ? authorization.slice(7) : "";

  let claims;
  try {
    claims = await verifyJwt(token, env.JWT_SECRET);
  } catch {
    return { response: json({ error: "Super Admin authentication required" }, 401) };
  }

  if (claims.typ !== "access" || claims.role !== "super_admin" || !claims.sub || !claims.sid) {
    return { response: json({ error: "Super Admin access required" }, 403) };
  }

  try {
    const activeSession = await accessSessionIsActive(env.DB, claims.sid, claims.sub);
    if (!activeSession) {
      return { response: json({ error: "Session is inactive. Please sign in again." }, 401) };
    }

    const user = await env.DB.prepare(
      "SELECT id FROM users WHERE id = ? AND role = 'super_admin' AND isActive = 1 LIMIT 1"
    ).bind(claims.sub).first();

    if (!user) {
      return { response: json({ error: "Super Admin account is inactive" }, 403) };
    }
  } catch (error) {
    console.error("Super Admin authorization check failed", error);
    return { response: json({ error: "Unable to verify Super Admin access" }, 500) };
  }

  return { claims };
}

async function count(db, sql, ...params) {
  const row = await db.prepare(sql).bind(...params).first();
  return Number(row?.value || 0);
}

function pctChange(current, previous) {
  if (previous === 0) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

export async function handleSuperAdminDashboard(request, env, url) {
  const auth = await requireSuperAdmin(request, env);
  if (auth.response) return auth.response;

  try {
    const db = env.DB;
    const now = Date.now();
    const ago30 = new Date(now - 30 * 86400000).toISOString();
    const ago60 = new Date(now - 60 * 86400000).toISOString();
    const disposalCutoff = new Date(now + 30 * 86400000).toISOString().slice(0, 10);
    const today = new Date().toISOString().slice(0, 10);
    const in3Days = new Date(now + 3 * 86400000).toISOString().slice(0, 10);
    const granularity = ["daily", "weekly", "monthly"].includes(url.searchParams.get("granularity"))
      ? url.searchParams.get("granularity")
      : "monthly";

    const values = await Promise.all([
      count(db, "SELECT COUNT(*) AS value FROM companies"),
      count(db, "SELECT COUNT(*) AS value FROM companies WHERE status = 'active'"),
      count(db, "SELECT COUNT(*) AS value FROM companies WHERE status = 'trial'"),
      count(db, "SELECT COUNT(*) AS value FROM assets WHERE isArchived = 0"),
      count(db, "SELECT COUNT(*) AS value FROM users WHERE role <> 'super_admin'"),
      count(db, "SELECT COALESCE(SUM(amount), 0) AS value FROM payments WHERE status = 'successful'"),
      count(db, "SELECT COUNT(*) AS value FROM subscriptions WHERE status = 'active'"),
      count(db, "SELECT COUNT(*) AS value FROM subscriptions WHERE status = 'past_due'"),
      count(db, "SELECT COUNT(*) AS value FROM assets WHERE status = 'assigned' AND isArchived = 0"),
      count(db, "SELECT COUNT(*) AS value FROM assets WHERE status = 'available' AND isArchived = 0"),
      count(db, "SELECT COUNT(*) AS value FROM assets WHERE isArchived = 0 AND status <> 'disposed' AND aiSuggestedDisposalDate <= ?", disposalCutoff),
      count(db, "SELECT COUNT(*) AS value FROM companies WHERE createdAt <= ?", ago30),
      count(db, "SELECT COUNT(*) AS value FROM assets WHERE isArchived = 0 AND createdAt <= ?", ago30),
      count(db, "SELECT COUNT(*) AS value FROM users WHERE role <> 'super_admin' AND createdAt <= ?", ago30),
      count(db, "SELECT COALESCE(SUM(amount), 0) AS value FROM payments WHERE status = 'successful' AND paidAt >= ?", ago30),
      count(db, "SELECT COALESCE(SUM(amount), 0) AS value FROM payments WHERE status = 'successful' AND paidAt >= ? AND paidAt < ?", ago60, ago30),
      db.prepare("SELECT lastCronRunAt FROM platform_settings WHERE id = 'default' LIMIT 1").first(),
      count(db, "SELECT COUNT(*) AS value FROM assignments WHERE status = 'active' AND expectedReturnDate IN (?, ?) AND reminder3DaySentAt IS NULL AND reminderDueDaySentAt IS NULL", today, in3Days),
      count(db, "SELECT COUNT(*) AS value FROM payments WHERE status = 'failed' AND createdAt >= ?", ago30),
    ]);

    const [
      totalCompanies, activeCompanies, trialCompanies, totalAssets, totalUsers,
      revenueTotal, activeSubs, pastDueSubs, assignedCount, availableCount,
      disposalAlerts, companies30Ago, assets30Ago, users30Ago,
      revenueLast30, revenuePrev30, settings, pendingReminders, failedPayments30d,
    ] = values;

    const trends = {
      companies: pctChange(totalCompanies, companies30Ago),
      assets: pctChange(totalAssets, assets30Ago),
      users: pctChange(totalUsers, users30Ago),
      revenue: pctChange(revenueLast30, revenuePrev30),
    };

    let assetGrowthSeries = [];
    if (granularity === "monthly") {
      const since = new Date();
      since.setMonth(since.getMonth() - 5);
      since.setDate(1);

      const { results = [] } = await db.prepare(
        "SELECT createdAt, isArchived, status FROM assets WHERE createdAt >= ?"
      ).bind(since.toISOString()).all();

      const buckets = [];
      const cursor = new Date(since);
      for (let i = 0; i < 6; i += 1) {
        buckets.push({
          key: `${cursor.getFullYear()}-${cursor.getMonth()}`,
          month: cursor.toLocaleString("en", { month: "short" }),
          registered: 0,
          disposed: 0,
        });
        cursor.setMonth(cursor.getMonth() + 1);
      }

      const byKey = new Map(buckets.map((bucket) => [bucket.key, bucket]));
      for (const asset of results) {
        const date = new Date(asset.createdAt);
        const bucket = byKey.get(`${date.getFullYear()}-${date.getMonth()}`);
        if (bucket) {
          bucket.registered += 1;
          if (asset.isArchived || asset.status === "disposed") bucket.disposed += 1;
        }
      }
      assetGrowthSeries = buckets.map(({ month, registered, disposed }) => ({ month, registered, disposed }));
    } else {
      const bucketCount = granularity === "daily" ? 14 : 12;
      const days = granularity === "daily" ? 1 : 7;
      const since = new Date(now - bucketCount * days * 86400000).toISOString();
      const { results = [] } = await db.prepare(
        "SELECT createdAt, isArchived, status FROM assets WHERE createdAt >= ?"
      ).bind(since).all();

      const buckets = [];
      for (let i = bucketCount - 1; i >= 0; i -= 1) {
        const end = now - i * days * 86400000;
        const date = new Date(end);
        buckets.push({
          start: end - days * 86400000,
          end,
          month: date.toLocaleString("en", { month: "short", day: "numeric" }),
          registered: 0,
          disposed: 0,
        });
      }

      for (const asset of results) {
        const timestamp = new Date(asset.createdAt).getTime();
        const bucket = buckets.find((item) => timestamp >= item.start && timestamp < item.end);
        if (bucket) {
          bucket.registered += 1;
          if (asset.isArchived || asset.status === "disposed") bucket.disposed += 1;
        }
      }
      assetGrowthSeries = buckets.map(({ month, registered, disposed }) => ({ month, registered, disposed }));
    }

    const { results: payments = [] } = await db.prepare(
      `SELECT p.amount, sp.name AS planName
       FROM payments p
       LEFT JOIN subscriptions s ON s.id = p.subscriptionId
       LEFT JOIN subscription_plans sp ON sp.id = s.planId
       WHERE p.status = 'successful'`
    ).all();

    const planTotals = {};
    for (const payment of payments) {
      const name = payment.planName || "Unknown";
      planTotals[name] = (planTotals[name] || 0) + Number(payment.amount || 0);
    }
    const revenueByPlan = Object.entries(planTotals).map(([name, value]) => ({ name, value }));

    const { results: companies = [] } = await db.prepare("SELECT id, name FROM companies").all();
    const companyCounts = await Promise.all(companies.map(async (company) => ({
      id: company.id,
      name: company.name,
      assetCount: await count(
        db,
        "SELECT COUNT(*) AS value FROM assets WHERE companyId = ? AND isArchived = 0",
        company.id
      ),
    })));
    const topCompanies = companyCounts
      .sort((a, b) => b.assetCount - a.assetCount)
      .slice(0, 5);

    const { results: logs = [] } = await db.prepare(
      `SELECT l.id, l.action, l.entityType, l.createdAt,
              c.name AS companyName, u.firstName, u.lastName
       FROM audit_logs l
       LEFT JOIN companies c ON c.id = l.companyId
       LEFT JOIN users u ON u.id = l.userId
       ORDER BY l.createdAt DESC
       LIMIT 8`
    ).all();

    const recentAuditLog = logs.map((log) => ({
      id: log.id,
      action: log.action,
      entityType: log.entityType,
      companyName: log.companyName || null,
      userName: log.firstName ? `${log.firstName} ${log.lastName || ""}`.trim() : null,
      createdAt: log.createdAt,
    }));

    return json({
      totalCompanies,
      activeCompanies,
      trialCompanies,
      totalAssets,
      totalUsers,
      revenueTotal,
      activeSubs,
      pastDueSubs,
      assignedCount,
      availableCount,
      disposalAlerts,
      trends,
      granularity,
      assetGrowthSeries,
      revenueByPlan,
      topCompanies,
      recentAuditLog,
      systemHealth: {
        lastCronRunAt: settings?.lastCronRunAt || null,
        pendingReminders,
        failedPayments30d,
      },
    });
  } catch (error) {
    console.error("Super Admin dashboard query failed", error);
    return json({ error: "Unable to load platform dashboard data" }, 500);
  }
}

export async function handleSuperAdminAiInsights(request, env) {
  const auth = await requireSuperAdmin(request, env);
  if (auth.response) return auth.response;

  try {
    const db = env.DB;
    const cutoff = new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10);
    const [
      totalCompanies, totalAssets, totalUsers, activeSubs,
      pastDueSubs, disposalAlerts, revenueTotal,
    ] = await Promise.all([
      count(db, "SELECT COUNT(*) AS value FROM companies"),
      count(db, "SELECT COUNT(*) AS value FROM assets WHERE isArchived = 0"),
      count(db, "SELECT COUNT(*) AS value FROM users WHERE role <> 'super_admin'"),
      count(db, "SELECT COUNT(*) AS value FROM subscriptions WHERE status = 'active'"),
      count(db, "SELECT COUNT(*) AS value FROM subscriptions WHERE status = 'past_due'"),
      count(db, "SELECT COUNT(*) AS value FROM assets WHERE isArchived = 0 AND status <> 'disposed' AND aiSuggestedDisposalDate <= ?", cutoff),
      count(db, "SELECT COALESCE(SUM(amount), 0) AS value FROM payments WHERE status = 'successful'"),
    ]);

    const insight =
      `${totalCompanies} ${totalCompanies === 1 ? "company is" : "companies are"} tracking ` +
      `${totalAssets} assets across ${totalUsers} users, with ${activeSubs} active ` +
      `${activeSubs === 1 ? "subscription" : "subscriptions"}` +
      `${pastDueSubs > 0 ? ` and ${pastDueSubs} past due` : ""}. ` +
      `Total successful subscription revenue is USD ${new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(revenueTotal) || 0)}.` +
      `${disposalAlerts > 0 ? ` ${disposalAlerts} assets are nearing their suggested disposal date within 30 days.` : ""}`;

    return json({
      insight,
      configured: false,
      stats: { totalCompanies, totalAssets, totalUsers, activeSubs, pastDueSubs, revenueTotal, disposalAlerts },
    });
  } catch (error) {
    console.error("Super Admin AI insight query failed", error);
    return json({ error: "Unable to load platform insights" }, 500);
  }
}
