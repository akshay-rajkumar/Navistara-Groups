"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Eye,
  EyeOff,
  ExternalLink,
  Layers,
  Lock,
  LogOut,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  ShieldCheck,
  Trash2,
  X,
} from "lucide-react";
import type {
  BusinessDivision,
  DivisionClassification,
  ProjectStatus,
} from "@/config/company";
import type { ManagedDivision, ManagedProject } from "@/lib/db";
import { NavistaraLogo } from "@/components/ui/NavistaraLogo";

interface AdminDashboardProps {
  initialSessionEmail: string | null;
  authConfigured: boolean;
  dbConfigured: boolean;
}

const DIVISION_ICONS: BusinessDivision["iconName"][] = [
  "Cpu",
  "Film",
  "Utensils",
  "Truck",
  "GraduationCap",
  "Building2",
  "Compass",
  "Sparkles",
];

const DIVISION_CLASSES: DivisionClassification[] = [
  "Active Services",
  "Registered Activity Area",
  "Future Initiative",
];

const PROJECT_STATUSES: ProjectStatus[] = [
  "Concept",
  "In Development",
  "Launched",
];

function emptyDivision(nextSort: number): ManagedDivision {
  return {
    id: "",
    code: String(nextSort).padStart(2, "0"),
    name: "",
    tagline: "",
    description: "",
    classifications: ["Future Initiative"],
    highlights: [],
    accentHex: "#397BFF",
    iconName: "Cpu",
    disclaimer: "",
    sortOrder: nextSort,
    isPublished: true,
  };
}

function emptyProject(nextSort: number): ManagedProject {
  return {
    id: "",
    title: "",
    subtitle: "",
    status: "Concept",
    division: "",
    summary: "",
    objectives: [],
    timelineLabel: "Planning Phase",
    sortOrder: nextSort,
    isPublished: true,
  };
}

