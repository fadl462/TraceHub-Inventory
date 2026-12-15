import { verifyJwt } from "../auth/jwt.js";
import { accessSessionIsActive } from "../auth/session-tokens.js";
import bcrypt from "bcryptjs";

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
});
const nowIso = () => new Date().toISOString();
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const validEmail = value => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(value || "").trim());
const makeTemporaryPassword = () => {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789!@#$%";
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  return Array.from(bytes, b => alphabet[b % alphabet.length]).join("");
};

async function authenticatedUser(request, env) {
  const header = request.headers.get("authorization") || "";
  if (!header.startsWith("Bearer ")) return null;
  try {
    const claims = await verifyJwt(header.slice(7), env.JWT_SECRET);
    if (claims.typ !== "access" || !claims.sub || !claims.sid) return null;
    if (!await accessSessionIsActive(env.DB, claims.sid, claims.sub)) return null;
    return await env.DB.prepare(
      "SELECT id,companyId,firstName,lastName,email,role,isActive FROM users WHERE id=? LIMIT 1"
    ).bind(claims.sub).first();
  } catch {
    return null;
  }
}

async function writeAudit(env, user, action, entityId, before, after, request) {
  try {
    await env.DB.prepare(
      `INSERT INTO audit_logs (id,companyId,userId,action,entityType,entityId,ipAddress,userAgent,"before","after",createdAt)
       VALUES (?,?,?,?,?,?,?,?,?,?,?)`
    ).bind(
      crypto.randomUUID(), user.companyId, user.id, action, "User", entityId,
      request.headers.get("cf-connecting-ip") || null,
      request.headers.get("user-agent") || null,
      before ? JSON.stringify(before) : null,
      after ? JSON.stringify(after) : null,
      nowIso()
    ).run();
  } catch (error) {
    console.warn("Team audit entry could not be written", error?.message || "unknown error");
  }
}

async function sendInviteEmail(env, member, companyName, temporaryPassword) {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) return false;
  const clientUrl = String(env.CLIENT_URL || "").replace(/\/+$/, "");
  if (!clientUrl) return false;
  const loginUrl = `${clientUrl}/login`;
  const html = `<div style="font-family:Arial,sans-serif;max-width:620px;margin:auto;color:#172033;line-height:1.6">
    <div style="background:#123c35;padding:24px;border-radius:14px 14px 0 0;color:#fff">
      <div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#a7f3d0">TraceHub Inventory</div>
      <h2 style="margin:8px 0 0">You have been invited to join a workspace</h2>
    </div>
    <div style="padding:24px;border:1px solid #dbe4e8;border-top:0;border-radius:0 0 14px 14px">
      <p>Hi ${escapeHtml(member.firstName)},</p>
      <p>You have been added to <strong>${escapeHtml(companyName)}</strong> as a <strong>${escapeHtml(member.role)}</strong>.</p>
      <p>Your temporary sign-in details are:</p>
      <p><strong>Email:</strong> ${escapeHtml(member.email)}<br/><strong>Temporary password:</strong> ${escapeHtml(temporaryPassword)}</p>
      <p><a href="${escapeHtml(loginUrl)}" style="display:inline-block;background:#2563eb;color:#fff;text-decoration:none;padding:11px 18px;border-radius:8px;font-weight:bold">Sign in to TraceHub</a></p>
      <p style="font-size:13px;color:#64748b">You will be required to create a new password when you first sign in. Keep these details private and do not forward this email.</p>
    </div>
  </div>`;
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      authorization: `Bearer ${env.RESEND_API_KEY}`,
      "content-type": "application/json",
      "idempotency-key": `tracehub-team-invite-${member.id}`,
    },
    body: JSON.stringify({
      from: env.EMAIL_FROM,
      to: [member.email],
      subject: `You have been added to ${companyName} on TraceHub Inventory`,
      html,
    }),
  });
  if (!response.ok) throw new Error(`Email provider returned ${response.status}`);
  return true;
}

async function getUserLimit(env, companyId) {
  const row = await env.DB.prepare(
    `SELECT p.userLimit
     FROM subscriptions s
     JOIN subscription_plans p ON p.id=s.planId
     WHERE s.companyId=? AND s.status IN ('trialing','active','past_due')
     ORDER BY s.createdAt DESC LIMIT 1`
  ).bind(companyId).first();
  // Fail safely at the known trial allowance if the company has no readable plan row.
  return row && row.userLimit !== undefined ? Number(row.userLimit) : 2;
}

