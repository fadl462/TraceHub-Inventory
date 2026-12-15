// INSERT THESE HELPERS before `export default {` in cloudflare/src/index.js.
// Existing imports already include verifyJwt and accessSessionIsActive.

async function requireSuperAdmin(request, env) {
  if (!env.DB || !env.JWT_SECRET) throw new Error("Authentication is not configured");
  const auth = request.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  const claims = await verifyJwt(token, env.JWT_SECRET);
  if (claims.typ !== "access" || claims.role !== "super_admin" || !claims.sub || !claims.sid) throw new Error("Forbidden");
  if (!await accessSessionIsActive(env.DB, claims.sid, claims.sub)) throw new Error("Inactive session");
  const user = await env.DB.prepare(
    "SELECT id FROM users WHERE id = ? AND role = 'super_admin' AND isActive = 1 LIMIT 1"
  ).bind(claims.sub).first();
  if (!user) throw new Error("Super Admin account is inactive");
}

async function dashboardCount(db, sql, ...params) {
  const row = await db.prepare(sql).bind(...params).first();
  return Number(row?.value || 0);
}

function dashboardPctChange(current, previous) {
  if (!previous) return current === 0 ? 0 : null;
  return Math.round(((current - previous) / previous) * 1000) / 10;
}

async function handleSuperAdminDashboard(request, env, url) {
  await requireSuperAdmin(request, env);
  const db = env.DB;
  const now = Date.now();
  const ago30 = new Date(now - 30 * 86400000).toISOString();
  const ago60 = new Date(now - 60 * 86400000).toISOString();
  const disposalCutoff = new Date(now + 30 * 86400000).toISOString().slice(0, 10);
  const today = new Date().toISOString().slice(0, 10);
  const in3Days = new Date(now + 3 * 86400000).toISOString().slice(0, 10);
  const granularity = ["daily", "weekly", "monthly"].includes(url.searchParams.get("granularity")) ? url.searchParams.get("granularity") : "monthly";

  const values = await Promise.all([
    dashboardCount(db, "SELECT COUNT(*) AS value FROM companies"),
    dashboardCount(db, "SELECT COUNT(*) AS value FROM companies WHERE status='active'"),
    dashboardCount(db, "SELECT COUNT(*) AS value FROM companies WHERE status='trial'"),
    dashboardCount(db, "SELECT COUNT(*) AS value FROM assets WHERE isArchived=0"),
    dashboardCount(db, "SELECT COUNT(*) AS value FROM users WHERE role<>'super_admin'"),
    dashboardCount(db, "SELECT COALESCE(SUM(amount),0) AS value FROM payments WHERE status='successful'"),
    dashboardCount(db, "SELECT COUNT(*) AS value FROM subscriptions WHERE status='active'"),
    dashboardCount(db, "SELECT COUNT(*) AS value FROM subscriptions WHERE status='past_due'"),
    dashboardCount(db, "SELECT COUNT(*) AS value FROM assets WHERE status='assigned' AND isArchived=0"),
    dashboardCount(db, "SELECT COUNT(*) AS value FROM assets WHERE status='available' AND isArchived=0"),
    dashboardCount(db, "SELECT COUNT(*) AS value FROM assets WHERE isArchived=0 AND status<>'disposed' AND aiSuggestedDisposalDate<=?", disposalCutoff),
    dashboardCount(db, "SELECT COUNT(*) AS value FROM companies WHERE createdAt<=?", ago30),
    dashboardCount(db, "SELECT COUNT(*) AS value FROM assets WHERE isArchived=0 AND createdAt<=?", ago30),
    dashboardCount(db, "SELECT COUNT(*) AS value FROM users WHERE role<>'super_admin' AND createdAt<=?", ago30),
    dashboardCount(db, "SELECT COALESCE(SUM(amount),0) AS value FROM payments WHERE status='successful' AND paidAt>=?", ago30),
    dashboardCount(db, "SELECT COALESCE(SUM(amount),0) AS value FROM payments WHERE status='successful' AND paidAt>=? AND paidAt<?", ago60, ago30),
    db.prepare("SELECT lastCronRunAt FROM platform_settings WHERE id='default' LIMIT 1").first(),
    dashboardCount(db, "SELECT COUNT(*) AS value FROM assignments WHERE status='active' AND expectedReturnDate IN (?,?) AND reminder3DaySentAt IS NULL AND reminderDueDaySentAt IS NULL", today, in3Days),
    dashboardCount(db, "SELECT COUNT(*) AS value FROM payments WHERE status='failed' AND createdAt>=?", ago30)
  ]);
  const [totalCompanies,activeCompanies,trialCompanies,totalAssets,totalUsers,revenueTotal,activeSubs,pastDueSubs,assignedCount,availableCount,disposalAlerts,companies30Ago,assets30Ago,users30Ago,revenueLast30,revenuePrev30,settings,pendingReminders,failedPayments30d] = values;

  const trends = {
    companies: dashboardPctChange(totalCompanies, companies30Ago),
    assets: dashboardPctChange(totalAssets, assets30Ago),
    users: dashboardPctChange(totalUsers, users30Ago),
    revenue: dashboardPctChange(revenueLast30, revenuePrev30)
  };

  let assetGrowthSeries = [];
  if (granularity === "monthly") {
    const since = new Date();
    since.setMonth(since.getMonth() - 5);
    since.setDate(1);
    const { results = [] } = await db.prepare("SELECT createdAt,isArchived,status FROM assets WHERE createdAt>=?").bind(since.toISOString()).all();
    const buckets = [];
    const cursor = new Date(since);
    for (let i=0;i<6;i++) {
      buckets.push({key:cursor.getFullYear()+"-"+cursor.getMonth(),month:cursor.toLocaleString("en",{month:"short"}),registered:0,disposed:0});
      cursor.setMonth(cursor.getMonth()+1);
    }
    const byKey = new Map(buckets.map(b=>[b.key,b]));
    for (const a of results) {
      const d = new Date(a.createdAt), b = byKey.get(d.getFullYear()+"-"+d.getMonth());
      if (b) { b.registered++; if (a.isArchived || a.status==="disposed") b.disposed++; }
    }
    assetGrowthSeries = buckets.map(({month,registered,disposed})=>({month,registered,disposed}));
  } else {
    const count = granularity==="daily" ? 14 : 12, days = granularity==="daily" ? 1 : 7;
    const { results = [] } = await db.prepare("SELECT createdAt,isArchived,status FROM assets WHERE createdAt>=?").bind(new Date(now-count*days*86400000).toISOString()).all();
    const buckets = [];
    for (let i=count-1;i>=0;i--) {
      const end=now-i*days*86400000, d=new Date(end);
      buckets.push({start:end-days*86400000,end,month:d.toLocaleString("en",{month:"short",day:"numeric"}),registered:0,disposed:0});
    }
    for (const a of results) {
      const t=new Date(a.createdAt).getTime(), b=buckets.find(x=>t>=x.start && t<x.end);
      if (b) { b.registered++; if (a.isArchived || a.status==="disposed") b.disposed++; }
    }
    assetGrowthSeries=buckets.map(({month,registered,disposed})=>({month,registered,disposed}));
  }

  const { results: payments = [] } = await db.prepare(
    "SELECT p.amount,sp.name AS planName FROM payments p LEFT JOIN subscriptions s ON s.id=p.subscriptionId LEFT JOIN subscription_plans sp ON sp.id=s.planId WHERE p.status='successful'"
  ).all();
  const planTotals={};
  for (const p of payments) { const n=p.planName||"Unknown"; planTotals[n]=(planTotals[n]||0)+Number(p.amount||0); }
  const revenueByPlan=Object.entries(planTotals).map(([name,value])=>({name,value}));

  const { results: companies = [] } = await db.prepare("SELECT id,name FROM companies").all();
  const topCompanies=await Promise.all(companies.map(async c=>({
    id:c.id,name:c.name,assetCount:await dashboardCount(db,"SELECT COUNT(*) AS value FROM assets WHERE companyId=? AND isArchived=0",c.id)
  })));
  topCompanies.sort((a,b)=>b.assetCount-a.assetCount);

  const { results: logs = [] } = await db.prepare(
    "SELECT l.id,l.action,l.entityType,l.createdAt,c.name AS companyName,u.firstName,u.lastName FROM audit_logs l LEFT JOIN companies c ON c.id=l.companyId LEFT JOIN users u ON u.id=l.userId ORDER BY l.createdAt DESC LIMIT 8"
  ).all();
  const recentAuditLog=logs.map(l=>({
    id:l.id,action:l.action,entityType:l.entityType,companyName:l.companyName||null,
    userName:l.firstName?(l.firstName+" "+(l.lastName||"")).trim():null,createdAt:l.createdAt
  }));

  return json({
    totalCompanies,activeCompanies,trialCompanies,totalAssets,totalUsers,revenueTotal,
    activeSubs,pastDueSubs,assignedCount,availableCount,disposalAlerts,trends,granularity,
    assetGrowthSeries,revenueByPlan,topCompanies:topCompanies.sort((a,b)=>b.assetCount-a.assetCount).slice(0,5),
    recentAuditLog,
    systemHealth:{lastCronRunAt:settings?.lastCronRunAt||null,pendingReminders,failedPayments30d}
  });
}