export function AdminDashboard({
  initialSessionEmail,
  authConfigured,
  dbConfigured: initialDbConfigured,
}: AdminDashboardProps) {
  const [sessionEmail, setSessionEmail] = useState<string | null>(
    initialSessionEmail
  );
  const [dbConfigured, setDbConfigured] = useState(initialDbConfigured);

  // Login form state
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // CMS State
  const [activeTab, setActiveTab] = useState<"divisions" | "projects">(
    "divisions"
  );
  const [divisions, setDivisions] = useState<ManagedDivision[]>([]);
  const [projects, setProjects] = useState<ManagedProject[]>([]);
  const [loadingCards, setLoadingCards] = useState(false);
  const [toast, setToast] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  // Editors
  const [editingDivision, setEditingDivision] =
    useState<ManagedDivision | null>(null);
  const [divisionHighlightsText, setDivisionHighlightsText] = useState("");
  const [editingProject, setEditingProject] = useState<ManagedProject | null>(
    null
  );
  const [projectObjectivesText, setProjectObjectivesText] = useState("");
  const [saving, setSaving] = useState(false);

  const loadCards = useCallback(async () => {
    setLoadingCards(true);
    try {
      const res = await fetch("/api/admin/cards", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.ok) {
        setDivisions(data.divisions || []);
        setProjects(data.projects || []);
        setDbConfigured(Boolean(data.dbConfigured));
      } else {
        setToast({
          type: "err",
          text: data.message || "Failed to load admin cards.",
        });
      }
    } catch {
      setToast({
        type: "err",
        text: "Network error while loading card records.",
      });
    } finally {
      setLoadingCards(false);
    }
  }, []);

  useEffect(() => {
    if (sessionEmail) {
      loadCards();
    }
  }, [sessionEmail, loadCards]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoginError(null);
    setLoginBusy(true);
    try {
      const res = await fetch("/api/admin/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: emailInput.trim(),
          password: passwordInput,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setSessionEmail(data.email);
        setPasswordInput("");
      } else {
        setLoginError(data.message || "Authentication failed.");
      }
    } catch {
      setLoginError("Unable to reach authentication server.");
    } finally {
      setLoginBusy(false);
    }
  };

  const handleLogout = async () => {
    await fetch("/api/admin/logout", { method: "POST" });
    setSessionEmail(null);
    setDivisions([]);
    setProjects([]);
  };

  const openDivisionEditor = (div: ManagedDivision) => {
    setEditingDivision({ ...div });
    setDivisionHighlightsText((div.highlights || []).join("\n"));
  };

  const openProjectEditor = (proj: ManagedProject) => {
    setEditingProject({ ...proj });
    setProjectObjectivesText((proj.objectives || []).join("\n"));
  };

  const saveDivision = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingDivision) return;
    setSaving(true);
    setToast(null);
    try {
      const payload: ManagedDivision = {
        ...editingDivision,
        highlights: divisionHighlightsText
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
      };
      const res = await fetch("/api/admin/divisions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setEditingDivision(null);
        setToast({
          type: "ok",
          text: `Saved division "${data.division.name}". Live cards updated.`,
        });
        await loadCards();
      } else {
        setToast({
          type: "err",
          text: data.message || "Could not save division card.",
        });
      }
    } catch {
      setToast({ type: "err", text: "Network error while saving division." });
    } finally {
      setSaving(false);
    }
  };

  const removeDivision = async (id: string, name: string) => {
    if (!window.confirm(`Delete division card "${name}" permanently?`)) return;
    setToast(null);
    const res = await fetch(`/api/admin/divisions/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      setToast({ type: "ok", text: `Deleted division "${name}".` });
      await loadCards();
    } else {
      setToast({ type: "err", text: data.message || "Delete failed." });
    }
  };

  const toggleDivisionVisibility = async (div: ManagedDivision) => {
    setToast(null);
    const res = await fetch("/api/admin/divisions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...div, isPublished: !div.isPublished }),
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      setToast({
        type: "ok",
        text: `${div.name} is now ${
          !div.isPublished ? "visible on the live site" : "hidden from public view"
        }.`,
      });
      await loadCards();
    } else {
      setToast({ type: "err", text: data.message || "Update failed." });
    }
  };

  const saveProject = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingProject) return;
    setSaving(true);
    setToast(null);
    try {
      const payload: ManagedProject = {
        ...editingProject,
        objectives: projectObjectivesText
          .split("\n")
          .map((s) => s.trim())
          .filter(Boolean),
      };
      const res = await fetch("/api/admin/projects", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setEditingProject(null);
        setToast({
          type: "ok",
          text: `Saved project "${data.project.title}". Live cards updated.`,
        });
        await loadCards();
      } else {
        setToast({
          type: "err",
          text: data.message || "Could not save project card.",
        });
      }
    } catch {
      setToast({ type: "err", text: "Network error while saving project." });
    } finally {
      setSaving(false);
    }
  };

  const removeProject = async (id: string, title: string) => {
    if (!window.confirm(`Delete project card "${title}" permanently?`)) return;
    setToast(null);
    const res = await fetch(`/api/admin/projects/${encodeURIComponent(id)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      setToast({ type: "ok", text: `Deleted project "${title}".` });
      await loadCards();
    } else {
      setToast({ type: "err", text: data.message || "Delete failed." });
    }
  };

  const toggleProjectVisibility = async (proj: ManagedProject) => {
    setToast(null);
    const res = await fetch("/api/admin/projects", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...proj, isPublished: !proj.isPublished }),
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      setToast({
        type: "ok",
        text: `${proj.title} is now ${
          !proj.isPublished ? "visible on the live site" : "hidden from public view"
        }.`,
      });
      await loadCards();
    } else {
      setToast({ type: "err", text: data.message || "Update failed." });
    }
  };

  const resetDefaults = async () => {
    if (
      !window.confirm(
        "Reset all Business Ecosystem & Innovation cards in PostgreSQL back to initial company defaults?"
      )
    ) {
      return;
    }
    setToast(null);
    const res = await fetch("/api/admin/cards", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "reset_defaults" }),
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      setDivisions(data.divisions || []);
      setProjects(data.projects || []);
      setToast({
        type: "ok",
        text: "Database cards restored to default configuration.",
      });
    } else {
      setToast({ type: "err", text: data.message || "Reset failed." });
    }
  };

  const inputClass =
    "w-full rounded-xl border border-platinum/20 bg-space/85 px-4 py-2.5 text-sm text-pure placeholder:text-platinum/40 focus:border-electric focus:outline-none focus:ring-1 focus:ring-electric";

  if (!sessionEmail) {
    return (
      <div className="min-h-screen bg-space text-pure flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-md glass-panel-gold rounded-3xl p-8 md:p-10 shadow-2xl">
          <div className="flex flex-col items-center text-center">
            <NavistaraLogo size={76} glow />
            <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-gold/35 bg-gold/10 px-3.5 py-1 text-[11px] font-medium uppercase tracking-[0.2em] text-gold">
              <Lock className="h-3 w-3" />
              <span>Restricted Admin Portal</span>
            </div>
            <h1 className="mt-4 font-display text-2xl font-bold text-pure">
              Navistara Control Console
            </h1>
            <p className="mt-1.5 text-xs text-platinum/75">
              Authorized administrator access only. All card updates reflect directly on the public website.
            </p>
          </div>

          {!authConfigured && (
            <div className="mt-6 rounded-xl border border-gold/40 bg-gold/10 p-3.5 text-xs text-gold">
              Admin credentials are not configured in server environment variables.
            </div>
          )}

          <form onSubmit={handleLogin} className="mt-7 space-y-4">
            <div>
              <label
                htmlFor="admin-email"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-platinum"
              >
                Admin Email
              </label>
              <input
                id="admin-email"
                type="email"
                required
                autoComplete="email"
                value={emailInput}
                onChange={(e) => setEmailInput(e.target.value)}
                placeholder="admin@navistaragroups.com"
                className={inputClass}
              />
            </div>

            <div>
              <label
                htmlFor="admin-password"
                className="mb-1.5 block text-xs font-medium uppercase tracking-wider text-platinum"
              >
                Password
              </label>
              <div className="relative">
                <input
                  id="admin-password"
                  type={showPassword ? "text" : "password"}
                  required
                  autoComplete="current-password"
                  value={passwordInput}
                  onChange={(e) => setPasswordInput(e.target.value)}
                  placeholder="Enter admin password"
                  className={`${inputClass} pr-11`}
                />
                <button
                  type="button"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                  onClick={() => setShowPassword((p) => !p)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-platinum/65 hover:text-pure"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" />
                  ) : (
                    <Eye className="h-4 w-4" />
                  )}
                </button>
              </div>
            </div>

            {loginError && (
              <div
                role="alert"
                className="rounded-xl border border-red-400/40 bg-red-500/10 px-3.5 py-2.5 text-xs text-red-200"
              >
                {loginError}
              </div>
            )}

            <button
              type="submit"
              disabled={loginBusy || !authConfigured}
              className="mt-2 w-full rounded-full bg-gradient-to-r from-[#f3d97d] via-[#d4af37] to-[#b58e24] py-3 text-xs font-bold uppercase tracking-[0.18em] text-space transition hover:shadow-[0_0_28px_rgba(212,175,55,0.4)] disabled:opacity-50"
            >
              {loginBusy ? "Verifying..." : "Sign In to Admin Panel"}
            </button>
          </form>

          <div className="mt-6 text-center">
            <Link
              href="/"
              className="text-xs text-platinum/65 hover:text-electric transition"
            >
              ← Return to Public Website
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-space text-pure px-6 py-8 md:px-12">
      <div className="mx-auto max-w-7xl space-y-8">
        {/* Top Bar */}
        <header className="glass-panel rounded-3xl p-5 md:px-8 flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
          <div className="flex items-center gap-4">
            <NavistaraLogo size={46} glow />
            <div>
              <div className="flex items-center gap-2">
                <h1 className="font-display text-xl font-bold text-pure">
                  Navistara Admin Panel
                </h1>
                <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-400/10 px-2.5 py-0.5 text-[10px] font-medium text-emerald-300">
                  <ShieldCheck className="h-3 w-3" />
                  Verified
                </span>
              </div>
              <p className="text-xs text-platinum/70">
                Signed in as <span className="text-gold">{sessionEmail}</span>
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs ${
                dbConfigured
                  ? "border-electric/40 bg-electric/10 text-[#9bc0ff]"
                  : "border-gold/45 bg-gold/10 text-gold"
              }`}
            >
              <Database className="h-3.5 w-3.5" />
              <span>
                {dbConfigured
                  ? "PostgreSQL / Supabase Connected"
                  : "DATABASE_URL Not Set"}
              </span>
            </span>

            <Link
              href="/"
              target="_blank"
              className="inline-flex items-center gap-1.5 rounded-full border border-platinum/20 px-4 py-1.5 text-xs font-medium text-platinum hover:border-electric hover:text-pure transition"
            >
              <span>View Live Site</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </Link>

            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 rounded-full border border-red-400/35 bg-red-500/10 px-4 py-1.5 text-xs font-medium text-red-200 hover:bg-red-500/20 transition"
            >
              <LogOut className="h-3.5 w-3.5" />
              <span>Sign Out</span>
            </button>
          </div>
        </header>

        {/* Database Setup Alert if DATABASE_URL missing */}
        {!dbConfigured && (
          <div className="rounded-2xl border border-gold/45 bg-gold/10 p-5 flex items-start gap-3 text-sm text-gold">
            <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0" />
            <div>
              <p className="font-semibold">
                PostgreSQL / Supabase connection required to persist edits
              </p>
              <p className="mt-1 text-xs text-gold/85 leading-relaxed">
                Add <code className="rounded bg-space/60 px-1.5 py-0.5">DATABASE_URL</code> to{" "}
                <code className="rounded bg-space/60 px-1.5 py-0.5">.env.local</code> (and Vercel Environment Variables). Once connected, tables initialize automatically and only admin-saved cards will display on the public website.
              </p>
            </div>
          </div>
        )}

        {/* Toast Feedback */}
        {toast && (
          <div
            role="status"
            className={`flex items-center justify-between rounded-2xl border px-5 py-3.5 text-sm ${
              toast.type === "ok"
                ? "border-emerald-400/40 bg-emerald-500/10 text-emerald-200"
                : "border-red-400/40 bg-red-500/10 text-red-200"
            }`}
          >
            <div className="flex items-center gap-2.5">
              {toast.type === "ok" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <AlertTriangle className="h-4 w-4 shrink-0" />
              )}
              <span>{toast.text}</span>
            </div>
            <button
              type="button"
              onClick={() => setToast(null)}
              className="text-xs opacity-75 hover:opacity-100"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        )}

        {/* Section Tabs & Actions */}
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex gap-2">
            <button
              type="button"
              onClick={() => setActiveTab("divisions")}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold uppercase tracking-wider transition ${
                activeTab === "divisions"
                  ? "bg-electric text-pure shadow-[0_0_24px_rgba(57,123,255,0.35)]"
                  : "border border-platinum/20 bg-midnight/40 text-platinum hover:border-electric/50"
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Business Ecosystem ({divisions.length})</span>
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("projects")}
              className={`inline-flex items-center gap-2 rounded-full px-5 py-2.5 text-xs font-semibold uppercase tracking-wider transition ${
                activeTab === "projects"
                  ? "bg-electric text-pure shadow-[0_0_24px_rgba(57,123,255,0.35)]"
                  : "border border-platinum/20 bg-midnight/40 text-platinum hover:border-electric/50"
              }`}
            >
              <Layers className="h-3.5 w-3.5" />
              <span>Innovation Projects ({projects.length})</span>
            </button>
          </div>

          <div className="flex flex-wrap gap-2.5">
            {dbConfigured && (
              <button
                type="button"
                onClick={resetDefaults}
                className="inline-flex items-center gap-1.5 rounded-full border border-platinum/20 px-4 py-2 text-xs text-platinum hover:border-gold hover:text-gold transition"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>Restore Defaults</span>
              </button>
            )}

            <button
              type="button"
              disabled={!dbConfigured}
              onClick={() =>
                activeTab === "divisions"
                  ? openDivisionEditor(emptyDivision(divisions.length + 1))
                  : openProjectEditor(emptyProject(projects.length + 1))
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-gold px-5 py-2 text-xs font-bold uppercase tracking-wider text-space transition hover:shadow-[0_0_24px_rgba(212,175,55,0.4)] disabled:opacity-40"
            >
              <Plus className="h-4 w-4" />
              <span>
                {activeTab === "divisions"
                  ? "Add Division Card"
                  : "Add Project Card"}
              </span>
            </button>
          </div>
        </div>

        {/* Cards List */}
        {loadingCards ? (
          <div className="glass-panel rounded-3xl p-12 text-center text-sm text-platinum">
            Loading managed cards...
          </div>
        ) : activeTab === "divisions" ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {divisions.map((div) => (
              <div
                key={div.id}
                className={`gradient-border-card p-6 flex flex-col justify-between ${
                  !div.isPublished ? "opacity-60" : ""
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-gold">
                      #{div.sortOrder} · DIVISION {div.code}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                        div.isPublished
                          ? "bg-emerald-500/15 text-emerald-300 border border-emerald-400/35"
                          : "bg-pure/10 text-platinum/70 border border-pure/20"
                      }`}
                    >
                      {div.isPublished ? "Live" : "Hidden"}
                    </span>
                  </div>

                  <h2 className="mt-3 font-display text-xl font-bold text-pure">
                    {div.name}
                  </h2>
                  <p
                    className="mt-1 text-xs font-medium"
                    style={{ color: div.accentHex }}
                  >
                    “{div.tagline}”
                  </p>
                  <p className="mt-3 text-xs leading-relaxed text-platinum/85 line-clamp-3">
                    {div.description}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-pure/10 pt-4">
                  <button
                    type="button"
                    disabled={!dbConfigured}
                    onClick={() => toggleDivisionVisibility(div)}
                    className="inline-flex items-center gap-1 text-xs text-platinum hover:text-pure disabled:opacity-40"
                  >
                    {div.isPublished ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        <span>Hide</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        <span>Publish</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!dbConfigured}
                      onClick={() => openDivisionEditor(div)}
                      className="inline-flex items-center gap-1 rounded-full border border-electric/40 bg-electric/10 px-3 py-1 text-xs text-electric hover:bg-electric hover:text-pure transition disabled:opacity-40"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      disabled={!dbConfigured}
                      aria-label={`Delete ${div.name}`}
                      onClick={() => removeDivision(div.id, div.name)}
                      className="inline-flex items-center justify-center rounded-full border border-red-400/30 p-1.5 text-red-300 hover:bg-red-500/20 disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="grid gap-5 md:grid-cols-2">
            {projects.map((proj) => (
              <div
                key={proj.id}
                className={`gradient-border-card p-6 flex flex-col justify-between ${
                  !proj.isPublished ? "opacity-60" : ""
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-mono text-xs text-electric">
                      #{proj.sortOrder} · {proj.status.toUpperCase()}
                    </span>
                    <span
                      className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                        proj.isPublished
                          ? "bg-emerald-500/15 text-emerald-300 border border-emerald-400/35"
                          : "bg-pure/10 text-platinum/70 border border-pure/20"
                      }`}
                    >
                      {proj.isPublished ? "Live" : "Hidden"}
                    </span>
                  </div>

                  <h2 className="mt-3 font-display text-2xl font-bold text-pure">
                    {proj.title}
                  </h2>
                  <p className="mt-1 text-xs font-medium text-gold">
                    {proj.subtitle}
                  </p>
                  <p className="mt-3 text-xs leading-relaxed text-platinum/85">
                    {proj.summary}
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-pure/10 pt-4">
                  <button
                    type="button"
                    disabled={!dbConfigured}
                    onClick={() => toggleProjectVisibility(proj)}
                    className="inline-flex items-center gap-1 text-xs text-platinum hover:text-pure disabled:opacity-40"
                  >
                    {proj.isPublished ? (
                      <>
                        <EyeOff className="h-3.5 w-3.5" />
                        <span>Hide</span>
                      </>
                    ) : (
                      <>
                        <Eye className="h-3.5 w-3.5" />
                        <span>Publish</span>
                      </>
                    )}
                  </button>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      disabled={!dbConfigured}
                      onClick={() => openProjectEditor(proj)}
                      className="inline-flex items-center gap-1 rounded-full border border-electric/40 bg-electric/10 px-3 py-1 text-xs text-electric hover:bg-electric hover:text-pure transition disabled:opacity-40"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      disabled={!dbConfigured}
                      aria-label={`Delete ${proj.title}`}
                      onClick={() => removeProject(proj.id, proj.title)}
                      className="inline-flex items-center justify-center rounded-full border border-red-400/30 p-1.5 text-red-300 hover:bg-red-500/20 disabled:opacity-40"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Division Editor Modal */}
      {editingDivision && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-space/85 p-4 backdrop-blur-md overflow-y-auto"
        >
          <form
            onSubmit={saveDivision}
            className="glass-panel-gold relative my-8 w-full max-w-2xl rounded-3xl p-6 md:p-8 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-pure">
                {editingDivision.id ? "Edit Division Card" : "New Division Card"}
              </h2>
              <button
                type="button"
                onClick={() => setEditingDivision(null)}
                className="rounded-full border border-platinum/20 p-2 text-platinum hover:text-pure"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1 block text-xs text-platinum">Code</label>
                <input
                  type="text"
                  required
                  value={editingDivision.code}
                  onChange={(e) =>
                    setEditingDivision({ ...editingDivision, code: e.target.value })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-platinum">
                  Sort Order
                </label>
                <input
                  type="number"
                  value={editingDivision.sortOrder}
                  onChange={(e) =>
                    setEditingDivision({
                      ...editingDivision,
                      sortOrder: Number(e.target.value),
                    })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-platinum">
                  Accent Color
                </label>
                <input
                  type="color"
                  value={editingDivision.accentHex}
                  onChange={(e) =>
                    setEditingDivision({
                      ...editingDivision,
                      accentHex: e.target.value,
                    })
                  }
                  className="h-[42px] w-full rounded-xl border border-platinum/20 bg-space p-1"
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-platinum">
                  Division Name
                </label>
                <input
                  type="text"
                  required
                  value={editingDivision.name}
                  onChange={(e) =>
                    setEditingDivision({ ...editingDivision, name: e.target.value })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-platinum">Icon</label>
                <select
                  value={editingDivision.iconName}
                  onChange={(e) =>
                    setEditingDivision({
                      ...editingDivision,
                      iconName: e.target.value as BusinessDivision["iconName"],
                    })
                  }
                  className={inputClass}
                >
                  {DIVISION_ICONS.map((icon) => (
                    <option key={icon} value={icon}>
                      {icon}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-platinum">Tagline</label>
              <input
                type="text"
                required
                value={editingDivision.tagline}
                onChange={(e) =>
                  setEditingDivision({
                    ...editingDivision,
                    tagline: e.target.value,
                  })
                }
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-platinum">
                Description
              </label>
              <textarea
                rows={3}
                required
                value={editingDivision.description}
                onChange={(e) =>
                  setEditingDivision({
                    ...editingDivision,
                    description: e.target.value,
                  })
                }
                className={inputClass}
              />
            </div>

            <div>
              <span className="mb-1.5 block text-xs text-platinum">
                Classifications
              </span>
              <div className="flex flex-wrap gap-2">
                {DIVISION_CLASSES.map((cls) => {
                  const active = editingDivision.classifications.includes(cls);
                  return (
                    <button
                      key={cls}
                      type="button"
                      onClick={() => {
                        const next = active
                          ? editingDivision.classifications.filter((c) => c !== cls)
                          : [...editingDivision.classifications, cls];
                        setEditingDivision({
                          ...editingDivision,
                          classifications: next,
                        });
                      }}
                      className={`rounded-full border px-3 py-1 text-xs transition ${
                        active
                          ? "border-electric bg-electric/20 text-pure"
                          : "border-platinum/20 text-platinum/70"
                      }`}
                    >
                      {cls}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-platinum">
                Highlights (one per line)
              </label>
              <textarea
                rows={3}
                value={divisionHighlightsText}
                onChange={(e) => setDivisionHighlightsText(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-platinum">
                Compliance / Approval Disclaimer (optional)
              </label>
              <input
                type="text"
                value={editingDivision.disclaimer || ""}
                onChange={(e) =>
                  setEditingDivision({
                    ...editingDivision,
                    disclaimer: e.target.value,
                  })
                }
                className={inputClass}
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-platinum">
              <input
                type="checkbox"
                checked={editingDivision.isPublished}
                onChange={(e) =>
                  setEditingDivision({
                    ...editingDivision,
                    isPublished: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded accent-gold"
              />
              <span>Visible on public website</span>
            </label>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingDivision(null)}
                className="rounded-full border border-platinum/20 px-5 py-2 text-xs text-platinum"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full bg-gold px-6 py-2 text-xs font-bold uppercase tracking-wider text-space disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? "Saving..." : "Save Changes"}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Project Editor Modal */}
      {editingProject && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-space/85 p-4 backdrop-blur-md overflow-y-auto"
        >
          <form
            onSubmit={saveProject}
            className="glass-panel-gold relative my-8 w-full max-w-2xl rounded-3xl p-6 md:p-8 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-pure">
                {editingProject.id ? "Edit Project Card" : "New Project Card"}
              </h2>
              <button
                type="button"
                onClick={() => setEditingProject(null)}
                className="rounded-full border border-platinum/20 p-2 text-platinum hover:text-pure"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-platinum">Title</label>
                <input
                  type="text"
                  required
                  value={editingProject.title}
                  onChange={(e) =>
                    setEditingProject({ ...editingProject, title: e.target.value })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-platinum">Status</label>
                <select
                  value={editingProject.status}
                  onChange={(e) =>
                    setEditingProject({
                      ...editingProject,
                      status: e.target.value as ProjectStatus,
                    })
                  }
                  className={inputClass}
                >
                  {PROJECT_STATUSES.map((s) => (
                    <option key={s} value={s}>
                      {s}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-platinum">
                Subtitle
              </label>
              <input
                type="text"
                required
                value={editingProject.subtitle}
                onChange={(e) =>
                  setEditingProject({
                    ...editingProject,
                    subtitle: e.target.value,
                  })
                }
                className={inputClass}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-1">
                <label className="mb-1 block text-xs text-platinum">
                  Sort Order
                </label>
                <input
                  type="number"
                  value={editingProject.sortOrder}
                  onChange={(e) =>
                    setEditingProject({
                      ...editingProject,
                      sortOrder: Number(e.target.value),
                    })
                  }
                  className={inputClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-platinum">
                  Division
                </label>
                <input
                  type="text"
                  required
                  value={editingProject.division}
                  onChange={(e) =>
                    setEditingProject({
                      ...editingProject,
                      division: e.target.value,
                    })
                  }
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs text-platinum">Summary</label>
              <textarea
                rows={3}
                required
                value={editingProject.summary}
                onChange={(e) =>
                  setEditingProject({
                    ...editingProject,
                    summary: e.target.value,
                  })
                }
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-platinum">
                Planned Objectives (one per line)
              </label>
              <textarea
                rows={3}
                value={projectObjectivesText}
                onChange={(e) => setProjectObjectivesText(e.target.value)}
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-1 block text-xs text-platinum">
                Timeline Label
              </label>
              <input
                type="text"
                value={editingProject.timelineLabel}
                onChange={(e) =>
                  setEditingProject({
                    ...editingProject,
                    timelineLabel: e.target.value,
                  })
                }
                className={inputClass}
              />
            </div>

            <label className="flex items-center gap-2 text-xs text-platinum">
              <input
                type="checkbox"
                checked={editingProject.isPublished}
                onChange={(e) =>
                  setEditingProject({
                    ...editingProject,
                    isPublished: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded accent-gold"
              />
              <span>Visible on public website</span>
            </label>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingProject(null)}
                className="rounded-full border border-platinum/20 px-5 py-2 text-xs text-platinum"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 rounded-full bg-gold px-6 py-2 text-xs font-bold uppercase tracking-wider text-space disabled:opacity-50"
              >
                <Save className="h-3.5 w-3.5" />
                <span>{saving ? "Saving..." : "Save Changes"}</span>
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