export async function handleUsersApi(request, env, url) {
  if (!env.DB || !env.JWT_SECRET) return json({ error: "Team service is not configured." }, 503);
  const actor = await authenticatedUser(request, env);
  if (!actor || !Number(actor.isActive)) return json({ error: "Your session is invalid or has expired. Please sign in again." }, 401);
  if (!actor.companyId) return json({ error: "Your account is not linked to a company workspace." }, 403);
  if (!["company_admin", "manager", "super_admin"].includes(actor.role)) {
    return json({ error: "You do not have permission to manage team members." }, 403);
  }

  const path = url.pathname.replace(/\/+$/, "") || "/api/users";

  if (path === "/api/users" && request.method === "GET") {
    const { results = [] } = await env.DB.prepare(
      `SELECT id,companyId,firstName,lastName,email,phone,role,permissions,isActive,isEmailVerified,
       mustChangePassword,lastLoginAt,twoFactorEnabled,createdAt,updatedAt
       FROM users WHERE companyId=? AND deletedAt IS NULL ORDER BY createdAt DESC`
    ).bind(actor.companyId).all();
    const limit = await getUserLimit(env, actor.companyId);
    const activeCount = results.filter(u => Number(u.isActive)).length;
    return json({
      users: results.map(u => ({
        ...u,
        isActive: !!Number(u.isActive),
        isEmailVerified: !!Number(u.isEmailVerified),
        mustChangePassword: !!Number(u.mustChangePassword),
        twoFactorEnabled: !!Number(u.twoFactorEnabled),
      })),
      userLimit: limit,
      currentUsers: activeCount,
    });
  }

  if (path === "/api/users" && request.method === "POST") {
    if (!["company_admin", "manager", "super_admin"].includes(actor.role)) return json({ error: "Only workspace administrators and managers can invite team members." }, 403);
    let body;
    try { body = await request.json(); } catch { return json({ error: "Please provide valid invitation details." }, 400); }
    const firstName = String(body?.firstName || "").trim();
    const lastName = String(body?.lastName || "").trim();
    const email = String(body?.email || "").trim().toLowerCase();
    const phone = String(body?.phone || "").trim() || null;
    const role = String(body?.role || "staff");
    if (!firstName || !lastName || firstName.length > 100 || lastName.length > 100) return json({ error: "Enter a valid first and last name." }, 400);
    if (!validEmail(email) || email.length > 254) return json({ error: "Enter a valid email address." }, 400);
    if (!["manager", "staff"].includes(role)) return json({ error: "Choose either the Manager or Staff role." }, 400);

    const existing = await env.DB.prepare("SELECT id FROM users WHERE lower(email)=? LIMIT 1").bind(email).first();
    if (existing) return json({ error: "A user with this email already exists." }, 409);

    const limit = await getUserLimit(env, actor.companyId);
    const countRow = await env.DB.prepare("SELECT COUNT(*) AS total FROM users WHERE companyId=? AND isActive=1 AND deletedAt IS NULL").bind(actor.companyId).first();
    const currentCount = Number(countRow?.total || 0);
    if (limit >= 0 && currentCount >= limit) {
      return json({
        error: `Your current plan allows ${limit} user${limit === 1 ? "" : "s"}. You are already using ${currentCount} seat${currentCount === 1 ? "" : "s"}. Upgrade your plan to add another team member.`,
        code: "USER_LIMIT_REACHED",
        userLimit: limit,
        currentUsers: currentCount,
      }, 403);
    }

    // Do not create an account unless the invitation can be delivered.
    // This avoids leaving a new member with an unknown temporary password.
    if (!env.RESEND_API_KEY || !env.EMAIL_FROM || !String(env.CLIENT_URL || "").trim()) {
      return json({
        error: "Team invitations are not ready yet. Configure the Resend API key, verified sender address and staging app URL in the Cloudflare Worker settings, then try again.",
        code: "INVITATION_EMAIL_NOT_CONFIGURED",
      }, 503);
    }

    const company = await env.DB.prepare("SELECT name FROM companies WHERE id=? LIMIT 1").bind(actor.companyId).first();
    const companyName = company?.name || "your TraceHub workspace";
    const temporaryPassword = makeTemporaryPassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, 12);
    const id = crypto.randomUUID();
    const now = nowIso();
    const member = { id, firstName, lastName, email, role };
    try {
      await env.DB.prepare(
        `INSERT INTO users
         (id,companyId,firstName,lastName,email,phone,passwordHash,role,permissions,isActive,isEmailVerified,mustChangePassword,twoFactorEnabled,createdAt,updatedAt)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`
      ).bind(
        id, actor.companyId, firstName, lastName, email, phone, passwordHash, role,
        "{}", 1, 0, 1, 0, now, now
      ).run();
    } catch (error) {
      if (/UNIQUE constraint failed/i.test(String(error?.message || ""))) return json({ error: "A user with this email already exists." }, 409);
      console.error("Team member creation failed", { message: error?.message, companyId: actor.companyId });
      return json({ error: "The team member account could not be created. Please retry." }, 500);
    }

    try {
      await sendInviteEmail(env, member, companyName, temporaryPassword);
    } catch (error) {
      console.error("Team invitation email delivery failed", { memberId: id, message: error?.message || "provider error" });
      // Roll back the account: never leave a member created with credentials
      // that were not delivered to their own email address.
      await env.DB.prepare("DELETE FROM users WHERE id=? AND companyId=?").bind(id, actor.companyId).run();
      return json({
        error: "The invitation email could not be delivered, so no team account was created. Check the Resend sender/domain settings and try again.",
        code: "INVITATION_EMAIL_FAILED",
      }, 502);
    }

    await writeAudit(env, actor, "user.create", id, null, { ...member, phone, isActive: true, mustChangePassword: true }, request);
    return json({
      user: { ...member, companyId: actor.companyId, phone, isActive: true, mustChangePassword: true, createdAt: now },
      inviteEmailSent: true,
      message: "Team member added and invitation sent.",
    }, 201);
  }

  const match = path.match(/^\/api\/users\/([^/]+)$/);
  if (match && request.method === "POST") {
    const id = decodeURIComponent(match[1]);
    const target = await env.DB.prepare(
      "SELECT id,companyId,firstName,lastName,email,phone,role,isActive,mustChangePassword,passwordHash,isEmailVerified FROM users WHERE id=? AND companyId=? AND deletedAt IS NULL LIMIT 1"
    ).bind(id, actor.companyId).first();
    if (!target) return json({ error: "Team member not found in this workspace." }, 404);
    if (!Number(target.isActive)) return json({ error: "Enable this team member's account before resending an invitation." }, 400);
    if (!Number(target.mustChangePassword)) return json({ error: "This team member has already completed account setup." }, 409);
    if (actor.role === "manager" && target.role !== "staff") return json({ error: "Managers can only resend invitations for Staff accounts." }, 403);
    if (!env.RESEND_API_KEY || !env.EMAIL_FROM || !String(env.CLIENT_URL || "").trim()) {
      return json({ error: "Team invitations are not ready yet. Configure the Resend API key, verified sender address and staging app URL in Cloudflare Worker settings.", code: "INVITATION_EMAIL_NOT_CONFIGURED" }, 503);
    }

    const company = await env.DB.prepare("SELECT name FROM companies WHERE id=? LIMIT 1").bind(actor.companyId).first();
    const temporaryPassword = makeTemporaryPassword();
    const passwordHash = await bcrypt.hash(temporaryPassword, 12);
    const now = nowIso();
    await env.DB.prepare("UPDATE users SET passwordHash=?,mustChangePassword=1,isEmailVerified=0,updatedAt=? WHERE id=? AND companyId=?")
      .bind(passwordHash, now, id, actor.companyId).run();
    try {
      await sendInviteEmail(env, target, company?.name || "your TraceHub workspace", temporaryPassword);
    } catch (error) {
      await env.DB.prepare("UPDATE users SET passwordHash=?,mustChangePassword=1,isEmailVerified=?,updatedAt=? WHERE id=? AND companyId=?")
        .bind(target.passwordHash, target.isEmailVerified, nowIso(), id, actor.companyId).run();
      console.error("Team invitation resend failed", { memberId: id, message: error?.message || "provider error" });
      return json({ error: "The invitation email could not be delivered. The existing account was left unchanged; check your Resend settings and try again.", code: "INVITATION_EMAIL_FAILED" }, 502);
    }
    await writeAudit(env, actor, "user.invite_resend", id, null, { email: target.email, inviteEmailSent: true }, request);
    return json({ success: true, inviteEmailSent: true, message: "A new sign-in invitation has been emailed to the team member." });
  }

  if (match && request.method === "PATCH") {
    const id = decodeURIComponent(match[1]);
    const target = await env.DB.prepare(
      "SELECT id,companyId,firstName,lastName,email,phone,role,isActive,mustChangePassword FROM users WHERE id=? AND companyId=? AND deletedAt IS NULL LIMIT 1"
    ).bind(id, actor.companyId).first();
    if (!target) return json({ error: "Team member not found in this workspace." }, 404);
    if (target.id === actor.id && request.method === "PATCH") {
      // A user may update their own name/phone, but cannot disable or change their own role here.
    }
    let body;
    try { body = await request.json(); } catch { return json({ error: "Please provide valid update details." }, 400); }
    const allowed = ["firstName", "lastName", "phone", "role", "isActive"];
    const updates = {};
    for (const key of allowed) if (body?.[key] !== undefined) updates[key] = body[key];
    if (!Object.keys(updates).length) return json({ error: "No supported changes were provided." }, 400);
    if (updates.firstName !== undefined) updates.firstName = String(updates.firstName).trim();
    if (updates.lastName !== undefined) updates.lastName = String(updates.lastName).trim();
    if (updates.phone !== undefined) updates.phone = String(updates.phone || "").trim() || null;
    if (updates.role !== undefined && !["manager", "staff"].includes(updates.role)) return json({ error: "Only Manager and Staff roles can be assigned here." }, 400);
    if (updates.isActive !== undefined) updates.isActive = updates.isActive ? 1 : 0;
    if (target.id === actor.id && (updates.isActive === 0 || updates.role !== undefined)) return json({ error: "You cannot disable or change your own workspace administrator account." }, 400);
    if (actor.role === "manager" && (target.role !== "staff" || (updates.role && updates.role !== "staff"))) return json({ error: "Managers can only manage Staff accounts." }, 403);

    const before = { ...target, isActive: !!Number(target.isActive), mustChangePassword: !!Number(target.mustChangePassword) };
    const sets = Object.keys(updates).map(key => `"${key}"=?`);
    const values = Object.values(updates);
    sets.push("updatedAt=?");
    values.push(nowIso(), id, actor.companyId);
    await env.DB.prepare(`UPDATE users SET ${sets.join(",")} WHERE id=? AND companyId=?`).bind(...values).run();
    if (updates.isActive === 0) {
      await env.DB.prepare("UPDATE auth_sessions SET revokedAt=? WHERE userId=? AND revokedAt IS NULL").bind(nowIso(), id).run();
    }
    const after = { ...before, ...updates, isActive: updates.isActive === undefined ? before.isActive : !!updates.isActive };
    await writeAudit(env, actor, "user.update", id, before, after, request);
    return json({ user: after, message: "Team member updated successfully." });
  }

  if (match && request.method === "DELETE") {
    if (actor.role !== "company_admin" && actor.role !== "super_admin") return json({ error: "Only a Company Admin can remove team members." }, 403);
    const id = decodeURIComponent(match[1]);
    if (id === actor.id) return json({ error: "You cannot remove your own account." }, 400);
    const target = await env.DB.prepare(
      "SELECT id,firstName,lastName,email,role,isActive FROM users WHERE id=? AND companyId=? AND deletedAt IS NULL LIMIT 1"
    ).bind(id, actor.companyId).first();
    if (!target) return json({ error: "Team member not found in this workspace." }, 404);
    const now = nowIso();
    // Retain historical assignment/audit references: removing a member is a deactivation, not a destructive delete.
    await env.DB.batch([
      env.DB.prepare("UPDATE users SET isActive=0,deletedAt=?,updatedAt=? WHERE id=? AND companyId=?").bind(now, now, id, actor.companyId),
      env.DB.prepare("UPDATE auth_sessions SET revokedAt=? WHERE userId=? AND revokedAt IS NULL").bind(now, id),
    ]);
    await writeAudit(env, actor, "user.remove", id, target, { ...target, isActive: false }, request);
    return json({ message: "Team member removed from the directory. Historical records have been retained." });
  }

  return json({ error: "Not found" }, 404);
}
