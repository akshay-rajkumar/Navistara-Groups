import { NextRequest, NextResponse } from "next/server";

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

export async function POST(request: NextRequest) {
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

  const fullName = (body.fullName || "").trim();
  const email = (body.email || "").trim();
  const phone = (body.phone || "").trim();
  const companyName = (body.companyName || "").trim();
  const division = (body.division || "").trim();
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

  if (!division) {
    return NextResponse.json(
      {
        ok: false,
        code: "VALIDATION_ERROR",
        message: "Please select an interested business division.",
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

  // Real backend transport integration: Webhook or Resend API
  const webhookUrl = process.env.CONTACT_WEBHOOK_URL;
  const resendKey = process.env.RESEND_API_KEY;
  const recipientEmail = process.env.CONTACT_TO_EMAIL;

  if (webhookUrl) {
    try {
      const upstream = await fetch(webhookUrl, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          source: "navistara-groups-website",
          submittedAt: new Date().toISOString(),
          fullName,
          email,
          phone,
          companyName,
          division,
          message,
        }),
      });
      if (!upstream.ok) {
        return NextResponse.json(
          {
            ok: false,
            code: "UPSTREAM_FAILED",
            message:
              "Unable to reach the configured inquiry webhook right now. Please try again later.",
          },
          { status: 502 }
        );
      }
      return NextResponse.json({
        ok: true,
        delivered: true,
        message: "Your inquiry has been delivered to Navistara Groups.",
      });
    } catch {
      return NextResponse.json(
        {
          ok: false,
          code: "UPSTREAM_ERROR",
          message: "Failed to connect to the inquiry delivery service.",
        },
        { status: 502 }
      );
    }
  }

  if (resendKey && recipientEmail) {
    try {
      const fromAddress =
        process.env.RESEND_FROM_EMAIL ||
        "Navistara Website <onboarding@resend.dev>";
      const upstream = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${resendKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromAddress,
          to: [recipientEmail],
          reply_to: email,
          subject: `[Navistara Inquiry] ${division} — ${fullName}`,
          text: [
            `Full Name: ${fullName}`,
            `Email: ${email}`,
            `Phone: ${phone || "Not provided"}`,
            `Company: ${companyName || "Not provided"}`,
            `Division: ${division}`,
            "",
            "Message:",
            message,
          ].join("\n"),
        }),
      });
      if (!upstream.ok) {
        return NextResponse.json(
          {
            ok: false,
            code: "EMAIL_PROVIDER_FAILED",
            message:
              "The mail provider rejected the request. Please verify server mail credentials.",
          },
          { status: 502 }
        );
      }
      return NextResponse.json({
        ok: true,
        delivered: true,
        message: "Your inquiry has been sent to Navistara Groups.",
      });
    } catch {
      return NextResponse.json(
        {
          ok: false,
          code: "EMAIL_PROVIDER_ERROR",
          message: "Unable to send email through the configured provider.",
        },
        { status: 502 }
      );
    }
  }

  // Strictly refuse to simulate a fake success when no backend transport is configured
  return NextResponse.json(
    {
      ok: false,
      code: "BACKEND_NOT_CONFIGURED",
      message:
        "No live mail or webhook backend is connected to this environment yet. Configure CONTACT_WEBHOOK_URL or RESEND_API_KEY + CONTACT_TO_EMAIL to enable direct submissions.",
    },
    { status: 503 }
  );
}
