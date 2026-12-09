"use client";

import React, { useCallback, useEffect, useState } from "react";
import {
  Activity,
  Ban,
  CheckCircle2,
  Crown,
  Pencil,
  Plus,
  Search,
  Shield,
  Trash2,
  X,
} from "lucide-react";
import {
  ROLE_DEFAULT_PERMISSIONS,
  type AdminPermission,
  type AdminRole,
  type AdminUser,
  type AuditLogEntry,
} from "@/lib/cms-types";
import {
  ConfirmDialog,
  type ActiveAdminSessionUser,
} from "@/components/admin/AdminShared";

const ALL_PERMISSIONS: Array<{ id: AdminPermission; label: string }> = [
  { id: "manage_content", label: "Manage Content & Drafts" },
  { id: "publish_content", label: "Publish & Schedule" },
  { id: "manage_pages", label: "Manage Pages" },
  { id: "manage_media", label: "Manage Media Library" },
  { id: "manage_settings", label: "Manage Website Settings" },
  { id: "manage_seo", label: "Manage SEO & Robots" },
  { id: "manage_inquiries", label: "Manage Inquiries" },
  { id: "view_analytics", label: "View Analytics" },
  { id: "view_audit_logs", label: "View Audit Logs" },
  { id: "manage_users", label: "Manage Users (Critical)" },
];

