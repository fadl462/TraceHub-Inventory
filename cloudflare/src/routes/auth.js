import { AuthService, publicUser } from "../auth/auth-service.js";
import { verifyJwt } from "../auth/jwt.js";
import { revokeSession, accessSessionIsActive } from "../auth/session-tokens.js";
import { authRateLimit, rateLimitResponse } from "../auth/rate-limit.js";
import bcrypt from "bcryptjs";
import { authenticator } from "otplib";
import { sendTransactionalEmail } from "../email/resend.js";

const json = (body, status = 200) => new Response(JSON.stringify(body), {
  status, headers: { "content-type":"application/json; charset=utf-8", "cache-control":"no-store" },
});
const readBody = async request => {
  try { return await request.json(); } catch { return null; }
};
const bearer = request => {
  const value=request.headers.get("authorization") || "";
  return value.startsWith("Bearer ") ? value.slice(7) : null;
};
const checkRate = async (request, env, action, identifier) => {
  const result = await authRateLimit(request, env, action, identifier);
  return result.allowed ? null : rateLimitResponse(result.retryAfter);
};

export async function handleAuth(request, env) {
  const url=new URL(request.url);
  const path=url.pathname.replace(/^\/api\/auth\/?/, "");
  const auth=new AuthService({
    db:env.DB,
    env,
    verifyPassword:(plain,hash)=>bcrypt.compare(plain,hash),
    verifyTotp:(token,secret)=>authenticator.verify({token,secret}),
  });


  if (request.method==="POST" && path==="register") {
    const body=await readBody(request);
    if (!body) return json({error:"Invalid JSON body"},400);
    const limited = await checkRate(request, env, "register", body.email || "");
    if (limited) return limited;
    const { companyName, accountType, firstName, lastName, email, phone, password } = body;
    if (!firstName || !lastName || !email || !password || String(password).length < 8) {
      return json({error:"First name, last name, valid email and password of at least 8 characters are required"},400);
    }
    const normalizedEmail=String(email).trim().toLowerCase();
    const existing=await env.DB.prepare("SELECT id FROM users WHERE lower(email) = lower(?) LIMIT 1").bind(normalizedEmail).first();
    if (existing) return json({error:"An account with this email already exists."},409);

    const name=String(companyName || `${firstName} ${lastName}`).trim();
    const slugBase=name.toLowerCase().trim().replace(/[^a-z0-9]+/g,"-").replace(/(^-|-$)/g,"") || "company";
    let slug=slugBase, suffix=1;
    while (await env.DB.prepare("SELECT id FROM companies WHERE slug = ? LIMIT 1").bind(slug).first()) {
      slug=`${slugBase}-${suffix++}`;
      if (suffix > 1000) return json({error:"Unable to allocate workspace URL"},409);
    }

    const now=new Date();
    const trialDays=Math.min(Math.max(Number(env.TRIAL_DURATION_DAYS)||30,1),365);
    const trialEnd=new Date(now.getTime()+trialDays*86400000).toISOString();
    const companyId=crypto.randomUUID(), userId=crypto.randomUUID();
    const planId=crypto.randomUUID(), subscriptionId=crypto.randomUUID();
    const passwordHash=await bcrypt.hash(String(password),12);
    const assetLimit=Math.max(Number(env.TRIAL_ASSET_LIMIT)||10,1);
    const companyType=accountType==="individual" ? "individual" : "company";

    const existingTrial=await env.DB.prepare("SELECT id FROM subscription_plans WHERE code = 'trial' LIMIT 1").first();
    const statements=[
      {sql:`INSERT INTO companies
        (id,name,slug,type,status,trialEndsAt,pricingRegion,settings,createdAt,updatedAt)
        VALUES (?,?,?,?,?,?,?,?,?,?)`,
       values:[companyId,name,slug,companyType,"trial",trialEnd,"ghana","{}",now.toISOString(),now.toISOString()]},
      {sql:`INSERT INTO users
        (id,companyId,firstName,lastName,email,phone,passwordHash,role,permissions,isActive,isEmailVerified,mustChangePassword,twoFactorEnabled,createdAt,updatedAt)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
       values:[userId,companyId,String(firstName).trim(),String(lastName).trim(),normalizedEmail,phone||null,passwordHash,"company_admin","{}",1,0,0,0,now.toISOString(),now.toISOString()]},
      ...(!existingTrial ? [{sql:`INSERT INTO subscription_plans
        (id,name,code,description,assetLimit,userLimit,priceMonthly,priceAnnual,currency,regionalPricing,features,isActive,sortOrder,createdAt,updatedAt)
        VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
       values:[planId,"Trial","trial","Free trial plan",assetLimit,2,0,0,"USD","{}",'["reporting"]',1,0,now.toISOString(),now.toISOString()]}] : []),
      {sql:"UPDATE subscription_plans SET userLimit = ?, currency = ?, updatedAt = ? WHERE code = 'trial'", values:[2,"USD",now.toISOString()]},
      {sql:`INSERT INTO subscriptions
        (id,companyId,planId,billingCycle,status,startDate,currentPeriodEnd,cancelAtPeriodEnd,paymentFailureCount,createdAt,updatedAt)
        VALUES (?,?,?,?,?,?,?,?,?,?,?)`,
       values:[subscriptionId,companyId,existingTrial?.id||planId,"trial","trialing",now.toISOString(),trialEnd,0,0,now.toISOString(),now.toISOString()]},
      {sql:`INSERT INTO audit_logs (id,companyId,userId,action,entityId,ipAddress,userAgent,after,createdAt)
        VALUES (?,?,?,?,?,?,?,?,?)`,
       values:[crypto.randomUUID(),companyId,userId,"company.register",companyId,request.headers.get("cf-connecting-ip")||null,request.headers.get("user-agent")||null,JSON.stringify({name}),now.toISOString()]}
    ];
    // D1 batch() accepts prepared statements, not { sql, values } objects.
    // Prepare and bind each statement before submitting the atomic batch.
    await env.DB.batch(
      statements.map(({ sql, values }) => env.DB.prepare(sql).bind(...values))
    );
    const user={id:userId,companyId,firstName,lastName,email:normalizedEmail,phone:phone||null,role:"company_admin",isActive:true,isEmailVerified:false};
    const tokens=await auth.issueTokens({id:userId,companyId,role:"company_admin",email:normalizedEmail});
    const welcomeMessage={type:"welcome",to:normalizedEmail,firstName,companyName:name,trialDays,assetLimit};
    try {
      if (env.RESEND_API_KEY && env.EMAIL_FROM) {
        await sendTransactionalEmail(env,welcomeMessage,{idempotencyKey:`tracehub-welcome-${userId}`});
      } else if (env.EMAIL_QUEUE) {
        await env.EMAIL_QUEUE.send(welcomeMessage);
      }
    } catch (error) {
      console.warn("TraceHub welcome email could not be sent",error?.message||"provider error");
    }
    return json({...tokens,user,company:{id:companyId,name,slug,status:"trial"}},201);
  }

  if (request.method==="POST" && path==="forgot-password") {
    const body=await readBody(request);
    if (!body || !body.email) return json({error:"A valid email is required"},400);
    const limited = await checkRate(request, env, "forgot", body.email);
    if (limited) return limited;
    const generic={message:"If that email exists, a reset link has been sent."};
    const user=await env.DB.prepare("SELECT id,email,firstName FROM users WHERE lower(email)=lower(?) LIMIT 1").bind(String(body.email).trim()).first();
    if (!user) return json(generic);
    const rawToken=Array.from(crypto.getRandomValues(new Uint8Array(32)),b=>b.toString(16).padStart(2,"0")).join("");
    const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(rawToken));
    const tokenHash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
    const resetId=crypto.randomUUID();
    const expiresMin=Math.min(Math.max(Number(env.PASSWORD_RESET_EXPIRES_MIN)||60,5),1440);
    const expiresAt=new Date(Date.now()+expiresMin*60000).toISOString();
    await env.DB.prepare("INSERT INTO password_resets (id,userId,tokenHash,expiresAt,createdAt) VALUES (?,?,?,?,?)")
      .bind(resetId,user.id,tokenHash,expiresAt,new Date().toISOString()).run();
    const base=(env.CLIENT_URL||"").replace(/\/$/,"");
    if (base) {
      const resetUrl=`${base}/reset-password?token=${encodeURIComponent(rawToken)}&uid=${encodeURIComponent(user.id)}`;
      const resetMessage={type:"password-reset",to:user.email,firstName:user.firstName,resetUrl,expiresMin};
      try {
        if (env.RESEND_API_KEY && env.EMAIL_FROM) {
          await sendTransactionalEmail(env,resetMessage,{idempotencyKey:`tracehub-password-reset-${resetId}`});
        } else if (env.EMAIL_QUEUE) {
          await env.EMAIL_QUEUE.send(resetMessage);
        }
      } catch (error) {
        console.warn("TraceHub password reset email could not be sent",error?.message||"provider error");
      }
    }
    return json(generic);
  }

  if (request.method==="POST" && path==="reset-password") {
    const body=await readBody(request);
    if (!body || !body.uid || !body.token || !body.newPassword || String(body.newPassword).length<8) {
      return json({error:"User, reset token and a password of at least 8 characters are required"},400);
    }
    const limited = await checkRate(request, env, "reset", body.uid);
    if (limited) return limited;
    const digest=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(String(body.token)));
    const tokenHash=Array.from(new Uint8Array(digest),b=>b.toString(16).padStart(2,"0")).join("");
    const now=new Date().toISOString();
    const reset=await env.DB.prepare(`SELECT id FROM password_resets
      WHERE userId=? AND tokenHash=? AND usedAt IS NULL AND expiresAt>?
      ORDER BY createdAt DESC LIMIT 1`).bind(body.uid,tokenHash,now).first();
    if (!reset) return json({error:"Invalid or expired reset link."},400);
    const passwordHash=await bcrypt.hash(String(body.newPassword),12);
    const result=await env.DB.batch([
      env.DB.prepare("UPDATE users SET passwordHash=?,updatedAt=? WHERE id=?").bind(passwordHash,now,body.uid),
      env.DB.prepare("UPDATE password_resets SET usedAt=? WHERE id=? AND usedAt IS NULL").bind(now,reset.id)
    ]);
    if (result.some(r=>r.success===false)) return json({error:"Unable to reset password"},500);
    await env.DB.prepare("UPDATE auth_sessions SET revokedAt=? WHERE userId=? AND revokedAt IS NULL").bind(now, body.uid).run();
    return json({message:"Password reset successful. You can now log in."});
  }

  if (request.method==="POST" && path==="login") {
    const body=await readBody(request);
    if (!body) return json({error:"Invalid JSON body"},400);
    const limited = await checkRate(request, env, "login", body.email || "");
    if (limited) return limited;
    const result=await auth.login(body);
    return json(result.body,result.status);
  }
  if (request.method==="POST" && path==="login/verify-2fa") {
    const body=await readBody(request);
    if (!body) return json({error:"Invalid JSON body"},400);
    const limited = await checkRate(request, env, "2fa", "login-challenge");
    if (limited) return limited;
    const result=await auth.verifyTwoFactor(body);
    return json(result.body,result.status);
  }
  if (request.method==="POST" && path==="refresh") {
    const body=await readBody(request);
    if (!body) return json({error:"Invalid JSON body"},400);
    const limited = await checkRate(request, env, "refresh", "");
    if (limited) return limited;
    const result=await auth.refresh(body.refreshToken);
    return json(result.body,result.status);
  }
  if (request.method==="POST" && path==="logout") {
    const token=bearer(request);
    if (token) {
      try {
        const payload=await verifyJwt(token,env.JWT_SECRET);
        if (payload.sid) await revokeSession(env.DB,payload.sid);
      } catch { /* Idempotent logout: invalid/expired access tokens need no action. */ }
    }
    return json({message:"Logged out successfully"});
  }
  if (request.method==="GET" && path==="me") {
    const token=bearer(request);
    if (!token) return json({error:"Authentication required"},401);
    try {
      const payload=await verifyJwt(token,env.JWT_SECRET);
      const user=await env.DB.prepare("SELECT * FROM users WHERE id = ? LIMIT 1").bind(payload.sub).first();
      if (!user || !Number(user.isActive) || !payload.sid || !await accessSessionIsActive(env.DB,payload.sid,payload.sub)) return json({error:"Invalid session"},401);
      const company=user.companyId
        ? await env.DB.prepare("SELECT * FROM companies WHERE id = ? LIMIT 1").bind(user.companyId).first()
        : null;
      return json({user:publicUser(user),company});
    } catch {
      return json({error:"Invalid or expired access token"},401);
    }
  }
  return json({error:"Not found"},404);
}
