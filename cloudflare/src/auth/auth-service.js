import { signJwt, verifyJwt } from "./jwt.js";
import { createSession, verifyRefreshSession } from "./session-tokens.js";

export function publicUser(user) {
  if (!user) return null;
  const { passwordHash, twoFactorSecret, ...safe } = user;
  try { safe.permissions = typeof safe.permissions === "string" ? JSON.parse(safe.permissions || "{}") : (safe.permissions || {}); } catch { safe.permissions = {}; }
  safe.isActive = !!Number(safe.isActive);
  safe.isEmailVerified = !!Number(safe.isEmailVerified);
  safe.twoFactorEnabled = !!Number(safe.twoFactorEnabled);
  return safe;
}

export class AuthService {
  constructor({ db, env, verifyPassword, verifyTotp }) { Object.assign(this,{db,env,verifyPassword,verifyTotp}); }
  async issueTokens(user) { return createSession(this.db,user,this.env); }

  async login(body) {
    const email = String(body.email || "").trim().toLowerCase();
    const user = await this.db.prepare("SELECT * FROM users WHERE lower(email)=lower(?) LIMIT 1").bind(email).first();
    if (!user || !await this.verifyPassword(String(body.password || ""),user.passwordHash)) return {status:401,body:{error:"Invalid email or password"}};
    if (!Number(user.isActive)) return {status:403,body:{error:"This account has been deactivated."}};
    if (user.companyId) {
      const company = await this.db.prepare("SELECT status FROM companies WHERE id=?").bind(user.companyId).first();
      if (company?.status === "suspended") return {status:403,body:{error:"This company account has been suspended."}};
    }
    if (Number(user.twoFactorEnabled)) {
      // A short-lived signed challenge proves that the password was verified.
      const twoFactorToken = await signJwt(
        { sub:user.id, typ:"2fa_challenge", purpose:"login" },
        this.env.JWT_SECRET,
        300
      );
      return {status:200,body:{requiresTwoFactor:true,twoFactorToken}};
    }
    await this.db.prepare("UPDATE users SET lastLoginAt=?,updatedAt=? WHERE id=?").bind(new Date().toISOString(),new Date().toISOString(),user.id).run();
    return {status:200,body:{...(await this.issueTokens(user)),user:publicUser(user)}};
  }

  async verifyTwoFactor(body) {
    let challenge;
    try {
      challenge = await verifyJwt(String(body.twoFactorToken || ""), this.env.JWT_SECRET);
    } catch {
      return {status:401,body:{error:"Invalid or expired two-factor challenge"}};
    }
    if (challenge.typ !== "2fa_challenge" || challenge.purpose !== "login" || !challenge.sub) {
      return {status:401,body:{error:"Invalid two-factor challenge"}};
    }
    const user = await this.db.prepare("SELECT * FROM users WHERE id=? LIMIT 1").bind(challenge.sub).first();
    if (!user || !Number(user.isActive) || !Number(user.twoFactorEnabled) || !user.twoFactorSecret) {
      return {status:401,body:{error:"Invalid two-factor challenge"}};
    }
    if (!this.verifyTotp(String(body.token || ""),user.twoFactorSecret)) return {status:401,body:{error:"Invalid or expired code"}};
    await this.db.prepare("UPDATE users SET lastLoginAt=?,updatedAt=? WHERE id=?").bind(new Date().toISOString(),new Date().toISOString(),user.id).run();
    return {status:200,body:{...(await this.issueTokens(user)),user:publicUser(user)}};
  }

  async refresh(token) {
    try {
      const payload = await verifyRefreshSession(this.db,token,this.env);
      const user = await this.db.prepare("SELECT * FROM users WHERE id=? LIMIT 1").bind(payload.sub).first();
      if (!user || !Number(user.isActive)) return {status:401,body:{error:"Invalid session"}};
      const accessToken = await signJwt({sub:user.id,companyId:user.companyId,role:user.role,email:user.email,sid:payload.sid,typ:"access"},this.env.JWT_SECRET,900);
      return {status:200,body:{accessToken}};
    } catch { return {status:401,body:{error:"Invalid or expired refresh token"}}; }
  }
}
