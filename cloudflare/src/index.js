import { handleAuth } from "./routes/auth.js";
import { verifyJwt } from "./auth/jwt.js";
import { accessSessionIsActive } from "./auth/session-tokens.js";
import { handleSiteContent, handlePlatformSettings, handlePublicPlans } from "./platform-settings.js";
import { handleSuperAdminDashboard, handleSuperAdminAiInsights } from "./superadmin-dashboard.js";
import { handleSuperAdminCompanies } from "./superadmin-companies.js";
import { handleCompanyApi } from "./routes/company-api.js";
import { handleAssignmentsApi } from "./routes/assignments.js";
import { handleUsersApi } from "./routes/users.js";

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status,
  headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
});

function corsHeaders(request, env) {
  const origin = request.headers.get("Origin") || "";
  const allowed = new Set([env.CLIENT_URL, ...(env.ALLOWED_ORIGINS || "").split(",").map(x => x.trim()).filter(Boolean)]);
  return allowed.has(origin) ? {
    "access-control-allow-origin": origin,
    "access-control-allow-credentials": "true",
    "access-control-allow-methods": "GET,POST,PUT,PATCH,DELETE,OPTIONS",
    "access-control-allow-headers": "Content-Type,Authorization",
    "vary": "Origin",
  } : {};
}


const SUPPORTED_LOCALES = new Set(["en", "fr", "es"]);
const normalizeLocale = (value) => {
  const locale = String(value || "en").toLowerCase().split("-")[0];
  return SUPPORTED_LOCALES.has(locale) ? locale : "en";
};
const readingMinutes = (html) => {
  const text = String(html || "").replace(/<[^>]*>/g, " ");
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  return Math.max(1, Math.ceil(words / 200));
};
const publicPostFields = "id, title, slug, locale, excerpt, coverImageUrl, authorName, publishedAt, bodyHtml";

async function findPublishedPost(db, slug, locale) {
  let post = await db.prepare(
    `SELECT ${publicPostFields} FROM blog_posts WHERE slug = ? AND locale = ? AND isPublished = 1 LIMIT 1`
  ).bind(slug, locale).first();
  if (!post && locale !== "en") {
    post = await db.prepare(
      `SELECT ${publicPostFields} FROM blog_posts WHERE slug = ? AND locale = 'en' AND isPublished = 1 LIMIT 1`
    ).bind(slug).first();
  }
  return post;
}

