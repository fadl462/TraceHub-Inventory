import { verifyJwt } from "../auth/jwt.js";
import { accessSessionIsActive } from "../auth/session-tokens.js";

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const nowIso = () => new Date().toISOString();
const escapeHtml = value => String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const validDate = value => /^\d{4}-\d{2}-\d{2}$/.test(String(value || "")) && !Number.isNaN(Date.parse(`${value}T00:00:00Z`)) && new Date(`${value}T00:00:00Z`).toISOString().slice(0,10) === value;
const daysBetween = (start, end) => Math.max(1, Math.round((Date.parse(`${end}T00:00:00Z`) - Date.parse(`${start}T00:00:00Z`)) / 86400000) + 1);
const fmtDate = value => value ? new Intl.DateTimeFormat("en-GB", { day:"2-digit", month:"long", year:"numeric", timeZone:"UTC" }).format(new Date(`${String(value).slice(0,10)}T00:00:00Z`)) : "Not specified";

async function getUser(request, env) {
  const auth = request.headers.get("authorization") || "";
  if (!auth.startsWith("Bearer ")) return null;
  try {
    const claims = await verifyJwt(auth.slice(7), env.JWT_SECRET);
    if (claims.typ !== "access" || !claims.sub || !claims.sid || !await accessSessionIsActive(env.DB, claims.sid, claims.sub)) return null;
    const user = await env.DB.prepare("SELECT id,companyId,firstName,lastName,email,phone,role,isActive FROM users WHERE id=? LIMIT 1").bind(claims.sub).first();
    return user && Number(user.isActive) ? user : null;
  } catch { return null; }
}

async function sendEmail(env, to, subject, html, key) {
  if (!to || !env.RESEND_API_KEY || !env.EMAIL_FROM) return false;
  const response = await fetch("https://api.resend.com/emails", { method:"POST", headers:{ authorization:`Bearer ${env.RESEND_API_KEY}`, "content-type":"application/json", ...(key ? {"idempotency-key":key} : {}) }, body:JSON.stringify({ from:env.EMAIL_FROM, to:[to], subject, html }) });
  if (!response.ok) throw new Error(`Email provider returned ${response.status}`);
  return true;
}
function emailHtml(title, intro, rows, footer) {
  return `<div style="font-family:Arial,sans-serif;color:#172033;line-height:1.6;max-width:640px;margin:auto;padding:24px"><div style="background:#183b70;color:#fff;padding:22px 24px;border-radius:12px 12px 0 0"><div style="font-size:12px;letter-spacing:2px;text-transform:uppercase;color:#bfdbfe">TraceHub Inventory</div><h2 style="margin:8px 0 0">${title}</h2></div><div style="border:1px solid #dbe4f0;border-top:0;padding:24px;border-radius:0 0 12px 12px"><p>${intro}</p><table style="width:100%;border-collapse:collapse">${rows.map(([k,v])=>`<tr><td style="padding:9px 0;color:#64748b">${escapeHtml(k)}</td><td style="padding:9px 0;text-align:right;font-weight:600">${escapeHtml(v)}</td></tr>`).join("")}</table><p style="font-size:13px;color:#64748b">${footer}</p></div></div>`;
}

