import { verifyJwt } from "./auth/jwt.js";
import { accessSessionIsActive } from "./auth/session-tokens.js";

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" } });
const now = () => new Date().toISOString();
const locales = new Set(["en", "fr", "es"]);
const localeOf = (value) => { const v = String(value || "en").toLowerCase().split("-")[0]; return locales.has(v) ? v : "en"; };
const siteDefaults = {
 heroEyebrow:"Asset & inventory management", heroHeadline:"Know where every asset is, always.",
 heroSubheadline:"Register equipment in seconds, let AI propose disposal timelines, assign gear to your team, and track it all with a simple scan — no hardware required.",
 heroCtaText:"Start free — 10 assets, 30 days", heroCtaLink:"/register", heroSecondaryCtaText:"See how it works", heroImageUrl:null,
 loginTagline:"Know where every asset is, always.", loginHighlight1:"Your first 10 assets are free", loginHighlight2:"No hardware, no setup fees",
 footerDescription:"Precision asset tracking, built for real operations.", footerCopyright:"TraceHub Inventory. All rights reserved.", footerNewsletterEnabled:1
};
const siteFields = Object.keys(siteDefaults);

async function requireAdmin(request, env) {
 if (!env.DB || !env.JWT_SECRET) return { response: json({ error:"Service authentication is not configured" },503) };
 const auth=request.headers.get("Authorization")||""; const token=auth.startsWith("Bearer ")?auth.slice(7):"";
 try {
  const c=await verifyJwt(token,env.JWT_SECRET);
  if(c.typ!=="access"||c.role!=="super_admin"||!c.sub||!c.sid) throw new Error("Forbidden");
  if(!await accessSessionIsActive(env.DB,c.sid,c.sub)) throw new Error("Inactive session");
  const u=await env.DB.prepare("SELECT id FROM users WHERE id=? AND role='super_admin' AND isActive=1 LIMIT 1").bind(c.sub).first();
  if(!u) throw new Error("Inactive admin");
  return {claims:c};
 } catch { return {response:json({error:"Super Admin authentication required"},401)}; }
}
async function ensureSettings(db) {
 await db.prepare("INSERT OR IGNORE INTO platform_settings (id, appName, smtpSenderName, flwMode, createdAt, updatedAt) VALUES ('default','TraceHub Inventory','TraceHub Inventory','sandbox',?,?)").bind(now(),now()).run();
 return db.prepare("SELECT * FROM platform_settings WHERE id='default' LIMIT 1").first();
}
function masked(value) { return value ? "••••••••" : ""; }
async function encryptSecret(value, secret) {
 if(!secret) throw new Error("ENCRYPTION_KEY is not configured; secret cannot be saved securely");
 const raw=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(secret));
 const key=await crypto.subtle.importKey("raw",raw,{name:"AES-GCM"},false,["encrypt"]);
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const encrypted=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},key,new TextEncoder().encode(String(value))));
 // Node AES-256-GCM stores IV || authTag || ciphertext; WebCrypto returns ciphertext || authTag.
 const joined=new Uint8Array(12+16+encrypted.length-16); joined.set(iv,0); joined.set(encrypted.slice(-16),12); joined.set(encrypted.slice(0,-16),28);
 let binary=""; joined.forEach(b=>binary+=String.fromCharCode(b)); return btoa(binary);
}

export async function handleSiteContent(request,env,url) {
 if(!env.DB) return json({error:"D1 database binding is not configured"},503);
 const locale=localeOf(url.searchParams.get("locale"));
 if(request.method==="GET") {
  let row=await env.DB.prepare("SELECT * FROM site_content WHERE id=? LIMIT 1").bind(locale).first();
  if(!row && locale==="en") {
   const legacy=await env.DB.prepare("SELECT * FROM site_content WHERE id='default' LIMIT 1").first();
   if(legacy) {
    const fields=siteFields; const cols=["id",...fields,"createdAt","updatedAt"];
    const vals=["en",...fields.map(k=>legacy[k] ?? siteDefaults[k]),legacy.createdAt||now(),legacy.updatedAt||now()];
    await env.DB.prepare(`INSERT OR IGNORE INTO site_content (${cols.join(",")}) VALUES (${cols.map(()=>"?").join(",")})`).bind(...vals).run();
    row=await env.DB.prepare("SELECT * FROM site_content WHERE id='en' LIMIT 1").first();
   }
  }
  if(!row) {
   const fields=siteFields; const cols=["id",...fields,"createdAt","updatedAt"];
   const vals=[locale,...fields.map(k=>siteDefaults[k]),now(),now()];
   await env.DB.prepare(`INSERT OR IGNORE INTO site_content (${cols.join(",")}) VALUES (${cols.map(()=>"?").join(",")})`).bind(...vals).run();
   row=await env.DB.prepare("SELECT * FROM site_content WHERE id=? LIMIT 1").bind(locale).first();
  }
  return json({content:row,locale});
 }
 if(request.method==="PATCH") {
  const auth=await requireAdmin(request,env); if(auth.response)return auth.response;
  let body; try{body=await request.json()}catch{return json({error:"Invalid JSON body"},400)}
  const target=localeOf(body.locale); let row=await env.DB.prepare("SELECT id FROM site_content WHERE id=? LIMIT 1").bind(target).first();
  if(!row && target==="en") {
   const legacy=await env.DB.prepare("SELECT * FROM site_content WHERE id='default' LIMIT 1").first();
   if(legacy) {
    const cols=["id",...siteFields,"createdAt","updatedAt"];
    const vals=["en",...siteFields.map(k=>legacy[k] ?? siteDefaults[k]),legacy.createdAt||now(),legacy.updatedAt||now()];
    await env.DB.prepare(`INSERT OR IGNORE INTO site_content (${cols.join(",")}) VALUES (${cols.map(()=>"?").join(",")})`).bind(...vals).run();
   }
  }
  row=await env.DB.prepare("SELECT id FROM site_content WHERE id=? LIMIT 1").bind(target).first();
  if(!row) {
   const cols=["id",...siteFields,"createdAt","updatedAt"];
   const vals=[target,...siteFields.map(k=>siteDefaults[k]),now(),now()];
   await env.DB.prepare(`INSERT OR IGNORE INTO site_content (${cols.join(",")}) VALUES (${cols.map(()=>"?").join(",")})`).bind(...vals).run();
  }
  const allowed=siteFields.filter(k=>Object.prototype.hasOwnProperty.call(body,k));
  if(allowed.length) await env.DB.prepare(`UPDATE site_content SET ${allowed.map(k=>`${k}=?`).join(",")}, updatedAt=? WHERE id=?`).bind(...allowed.map(k=>body[k]),now(),target).run();
  const content=await env.DB.prepare("SELECT * FROM site_content WHERE id=? LIMIT 1").bind(target).first();
  return json({content,locale:target});
 }
 return json({error:"Method not allowed"},405);
}