async function handleSuperAdminAiInsights(request, env) {
  await requireSuperAdmin(request, env);
  const db=env.DB;
  const cutoff=new Date(Date.now()+30*86400000).toISOString().slice(0,10);
  const [totalCompanies,totalAssets,totalUsers,activeSubs,pastDueSubs,disposalAlerts,revenueTotal]=await Promise.all([
    dashboardCount(db,"SELECT COUNT(*) AS value FROM companies"),
    dashboardCount(db,"SELECT COUNT(*) AS value FROM assets WHERE isArchived=0"),
    dashboardCount(db,"SELECT COUNT(*) AS value FROM users WHERE role<>'super_admin'"),
    dashboardCount(db,"SELECT COUNT(*) AS value FROM subscriptions WHERE status='active'"),
    dashboardCount(db,"SELECT COUNT(*) AS value FROM subscriptions WHERE status='past_due'"),
    dashboardCount(db,"SELECT COUNT(*) AS value FROM assets WHERE isArchived=0 AND status<>'disposed' AND aiSuggestedDisposalDate<=?",cutoff),
    dashboardCount(db,"SELECT COALESCE(SUM(amount),0) AS value FROM payments WHERE status='successful'")
  ]);
  const insight=totalCompanies+" "+(totalCompanies===1?"company is":"companies are")+" tracking "+totalAssets+
    " assets across "+totalUsers+" users, with "+activeSubs+" active "+(activeSubs===1?"subscription":"subscriptions")+
    (pastDueSubs>0?" and "+pastDueSubs+" past due":"")+". Total successful subscription revenue is USD "+
    new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(revenueTotal) || 0)+"."+(disposalAlerts>0?" "+disposalAlerts+" assets are nearing their suggested disposal date within 30 days.":"");
  return json({insight,configured:false,stats:{totalCompanies,totalAssets,totalUsers,activeSubs,pastDueSubs,revenueTotal,disposalAlerts}});
}

/*
 * ROUTING: add these branches inside fetch(), BEFORE the existing
 * /api/admin/blog-comments route. Keep all existing routes.
 *
 * } else if (url.pathname === "/api/super-admin/dashboard" && request.method === "GET") {
 *   try { response = await handleSuperAdminDashboard(request, env, url); }
 *   catch (error) {
 *     const status = error?.message === "Forbidden" ? 403 : /token|session|inactive/i.test(error?.message||"") ? 401 : 500;
 *     response = json({error:"Unable to load platform dashboard"}, status);
 *   }
 * } else if (url.pathname === "/api/super-admin/ai-insights" && request.method === "GET") {
 *   try { response = await handleSuperAdminAiInsights(request, env); }
 *   catch (error) {
 *     const status = error?.message === "Forbidden" ? 403 : /token|session|inactive/i.test(error?.message||"") ? 401 : 500;
 *     response = json({error:"Unable to load platform insights"}, status);
 *   }
 */