export async function handleAssignmentsApi(request, env, url) {
  if (!env.DB) return json({ error:"D1 database binding is not configured" },503);
  const user = await getUser(request, env);
  if (!user) return json({ error:"Your session is invalid or has expired. Please sign in again." },401);
  const companyId = user.companyId;
  if (!companyId) return json({ error:"Your account is not linked to a company." },403);
  const path = url.pathname.replace(/\/+$/, "") || "/";

  if (path === "/api/users" && request.method === "GET") {
    const { results=[] } = await env.DB.prepare("SELECT id,firstName,lastName,email,phone,role FROM users WHERE companyId=? AND isActive=1 ORDER BY firstName,lastName").bind(companyId).all();
    return json({ users:results });
  }

  if (path === "/api/assignments" && request.method === "GET") {
    const status = url.searchParams.get("status");
    let query = `SELECT a.*, x.name AS assetName, x.assetTag, u.firstName AS assigneeFirstName, u.lastName AS assigneeLastName, u.email AS assigneeEmail, u.phone AS assigneePhone, byu.firstName AS assignerFirstName, byu.lastName AS assignerLastName FROM assignments a LEFT JOIN assets x ON x.id=a.assetId LEFT JOIN users u ON u.id=a.assignedToUserId LEFT JOIN users byu ON byu.id=a.assignedByUserId WHERE a.companyId=?`;
    const args = [companyId];
    if (status && status !== "overdue") { query += " AND a.status=?"; args.push(status); }
    if (status === "overdue") { query += " AND a.status='active' AND a.expectedReturnDate < date('now')"; }
    query += " ORDER BY a.createdAt DESC";
    const { results=[] } = await env.DB.prepare(query).bind(...args).all();
    return json({ assignments:results.map(a=>({ ...a, Asset:{id:a.assetId,name:a.assetName,assetTag:a.assetTag}, assignee:a.assignedToUserId?{id:a.assignedToUserId,firstName:a.assigneeFirstName,lastName:a.assigneeLastName,email:a.assigneeEmail,phone:a.assigneePhone}:null, assigner:{firstName:a.assignerFirstName,lastName:a.assignerLastName} })) });
  }

  if (path === "/api/assignments" && request.method === "POST") {
    if (!["company_admin","manager","staff","super_admin"].includes(user.role)) return json({error:"You do not have permission to create assignments."},403);
    let body; try { body=await request.json(); } catch { return json({error:"Invalid request body."},400); }
    const { assetId, assignedToUserId, externalAssigneeName, externalAssigneeEmail, externalAssigneePhone, startDate, expectedReturnDate, purpose, notes } = body || {};
    const isHire = body?.hireFeeUnitPrice !== undefined && body?.hireFeeUnitPrice !== null && body?.hireFeeUnitPrice !== "";
    let unitPrice=null, hireDays=null, total=null;
    if (!assetId) return json({error:"Select an asset before continuing."},400);
    if (!assignedToUserId && !String(externalAssigneeName || "").trim()) return json({error:"Select a staff member or enter the outside borrower's name."},400);
    if (isHire) {
      unitPrice=Number(body.hireFeeUnitPrice);
      if (!Number.isFinite(unitPrice) || unitPrice<=0) return json({error:"Daily hire rate must be greater than zero."},400);
      if (!validDate(startDate) || !validDate(expectedReturnDate)) return json({error:"A valid hire start date and expected return date are required."},400);
      if (expectedReturnDate < startDate) return json({error:"Expected return date cannot be earlier than the hire start date."},400);
      hireDays=daysBetween(startDate,expectedReturnDate);
      total=Math.round((unitPrice*hireDays+Number.EPSILON)*100)/100;
    }
    const asset=await env.DB.prepare("SELECT id,name,assetTag,status FROM assets WHERE id=? AND companyId=? LIMIT 1").bind(assetId,companyId).first();
    if (!asset) return json({error:"Asset not found in this company."},404);
    if (asset.status === "assigned") return json({error:"This asset is already assigned. Return it first."},409);
    if (asset.status === "disposed" || Number(asset.isArchived)) return json({error:"This asset cannot be assigned."},409);
    let assignee=null;
    if (assignedToUserId) {
      assignee=await env.DB.prepare("SELECT id,firstName,lastName,email,phone FROM users WHERE id=? AND companyId=? AND isActive=1 LIMIT 1").bind(assignedToUserId,companyId).first();
      if (!assignee) return json({error:"The selected staff member could not be found."},404);
    }
    const id=crypto.randomUUID(), now=nowIso(), token=crypto.randomUUID().replace(/-/g,"");
    const borrowerName=assignee?`${assignee.firstName} ${assignee.lastName}`.trim():String(externalAssigneeName).trim();
    const borrowerEmail=assignee?.email || externalAssigneeEmail || null;
    const borrowerPhone=assignee?.phone || externalAssigneePhone || null;
    try {
      await env.DB.batch([
        env.DB.prepare(`INSERT INTO assignments (id,companyId,assetId,assignedToUserId,externalAssigneeName,externalAssigneeEmail,externalAssigneePhone,assignedByUserId,assignedAt,startDate,expectedReturnDate,status,purpose,notes,returnConfirmationToken,hireFeeUnitPrice,hireFeeDays,hireFeeAmount,hireFeeCurrency,hireFeePaid,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`).bind(id,companyId,assetId,assignedToUserId||null,assignedToUserId?null:borrowerName,assignedToUserId?null:borrowerEmail,assignedToUserId?null:borrowerPhone,user.id,now,startDate||now.slice(0,10),expectedReturnDate||null,"active",purpose||null,notes||null,token,unitPrice,hireDays,total,total!==null?"USD":null,0,now,now),
        env.DB.prepare("UPDATE assets SET status='assigned', updatedAt=? WHERE id=? AND companyId=?").bind(now,assetId,companyId),
        env.DB.prepare("INSERT INTO audit_logs (id,companyId,userId,action,entityType,entityId,after,createdAt) VALUES (?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),companyId,user.id,"assignment.create","Assignment",id,JSON.stringify({assetId,borrowerName,startDate,expectedReturnDate,hireFeeUnitPrice:unitPrice,hireFeeDays:hireDays,hireFeeAmount:total}),now)
      ]);
    } catch (error) {
      const message = String(error?.message || "");
      const missingHireColumn = /no such column:.*(startDate|hireFeeUnitPrice|hireFeeDays)|has no column named (startDate|hireFeeUnitPrice|hireFeeDays)/i.test(message);
      console.error("Assignment creation failed", { message, companyId, assetId });
      return json({ error: missingHireColumn ? "The hire-pricing database migration (0027_assignment_hire_pricing.sql) has not been applied to the connected D1 database." : "The assignment could not be saved. Check the Cloudflare Worker logs for the assignment creation error." }, 500);
    }

    const rows=[["Asset",asset.name],["Asset tag",asset.assetTag],["Assignment reference",id],["Borrower",borrowerName],["Borrower email",borrowerEmail||"Not provided"],["Borrower phone",borrowerPhone||"Not provided"],["Assignment start",fmtDate(startDate||now.slice(0,10))],["Expected return",fmtDate(expectedReturnDate)]];
    if (isHire) rows.push(["Daily hire rate",`USD ${unitPrice.toFixed(2)}`],["Billable days",`${hireDays} ${hireDays===1?"day":"days"}`],["Total hire charge",`USD ${total.toFixed(2)}`],["Payment status","Payment pending"]);
    const jobs=[];
    if (borrowerEmail) jobs.push(sendEmail(env,borrowerEmail,`${isHire?"Hire confirmation":"Asset assignment confirmation"}: ${asset.name}`,emailHtml(isHire?"Hire confirmation":"Asset assignment confirmation",`Hello ${escapeHtml(borrowerName)}, this email confirms the asset handover recorded for you. Please review the details and keep this email for your records.`,rows,isHire?"Please complete payment as agreed and return the asset by the expected return date. Contact the company promptly if you need to discuss a change.":"Please take care of the asset and return it by the expected return date."),`assignment-${id}-borrower`));
    const {results:admins=[]}=await env.DB.prepare("SELECT email FROM users WHERE companyId=? AND isActive=1 AND role IN ('company_admin','super_admin','manager')").bind(companyId).all();
    for (const admin of admins) if (admin.email && admin.email.toLowerCase()!==String(borrowerEmail||"").toLowerCase()) jobs.push(sendEmail(env,admin.email,`New ${isHire?"paid hire":"asset assignment"} recorded: ${asset.name}`,emailHtml("New assignment recorded",`${escapeHtml(user.firstName)} ${escapeHtml(user.lastName)} has created a new assignment. This is the company copy for monitoring and records.`,rows,"Please monitor payment status and the expected return date, and ensure the asset is checked back in."),`assignment-${id}-admin-${admin.email}`));
    const emailResults=await Promise.allSettled(jobs);
    emailResults.forEach(r=>{if(r.status==="rejected")console.warn("Assignment email delivery failed",r.reason?.message||r.reason);});
    if (assignedToUserId) await env.DB.prepare("INSERT INTO notifications (id,companyId,userId,type,channel,title,body,meta,createdAt,updatedAt) VALUES (?,?,?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),companyId,assignedToUserId,"assignment_created","in_app","Asset assigned to you",`${asset.name} (${asset.assetTag}) has been assigned to you.`,JSON.stringify({assetId,assignmentId:id,startDate,expectedReturnDate,hireFeeAmount:total,hireFeeDays:hireDays}),now,now).run();
    return json({assignment:{id,companyId,assetId,assignedToUserId:assignedToUserId||null,externalAssigneeName:assignedToUserId?null:borrowerName,externalAssigneeEmail:assignedToUserId?null:borrowerEmail,externalAssigneePhone:assignedToUserId?null:borrowerPhone,assignedByUserId:user.id,assignedAt:now,startDate:startDate||now.slice(0,10),expectedReturnDate:expectedReturnDate||null,status:"active",purpose,notes,hireFeeUnitPrice:unitPrice,hireFeeDays:hireDays,hireFeeAmount:total,hireFeeCurrency:total!==null?"USD":null,hireFeePaid:false,Asset:asset,assignee},message:"Assignment created successfully",emailDelivery:emailResults.every(r=>r.status==="fulfilled")?"sent_or_not_configured":"some_failed"},201);
  }

  const editMatch=path.match(/^\/api\/assignments\/([^/]+)$/);
  if (editMatch && request.method === "PUT") {
    if (!["company_admin","manager","staff","super_admin"].includes(user.role)) return json({error:"You do not have permission to edit assignments."},403);
    let body; try { body=await request.json(); } catch { return json({error:"Invalid request body."},400); }
    const id=editMatch[1];
    const current=await env.DB.prepare("SELECT * FROM assignments WHERE id=? AND companyId=? LIMIT 1").bind(id,companyId).first();
    if (!current) return json({error:"Assignment not found."},404);
    const assignedToUserId=body.assignedToUserId || null;
    const externalName=String(body.externalAssigneeName || "").trim();
    if (!assignedToUserId && !externalName) return json({error:"Select a staff member or enter the outside borrower's name."},400);
    const startDate=String(body.startDate || current.startDate || "").slice(0,10);
    const expectedReturnDate=String(body.expectedReturnDate || "").slice(0,10) || null;
    const isHire=body.hireFeeUnitPrice !== undefined && body.hireFeeUnitPrice !== null && body.hireFeeUnitPrice !== "";
    let unitPrice=null, hireDays=null, total=null;
    if (isHire) {
      unitPrice=Number(body.hireFeeUnitPrice);
      if (!Number.isFinite(unitPrice) || unitPrice<=0) return json({error:"Daily hire rate must be greater than zero."},400);
      if (!validDate(startDate) || !validDate(expectedReturnDate)) return json({error:"A valid hire start date and expected return date are required."},400);
      if (expectedReturnDate < startDate) return json({error:"Expected return date cannot be earlier than the hire start date."},400);
      hireDays=daysBetween(startDate,expectedReturnDate);
      total=Math.round((unitPrice*hireDays+Number.EPSILON)*100)/100;
    }
    let assignee=null;
    if (assignedToUserId) {
      assignee=await env.DB.prepare("SELECT id,firstName,lastName,email,phone FROM users WHERE id=? AND companyId=? AND isActive=1 LIMIT 1").bind(assignedToUserId,companyId).first();
      if (!assignee) return json({error:"The selected staff member could not be found or is inactive."},404);
    }
    const borrowerName=assignee?`${assignee.firstName} ${assignee.lastName}`.trim():externalName;
    const borrowerEmail=assignee?.email || String(body.externalAssigneeEmail || "").trim() || null;
    const borrowerPhone=assignee?.phone || String(body.externalAssigneePhone || "").trim() || null;
    const priceChanged=Number(current.hireFeeAmount || 0)!==Number(total || 0) || Number(current.hireFeeUnitPrice || 0)!==Number(unitPrice || 0) || String(current.startDate || "").slice(0,10)!==startDate || String(current.expectedReturnDate || "").slice(0,10)!==String(expectedReturnDate || "");
    const paid=priceChanged ? 0 : Number(current.hireFeePaid || 0);
    const now=nowIso();
    const before={assetId:current.assetId,assignedToUserId:current.assignedToUserId,externalAssigneeName:current.externalAssigneeName,externalAssigneeEmail:current.externalAssigneeEmail,externalAssigneePhone:current.externalAssigneePhone,startDate:current.startDate,expectedReturnDate:current.expectedReturnDate,purpose:current.purpose,notes:current.notes,hireFeeUnitPrice:current.hireFeeUnitPrice,hireFeeDays:current.hireFeeDays,hireFeeAmount:current.hireFeeAmount,hireFeePaid:current.hireFeePaid};
    const after={assignedToUserId,externalAssigneeName:assignedToUserId?null:borrowerName,externalAssigneeEmail:assignedToUserId?null:borrowerEmail,externalAssigneePhone:assignedToUserId?null:borrowerPhone,startDate,expectedReturnDate,purpose:body.purpose || null,notes:body.notes || null,hireFeeUnitPrice:unitPrice,hireFeeDays:hireDays,hireFeeAmount:total,hireFeeCurrency:total===null?null:"USD",hireFeePaid:paid};
    try {
      await env.DB.batch([
        env.DB.prepare("UPDATE assignments SET assignedToUserId=?,externalAssigneeName=?,externalAssigneeEmail=?,externalAssigneePhone=?,startDate=?,expectedReturnDate=?,purpose=?,notes=?,hireFeeUnitPrice=?,hireFeeDays=?,hireFeeAmount=?,hireFeeCurrency=?,hireFeePaid=?,hireFeePaidAt=CASE WHEN ?=0 THEN NULL ELSE hireFeePaidAt END,updatedAt=? WHERE id=? AND companyId=?").bind(assignedToUserId,assignedToUserId?null:borrowerName,assignedToUserId?null:borrowerEmail,assignedToUserId?null:borrowerPhone,startDate,expectedReturnDate,body.purpose||null,body.notes||null,unitPrice,hireDays,total,total===null?null:"USD",paid,paid,now,id,companyId),
        env.DB.prepare("INSERT INTO audit_logs (id,companyId,userId,action,entityType,entityId,before,after,createdAt) VALUES (?,?,?,?,?,?,?,?,?)").bind(crypto.randomUUID(),companyId,user.id,"assignment.update","Assignment",id,JSON.stringify(before),JSON.stringify(after),now)
      ]);
    } catch (error) {
      console.error("Assignment update failed",{message:error?.message,id,companyId});
      return json({error:"The assignment could not be updated. Check that migration 0027 is applied and review the Worker logs."},500);
    }
    return json({message:"Assignment updated successfully",paymentReset:priceChanged && Number(current.hireFeePaid || 0)===1});
  }

  const returnMatch=path.match(/^\/api\/assignments\/([^/]+)\/return$/);
  if (returnMatch && request.method === "POST") {
    const assignment=await env.DB.prepare("SELECT id,assetId,status FROM assignments WHERE id=? AND companyId=? LIMIT 1").bind(returnMatch[1],companyId).first();
    if (!assignment) return json({error:"Assignment not found."},404);
    if (assignment.status === "returned") return json({error:"This assignment has already been marked returned."},409);
    const now=nowIso();
    await env.DB.batch([env.DB.prepare("UPDATE assignments SET status='returned',returnedAt=?,updatedAt=? WHERE id=? AND companyId=?").bind(now,now,assignment.id,companyId),env.DB.prepare("UPDATE assets SET status='available',updatedAt=? WHERE id=? AND companyId=?").bind(now,assignment.assetId,companyId)]);
    return json({message:"Asset marked as returned"});
  }
  const paymentMatch=path.match(/^\/api\/assignments\/([^/]+)\/hire-payment$/);
  if (paymentMatch && request.method === "PATCH") {
    if (!["company_admin","manager","super_admin"].includes(user.role)) return json({error:"You do not have permission to update hire payments."},403);
    let body; try { body=await request.json(); } catch { return json({error:"Invalid request body."},400); }
    const paid=!!body.paid, now=nowIso();
    const a=await env.DB.prepare("SELECT a.*,x.name AS assetName,x.assetTag,u.email AS staffEmail FROM assignments a LEFT JOIN assets x ON x.id=a.assetId LEFT JOIN users u ON u.id=a.assignedToUserId WHERE a.id=? AND a.companyId=? LIMIT 1").bind(paymentMatch[1],companyId).first();
    if (!a) return json({error:"Assignment not found."},404);
    if (!a.hireFeeAmount) return json({error:"This assignment has no hire fee recorded."},400);
    await env.DB.prepare("UPDATE assignments SET hireFeePaid=?,hireFeePaidAt=?,updatedAt=? WHERE id=? AND companyId=?").bind(paid?1:0,paid?now:null,now,a.id,companyId).run();
    const email=a.externalAssigneeEmail||a.staffEmail;
    let emailStatus="not_sent";
    if (paid && email) {
      const rows=[["Asset",a.assetName],["Asset tag",a.assetTag],["Daily hire rate",`USD ${Number(a.hireFeeUnitPrice||0).toFixed(2)}`],["Billable days",String(a.hireFeeDays||1)],["Hire period",`${fmtDate(a.startDate)} to ${fmtDate(a.expectedReturnDate)}`],["Total paid",`USD ${Number(a.hireFeeAmount).toFixed(2)}`],["Payment status","Paid"]];
      try { await sendEmail(env,email,`Payment confirmed: ${a.assetName}`,emailHtml("Hire payment confirmed","Thank you. We have recorded your hire payment. Please keep this confirmation for your records.",rows,"Please return the asset by the agreed date."),`assignment-${a.id}-payment-${now.slice(0,10)}`); emailStatus="sent"; } catch(e) { emailStatus="failed"; console.warn("Payment email failed",e?.message); }
    }
    return json({message:paid?"Marked as paid":"Marked as unpaid",emailStatus});
  }
  return json({error:"Not found"},404);
}
