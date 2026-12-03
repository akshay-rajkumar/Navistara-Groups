import nodemailer from "nodemailer";

export interface SendInquiryEmailInput {
  fullName: string;
  senderEmail: string;
  phone?: string;
  companyName?: string;
  division: string;
  message: string;
  recipientEmail: string;
  inquiryId: string;
}

export type MailTransportKind = "resend" | "smtp" | "webhook" | "none";

export interface MailConfigSummary {
  recipientEmail: string;
  activeTransport: MailTransportKind;
  configured: boolean;
  smtpHost: string;
  smtpPort: number;
  smtpUser: string;
  smtpConfigured: boolean;
  resendConfigured: boolean;
  resendFromEmail: string;
  webhookConfigured: boolean;
}

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function buildInquiryEmailContent(input: SendInquiryEmailInput): {
  subject: string;
  text: string;
  html: string;
} {
  const subject = `[Navistara Inquiry] ${input.division} — ${input.fullName}`;
  const text = [
    `New Website Inquiry (${input.inquiryId})`,
    `----------------------------------------`,
    `Full Name: ${input.fullName}`,
    `Email: ${input.senderEmail}`,
    `Phone: ${input.phone || "Not provided"}`,
    `Company: ${input.companyName || "Not provided"}`,
    `Division: ${input.division}`,
    "",
    "Message:",
    input.message,
  ].join("\n");

  const html = `
    <div style="font-family:Arial,sans-serif;max-width:620px;margin:0 auto;padding:24px;background:#080b14;color:#f5f7ff;border:1px solid #26314a;border-radius:14px;">
      <h2 style="margin:0 0 8px;color:#d4af37;font-size:18px;">New Inquiry — Navistara Groups</h2>
      <p style="margin:0 0 18px;color:#b8c2d9;font-size:12px;">Inquiry ID: ${escapeHtml(input.inquiryId)}</p>
      <table style="width:100%;border-collapse:collapse;font-size:14px;color:#e6ecff;">
        <tr><td style="padding:6px 0;color:#93a3c7;width:140px;">Full Name</td><td style="padding:6px 0;"><strong>${escapeHtml(input.fullName)}</strong></td></tr>
        <tr><td style="padding:6px 0;color:#93a3c7;">Email</td><td style="padding:6px 0;"><a href="mailto:${escapeHtml(input.senderEmail)}" style="color:#6ca2ff;">${escapeHtml(input.senderEmail)}</a></td></tr>
        <tr><td style="padding:6px 0;color:#93a3c7;">Phone</td><td style="padding:6px 0;">${escapeHtml(input.phone || "Not provided")}</td></tr>
        <tr><td style="padding:6px 0;color:#93a3c7;">Company</td><td style="padding:6px 0;">${escapeHtml(input.companyName || "Not provided")}</td></tr>
        <tr><td style="padding:6px 0;color:#93a3c7;">Division</td><td style="padding:6px 0;color:#d4af37;">${escapeHtml(input.division)}</td></tr>
      </table>
      <div style="margin-top:18px;padding:16px;background:#0f1629;border-radius:10px;border:1px solid #24314f;">
        <p style="margin:0 0 8px;font-size:11px;text-transform:uppercase;letter-spacing:1.2px;color:#93a3c7;">Message</p>
        <p style="margin:0;white-space:pre-wrap;line-height:1.55;font-size:14px;color:#f5f7ff;">${escapeHtml(input.message)}</p>
      </div>
    </div>
  `;

  return { subject, text, html };
}