export async function handlePlatformSettings(request,env,url) {
 if(!env.DB) return json({error:"D1 database binding is not configured"},503);
 const path=url.pathname.replace(/^\/api\/platform-settings\/?/,"");
 const isBrand=path==="branding";
 if(!(isBrand && request.method==="GET")) { const auth=await requireAdmin(request,env); if(auth.response)return auth.response; }
 const s=await ensureSettings(env.DB);
 if(request.method==="GET") {
  if(isBrand) return json({appName:s.appName||"TraceHub Inventory",logoLightUrl:s.logoLightUrl||"/branding/tracehub-logo-horizontal.png",logoDarkUrl:s.logoDarkUrl||"/branding/tracehub-logo-horizontal-white.png",faviconUrl:s.faviconUrl||"/branding/tracehub-icon.png"});
  if(path==="smtp") return json({smtpHost:s.smtpHost||"",smtpPort:s.smtpPort||587,smtpSecure:!!s.smtpSecure,smtpUser:s.smtpUser||"",smtpSenderName:s.smtpSenderName||"TraceHub Inventory",smtpPasswordMasked:masked(s.smtpPasswordEncrypted),hasPassword:!!s.smtpPasswordEncrypted});
  if(path==="payments") return json({flwMode:s.flwMode||"sandbox",flwPublicKey:s.flwPublicKey||"",flwSecretKeyMasked:masked(s.flwSecretKeyEncrypted),hasSecretKey:!!s.flwSecretKeyEncrypted,hasEncryptionKey:!!s.flwEncryptionKeyEncrypted});
  return json({error:"Not found"},404);
 }
 if(request.method==="PATCH") {
  let body;try{body=await request.json()}catch{return json({error:"Invalid JSON body"},400)}
  const fields=[];const values=[];const add=(key,val)=>{fields.push(`${key}=?`);values.push(val)};
  if(isBrand) {
   for(const k of ["appName","logoLightUrl","logoDarkUrl","faviconUrl"]) if(body[k]!==undefined)add(k,body[k]);
  } else if(path==="smtp") {
   for(const k of ["smtpHost","smtpPort","smtpSecure","smtpUser","smtpSenderName"]) if(body[k]!==undefined)add(k,body[k]);
   if(body.smtpPassword) { try{add("smtpPasswordEncrypted",await encryptSecret(body.smtpPassword,env.ENCRYPTION_KEY));}catch(e){return json({error:e.message},503)} }
  } else if(path==="payments") {
   if(body.flwMode!==undefined) {if(!["sandbox","live"].includes(body.flwMode))return json({error:"Invalid payment mode"},400);add("flwMode",body.flwMode)}
   if(body.flwPublicKey!==undefined)add("flwPublicKey",body.flwPublicKey);
   if(body.flwSecretKey) {try{add("flwSecretKeyEncrypted",await encryptSecret(body.flwSecretKey,env.ENCRYPTION_KEY));}catch(e){return json({error:e.message},503)} }
   if(body.flwEncryptionKey) {try{add("flwEncryptionKeyEncrypted",await encryptSecret(body.flwEncryptionKey,env.ENCRYPTION_KEY));}catch(e){return json({error:e.message},503)} }
  } else return json({error:"Not found"},404);
  if(fields.length) await env.DB.prepare(`UPDATE platform_settings SET ${fields.join(",")}, updatedAt=? WHERE id='default'`).bind(...values,now()).run();
  return request.method==="PATCH" ? (isBrand ? handlePlatformSettings(new Request(request.url,{method:"GET"}),env,url) : json({message:"Settings saved"})) : json({error:"Method not allowed"},405);
 }
 if(request.method==="POST" && (path==="smtp/test"||path==="payments/test")) return json({error:path==="smtp/test"?"SMTP test sending is not yet available in the Cloudflare Worker runtime.":"Payment test checkout is not yet available in the Cloudflare Worker runtime."},501);
 return json({error:"Method not allowed"},405);
}

export async function handlePublicPlans(env) {
 if(!env.DB) return json({error:"D1 database binding is not configured"},503);
 const {results=[]}=await env.DB.prepare("SELECT id,name,code,description,assetLimit,userLimit,priceMonthly,priceAnnual,currency,features,isActive,sortOrder FROM subscription_plans WHERE isActive=1 ORDER BY sortOrder ASC").all();
 const plans=results.map(p=>({...p,currency:"USD",features:typeof p.features==="string"?(()=>{try{return JSON.parse(p.features)}catch{return []}})():(p.features||[])}));
 return json({plans,region:"global"});
}