export function UsersRbacTab({
  currentUser,
  onToast,
}: {
  currentUser: ActiveAdminSessionUser | null;
  onToast: (t: { type: "ok" | "err"; text: string }) => void;
}) {
  const [users, setUsers] = useState<AdminUser[]>([]);
  const [query, setQuery] = useState("");
  const [roleFilter, setRoleFilter] = useState<"all" | AdminRole>("all");
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [editing, setEditing] = useState<{
    id?: string;
    email: string;
    fullName: string;
    role: AdminRole;
    permissions: AdminPermission[];
    status: "active" | "suspended";
    password: string;
  } | null>(null);
  const [activityUser, setActivityUser] = useState<AdminUser | null>(null);
  const [userLogs, setUserLogs] = useState<AuditLogEntry[]>([]);
  const [confirmDelete, setConfirmDelete] = useState<AdminUser | null>(null);

  const isSuperAdmin = currentUser?.role === "super_admin";

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/admin/users", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.ok) {
        setUsers(data.users || []);
      } else {
        onToast({ type: "err", text: data.message || "Could not load users." });
      }
    } catch {
      onToast({ type: "err", text: "Network error loading users." });
    } finally {
      setLoading(false);
    }
  }, [onToast]);

  useEffect(() => {
    load();
  }, [load]);

  const openEditor = (user?: AdminUser) => {
    if (user) {
      setEditing({
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        permissions: [...user.permissions],
        status: user.status,
        password: "",
      });
    } else {
      setEditing({
        email: "",
        fullName: "",
        role: "editor",
        permissions: [...ROLE_DEFAULT_PERMISSIONS.editor],
        status: "active",
        password: "",
      });
    }
  };

  const saveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...editing,
          password: editing.password || undefined,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        onToast({ type: "ok", text: `Saved user "${data.user.email}".` });
        setEditing(null);
        await load();
      } else {
        onToast({ type: "err", text: data.message || "Could not save user." });
      }
    } catch {
      onToast({ type: "err", text: "Network error saving user." });
    } finally {
      setSaving(false);
    }
  };

  const toggleSuspend = async (u: AdminUser) => {
    const nextStatus = u.status === "active" ? "suspended" : "active";
    const res = await fetch(`/api/admin/users/${encodeURIComponent(u.id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      onToast({ type: "ok", text: `${u.email} is now ${nextStatus}.` });
      await load();
    } else {
      onToast({ type: "err", text: data.message || "Status update failed." });
    }
  };

  const deleteUser = async (u: AdminUser) => {
    const res = await fetch(`/api/admin/users/${encodeURIComponent(u.id)}`, {
      method: "DELETE",
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      onToast({ type: "ok", text: `Deleted user "${u.email}".` });
      setConfirmDelete(null);
      await load();
    } else {
      onToast({ type: "err", text: data.message || "Delete failed." });
    }
  };

  const viewActivity = async (u: AdminUser) => {
    setActivityUser(u);
    const res = await fetch("/api/admin/audit", { cache: "no-store" });
    const data = await res.json();
    if (res.ok && data.ok) {
      setUserLogs(
        (data.logs || []).filter(
          (l: AuditLogEntry) => l.actorEmail === u.email
        )
      );
    }
  };

  const filtered = users.filter(
    (u) =>
      (roleFilter === "all" || u.role === roleFilter) &&
      (!query.trim() ||
        u.email.toLowerCase().includes(query.toLowerCase()) ||
        u.fullName.toLowerCase().includes(query.toLowerCase()))
  );

  const inputClass =
    "w-full rounded-xl border border-platinum/20 bg-space/85 px-3.5 py-2 text-xs text-pure placeholder:text-platinum/40 focus:border-electric focus:outline-none";

  return (
    <div className="space-y-5">
      <div className="glass-panel rounded-2xl p-5 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 rounded-xl border border-platinum/20 bg-space/70 px-3 py-2">
            <Search className="h-4 w-4 text-platinum/60" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search users by name or email..."
              className="w-52 bg-transparent text-xs text-pure placeholder:text-platinum/45 focus:outline-none"
            />
          </div>
          <select
            aria-label="Filter by role"
            value={roleFilter}
            onChange={(e) => setRoleFilter(e.target.value as "all" | AdminRole)}
            className="rounded-xl border border-platinum/20 bg-space/85 px-3 py-2 text-xs text-pure"
          >
            <option value="all">All Roles</option>
            <option value="super_admin">Super Admin</option>
            <option value="admin">Admin</option>
            <option value="editor">Editor</option>
            <option value="viewer">Viewer</option>
          </select>
        </div>

        {isSuperAdmin ? (
          <button
            type="button"
            onClick={() => openEditor()}
            className="inline-flex items-center gap-1.5 rounded-full bg-gold px-5 py-2 text-xs font-bold uppercase tracking-wider text-space hover:opacity-90 transition"
          >
            <Plus className="h-4 w-4" />
            <span>Add User</span>
          </button>
        ) : (
          <span className="rounded-full border border-gold/35 bg-gold/10 px-3.5 py-1.5 text-[11px] text-gold">
            Only Super Admin can add or modify admin accounts
          </span>
        )}
      </div>

      {loading ? (
        <div className="glass-panel rounded-2xl p-10 text-center text-xs text-platinum">
          Loading users & RBAC permissions...
        </div>
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {filtered.map((u) => (
            <div
              key={u.id}
              className={`gradient-border-card p-5 flex flex-col justify-between ${
                u.status === "suspended" ? "opacity-60" : ""
              }`}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                      u.role === "super_admin"
                        ? "border-gold/50 bg-gold/15 text-gold"
                        : u.role === "admin"
                        ? "border-electric/50 bg-electric/15 text-[#9bc0ff]"
                        : "border-pure/20 bg-pure/5 text-platinum"
                    }`}
                  >
                    {u.role === "super_admin" ? (
                      <Crown className="h-3 w-3" />
                    ) : (
                      <Shield className="h-3 w-3" />
                    )}
                    <span>{u.role.replace("_", " ")}</span>
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                      u.status === "active"
                        ? "bg-emerald-500/15 text-emerald-300 border border-emerald-400/35"
                        : "bg-red-500/15 text-red-300 border border-red-400/35"
                    }`}
                  >
                    {u.status}
                  </span>
                </div>

                <h3 className="mt-3 font-display text-lg font-bold text-pure">
                  {u.fullName}
                </h3>
                <p className="text-xs font-mono text-electric">{u.email}</p>
                <p className="mt-2 text-[11px] text-platinum/65">
                  Last login:{" "}
                  {u.lastLoginAt
                    ? new Date(u.lastLoginAt).toLocaleString()
                    : "Never"}
                </p>

                <div className="mt-3 flex flex-wrap gap-1.5">
                  {u.permissions.slice(0, 5).map((perm) => (
                    <span
                      key={perm}
                      className="rounded-md border border-pure/10 bg-space/70 px-2 py-0.5 text-[10px] text-platinum/75"
                    >
                      {perm}
                    </span>
                  ))}
                  {u.permissions.length > 5 && (
                    <span className="text-[10px] text-gold">
                      +{u.permissions.length - 5} more
                    </span>
                  )}
                </div>
              </div>

              <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-pure/10 pt-3">
                <button
                  type="button"
                  onClick={() => viewActivity(u)}
                  className="inline-flex items-center gap-1 text-xs text-platinum hover:text-gold"
                >
                  <Activity className="h-3.5 w-3.5" />
                  <span>Activity</span>
                </button>

                {isSuperAdmin && (
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => toggleSuspend(u)}
                      className="inline-flex items-center gap-1 rounded-full border border-pure/15 px-3 py-1 text-xs text-platinum hover:border-gold hover:text-gold"
                    >
                      {u.status === "active" ? (
                        <>
                          <Ban className="h-3 w-3" />
                          <span>Suspend</span>
                        </>
                      ) : (
                        <>
                          <CheckCircle2 className="h-3 w-3" />
                          <span>Activate</span>
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => openEditor(u)}
                      className="inline-flex items-center gap-1 rounded-full border border-electric/40 bg-electric/10 px-3 py-1 text-xs text-[#9bc0ff] hover:bg-electric hover:text-pure"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Edit</span>
                    </button>
                    {u.email !== currentUser?.email && (
                      <button
                        type="button"
                        aria-label={`Delete ${u.email}`}
                        onClick={() => setConfirmDelete(u)}
                        className="rounded-full border border-red-400/30 p-1.5 text-red-300 hover:bg-red-500/20"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* User Editor Modal */}
      {editing && (
        <div
          role="dialog"
          aria-modal="true"
          className="!mt-0 fixed inset-0 z-[110] flex items-start justify-center overflow-y-auto bg-black/80 p-4 sm:items-center backdrop-blur-md"
        >
          <form
            onSubmit={saveUser}
            className="glass-panel-gold my-auto w-full max-w-xl rounded-3xl p-6 md:p-8 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-xl font-bold text-pure">
                {editing.id ? "Edit User & Permissions" : "Create Admin / Team User"}
              </h2>
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-full border border-platinum/20 p-2 text-platinum"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={editing.fullName}
                  onChange={(e) =>
                    setEditing({ ...editing, fullName: e.target.value })
                  }
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                  Email Address
                </label>
                <input
                  type="email"
                  required
                  disabled={Boolean(editing.id)}
                  value={editing.email}
                  onChange={(e) =>
                    setEditing({ ...editing, email: e.target.value })
                  }
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                  RBAC Role
                </label>
                <select
                  value={editing.role}
                  onChange={(e) => {
                    const role = e.target.value as AdminRole;
                    setEditing({
                      ...editing,
                      role,
                      permissions: [...ROLE_DEFAULT_PERMISSIONS[role]],
                    });
                  }}
                  className={inputClass}
                >
                  <option value="super_admin">Super Admin (Full Control)</option>
                  <option value="admin">Admin (Permission Scoped)</option>
                  <option value="editor">Editor (Manage Content)</option>
                  <option value="viewer">Viewer (Read-Only)</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] uppercase text-platinum/75">
                  {editing.id ? "New Password (Optional)" : "Password (Min 8 chars)"}
                </label>
                <input
                  type="password"
                  required={!editing.id}
                  minLength={editing.id ? undefined : 8}
                  value={editing.password}
                  onChange={(e) =>
                    setEditing({ ...editing, password: e.target.value })
                  }
                  placeholder={editing.id ? "Leave blank to keep existing" : "••••••••"}
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-[11px] uppercase text-platinum/75">
                Granular Permissions
              </label>
              <div className="grid gap-2 sm:grid-cols-2">
                {ALL_PERMISSIONS.map((perm) => {
                  const checked =
                    editing.role === "super_admin" ||
                    editing.permissions.includes(perm.id);
                  return (
                    <label
                      key={perm.id}
                      className="flex items-center gap-2 rounded-xl border border-pure/10 bg-space/60 px-3 py-2 text-xs text-platinum"
                    >
                      <input
                        type="checkbox"
                        disabled={editing.role === "super_admin"}
                        checked={checked}
                        onChange={() => {
                          const next = editing.permissions.includes(perm.id)
                            ? editing.permissions.filter((p) => p !== perm.id)
                            : [...editing.permissions, perm.id];
                          setEditing({ ...editing, permissions: next });
                        }}
                        className="h-3.5 w-3.5 accent-gold"
                      />
                      <span>{perm.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2">
              <button
                type="button"
                onClick={() => setEditing(null)}
                className="rounded-full border border-platinum/20 px-4 py-2 text-xs text-platinum"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="rounded-full bg-gold px-5 py-2 text-xs font-bold uppercase tracking-wider text-space"
              >
                {saving ? "Saving..." : "Save User"}
              </button>
            </div>
          </form>
        </div>
      )}

      {/* User Activity Modal */}
      {activityUser && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/80 p-4 backdrop-blur-md"
        >
          <div className="w-full max-w-xl rounded-3xl border border-platinum/20 bg-space p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="font-display text-lg font-bold text-pure">
                Activity: {activityUser.fullName}
              </h3>
              <button
                type="button"
                onClick={() => setActivityUser(null)}
                className="rounded-full border border-platinum/20 p-1.5 text-platinum"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {userLogs.length === 0 ? (
              <p className="py-6 text-center text-xs text-platinum/70">
                No logged activity for {activityUser.email} yet.
              </p>
            ) : (
              <div className="max-h-80 overflow-y-auto space-y-2">
                {userLogs.map((l) => (
                  <div
                    key={l.id}
                    className="rounded-xl border border-pure/10 bg-midnight/50 p-3 text-xs"
                  >
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-pure">{l.summary}</span>
                      <span className="font-mono text-[10px] text-gold">
                        {l.action}
                      </span>
                    </div>
                    <p className="mt-1 text-[10px] text-platinum/60">
                      {new Date(l.createdAt).toLocaleString()} · IP:{" "}
                      {l.ipAddress || "unknown"}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmDelete)}
        title="Delete User Permanently?"
        message={`Remove administrator/user "${confirmDelete?.email}"? They will lose access immediately.`}
        confirmLabel="Delete User"
        danger
        onCancel={() => setConfirmDelete(null)}
        onConfirm={() => confirmDelete && deleteUser(confirmDelete)}
      />
    </div>
  );
}
