import crypto from "node:crypto";
import { NextRequest, NextResponse } from "next/server";
import { checkPersistentIpRateLimit, getRequestIp } from "@/lib/admin-auth";
import { createInquiry, updateInquiryDelivery } from "@/lib/db";
import {
  getMailConfigSummary,
  sendInquiryViaGmailSmtp,
  sendInquiryViaResend,
  sendInquiryViaWebhook,
} from "@/lib/mail";

interface ContactPayload {
  fullName: string;
  email: string;
  phone?: string;
  companyName?: string;
  division: string;
  message: string;
  website?: string; // honeypot
  formLoadedAt?: number;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const dynamic = "force-dynamic";

export async function POST(request: NextRequest) {
  const ip = getRequestIp(request);
  const limit = await checkPersistentIpRateLimit(
    "contact",
    ip,
    5,
    15 * 60 * 1000
  );
  if (!limit.allowed) {
    return NextResponse.json(
      {
        ok: false,
        code: "RATE_LIMITED",
        message: `Too many inquiries submitted. Please wait ${limit.retryAfterSeconds}s before trying again.`,
      },
      { status: 429 }
    );
  }

  let body: ContactPayload;
  try {
    body = (await request.json()) as ContactPayload;
  } catch {
    return NextResponse.json(
      { ok: false, code: "INVALID_JSON", message: "Invalid request payload." },
      { status: 400 }
    );
  }

  // Honeypot anti-spam check
  if (body.website && body.website.trim().length > 0) {
    return NextResponse.json(
      { ok: false, code: "SPAM_REJECTED", message: "Submission rejected." },
      { status: 400 }
    );
  }

  // Minimum human interaction time check (1.5 seconds)
  if (
    typeof body.formLoadedAt === "number" &&
    Date.now() - body.formLoadedAt < 1500
  ) {
    return NextResponse.json(
      {
        ok: false,
        code: "TOO_FAST",
        message: "Please review your inquiry before submitting.",
      },
      { status: 429 }
    );
  }

  const fullName = (body.fullName || "").replace(/[\r\n]+/g, " ").trim();
  const email = (body.email || "").replace(/[\r\n]+/g, "").trim();
  const phone = (body.phone || "").replace(/[\r\n]+/g, " ").trim();
  const companyName = (body.companyName || "").replace(/[\r\n]+/g, " ").trim();
  const division = (body.division || "").replace(/[\r\n]+/g, " ").trim();
  const message = (body.message || "").trim();

  if (fullName.length < 2 || fullName.length > 120) {
    return NextResponse.json(
      {
        ok: false,
        code: "VALIDATION_ERROR",
        message: "Please provide your full name (2–120 characters).",
      },
      { status: 400 }
    );
  }

  if (!EMAIL_RE.test(email)) {
    return NextResponse.json(
      {
        ok: false,
        code: "VALIDATION_ERROR",
        message: "Please provide a valid email address.",
      },
      { status: 400 }
    );
  }

  if (!division || division.length > 120) {
    return NextResponse.json(
      {
        ok: false,
        code: "VALIDATION_ERROR",
        message: "Please select a valid business division.",
      },
      { status: 400 }
    );
  }

  if (message.length < 15 || message.length > 3000) {
    return NextResponse.json(
      {
        ok: false,
        code: "VALIDATION_ERROR",
        message: "Please enter a message between 15 and 3000 characters.",
      },
      { status: 400 }
    );
  }

  const mailCfg = getMailConfigSummary();
  const recipientEmail = mailCfg.recipientEmail;
  const inquiryId = `inq_${Date.now()}_${crypto.randomBytes(4).toString("hex")}`;

  // Persist every valid inquiry so it is always visible in the Admin Panel
  try {
    await createInquiry({
      id: inquiryId,
      fullName,
      senderEmail: email,
      phone,
      companyName,
      division,
      message,
      recipientEmail,
    });
  } catch (err) {
    console.error("[contact] Failed to persist inquiry:", err);
    return NextResponse.json(
      {
        ok: false,
        code: "STORAGE_ERROR",
        message: "Unable to record your inquiry right now. Please try again.",
      },
      { status: 500 }
    );
  }

  if (mailCfg.activeTransport === "none") {
    await updateInquiryDelivery(
      inquiryId,
      "not_configured",
      "Configure RESEND_API_KEY, SMTP_PASS, or CONTACT_WEBHOOK_URL."
    ).catch(() => {});

    return NextResponse.json(
      {
        ok: false,
        savedToAdmin: true,
        inquiryId,
        code: "BACKEND_NOT_CONFIGURED",
        message:
          "Your inquiry was saved to the Admin Panel, but email forwarding is not connected yet (configure RESEND_API_KEY).",
      },
      { status: 503 }
    );
  }

  const emailPayload = {
    inquiryId,
    fullName,
    senderEmail: email,
    phone,
    companyName,
    division,
    message,
    recipientEmail,
  };

  try {
    if (mailCfg.activeTransport === "resend") {
      await sendInquiryViaResend(emailPayload);
    } else if (mailCfg.activeTransport === "smtp") {
      await sendInquiryViaGmailSmtp(emailPayload);
    } else {
      await sendInquiryViaWebhook(emailPayload);
    }

    await updateInquiryDelivery(inquiryId, "sent", null).catch(() => {});
    return NextResponse.json({
      ok: true,
      delivered: true,
      inquiryId,
      message: `Your inquiry has been sent to ${recipientEmail}.`,
    });
  } catch (err) {
    const errMsg =
      err instanceof Error ? err.message : "Email delivery failed.";
    await updateInquiryDelivery(inquiryId, "failed", errMsg).catch(() => {});
    console.error(`[contact] ${mailCfg.activeTransport} delivery error:`, errMsg);
    return NextResponse.json(
      {
        ok: false,
        savedToAdmin: true,
        inquiryId,
        code: "EMAIL_PROVIDER_FAILED",
        message:
          "Your inquiry was saved in the Admin Panel, but email forwarding failed. Please check the delivery note in /admin.",
      },
      { status: 502 }
    );
  }
}
