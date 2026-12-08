"use client";

import React, { useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Mail,
  MapPin,
  Phone,
  Send,
} from "lucide-react";
import { COMPANY_CONFIG, type BusinessDivision } from "@/config/company";
import type { SectionContent } from "@/lib/cms-types";
import { TextReveal } from "@/components/ui/TextReveal";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { useSiteSettings } from "@/components/layout/SiteSettingsContext";

interface FormState {
  fullName: string;
  email: string;
  phone: string;
  companyName: string;
  division: string;
  message: string;
  website: string; // honeypot
}

const INITIAL_STATE: FormState = {
  fullName: "",
  email: "",
  phone: "",
  companyName: "",
  division: "",
  message: "",
  website: "",
};

export function ContactSection({
  divisions = COMPANY_CONFIG.divisions,
  sectionContent,
}: {
  divisions?: BusinessDivision[];
  sectionContent?: SectionContent;
}) {
  const settings = useSiteSettings();
  const badgeText = sectionContent?.badgeText || "Connect With Us";
  const heading = sectionContent?.heading || COMPANY_CONFIG.contact.heading;
  const subheading =
    sectionContent?.subheading ||
    "Whether exploring custom technology portals, creative storytelling, or ecosystem collaborations across India, our team welcomes thoughtful inquiries.";
  const businessEmail =
    sectionContent?.contact?.businessEmail ||
    settings.contactEmail ||
    COMPANY_CONFIG.contact.businessEmail;
  const businessPhone =
    sectionContent?.contact?.businessPhone ||
    settings.contactPhone ||
    COMPANY_CONFIG.contact.businessPhone;
  const registeredLocation =
    settings.registeredLocation ||
    COMPANY_CONFIG.registration.registeredLocation;
  const [form, setForm] = useState<FormState>(INITIAL_STATE);
  const [submitting, setSubmitting] = useState(false);
  const [feedback, setFeedback] = useState<{
    type: "success" | "error" | "unconfigured";
    text: string;
  } | null>(null);
  const loadedAtRef = useRef<number>(Date.now());

  const handleChange = (
    e: React.ChangeEvent<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >
  ) => {
    const { name, value } = e.target;
    setForm((prev) => ({ ...prev, [name]: value }));
  };

  const validateClient = (): string | null => {
    if (form.fullName.trim().length < 2) {
      return "Please enter your full name.";
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      return "Please enter a valid email address.";
    }
    if (!form.division) {
      return "Please select an interested business division.";
    }
    if (form.message.trim().length < 15) {
      return "Please provide a message of at least 15 characters.";
    }
    return null;
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setFeedback(null);

    const validationErr = validateClient();
    if (validationErr) {
      setFeedback({ type: "error", text: validationErr });
      return;
    }

    setSubmitting(true);
    try {
      const res = await fetch("/api/contact", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          formLoadedAt: loadedAtRef.current,
        }),
      });
      const data = (await res.json()) as {
        ok: boolean;
        code?: string;
        message?: string;
      };

      if (res.ok && data.ok) {
        setFeedback({
          type: "success",
          text:
            data.message ||
            "Thank you. Your inquiry has been delivered to Navistara Groups.",
        });
        setForm(INITIAL_STATE);
      } else if (data.code === "BACKEND_NOT_CONFIGURED") {
        setFeedback({
          type: "unconfigured",
          text:
            data.message ||
            "Contact delivery backend is not connected in this environment yet.",
        });
      } else {
        setFeedback({
          type: "error",
          text: data.message || "Unable to send your message right now.",
        });
      }
    } catch {
      setFeedback({
        type: "error",
        text: "Network error while contacting the server. Please try again.",
      });
    } finally {
      setSubmitting(false);
    }
  };

  const inputClass =
    "w-full rounded-xl border border-platinum/20 bg-space/80 px-4 py-3 text-sm text-pure placeholder:text-platinum/45 transition focus:border-electric focus:outline-none focus:ring-1 focus:ring-electric";

  return (
    <section
      id="contact"
      aria-labelledby="contact-heading"
      className="relative overflow-hidden py-24 md:py-36 px-6 md:px-12"
    >
      <div
        aria-hidden="true"
        className="pointer-events-none absolute bottom-0 left-1/2 h-[420px] w-[720px] -translate-x-1/2 rounded-full bg-radial-gold opacity-60 blur-3xl"
      />

      <div className="relative z-10 mx-auto max-w-7xl">
        <div className="grid gap-12 lg:grid-cols-12">
          {/* Left Column */}
          <div className="lg:col-span-5">
            <span className="inline-flex items-center gap-2 rounded-full border border-electric/35 bg-electric/10 px-4 py-1 text-xs font-medium uppercase tracking-[0.22em] text-electric">
              {badgeText}
            </span>

            <TextReveal
              text={heading}
              as="h2"
              className="mt-5 font-display text-4xl font-bold tracking-tight text-pure sm:text-5xl"
            />

            <p className="mt-5 text-base leading-relaxed text-platinum">
              {subheading}
            </p>

            <div className="mt-9 space-y-4">
              <div className="glass-panel rounded-2xl p-5 flex items-start gap-4">
                <MapPin className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
                <div>
                  <h3 className="font-display text-sm font-semibold text-pure">
                    Registered Region
                  </h3>
                  <p className="mt-1 text-sm text-platinum/80">
                    {registeredLocation}
                  </p>
                </div>
              </div>

              <div className="glass-panel rounded-2xl p-5 flex items-start gap-4">
                <Mail className="mt-0.5 h-5 w-5 shrink-0 text-electric" />
                <div>
                  <h3 className="font-display text-sm font-semibold text-pure">
                    Business Email
                  </h3>
                  {businessEmail ? (
                    <a
                      href={`mailto:${businessEmail}`}
                      className="mt-1 inline-block text-sm text-electric hover:underline"
                    >
                      {businessEmail}
                    </a>
                  ) : (
                    <p className="mt-1 text-xs text-platinum/65">
                      Configurable via Admin Console Settings or{" "}
                      <code className="text-gold">NEXT_PUBLIC_CONTACT_EMAIL</code>.
                    </p>
                  )}
                </div>
              </div>

              {businessPhone && (
                <div className="glass-panel rounded-2xl p-5 flex items-start gap-4">
                  <Phone className="mt-0.5 h-5 w-5 shrink-0 text-gold" />
                  <div>
                    <h3 className="font-display text-sm font-semibold text-pure">
                      Business Phone
                    </h3>
                    <p className="mt-1 text-sm text-platinum/80">
                      {businessPhone}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Right Form */}
          <div className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              noValidate
              className="gradient-border-card p-7 md:p-10 space-y-5"
            >
              {/* Honeypot anti-spam field */}
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="website">Website</label>
                <input
                  id="website"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={form.website}
                  onChange={handleChange}
                />
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="fullName"
                    className="mb-2 block text-xs font-medium uppercase tracking-wider text-platinum"
                  >
                    Full Name <span className="text-gold">*</span>
                  </label>
                  <input
                    id="fullName"
                    name="fullName"
                    type="text"
                    required
                    value={form.fullName}
                    onChange={handleChange}
                    placeholder="Your full name"
                    className={inputClass}
                  />
                </div>

                <div>
                  <label
                    htmlFor="email"
                    className="mb-2 block text-xs font-medium uppercase tracking-wider text-platinum"
                  >
                    Email Address <span className="text-gold">*</span>
                  </label>
                  <input
                    id="email"
                    name="email"
                    type="email"
                    required
                    value={form.email}
                    onChange={handleChange}
                    placeholder="you@company.com"
                    className={inputClass}
                  />
                </div>
              </div>

              <div className="grid gap-5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="phone"
                    className="mb-2 block text-xs font-medium uppercase tracking-wider text-platinum"
                  >
                    Phone Number
                  </label>
                  <input
                    id="phone"
                    name="phone"
                    type="tel"
                    value={form.phone}
                    onChange={handleChange}
                    placeholder="+91 ..."
                    className={inputClass}
                  />
                </div>

                <div>
                  <label
                    htmlFor="companyName"
                    className="mb-2 block text-xs font-medium uppercase tracking-wider text-platinum"
                  >
                    Company / Organization
                  </label>
                  <input
                    id="companyName"
                    name="companyName"
                    type="text"
                    value={form.companyName}
                    onChange={handleChange}
                    placeholder="Organization name"
                    className={inputClass}
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="division"
                  className="mb-2 block text-xs font-medium uppercase tracking-wider text-platinum"
                >
                  Interested Business Division <span className="text-gold">*</span>
                </label>
                <select
                  id="division"
                  name="division"
                  required
                  value={form.division}
                  onChange={handleChange}
                  className={inputClass}
                >
                  <option value="">Select a Navistara division</option>
                  {divisions.map((div) => (
                    <option key={div.id} value={div.name}>
                      {div.name}
                    </option>
                  ))}
                  <option value="General Corporate Inquiry">
                    General Corporate Inquiry
                  </option>
                </select>
              </div>

              <div>
                <label
                  htmlFor="message"
                  className="mb-2 block text-xs font-medium uppercase tracking-wider text-platinum"
                >
                  Message <span className="text-gold">*</span>
                </label>
                <textarea
                  id="message"
                  name="message"
                  rows={4}
                  required
                  value={form.message}
                  onChange={handleChange}
                  placeholder="Share how you would like to collaborate with Navistara Groups..."
                  className={inputClass}
                />
              </div>

              {feedback && (
                <div
                  role="alert"
                  className={`flex items-start gap-3 rounded-xl border p-4 text-sm ${
                    feedback.type === "success"
                      ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200"
                      : feedback.type === "unconfigured"
                      ? "border-gold/45 bg-gold/10 text-gold"
                      : "border-red-400/45 bg-red-500/10 text-red-200"
                  }`}
                >
                  {feedback.type === "success" ? (
                    <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
                  ) : (
                    <AlertCircle className="mt-0.5 h-5 w-5 shrink-0" />
                  )}
                  <span>{feedback.text}</span>
                </div>
              )}

              <div className="pt-2">
                <MagneticButton
                  type="submit"
                  variant="gold"
                  disabled={submitting}
                  className="w-full sm:w-auto disabled:opacity-60"
                >
                  <span>{submitting ? "Sending Inquiry..." : "Send Inquiry"}</span>
                  <Send className="h-4 w-4" />
                </MagneticButton>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
}