export function getMailConfigSummary(): MailConfigSummary {
  const recipientEmail =
    process.env.CONTACT_TO_EMAIL?.trim() ||
    process.env.ADMIN_EMAIL?.trim() ||
    "navistaragroups@gmail.com";

  const resendKey = process.env.RESEND_API_KEY?.trim() || "";
  const resendFromEmail =
    process.env.RESEND_FROM_EMAIL?.trim() ||
    "Navistara Website <onboarding@resend.dev>";

  const smtpHost = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const smtpPort = Number(process.env.SMTP_PORT?.trim() || "465") || 465;
  const smtpUser =
    process.env.SMTP_USER?.trim() ||
    process.env.ADMIN_EMAIL?.trim() ||
    recipientEmail;
  const smtpPass =
    process.env.SMTP_PASS?.trim() ||
    process.env.GMAIL_APP_PASSWORD?.trim() ||
    "";

  const webhookUrl = process.env.CONTACT_WEBHOOK_URL?.trim() || "";

  const resendConfigured = Boolean(resendKey && recipientEmail);
  const smtpConfigured = Boolean(smtpUser && smtpPass);
  const webhookConfigured = Boolean(webhookUrl);

  const activeTransport: MailTransportKind = resendConfigured
    ? "resend"
    : smtpConfigured
    ? "smtp"
    : webhookConfigured
    ? "webhook"
    : "none";

  return {
    recipientEmail,
    activeTransport,
    configured: activeTransport !== "none",
    smtpHost,
    smtpPort,
    smtpUser,
    smtpConfigured,
    resendConfigured,
    resendFromEmail,
    webhookConfigured,
  };
}

export async function sendInquiryViaResend(
  input: SendInquiryEmailInput
): Promise<void> {
  const apiKey = process.env.RESEND_API_KEY?.trim();
  const cfg = getMailConfigSummary();
  if (!apiKey) {
    throw new Error("RESEND_API_KEY is not configured.");
  }

  const { subject, text, html } = buildInquiryEmailContent(input);
  const upstream = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: {
      Authorization: `Bearer ${apiKey}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: cfg.resendFromEmail,
      to: [input.recipientEmail],
      reply_to: input.senderEmail,
      subject,
      text,
      html,
    }),
  });

  if (!upstream.ok) {
    const errText = await upstream.text().catch(() => "");
    let detail = `Resend HTTP ${upstream.status}`;
    try {
      const parsed = JSON.parse(errText) as { message?: string };
      if (parsed.message) detail = parsed.message;
    } catch {
      if (errText) detail = errText;
    }
    throw new Error(detail);
  }
}

export async function sendInquiryViaGmailSmtp(
  input: SendInquiryEmailInput
): Promise<void> {
  const cfg = getMailConfigSummary();
  const smtpPass =
    process.env.SMTP_PASS?.trim() ||
    process.env.GMAIL_APP_PASSWORD?.trim() ||
    "";

  if (!cfg.smtpUser || !smtpPass) {
    throw new Error(
      "Gmail SMTP credentials (SMTP_USER / SMTP_PASS) are not configured."
    );
  }

  const transporter = nodemailer.createTransport({
    host: cfg.smtpHost,
    port: cfg.smtpPort,
    secure: cfg.smtpPort === 465,
    auth: {
      user: cfg.smtpUser,
      pass: smtpPass,
    },
  });

  const { subject, text, html } = buildInquiryEmailContent(input);
  await transporter.sendMail({
    from: `"Navistara Website" <${cfg.smtpUser}>`,
    to: input.recipientEmail,
    replyTo: `"${input.fullName.replace(/"/g, "")}" <${input.senderEmail}>`,
    subject,
    text,
    html,
  });
}

export async function sendInquiryViaWebhook(
  input: SendInquiryEmailInput
): Promise<void> {
  const webhookUrl = process.env.CONTACT_WEBHOOK_URL?.trim();
  if (!webhookUrl) {
    throw new Error("CONTACT_WEBHOOK_URL is not configured.");
  }

  const upstream = await fetch(webhookUrl, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      source: "navistara-groups-website",
      inquiryId: input.inquiryId,
      submittedAt: new Date().toISOString(),
      fullName: input.fullName,
      email: input.senderEmail,
      phone: input.phone || "",
      companyName: input.companyName || "",
      division: input.division,
      message: input.message,
      recipientEmail: input.recipientEmail,
    }),
  });

  if (!upstream.ok) {
    throw new Error(`Webhook returned HTTP ${upstream.status}`);
  }
}
