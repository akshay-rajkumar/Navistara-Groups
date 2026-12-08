"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Globe,
  History,
  Image as ImageIcon,
  Palette,
  Plus,
  Save,
  Search,
  ShieldAlert,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import type { ContentRevision, SiteSettings } from "@/lib/cms-types";
import {
  canAccess,
  MediaPickerModal,
  type ActiveAdminSessionUser,
} from "@/components/admin/AdminShared";

type SettingsSubTab =
  | "identity"
  | "navigation"
  | "theme"
  | "seo"
  | "maintenance";

export function SettingsSeoTab({
  currentUser,
  onToast,
}: {
  currentUser: ActiveAdminSessionUser | null;
  onToast: (t: { type: "ok" | "err"; text: string }) => void;
}) {
  const [settings, setSettings] = useState<SiteSettings | null>(null);
  const [subTab, setSubTab] = useState<SettingsSubTab>("identity");
  const [saving, setSaving] = useState(false);
  const [keywordsInput, setKeywordsInput] = useState("");
  const [robotsAllowInput, setRobotsAllowInput] = useState("");
  const [robotsDisallowInput, setRobotsDisallowInput] = useState("");
  const [sitemapExtraInput, setSitemapExtraInput] = useState("");
  const [mediaTarget, setMediaTarget] = useState<
    "logo" | "favicon" | "ogImage" | null
  >(null);
  const [revisions, setRevisions] = useState<ContentRevision[]>([]);
  const [showRevisions, setShowRevisions] = useState(false);

  const canManageSettings = canAccess(currentUser, "manage_settings");
  const canManageSeo = canAccess(currentUser, "manage_seo");
  const isSuperAdmin = currentUser?.role === "super_admin";

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/settings", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.ok) {
        const s = data.settings as SiteSettings;
        setSettings(s);
        setKeywordsInput((s.seo.keywords || []).join(", "));
        setRobotsAllowInput((s.seo.robotsAllowPaths || []).join(", "));
        setRobotsDisallowInput((s.seo.robotsDisallowPaths || []).join(", "));
        setSitemapExtraInput((s.seo.sitemapExtraPaths || []).join(", "));
      }
    } catch {
      onToast({ type: "err", text: "Failed to load site settings." });
    }
  }, [onToast]);

  useEffect(() => {
    load();
  }, [load]);

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setSaving(true);
    try {
      const splitCsv = (raw: string) =>
        raw
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);

      const payload: SiteSettings = {
        ...settings,
        seo: {
          ...settings.seo,
          keywords: splitCsv(keywordsInput),
          robotsAllowPaths: splitCsv(robotsAllowInput),
          robotsDisallowPaths: splitCsv(robotsDisallowInput),
          sitemapExtraPaths: splitCsv(sitemapExtraInput),
        },
      };

      const res = await fetch("/api/admin/settings", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setSettings(data.settings);
        onToast({
          type: "ok",
          text: "Website settings & SEO saved and applied live.",
        });
      } else {
        onToast({ type: "err", text: data.message || "Save failed." });
      }
    } catch {
      onToast({ type: "err", text: "Network error saving settings." });
    } finally {
      setSaving(false);
    }
  };

  const openRevisions = async () => {
    setShowRevisions(true);
    const res = await fetch(
      "/api/admin/audit?entityType=settings&entityId=global",
      { cache: "no-store" }
    );
    const data = await res.json();
    if (res.ok && data.ok) {
      setRevisions(data.revisions || []);
    }
  };

  const restoreRevision = async (revisionId: string) => {
    const res = await fetch("/api/admin/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "restore_revision", revisionId }),
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      onToast({ type: "ok", text: "Restored previous settings snapshot." });
      setShowRevisions(false);
      await load();
    } else {
      onToast({ type: "err", text: data.message || "Restore failed." });
    }
  };

  if (!settings) {
    return (
      <div className="glass-panel rounded-2xl p-10 text-center text-xs text-platinum">
        Loading website settings...
      </div>
    );
  }

  const inputClass =
    "w-full rounded-xl border border-platinum/20 bg-space/85 px-3.5 py-2 text-xs text-pure placeholder:text-platinum/40 focus:border-electric focus:outline-none";

  return (
    <form onSubmit={save} className="space-y-5">
      <div className="glass-panel rounded-2xl p-4 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-2">
          {(
            [
              { id: "identity", label: "Identity & Contact", icon: Globe },
              { id: "navigation", label: "Header & Footer Menus", icon: Sparkles },
              { id: "theme", label: "Theme & Homepage", icon: Palette },
              { id: "seo", label: "SEO, Sitemap & Robots", icon: Search },
              { id: "maintenance", label: "Maintenance & Scripts", icon: ShieldAlert },
            ] as const
          ).map((t) => {
            const Icon = t.icon;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => setSubTab(t.id)}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition ${
                  subTab === t.id
                    ? "bg-electric text-pure"
                    : "border border-platinum/20 text-platinum hover:border-electric/50"
                }`}
              >
                <Icon className="h-3.5 w-3.5" />
                <span>{t.label}</span>
              </button>
            );
          })}
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={openRevisions}
            className="inline-flex items-center gap-1.5 rounded-full border border-platinum/20 px-3.5 py-1.5 text-xs text-platinum hover:border-gold hover:text-gold"
          >
            <History className="h-3.5 w-3.5" />
            <span>Revisions</span>
          </button>
          {(canManageSettings || canManageSeo) && (
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-1.5 rounded-full bg-gold px-5 py-2 text-xs font-bold uppercase tracking-wider text-space hover:opacity-90"
            >
              <Save className="h-3.5 w-3.5" />
              <span>{saving ? "Saving..." : "Save Settings"}</span>
            </button>
          )}
        </div>
      </div>

      {/* Identity & Contact */}
      {subTab === "identity" && (
        <div className="glass-panel rounded-3xl p-6 space-y-5">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Website Name
              </label>
              <input
                type="text"
                value={settings.siteName}
                onChange={(e) =>
                  setSettings({ ...settings, siteName: e.target.value })
                }
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Short Brand Name
              </label>
              <input
                type="text"
                value={settings.shortName}
                onChange={(e) =>
                  setSettings({ ...settings, shortName: e.target.value })
                }
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Primary Tagline
              </label>
              <input
                type="text"
                value={settings.primaryTagline}
                onChange={(e) =>
                  setSettings({ ...settings, primaryTagline: e.target.value })
                }
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Closing Footer Statement
              </label>
              <input
                type="text"
                value={settings.closingStatement}
                onChange={(e) =>
                  setSettings({ ...settings, closingStatement: e.target.value })
                }
                className={inputClass}
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Website Logo URL
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={settings.logoUrl}
                  onChange={(e) =>
                    setSettings({ ...settings, logoUrl: e.target.value })
                  }
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => setMediaTarget("logo")}
                  className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-gold/40 bg-gold/10 px-3 text-xs text-gold"
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>Media</span>
                </button>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Favicon URL
              </label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={settings.faviconUrl}
                  onChange={(e) =>
                    setSettings({ ...settings, faviconUrl: e.target.value })
                  }
                  className={inputClass}
                />
                <button
                  type="button"
                  onClick={() => setMediaTarget("favicon")}
                  className="shrink-0 inline-flex items-center gap-1 rounded-xl border border-gold/40 bg-gold/10 px-3 text-xs text-gold"
                >
                  <ImageIcon className="h-3.5 w-3.5" />
                  <span>Media</span>
                </button>
              </div>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Contact Email
              </label>
              <input
                type="email"
                value={settings.contactEmail}
                onChange={(e) =>
                  setSettings({ ...settings, contactEmail: e.target.value })
                }
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Contact Phone
              </label>
              <input
                type="text"
                value={settings.contactPhone}
                onChange={(e) =>
                  setSettings({ ...settings, contactPhone: e.target.value })
                }
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Registered Location
              </label>
              <input
                type="text"
                value={settings.registeredLocation}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    registeredLocation: e.target.value,
                  })
                }
                className={inputClass}
              />
            </div>
          </div>

          {/* Social Links */}
          <div className="rounded-2xl border border-pure/10 bg-midnight/40 p-4 space-y-3">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase text-gold">
                Social Media Links ({settings.socialLinks.length})
              </span>
              <button
                type="button"
                onClick={() =>
                  setSettings({
                    ...settings,
                    socialLinks: [
                      ...settings.socialLinks,
                      { label: "LinkedIn", href: "https://linkedin.com" },
                    ],
                  })
                }
                className="inline-flex items-center gap-1 rounded-full bg-electric px-3 py-1 text-[11px] font-semibold text-pure"
              >
                <Plus className="h-3 w-3" />
                <span>Add Social Link</span>
              </button>
            </div>
            {settings.socialLinks.map((soc, idx) => (
              <div key={idx} className="grid gap-2 sm:grid-cols-5 items-center">
                <input
                  type="text"
                  placeholder="Platform"
                  value={soc.label}
                  onChange={(e) => {
                    const next = [...settings.socialLinks];
                    next[idx] = { ...soc, label: e.target.value };
                    setSettings({ ...settings, socialLinks: next });
                  }}
                  className={`${inputClass} sm:col-span-2`}
                />
                <input
                  type="url"
                  placeholder="https://..."
                  value={soc.href}
                  onChange={(e) => {
                    const next = [...settings.socialLinks];
                    next[idx] = { ...soc, href: e.target.value };
                    setSettings({ ...settings, socialLinks: next });
                  }}
                  className={`${inputClass} sm:col-span-2`}
                />
                <button
                  type="button"
                  onClick={() =>
                    setSettings({
                      ...settings,
                      socialLinks: settings.socialLinks.filter(
                        (_, i) => i !== idx
                      ),
                    })
                  }
                  className="inline-flex justify-center text-red-300 hover:text-red-200"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Navigation & Footer */}
      {subTab === "navigation" && (
        <div className="space-y-5">
          <div className="glass-panel rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-pure">
                Header Navigation Menu
              </h3>
              <button
                type="button"
                onClick={() =>
                  setSettings({
                    ...settings,
                    navItems: [
                      ...settings.navItems,
                      {
                        id: `nav-${Date.now()}`,
                        label: "New Link",
                        href: "/",
                        visible: true,
                        sortOrder: settings.navItems.length + 1,
                      },
                    ],
                  })
                }
                className="rounded-full bg-electric px-3 py-1 text-xs font-semibold text-pure"
              >
                + Add Nav Item
              </button>
            </div>
            {settings.navItems.map((item, idx) => (
              <div
                key={item.id}
                className="grid gap-2 sm:grid-cols-6 items-center rounded-xl border border-pure/10 bg-midnight/40 p-3"
              >
                <input
                  type="text"
                  placeholder="Label"
                  value={item.label}
                  onChange={(e) => {
                    const next = [...settings.navItems];
                    next[idx] = { ...item, label: e.target.value };
                    setSettings({ ...settings, navItems: next });
                  }}
                  className={inputClass}
                />
                <input
                  type="text"
                  placeholder="URL (/roles)"
                  value={item.href}
                  onChange={(e) => {
                    const next = [...settings.navItems];
                    next[idx] = { ...item, href: e.target.value };
                    setSettings({ ...settings, navItems: next });
                  }}
                  className={`${inputClass} sm:col-span-2`}
                />
                <input
                  type="text"
                  placeholder="Scroll sectionId"
                  value={item.sectionId || ""}
                  onChange={(e) => {
                    const next = [...settings.navItems];
                    next[idx] = {
                      ...item,
                      sectionId: e.target.value || undefined,
                    };
                    setSettings({ ...settings, navItems: next });
                  }}
                  className={inputClass}
                />
                <label className="flex items-center gap-1.5 text-xs text-platinum">
                  <input
                    type="checkbox"
                    checked={item.visible}
                    onChange={(e) => {
                      const next = [...settings.navItems];
                      next[idx] = { ...item, visible: e.target.checked };
                      setSettings({ ...settings, navItems: next });
                    }}
                    className="accent-gold"
                  />
                  <span>Visible</span>
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setSettings({
                      ...settings,
                      navItems: settings.navItems.filter((_, i) => i !== idx),
                    })
                  }
                  className="inline-flex justify-end text-red-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>

          <div className="glass-panel rounded-3xl p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-base font-bold text-pure">
                Footer Links
              </h3>
              <button
                type="button"
                onClick={() =>
                  setSettings({
                    ...settings,
                    footerLinks: [
                      ...settings.footerLinks,
                      {
                        id: `f-${Date.now()}`,
                        group: "Enterprise",
                        label: "New Page",
                        href: "/",
                        visible: true,
                      },
                    ],
                  })
                }
                className="rounded-full bg-electric px-3 py-1 text-xs font-semibold text-pure"
              >
                + Add Footer Link
              </button>
            </div>
            {settings.footerLinks.map((f, idx) => (
              <div
                key={f.id}
                className="grid gap-2 sm:grid-cols-5 items-center rounded-xl border border-pure/10 bg-midnight/40 p-3"
              >
                <select
                  value={f.group}
                  onChange={(e) => {
                    const next = [...settings.footerLinks];
                    next[idx] = {
                      ...f,
                      group: e.target.value as "Enterprise" | "Governance",
                    };
                    setSettings({ ...settings, footerLinks: next });
                  }}
                  className={inputClass}
                >
                  <option value="Enterprise">Enterprise</option>
                  <option value="Governance">Governance</option>
                </select>
                <input
                  type="text"
                  value={f.label}
                  onChange={(e) => {
                    const next = [...settings.footerLinks];
                    next[idx] = { ...f, label: e.target.value };
                    setSettings({ ...settings, footerLinks: next });
                  }}
                  className={inputClass}
                />
                <input
                  type="text"
                  value={f.href}
                  onChange={(e) => {
                    const next = [...settings.footerLinks];
                    next[idx] = { ...f, href: e.target.value };
                    setSettings({ ...settings, footerLinks: next });
                  }}
                  className={inputClass}
                />
                <label className="flex items-center gap-1.5 text-xs text-platinum">
                  <input
                    type="checkbox"
                    checked={f.visible}
                    onChange={(e) => {
                      const next = [...settings.footerLinks];
                      next[idx] = { ...f, visible: e.target.checked };
                      setSettings({ ...settings, footerLinks: next });
                    }}
                    className="accent-gold"
                  />
                  <span>Visible</span>
                </label>
                <button
                  type="button"
                  onClick={() =>
                    setSettings({
                      ...settings,
                      footerLinks: settings.footerLinks.filter(
                        (_, i) => i !== idx
                      ),
                    })
                  }
                  className="inline-flex justify-end text-red-300"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Theme & Homepage */}
      {subTab === "theme" && (
        <div className="glass-panel rounded-3xl p-6 space-y-5">
          <div className="grid gap-4 sm:grid-cols-4">
            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Primary Electric Accent
              </label>
              <input
                type="color"
                value={settings.theme.primaryColor}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    theme: { ...settings.theme, primaryColor: e.target.value },
                  })
                }
                className="h-10 w-full cursor-pointer rounded-xl border border-platinum/20 bg-space p-1"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Gold Accent
              </label>
              <input
                type="color"
                value={settings.theme.goldColor}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    theme: { ...settings.theme, goldColor: e.target.value },
                  })
                }
                className="h-10 w-full cursor-pointer rounded-xl border border-platinum/20 bg-space p-1"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Background Color
              </label>
              <input
                type="color"
                value={settings.theme.backgroundColor}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    theme: {
                      ...settings.theme,
                      backgroundColor: e.target.value,
                    },
                  })
                }
                className="h-10 w-full cursor-pointer rounded-xl border border-platinum/20 bg-space p-1"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Surface Color
              </label>
              <input
                type="color"
                value={settings.theme.surfaceColor}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    theme: { ...settings.theme, surfaceColor: e.target.value },
                  })
                }
                className="h-10 w-full cursor-pointer rounded-xl border border-platinum/20 bg-space p-1"
              />
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Opening Space Headline
              </label>
              <input
                type="text"
                value={settings.homepage.openingHeadline}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    homepage: {
                      ...settings.homepage,
                      openingHeadline: e.target.value,
                    },
                  })
                }
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Opening Scroll Subline
              </label>
              <input
                type="text"
                value={settings.homepage.openingSubline}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    homepage: {
                      ...settings.homepage,
                      openingSubline: e.target.value,
                    },
                  })
                }
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] uppercase text-platinum/75">
              Lobby Vision Statement
            </label>
            <input
              type="text"
              value={settings.homepage.lobbyStatement}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  homepage: {
                    ...settings.homepage,
                    lobbyStatement: e.target.value,
                  },
                })
              }
              className={inputClass}
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-pure">
            <input
              type="checkbox"
              checked={settings.homepage.showJourney}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  homepage: {
                    ...settings.homepage,
                    showJourney: e.target.checked,
                  },
                })
              }
              className="h-4 w-4 accent-gold"
            />
            <span>Enable 3D Earth-to-Lobby Journey on Homepage</span>
          </label>
        </div>
      )}

      {/* SEO, Sitemap & Robots */}
      {subTab === "seo" && (
        <div className="glass-panel rounded-3xl p-6 space-y-4">
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Default SEO Title
              </label>
              <input
                type="text"
                value={settings.seo.defaultTitle}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    seo: { ...settings.seo, defaultTitle: e.target.value },
                  })
                }
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Title Template (%s)
              </label>
              <input
                type="text"
                value={settings.seo.titleTemplate}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    seo: { ...settings.seo, titleTemplate: e.target.value },
                  })
                }
                className={inputClass}
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-[11px] uppercase text-platinum/75">
              Default Meta Description
            </label>
            <textarea
              rows={2}
              value={settings.seo.defaultDescription}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  seo: { ...settings.seo, defaultDescription: e.target.value },
                })
              }
              className={inputClass}
            />
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                SEO Keywords (comma separated)
              </label>
              <input
                type="text"
                value={keywordsInput}
                onChange={(e) => setKeywordsInput(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Canonical Base URL
              </label>
              <input
                type="url"
                value={settings.seo.canonicalBaseUrl}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    seo: { ...settings.seo, canonicalBaseUrl: e.target.value },
                  })
                }
                className={inputClass}
              />
            </div>
          </div>

          <div className="flex gap-2 items-end">
            <div className="flex-1">
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Default Open Graph Image
              </label>
              <input
                type="text"
                value={settings.seo.ogImage}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    seo: { ...settings.seo, ogImage: e.target.value },
                  })
                }
                className={inputClass}
              />
            </div>
            <button
              type="button"
              onClick={() => setMediaTarget("ogImage")}
              className="rounded-xl border border-gold/40 bg-gold/10 px-3.5 py-2 text-xs text-gold"
            >
              Pick Media
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-3 border-t border-pure/10 pt-4">
            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Robots Allow Paths
              </label>
              <input
                type="text"
                value={robotsAllowInput}
                onChange={(e) => setRobotsAllowInput(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Robots Disallow Paths
              </label>
              <input
                type="text"
                value={robotsDisallowInput}
                onChange={(e) => setRobotsDisallowInput(e.target.value)}
                className={inputClass}
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Extra Sitemap Paths
              </label>
              <input
                type="text"
                value={sitemapExtraInput}
                onChange={(e) => setSitemapExtraInput(e.target.value)}
                placeholder="/promo, /partners"
                className={inputClass}
              />
            </div>
          </div>
        </div>
      )}

      {/* Maintenance & Integrations */}
      {subTab === "maintenance" && (
        <div className="space-y-5">
          <div className="glass-panel rounded-3xl p-6 space-y-4">
            <label className="flex items-center gap-3 text-sm font-semibold text-pure">
              <input
                type="checkbox"
                checked={settings.maintenance.enabled}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    maintenance: {
                      ...settings.maintenance,
                      enabled: e.target.checked,
                    },
                  })
                }
                className="h-4 w-4 accent-gold"
              />
              <span>
                Enable Maintenance Mode (Public visitors see maintenance notice; signed-in Admins bypass)
              </span>
            </label>
            <input
              type="text"
              placeholder="Maintenance Title"
              value={settings.maintenance.title}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  maintenance: {
                    ...settings.maintenance,
                    title: e.target.value,
                  },
                })
              }
              className={inputClass}
            />
            <textarea
              rows={3}
              placeholder="Maintenance Message"
              value={settings.maintenance.message}
              onChange={(e) =>
                setSettings({
                  ...settings,
                  maintenance: {
                    ...settings.maintenance,
                    message: e.target.value,
                  },
                })
              }
              className={inputClass}
            />
          </div>

          <div className="glass-panel rounded-3xl p-6 space-y-4">
            <h3 className="font-display text-base font-bold text-pure">
              Analytics & Verified Integrations
            </h3>
            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                  Google Analytics / Tag ID (G-XXXX / GTM-XXXX)
                </label>
                <input
                  type="text"
                  placeholder="G-XXXXXXXXXX"
                  value={settings.integrations.googleAnalyticsId}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      integrations: {
                        ...settings.integrations,
                        googleAnalyticsId: e.target.value,
                      },
                    })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                  Google Site Verification Token
                </label>
                <input
                  type="text"
                  placeholder="verification-token"
                  value={settings.integrations.siteVerificationMeta}
                  onChange={(e) =>
                    setSettings({
                      ...settings,
                      integrations: {
                        ...settings.integrations,
                        siteVerificationMeta: e.target.value,
                      },
                    })
                  }
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                Trusted HTTPS Head Script URL (Super Admin Only — XSS Safe)
              </label>
              <input
                type="url"
                disabled={!isSuperAdmin}
                placeholder="https://analytics.example.com/script.js"
                value={settings.integrations.trustedHeadScriptUrl}
                onChange={(e) =>
                  setSettings({
                    ...settings,
                    integrations: {
                      ...settings.integrations,
                      trustedHeadScriptUrl: e.target.value,
                    },
                  })
                }
                className={inputClass}
              />
            </div>
          </div>
        </div>
      )}

      {/* Revisions Modal */}
      {showRevisions && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
        >
          <div className="w-full max-w-xl rounded-3xl border border-platinum/20 bg-space p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-pure">
                Settings Revision History
              </h3>
              <button
                type="button"
                onClick={() => setShowRevisions(false)}
                className="rounded-full border border-platinum/20 p-1.5 text-platinum"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {revisions.length === 0 ? (
              <p className="py-6 text-center text-xs text-platinum/70">
                No previous settings revisions yet.
              </p>
            ) : (
              <div className="max-h-80 overflow-y-auto space-y-2">
                {revisions.map((rev) => (
                  <div
                    key={rev.id}
                    className="flex items-center justify-between rounded-xl border border-pure/10 bg-midnight/50 p-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-pure">{rev.note}</p>
                      <p className="text-[11px] text-platinum/65">
                        {rev.createdBy} ·{" "}
                        {new Date(rev.createdAt).toLocaleString()}
                      </p>
                    </div>
                    {canManageSettings && (
                      <button
                        type="button"
                        onClick={() => restoreRevision(rev.id)}
                        className="rounded-full border border-gold/45 bg-gold/10 px-3 py-1 text-[11px] font-semibold text-gold hover:bg-gold hover:text-space"
                      >
                        Restore
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <MediaPickerModal
        open={Boolean(mediaTarget)}
        onClose={() => setMediaTarget(null)}
        acceptFilter="image"
        defaultFolder={mediaTarget === "ogImage" ? "seo" : "icons"}
        onSelect={(asset) => {
          if (mediaTarget === "logo") {
            setSettings({ ...settings, logoUrl: asset.url });
          } else if (mediaTarget === "favicon") {
            setSettings({ ...settings, faviconUrl: asset.url });
          } else if (mediaTarget === "ogImage") {
            setSettings({
              ...settings,
              seo: { ...settings.seo, ogImage: asset.url },
            });
          }
        }}
      />
    </form>
  );
}
