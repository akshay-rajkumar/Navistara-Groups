"use client";

import React, { useCallback, useMemo, useState } from "react";
import {
  Building2,
  CheckCircle2,
  Clock,
  ExternalLink,
  Mail,
  MailCheck,
  MailWarning,
  Phone,
  RefreshCw,
  Reply,
  Trash2,
} from "lucide-react";
import { useLiveQuery } from "@neon/realtime-react";
import type { SealedLiveQuery } from "@neon/realtime/client";
import type { ContactInquiry, InquiryStatus } from "@/lib/db";
import type { MailConfigSummary } from "@/lib/mail";

interface AdminMailTabProps {
  inquiries: ContactInquiry[];
  sealedQuery: SealedLiveQuery<ContactInquiry> | null;
  mailConfig: MailConfigSummary | null;
  loading: boolean;
  onRefresh: () => void;
  onStatusChange: (id: string, status: InquiryStatus) => Promise<void>;
  onDelete: (id: string, senderName: string) => Promise<void>;
}

async function renewAdminInquiriesQuery(): Promise<
  SealedLiveQuery<ContactInquiry>
> {
  const res = await fetch("/api/admin/inquiries/live", { method: "POST" });
  if (!res.ok) {
    throw new Error(`Could not renew live inquiries (${res.status})`);
  }
  return (await res.json()) as SealedLiveQuery<ContactInquiry>;
}

function SubscribedMailList({
  initialInquiries,
  sealedQuery,
  mailConfig,
  loading,
  onRefresh,
  onStatusChange,
  onDelete,
}: {
  initialInquiries: ContactInquiry[];
  sealedQuery: SealedLiveQuery<ContactInquiry>;
  mailConfig: MailConfigSummary | null;
  loading: boolean;
  onRefresh: () => void;
  onStatusChange: (id: string, status: InquiryStatus) => Promise<void>;
  onDelete: (id: string, senderName: string) => Promise<void>;
}) {
  const [query] = useState(sealedQuery);
  const refreshQuery = useCallback(() => renewAdminInquiriesQuery(), []);
  const { data, status } = useLiveQuery(query, {
    initialData: initialInquiries,
    refreshQuery,
  });

  return (
    <MailListView
      rows={data ?? initialInquiries}
      realtimeStatus={status}
      mailConfig={mailConfig}
      loading={loading}
      onRefresh={onRefresh}
      onStatusChange={onStatusChange}
      onDelete={onDelete}
    />
  );
}

function formatDateTime(iso: string): string {
  try {
    return new Date(iso).toLocaleString("en-IN", {
      dateStyle: "medium",
      timeStyle: "short",
    });
  } catch {
    return iso;
  }
}

/**
 * Builds a Gmail web compose URL pre-filled with recipient, subject, and quoted inquiry details.
 */
