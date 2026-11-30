export async function sendTransactionalEmail(env, message, { idempotencyKey } = {}) {
  if (!env.RESEND_API_KEY || !env.EMAIL_FROM) throw new Error("Resend email configuration is missing");
  let subject, html;
  if (message.type === "welcome") {
    subject = "Welcome to TraceHub Inventory";
    html = `<p>Hi ${escapeHtml(message.firstName)},</p><p>Your TraceHub Inventory workspace for <strong>${escapeHtml(message.companyName)}</strong> is ready. You have <strong>${Number(message.assetLimit)} free assets for ${Number(message.trialDays)} days</strong> to get started.</p>`;
  } else if (message.type === "password-reset") {
    subject = "Reset your TraceHub Inventory password";
    html = `<p>Hi ${escapeHtml(message.firstName)},</p><p>Use the link below to reset your password. It expires in ${Number(message.expiresMin)} minutes.</p><p><a href="${escapeHtml(message.resetUrl)}">Reset password</a></p>`;
  } else throw new Error("Unsupported transactional email type");
  const response = await fetch("https://api.resend.com/emails", {
    method:"POST",
    headers:{"authorization":`Bearer ${env.RESEND_API_KEY}`,"content-type":"application/json", ...(idempotencyKey ? {"idempotency-key":idempotencyKey} : {})},
    body:JSON.stringify({from:env.EMAIL_FROM,to:[message.to],subject,html})
  });
  if (!response.ok) throw new Error(`Resend API returned ${response.status}`);
  return response.json();
}
function escapeHtml(value) { return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