async function handlePublicBlog(request, env, url) {
  if (!env.DB) return json({ error: "D1 database binding is not configured" }, 503);
  const path = url.pathname.replace(/\/+$/, "");
  const locale = normalizeLocale(url.searchParams.get("locale"));

  if (request.method === "GET" && path === "/api/blog-posts") {
    const { results: localized } = await env.DB.prepare(
      `SELECT ${publicPostFields} FROM blog_posts WHERE isPublished = 1 AND locale = ? ORDER BY publishedAt DESC`
    ).bind(locale).all();
    let posts = localized || [];
    if (locale !== "en") {
      const slugs = new Set(posts.map((post) => post.slug));
      const { results: english } = await env.DB.prepare(
        `SELECT ${publicPostFields} FROM blog_posts WHERE isPublished = 1 AND locale = 'en' ORDER BY publishedAt DESC`
      ).all();
      posts = [...posts, ...(english || []).filter((post) => !slugs.has(post.slug))]
        .sort((a, b) => new Date(b.publishedAt) - new Date(a.publishedAt));
    }
    return json({ posts: posts.map(({ bodyHtml, ...post }) => ({
      ...post, readingMinutes: readingMinutes(bodyHtml),
    })) });
  }

  const commentsMatch = path.match(/^\/api\/blog-posts\/slug\/([^/]+)\/comments$/);
  if (commentsMatch) {
    const slug = decodeURIComponent(commentsMatch[1]);
    if (request.method === "GET") {
      const { results: posts } = await env.DB.prepare(
        "SELECT id FROM blog_posts WHERE slug = ? AND isPublished = 1"
      ).bind(slug).all();
      if (!posts?.length) return json({ error: "Post not found" }, 404);
      const ids = posts.map((post) => post.id);
      const placeholders = ids.map(() => "?").join(",");
      const { results: comments } = await env.DB.prepare(
        `SELECT id, authorName, body, locale, createdAt FROM blog_comments WHERE blogPostId IN (${placeholders}) AND isApproved = 1 AND COALESCE(moderationStatus, 'approved') = 'approved' ORDER BY createdAt ASC`
      ).bind(...ids).all();
      return json({ comments: comments || [] });
    }
    if (request.method === "POST") {
      let payload;
      try { payload = await request.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }
      const authorName = String(payload.authorName || "").trim().slice(0, 120);
      const authorEmail = String(payload.authorEmail || "").trim().slice(0, 200);
      const body = String(payload.body || "").trim();
      if (String(payload.website || "").trim()) return json({ message: "Your comment has been received for review." }, 201);
      const formStartedAt = Number(payload.formStartedAt || 0);
      if (!formStartedAt || Date.now() - formStartedAt < 2500) {
        return json({ error: "Please take a moment before submitting your comment." }, 400);
      }
      if (!authorName || !body) return json({ error: "Name and comment are required" }, 400);
      if (body.length > 3000) return json({ error: "Comment is too long (3000 character max)" }, 400);
      const post = await findPublishedPost(env.DB, slug, normalizeLocale(payload.locale || locale));
      if (!post) return json({ error: "Post not found" }, 404);

      // Mirror the backend's 10-comments-per-15-minutes limit without storing raw IP addresses.
      const clientIp = request.headers.get("CF-Connecting-IP") || "unknown";
      const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(clientIp));
      const ipHash = Array.from(new Uint8Array(digest), (byte) => byte.toString(16).padStart(2, "0")).join("");
      const nowMs = Date.now();
      const windowMs = 15 * 60 * 1000;
      await env.DB.prepare(
        `INSERT INTO blog_comment_rate_limits (ipHash, windowStartedAt, requestCount)
         VALUES (?, ?, 1)
         ON CONFLICT(ipHash) DO UPDATE SET
           requestCount = CASE WHEN ? - windowStartedAt >= ? THEN 1 ELSE requestCount + 1 END,
           windowStartedAt = CASE WHEN ? - windowStartedAt >= ? THEN ? ELSE windowStartedAt END`
      ).bind(ipHash, nowMs, nowMs, windowMs, nowMs, windowMs, nowMs).run();
      const rate = await env.DB.prepare(
        "SELECT requestCount FROM blog_comment_rate_limits WHERE ipHash = ?"
      ).bind(ipHash).first();
      if ((rate?.requestCount || 0) > 10) {
        return json({ error: "Too many comments submitted - please try again later." }, 429);
      }

      const duplicate = await env.DB.prepare(
        `SELECT id FROM blog_comments
         WHERE blogPostId = ? AND lower(trim(authorName)) = lower(trim(?))
           AND lower(trim(body)) = lower(trim(?))
           AND createdAt >= ? LIMIT 1`
      ).bind(post.id, authorName, body, new Date(Date.now() - 10 * 60 * 1000).toISOString()).first();
      if (duplicate) return json({ error: "A similar comment was already submitted recently." }, 409);

      const id = crypto.randomUUID();
      const createdAt = new Date().toISOString();
      const commentLocale = normalizeLocale(payload.locale || locale);
      await env.DB.prepare(
        `INSERT INTO blog_comments
          (id, blogPostId, authorName, authorEmail, body, isApproved, moderationStatus, locale, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, 0, 'pending', ?, ?, ?)`
      ).bind(id, post.id, authorName, authorEmail || null, body, commentLocale, createdAt, createdAt).run();
      return json({ message: "Comment submitted for moderation.", comment: { id, authorName, body, createdAt, locale: commentLocale, moderationStatus: "pending" } }, 201);
    }
    return json({ error: "Method not allowed" }, 405);
  }

  const postMatch = path.match(/^\/api\/blog-posts\/slug\/([^/]+)$/);
  if (request.method === "GET" && postMatch) {
    const slug = decodeURIComponent(postMatch[1]);
    const post = await findPublishedPost(env.DB, slug, locale);
    if (!post) return json({ error: "Post not found" }, 404);
    const { results: related } = await env.DB.prepare(
      `SELECT id, title, slug, coverImageUrl, excerpt FROM blog_posts
       WHERE isPublished = 1 AND locale = ? AND slug <> ?
       ORDER BY publishedAt DESC LIMIT 2`
    ).bind(post.locale, post.slug).all();
    return json({
      post: { ...post, readingMinutes: readingMinutes(post.bodyHtml) },
      related: related || [],
    });
  }
  return json({ error: "Not found" }, 404);
}