function buildGmailComposeUrl(inq: ContactInquiry): string {
  const subject = `Re: [Navistara Inquiry] ${inq.division}`;
  const rawSnippet =
    inq.message.length > 900 ? `${inq.message.slice(0, 900)}...` : inq.message;
  const body = [
    `Hi ${inq.fullName},`,
    "",
    "",
    "--- Original Inquiry ---",
    `Division: ${inq.division}`,
    `From: ${inq.fullName} <${inq.senderEmail}>`,
    ...(inq.phone ? [`Phone: ${inq.phone}`] : []),
    ...(inq.companyName ? [`Company: ${inq.companyName}`] : []),
    `Received: ${formatDateTime(inq.createdAt)}`,
    "",
    rawSnippet,
  ].join("\n");

  const params = new URLSearchParams({
    view: "cm",
    fs: "1",
    to: inq.senderEmail,
    su: subject,
    body,
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
}

function MailListView({
  rows,
  realtimeStatus,
  mailConfig,
  loading,
  onRefresh,
  onStatusChange,
  onDelete,
}: {
  rows: readonly ContactInquiry[];
  realtimeStatus?: string;
  mailConfig: MailConfigSummary | null;
  loading: boolean;
  onRefresh: () => void;
  onStatusChange: (id: string, status: InquiryStatus) => Promise<void>;
  onDelete: (id: string, senderName: string) => Promise<void>;
}) {
  const [filter, setFilter] = useState<"all" | InquiryStatus>("all");

  const counts = useMemo(
    () => ({
      all: rows.length,
      unread: rows.filter((r) => r.status === "unread").length,
      read: rows.filter((r) => r.status === "read").length,
      replied: rows.filter((r) => r.status === "replied").length,
    }),
    [rows]
  );

  const visibleRows = useMemo(
    () =>
      filter === "all" ? rows : rows.filter((row) => row.status === filter),
    [rows, filter]
  );

  return (
      <div className="space-y-5">
        {/* Gmail Delivery Configuration Summary */}
        <div className="glass-panel rounded-2xl p-4 sm:p-5 flex flex-wrap items-center justify-between gap-4 border border-pure/10">
          <div className="flex items-start gap-3">
            <div className="rounded-xl border border-electric/35 bg-electric/10 p-2.5 text-electric">
              <Mail className="h-5 w-5" />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <p className="text-sm font-semibold text-pure">
                  Admin Mail Inbox:{" "}
                  <span className="text-gold">
                    {mailConfig?.recipientEmail || "navistaragroups@gmail.com"}
                  </span>
                </p>
                {realtimeStatus === "live" && (
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-medium uppercase tracking-wider text-emerald-300">
                    <span className="h-1.5 w-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    Live Sync
                  </span>
                )}
              </div>
              <p className="mt-1 text-xs text-platinum/75">
                {mailConfig?.activeTransport === "resend"
                  ? `Resend API active (from ${mailConfig.resendFromEmail}). Inquiries are saved here and forwarded directly to ${mailConfig.recipientEmail}.`
                  : mailConfig?.activeTransport === "smtp"
                  ? `Gmail SMTP connected via ${mailConfig.smtpHost}:${mailConfig.smtpPort} (${mailConfig.smtpUser}). Inquiries are saved here and forwarded directly to Gmail.`
                  : mailConfig?.activeTransport === "webhook"
                  ? `Webhook delivery active. Inquiries are saved here and posted to CONTACT_WEBHOOK_URL.`
                  : "Inquiries are saved to this Admin Inbox. Add RESEND_API_KEY (or SMTP_PASS / CONTACT_WEBHOOK_URL) in .env.local to forward to Gmail."}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1 text-xs font-medium ${
                mailConfig?.configured
                  ? "border-emerald-400/35 bg-emerald-500/10 text-emerald-300"
                  : "border-gold/40 bg-gold/10 text-gold"
              }`}
            >
              {mailConfig?.configured ? (
                <>
                  <MailCheck className="h-3.5 w-3.5" />
                  <span>
                    {mailConfig.activeTransport === "resend"
                      ? "Resend → Gmail Active"
                      : mailConfig.activeTransport === "smtp"
                      ? "Gmail SMTP Active"
                      : "Webhook Active"}
                  </span>
                </>
              ) : (
                <>
                  <MailWarning className="h-3.5 w-3.5" />
                  <span>Mail Transport Needed</span>
                </>
              )}
            </span>

            <button
              type="button"
              onClick={onRefresh}
              className="inline-flex items-center gap-1.5 rounded-full border border-platinum/20 px-3.5 py-1.5 text-xs text-platinum hover:border-electric hover:text-pure transition"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Refresh</span>
            </button>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="flex flex-wrap items-center gap-2">
          {(
            [
              { id: "all", label: `All (${counts.all})` },
              { id: "unread", label: `Unread (${counts.unread})` },
              { id: "read", label: `Read (${counts.read})` },
              { id: "replied", label: `Replied (${counts.replied})` },
            ] as const
          ).map((item) => {
            const active = filter === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFilter(item.id)}
                className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                  active
                    ? "border border-gold/60 bg-gold/15 text-gold"
                    : "border border-platinum/20 bg-midnight/40 text-platinum/80 hover:border-platinum/40"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>

        {/* Inquiries List */}
        {loading && rows.length === 0 ? (
          <div className="glass-panel rounded-3xl p-12 text-center text-sm text-platinum">
            Loading inquiries...
          </div>
        ) : visibleRows.length === 0 ? (
          <div className="glass-panel rounded-3xl p-12 text-center">
            <Mail className="mx-auto h-9 w-9 text-platinum/40" />
            <p className="mt-3 text-sm font-medium text-pure">
              No inquiries in this view yet.
            </p>
            <p className="mt-1 text-xs text-platinum/65">
              When visitors submit the contact form, their details appear here and forward to{" "}
              {mailConfig?.recipientEmail || "navistaragroups@gmail.com"}.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            {visibleRows.map((inq) => {
              const isUnread = inq.status === "unread";
              const mailtoSubject = encodeURIComponent(
                `Re: [Navistara Inquiry] ${inq.division}`
              );
              const gmailComposeUrl = buildGmailComposeUrl(inq);
              return (
                <article
                  key={inq.id}
                  className={`gradient-border-card p-6 transition ${
                    isUnread ? "ring-1 ring-gold/40" : ""
                  }`}
                >
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h3 className="font-display text-lg font-bold text-pure">
                          {inq.fullName}
                        </h3>
                        <span
                          className={`rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider ${
                            inq.status === "unread"
                              ? "border-gold/50 bg-gold/15 text-gold"
                              : inq.status === "replied"
                              ? "border-emerald-400/40 bg-emerald-500/15 text-emerald-300"
                              : "border-platinum/25 bg-pure/5 text-platinum/75"
                          }`}
                        >
                          {inq.status}
                        </span>
                        <span
                          className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-medium ${
                            inq.emailStatus === "sent"
                              ? "border-emerald-400/35 bg-emerald-500/10 text-emerald-300"
                              : inq.emailStatus === "failed"
                              ? "border-red-400/40 bg-red-500/10 text-red-200"
                              : "border-gold/35 bg-gold/10 text-gold"
                          }`}
                          title={inq.emailError || undefined}
                        >
                          {inq.emailStatus === "sent"
                            ? "Sent to Gmail"
                            : inq.emailStatus === "failed"
                            ? "Delivery Failed"
                            : inq.emailStatus === "not_configured"
                            ? "Not Emailed (Transport Pending)"
                            : "Pending"}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-platinum/80">
                        <a
                          href={gmailComposeUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          title={`Reply to ${inq.senderEmail} in Gmail`}
                          className="inline-flex items-center gap-1 text-electric hover:underline"
                        >
                          <Mail className="h-3.5 w-3.5" />
                          <span>{inq.senderEmail}</span>
                        </a>
                        {inq.phone && (
                          <span className="inline-flex items-center gap-1">
                            <Phone className="h-3.5 w-3.5 text-platinum/60" />
                            <span>{inq.phone}</span>
                          </span>
                        )}
                        {inq.companyName && (
                          <span className="inline-flex items-center gap-1">
                            <Building2 className="h-3.5 w-3.5 text-platinum/60" />
                            <span>{inq.companyName}</span>
                          </span>
                        )}
                        <span className="inline-flex items-center gap-1 text-platinum/60">
                          <Clock className="h-3.5 w-3.5" />
                          <span>{formatDateTime(inq.createdAt)}</span>
                        </span>
                      </div>
                    </div>

                    <span className="rounded-full border border-electric/35 bg-electric/10 px-3 py-1 text-xs font-medium text-[#9bc0ff]">
                      {inq.division}
                    </span>
                  </div>

                  <p className="mt-4 whitespace-pre-wrap rounded-2xl border border-pure/10 bg-space/60 p-4 text-sm leading-relaxed text-platinum/95">
                    {inq.message}
                  </p>

                  {inq.emailError && (
                    <p className="mt-2 text-xs text-red-300/90">
                      Delivery note: {inq.emailError}
                    </p>
                  )}

                  <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-t border-pure/10 pt-3.5">
                    <div className="flex flex-wrap items-center gap-2">
                      {inq.status !== "read" && (
                        <button
                          type="button"
                          onClick={() => onStatusChange(inq.id, "read")}
                          className="inline-flex items-center gap-1 rounded-full border border-platinum/20 px-3 py-1 text-xs text-platinum hover:border-electric hover:text-pure transition"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Mark Read</span>
                        </button>
                      )}
                      {inq.status !== "replied" && (
                        <button
                          type="button"
                          onClick={() => onStatusChange(inq.id, "replied")}
                          className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-3 py-1 text-xs text-emerald-300 hover:bg-emerald-500/20 transition"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>Mark Replied</span>
                        </button>
                      )}
                      {inq.status !== "unread" && (
                        <button
                          type="button"
                          onClick={() => onStatusChange(inq.id, "unread")}
                          className="inline-flex items-center gap-1 rounded-full border border-platinum/20 px-3 py-1 text-xs text-platinum/75 hover:text-pure transition"
                        >
                          <span>Mark Unread</span>
                        </button>
                      )}
                    </div>

                    <div className="flex items-center gap-2">
                      <a
                        href={gmailComposeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        onClick={() => {
                          if (inq.status === "unread") {
                            void onStatusChange(inq.id, "read");
                          }
                        }}
                        className="inline-flex items-center gap-1.5 rounded-full border border-electric/45 bg-electric/15 px-3.5 py-1 text-xs font-medium text-pure hover:bg-electric transition"
                      >
                        <Reply className="h-3.5 w-3.5" />
                        <span>Reply in Gmail</span>
                        <ExternalLink className="h-3 w-3 opacity-80" />
                      </a>
                      <a
                        href={`mailto:${inq.senderEmail}?subject=${mailtoSubject}`}
                        title="Open in default mail app"
                        aria-label={`Email ${inq.fullName} with default mail app`}
                        onClick={() => {
                          if (inq.status === "unread") {
                            void onStatusChange(inq.id, "read");
                          }
                        }}
                        className="inline-flex items-center justify-center rounded-full border border-platinum/20 p-1.5 text-platinum/75 hover:border-electric hover:text-pure transition"
                      >
                        <Mail className="h-3.5 w-3.5" />
                      </a>
                      <button
                        type="button"
                        aria-label={`Delete inquiry from ${inq.fullName}`}
                        onClick={() => onDelete(inq.id, inq.fullName)}
                        className="inline-flex items-center justify-center rounded-full border border-red-400/30 p-1.5 text-red-300 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>
    );
}

export function AdminMailTab({
  inquiries,
  sealedQuery,
  mailConfig,
  loading,
  onRefresh,
  onStatusChange,
  onDelete,
}: AdminMailTabProps) {
  const hasRealtimeUrl = Boolean(
    process.env.NEXT_PUBLIC_NEON_REALTIME_URL?.trim()
  );

  if (hasRealtimeUrl && sealedQuery) {
    return (
      <SubscribedMailList
        key={sealedQuery.queryFingerprint}
        initialInquiries={inquiries}
        sealedQuery={sealedQuery}
        mailConfig={mailConfig}
        loading={loading}
        onRefresh={onRefresh}
        onStatusChange={onStatusChange}
        onDelete={onDelete}
      />
    );
  }

  return (
    <MailListView
      rows={inquiries}
      mailConfig={mailConfig}
      loading={loading}
      onRefresh={onRefresh}
      onStatusChange={onStatusChange}
      onDelete={onDelete}
    />
  );
}
