import { handleAuth } from "./routes/auth.js";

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
        `SELECT id, authorName, body, createdAt FROM blog_comments WHERE blogPostId IN (${placeholders}) AND isApproved = 1 ORDER BY createdAt ASC`
      ).bind(...ids).all();
      return json({ comments: comments || [] });
    }
    if (request.method === "POST") {
      let payload;
      try { payload = await request.json(); } catch { return json({ error: "Invalid JSON body" }, 400); }
      const authorName = String(payload.authorName || "").trim().slice(0, 120);
      const authorEmail = String(payload.authorEmail || "").trim().slice(0, 200);
      const body = String(payload.body || "").trim();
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

      const id = crypto.randomUUID();
      const createdAt = new Date().toISOString();
      await env.DB.prepare(
        `INSERT INTO blog_comments (id, blogPostId, authorName, authorEmail, body, isApproved, createdAt, updatedAt)
         VALUES (?, ?, ?, ?, ?, 1, ?, ?)`
      ).bind(id, post.id, authorName, authorEmail || null, body, createdAt, createdAt).run();
      return json({ comment: { id, authorName, body, createdAt } }, 201);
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

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    const headers = corsHeaders(request, env);
    if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
    let response;
    if (url.pathname === "/health" || url.pathname === "/api/health") {
      response = json({ status: "ok", service: "tracehub-inventory-api-staging" });
    } else if (url.pathname === "/api/blog-posts" || url.pathname.startsWith("/api/blog-posts/")) {
      try {
        response = await handlePublicBlog(request, env, url);
      } catch (error) {
        response = json({ error: "Unable to process blog request" }, 500);
      }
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