async function handleAdminBlogComments(request, env, url) {
  if (!env.DB || !env.JWT_SECRET) return json({ error: "Service authentication is not configured" }, 503);
  const auth = request.headers.get("Authorization") || "";
  const token = auth.startsWith("Bearer ") ? auth.slice(7) : "";
  let claims;
  try {
    claims = await verifyJwt(token, env.JWT_SECRET);
    if (claims.typ !== "access" || claims.role !== "super_admin" || !claims.sub || !claims.sid) throw new Error("Forbidden");
    if (!await accessSessionIsActive(env.DB, claims.sid, claims.sub)) throw new Error("Inactive session");
  } catch {
    return json({ error: "Super Admin authentication required" }, 401);
  }

  if (request.method === "GET") {
    const status = url.searchParams.get("status") || "pending";
    if (!["pending", "approved", "rejected", "all"].includes(status)) return json({ error: "Invalid status" }, 400);
    const where = status === "all" ? "" : "WHERE COALESCE(c.moderationStatus, CASE WHEN c.isApproved = 1 THEN 'approved' ELSE 'pending' END) = ?";
    const query = `SELECT c.id, c.blogPostId, c.authorName, c.authorEmail, c.body, c.locale,
      c.isApproved, COALESCE(c.moderationStatus, CASE WHEN c.isApproved = 1 THEN 'approved' ELSE 'pending' END) AS moderationStatus,
      c.createdAt, p.title AS postTitle, p.slug AS postSlug
      FROM blog_comments c JOIN blog_posts p ON p.id = c.blogPostId
      ${where} ORDER BY c.createdAt DESC LIMIT 300`;
    const result = status === "all" ? await env.DB.prepare(query).all() : await env.DB.prepare(query).bind(status).all();
    return json({ comments: result.results || [] });
  }

  const match = url.pathname.match(/^\/api\/admin\/blog-comments\/([^/]+)$/);
  if (!match) return json({ error: "Not found" }, 404);
  const id = decodeURIComponent(match[1]);
  if (request.method === "PATCH") {
    let payload;
    try { payload = await request.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }
    const action = payload.action;
    if (!["approve", "reject"].includes(action)) return json({ error: "Invalid moderation action" }, 400);
    const status = action === "approve" ? "approved" : "rejected";
    const isApproved = action === "approve" ? 1 : 0;
    const result = await env.DB.prepare(
      "UPDATE blog_comments SET moderationStatus = ?, isApproved = ?, updatedAt = ? WHERE id = ?"
    ).bind(status, isApproved, new Date().toISOString(), id).run();
    if (!result.meta?.changes) return json({ error: "Comment not found" }, 404);
    return json({ success: true, moderationStatus: status });
  }
  if (request.method === "DELETE") {
    const result = await env.DB.prepare("DELETE FROM blog_comments WHERE id = ?").bind(id).run();
    if (!result.meta?.changes) return json({ error: "Comment not found" }, 404);
    return json({ success: true });
  }
  return json({ error: "Method not allowed" }, 405);
}

async function publishDueBlogPosts(env, scheduledTime = Date.now()) {
  if (!env.DB) throw new Error("D1 database binding is not configured");
  const now = new Date(scheduledTime).toISOString();
  const result = await env.DB.prepare(
    `UPDATE blog_posts
     SET isPublished = 1, updatedAt = ?
     WHERE isPublished = 0 AND publishedAt <= ?`
  ).bind(now, now).run();
  console.log(JSON.stringify({
    event: "blog_auto_publish",
    checkedAt: now,
    publishedRows: result.meta?.changes ?? 0,
  }));
}

