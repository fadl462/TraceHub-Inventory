import { requireSuperAdmin } from "./superadmin-dashboard.js";

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
});

export async function handleSuperAdminCompanies(request, env, url) {
  const auth = await requireSuperAdmin(request, env);
  if (auth.response) return auth.response;
  if (!env.DB) return json({ error: "D1 database binding is not configured" }, 503);

  try {
    if (request.method === "GET") {
      const status = (url.searchParams.get("status") || "").trim();
      const search = (url.searchParams.get("search") || "").trim().slice(0, 120);
      const conditions = [];
      const params = [];
      if (status) {
        if (!["trial", "active", "suspended", "cancelled"].includes(status)) {
          return json({ error: "Invalid company status filter" }, 400);
        }
        conditions.push("c.status = ?");
        params.push(status);
      }
      if (search) {
        conditions.push("(c.name LIKE ? OR c.slug LIKE ?)");
        params.push(`%${search}%`, `%${search}%`);
      }
      const where = conditions.length ? `WHERE ${conditions.join(" AND ")}` : "";
      const { results = [] } = await env.DB.prepare(
        `SELECT c.id, c.name, c.slug, c.status, c.createdAt,
          (SELECT COUNT(*) FROM assets a WHERE a.companyId = c.id AND a.isArchived = 0) AS assetCount,
          (SELECT COUNT(*) FROM users u WHERE u.companyId = c.id) AS userCount,
          s.id AS subscriptionId, s.status AS subscriptionStatus,
          sp.name AS planName
         FROM companies c
         LEFT JOIN subscriptions s ON s.companyId = c.id
           AND s.createdAt = (
             SELECT MAX(s2.createdAt) FROM subscriptions s2 WHERE s2.companyId = c.id
           )
         LEFT JOIN subscription_plans sp ON sp.id = s.planId
         ${where}
         ORDER BY c.createdAt DESC`
      ).bind(...params).all();

      return json({
        companies: results.map((company) => ({
          id: company.id,
          name: company.name,
          slug: company.slug,
          status: company.status,
          assetCount: Number(company.assetCount || 0),
          userCount: Number(company.userCount || 0),
          Subscriptions: company.subscriptionId ? [{
            id: company.subscriptionId,
            status: company.subscriptionStatus,
            SubscriptionPlan: company.planName ? { name: company.planName } : null,
          }] : [],
        })),
      });
    }

    const match = url.pathname.match(/^\/api\/super-admin\/companies\/([^/]+)\/status$/);
    if (request.method === "PATCH" && match) {
      let payload;
      try { payload = await request.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }
      const status = payload?.status;
      if (!["trial", "active", "suspended", "cancelled"].includes(status)) {
        return json({ error: "Invalid status value" }, 400);
      }
      const id = decodeURIComponent(match[1]);
      const result = await env.DB.prepare(
        "UPDATE companies SET status = ?, updatedAt = ? WHERE id = ?"
      ).bind(status, new Date().toISOString(), id).run();
      if (!result.meta?.changes) return json({ error: "Company not found" }, 404);
      const company = await env.DB.prepare(
        "SELECT id, name, slug, status FROM companies WHERE id = ? LIMIT 1"
      ).bind(id).first();
      return json({ company });
    }

    return json({ error: "Method not allowed" }, 405);
  } catch (error) {
    console.error("Super Admin companies request failed", error);
    return json({ error: "Unable to load or update companies" }, 500);
  }
}