export default {
  async scheduled(controller, env, ctx) {
    ctx.waitUntil(publishDueBlogPosts(env, controller.scheduledTime));
  },
  async fetch(request, env) {
    const url = new URL(request.url);
    const headers = corsHeaders(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    let response;
    if (url.pathname === "/health" || url.pathname === "/api/health") {
      response = json({ status: "ok", service: "tracehub-inventory-api-staging" });
    } else if (url.pathname === "/api/users" || url.pathname.startsWith("/api/users/")) {
      try { response = await handleUsersApi(request, env, url); }
      catch (error) {
        const requestId = crypto.randomUUID();
        console.error("Team API request failed", JSON.stringify({ requestId, path:url.pathname, method:request.method, message:error?.message || "unknown error", stack:error?.stack || null }));
        response = json({ error:"Unable to process team request. Please retry.", code:"TEAM_API_ERROR", requestId },500);
      }
    } else if (url.pathname === "/api/assignments" || url.pathname.startsWith("/api/assignments/")) {
      try { response = await handleAssignmentsApi(request, env, url); }
      catch (error) { console.error("Assignments API request failed", { path:url.pathname, method:request.method, message:error?.message }); response = json({ error:"Unable to process assignment request. Please retry." },500); }
    } else if (url.pathname.startsWith("/api/reports/") || url.pathname.startsWith("/api/notifications") || url.pathname === "/api/faqs" || url.pathname.startsWith("/api/assets") || url.pathname.startsWith("/api/categories") || url.pathname.startsWith("/api/locations")) {
      try { response = await handleCompanyApi(request, env, url); }
      catch (error) {
        const requestId = crypto.randomUUID();
        console.error("Company API request failed", JSON.stringify({ requestId, path: url.pathname, method: request.method, message: error?.message || "unknown error", stack: error?.stack || null }));
        response = json({ error: "Unable to process request. Please retry. If the problem continues, share the reference code with the administrator.", code: "COMPANY_API_ERROR", requestId }, 500);
      }
    } else if (url.pathname === "/api/super-admin/dashboard" && request.method === "GET") {
      response = await handleSuperAdminDashboard(request, env, url);
    } else if (url.pathname === "/api/super-admin/ai-insights" && request.method === "GET") {
      response = await handleSuperAdminAiInsights(request, env);
    } else if (url.pathname === "/api/super-admin/companies" || url.pathname.startsWith("/api/super-admin/companies/")) {
      response = await handleSuperAdminCompanies(request, env, url);
    } else if (url.pathname === "/api/admin/blog-comments" || url.pathname.startsWith("/api/admin/blog-comments/")) {
      try { response = await handleAdminBlogComments(request, env, url); }
      catch { response = json({ error: "Unable to process moderation request" }, 500); }
    } else if (url.pathname === "/api/blog-posts" || url.pathname.startsWith("/api/blog-posts/")) {
      try {
        response = await handlePublicBlog(request, env, url);
      } catch (error) {
        response = json({ error: "Unable to process blog request" }, 500);
      }
    } else if (url.pathname === "/api/plans" && request.method === "GET") {
      try { response = await handlePublicPlans(env); }
      catch (error) { console.error("Public plans request failed", error); response = json({ error: "Unable to load plans" }, 500); }
    } else if (url.pathname === "/api/site-content" || url.pathname === "/api/site-content/") {
      try { response = await handleSiteContent(request, env, url); }
      catch (error) { console.error("Site content request failed", error); response = json({ error: "Unable to process site content request" }, 500); }
    } else if (url.pathname.startsWith("/api/platform-settings/")) {
      try { response = await handlePlatformSettings(request, env, url); }
      catch (error) { console.error("Platform settings request failed", error); response = json({ error: "Unable to process platform settings request" }, 500); }
    } else if (url.pathname.startsWith("/api/auth/")) {
      if (!env.DB) response = json({ error: "D1 database binding is not configured" }, 503);
      else if (!env.JWT_SECRET) response = json({ error: "Authentication secrets are not configured" }, 503);
      else response = await handleAuth(request, env);
    } else {
      response = json({ error: "Not found" }, 404);
    }
    const merged = new Headers(response.headers);
    for (const [key, value] of Object.entries(headers)) merged.set(key, value);
    return new Response(response.body, { status: response.status, statusText: response.statusText, headers: merged });
  },
};
