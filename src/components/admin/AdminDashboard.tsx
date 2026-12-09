"use client";

import React, { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import {
  Activity,
  AlertTriangle,
  ArrowDown,
  ArrowUp,
  BarChart3,
  Briefcase,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  Crown,
  Database,
  Eye,
  EyeOff,
  ExternalLink,
  FileText,
  FolderOpen,
  Image as ImageIcon,
  ImagePlus,
  Layers,
  LayoutDashboard,
  Lock,
  LogOut,
  Mail,
  Menu,
  Moon,
  Pencil,
  Plus,
  Radio,
  RefreshCw,
  Save,
  Settings,
  Shield,
  ShieldCheck,
  Sparkles,
  Sun,
  Trash2,
  UserCog,
  Users,
  X,
} from "lucide-react";
import type { SealedLiveQuery } from "@neon/realtime/client";
import type {
  BusinessDivision,
  DivisionClassification,
  ProjectStatus,
  RoleCategory,
} from "@/config/company";
import type {
  ContactInquiry,
  InquiryStatus,
  ManagedDivision,
  ManagedProject,
  ManagedRole,
} from "@/lib/db";
import type { MailConfigSummary } from "@/lib/mail";
import type { NeonServiceStatus } from "@/lib/neon";
import { NavistaraLogo } from "@/components/ui/NavistaraLogo";
import { AdminMailTab } from "@/components/admin/AdminMailTab";
import {
  type ActiveAdminSessionUser,
  canAccess,
  ConfirmDialog,
  MediaPickerModal,
} from "@/components/admin/AdminShared";
import { ImageEditorModal } from "@/components/admin/ImageEditorModal";
import { OverviewAnalyticsTab } from "@/components/admin/OverviewAnalyticsTab";
import { WebsiteAnalyticsTab } from "@/components/admin/WebsiteAnalyticsTab";
import { SectionsCmsTab } from "@/components/admin/SectionsCmsTab";
import { PagesTab } from "@/components/admin/PagesTab";
import { MediaLibraryTab } from "@/components/admin/MediaLibraryTab";
import { UsersRbacTab } from "@/components/admin/UsersRbacTab";
import { SettingsSeoTab } from "@/components/admin/SettingsSeoTab";
import { SecurityLogsTab } from "@/components/admin/SecurityLogsTab";

export type AdminTabId =
  | "overview"
  | "analytics"
  | "sections"
  | "pages"
  | "media"
  | "divisions"
  | "projects"
  | "roles"
  | "mail"
  | "users"
  | "settings"
  | "audit";

interface AdminDashboardProps {
  initialSessionEmail: string | null;
  initialUser?: ActiveAdminSessionUser | null;
  authConfigured: boolean;
  dbConfigured: boolean;
  neonStatus?: NeonServiceStatus;
}

interface AiGatewayUiState {
  configured: boolean;
  totalCount: number;
  enabledModels: Array<{ id: string; name: string; ownedBy: string }>;
  unavailableReason: string | null;
  recoveryUrl: string | null;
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
    projectUrl: null,
    sortOrder: nextSort,
    isPublished: true,
  };
}

function emptyRole(nextSort: number): ManagedRole {
  return {
    id: "",
    name: "",
    roleTitle: "",
    category: "employee",
    department: "",
    responsibilities: "",
    photoUrl: null,
    accentHex: "#397BFF",
    sortOrder: nextSort,
    isPublished: true,
  };
}

export function AdminDashboard({
  initialSessionEmail,
  initialUser = null,
  authConfigured,
  dbConfigured: initialDbConfigured,
  neonStatus,
}: AdminDashboardProps) {
  const [sessionEmail, setSessionEmail] = useState<string | null>(
    initialSessionEmail
  );
  const [currentUser, setCurrentUser] =
    useState<ActiveAdminSessionUser | null>(initialUser);
  const [dbConfigured, setDbConfigured] = useState(initialDbConfigured);

  // Login form state
  const [emailInput, setEmailInput] = useState("");
  const [passwordInput, setPasswordInput] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loginBusy, setLoginBusy] = useState(false);
  const [loginError, setLoginError] = useState<string | null>(null);

  // CMS & Shell State
  const [activeTab, setActiveTab] = useState<AdminTabId>("overview");
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [lightMode, setLightMode] = useState(false);
  const [roleMediaOpen, setRoleMediaOpen] = useState(false);
  const [roleEditorTarget, setRoleEditorTarget] = useState<{
    file?: File | null;
    url?: string | null;
  } | null>(null);
  const [confirmState, setConfirmState] = useState<{
    open: boolean;
    title: string;
    message: string;
    confirmLabel?: string;
    danger?: boolean;
    onConfirm: () => Promise<void> | void;
  } | null>(null);
  const [roleFilter, setRoleFilter] = useState<"all" | RoleCategory>("all");
  const [divisions, setDivisions] = useState<ManagedDivision[]>([]);
  const [projects, setProjects] = useState<ManagedProject[]>([]);
  const [roles, setRoles] = useState<ManagedRole[]>([]);
  const [inquiries, setInquiries] = useState<ContactInquiry[]>([]);
  const [mailConfig, setMailConfig] = useState<MailConfigSummary | null>(null);
  const [sealedInquiriesQuery, setSealedInquiriesQuery] =
    useState<SealedLiveQuery<ContactInquiry> | null>(null);
  const [loadingInquiries, setLoadingInquiries] = useState(false);
  const [loadingCards, setLoadingCards] = useState(false);
  const [toast, setToast] = useState<{
    type: "ok" | "err";
    text: string;
  } | null>(null);

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("navistara-admin-theme");
      if (saved === "light") setLightMode(true);
    } catch {
      // ignore storage errors
    }
  }, []);

  const toggleLightMode = () => {
    setLightMode((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(
          "navistara-admin-theme",
          next ? "light" : "dark"
        );
      } catch {
        // ignore storage errors
      }
      return next;
    });
  };

  // Editors
  const [editingDivision, setEditingDivision] =
    useState<ManagedDivision | null>(null);
  const [divisionHighlightsText, setDivisionHighlightsText] = useState("");
  const [editingProject, setEditingProject] = useState<ManagedProject | null>(
    null
  );
  const [projectObjectivesText, setProjectObjectivesText] = useState("");
  const [editingRole, setEditingRole] = useState<ManagedRole | null>(null);
  const [saving, setSaving] = useState(false);

  // Neon AI Gateway state
  const [aiStatus, setAiStatus] = useState<AiGatewayUiState | null>(null);
  const [selectedAiModel, setSelectedAiModel] = useState<string>("gpt-5-mini");
  const [aiDrafting, setAiDrafting] = useState(false);
  const [aiNotice, setAiNotice] = useState<{
    text: string;
    recoveryUrl?: string | null;
  } | null>(null);

  const loadAiModels = useCallback(async () => {
    try {
      const res = await fetch("/api/admin/ai/models", { cache: "no-store" });
      if (!res.ok) return;
      const data = await res.json();
      if (data.ok) {
        setAiStatus({
          configured: Boolean(data.configured),
          totalCount: Number(data.totalCount ?? 0),
          enabledModels: Array.isArray(data.enabledModels)
            ? data.enabledModels
            : [],
          unavailableReason: data.unavailableReason ?? null,
          recoveryUrl: data.recoveryUrl ?? null,
        });
        if (
          Array.isArray(data.enabledModels) &&
          data.enabledModels.length > 0
        ) {
          setSelectedAiModel(data.enabledModels[0].id);
        }
      }
    } catch {
      // ignore transient AI status check errors
    }
  }, []);

  const loadCards = useCallback(async () => {
    setLoadingCards(true);
    try {
      const res = await fetch("/api/admin/cards", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.ok) {
        setDivisions(data.divisions || []);
        setProjects(data.projects || []);
        setRoles(data.roles || []);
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

  const loadInquiries = useCallback(async () => {
    setLoadingInquiries(true);
    try {
      const res = await fetch("/api/admin/inquiries", { cache: "no-store" });
      const data = await res.json();
      if (res.ok && data.ok) {
        setInquiries(Array.isArray(data.inquiries) ? data.inquiries : []);
        setMailConfig(data.mailConfig ?? null);
        setSealedInquiriesQuery(data.sealedInquiriesQuery ?? null);
      }
    } catch {
      // ignore transient network errors on background mail load
    } finally {
      setLoadingInquiries(false);
    }
  }, []);

  useEffect(() => {
    if (sessionEmail) {
      loadCards();
      loadInquiries();
      loadAiModels();
      if (!currentUser) {
        fetch("/api/admin/session", { cache: "no-store" })
          .then((r) => (r.ok ? r.json() : null))
          .then((data) => {
            if (data?.authenticated && data.user) {
              setCurrentUser(data.user);
            }
          })
          .catch(() => {});
      }
    }
  }, [sessionEmail, currentUser, loadCards, loadInquiries, loadAiModels]);

  const handleInquiryStatusChange = async (
    id: string,
    status: InquiryStatus
  ) => {
    const res = await fetch(`/api/admin/inquiries/${encodeURIComponent(id)}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      setInquiries((prev) =>
        prev.map((item) => (item.id === id ? data.inquiry : item))
      );
      setToast({ type: "ok", text: `Inquiry marked as ${status}.` });
    } else {
      setToast({
        type: "err",
        text: data.message || "Could not update inquiry status.",
      });
    }
  };

  const handleInquiryDelete = async (id: string, senderName: string) => {
    setConfirmState({
      open: true,
      title: "Delete Inquiry",
      message: `Delete inquiry from "${senderName}" permanently?`,
      confirmLabel: "Delete Inquiry",
      danger: true,
      onConfirm: async () => {
        setConfirmState(null);
        const res = await fetch(`/api/admin/inquiries/${encodeURIComponent(id)}`, {
          method: "DELETE",
        });
        const data = await res.json();
        if (res.ok && data.ok) {
          setInquiries((prev) => prev.filter((item) => item.id !== id));
          setToast({ type: "ok", text: `Deleted inquiry from "${senderName}".` });
        } else {
          setToast({
            type: "err",
            text: data.message || "Could not delete inquiry.",
          });
        }
      },
    });
  };

  const draftWithAi = async (
    kind: "role" | "division" | "project",
    context: Record<string, string | undefined>,
    onText: (text: string) => void
  ) => {
    setAiNotice(null);
    setAiDrafting(true);
    try {
      const res = await fetch("/api/admin/ai/draft", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          kind,
          model: selectedAiModel,
          context,
        }),
      });
      const data = await res.json();
      if (res.ok && data.ok && typeof data.text === "string") {
        onText(data.text);
        setToast({
          type: "ok",
          text: `Drafted copy via Neon AI Gateway (${data.model}).`,
        });
      } else {
        setAiNotice({
          text: data.message || "AI Gateway draft unavailable.",
          recoveryUrl: data.recoveryUrl ?? null,
        });
      }
    } catch {
      setAiNotice({
        text: "Network error while contacting Neon AI Gateway.",
      });
    } finally {
      setAiDrafting(false);
    }
  };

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
        if (data.user) {
          setCurrentUser(data.user);
        }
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
    setCurrentUser(null);
    setDivisions([]);
    setProjects([]);
    setRoles([]);
    setInquiries([]);
    setSealedInquiriesQuery(null);
  };

  const openDivisionEditor = (div: ManagedDivision) => {
    setAiNotice(null);
    setEditingDivision({ ...div });
    setDivisionHighlightsText((div.highlights || []).join("\n"));
  };

  const openProjectEditor = (proj: ManagedProject) => {
    setAiNotice(null);
    setEditingProject({ ...proj });
    setProjectObjectivesText((proj.objectives || []).join("\n"));
  };

  const openRoleEditor = (role: ManagedRole) => {
    setAiNotice(null);
    setEditingRole({ ...role });
  };

  const notifyDivisionSync = () => {
    try {
      if (typeof BroadcastChannel !== "undefined") {
        const ch = new BroadcastChannel("navistara_cms_sync");
        ch.postMessage("divisions");
        ch.close();
      }
    } catch {
      // BroadcastChannel optional
    }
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
        notifyDivisionSync();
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

  const removeDivision = (id: string, name: string) => {
    setConfirmState({
      open: true,
      title: "Delete Division Card",
      message: `Delete division card "${name}" permanently?`,
      confirmLabel: "Delete Division",
      danger: true,
      onConfirm: async () => {
        setConfirmState(null);
        setToast(null);
        const res = await fetch(
          `/api/admin/divisions/${encodeURIComponent(id)}`,
          {
            method: "DELETE",
          }
        );
        const data = await res.json();
        if (res.ok && data.ok) {
          setToast({ type: "ok", text: `Deleted division "${name}".` });
          notifyDivisionSync();
          await loadCards();
        } else {
          setToast({ type: "err", text: data.message || "Delete failed." });
        }
      },
    });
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
      notifyDivisionSync();
      await loadCards();
    } else {
      setToast({ type: "err", text: data.message || "Update failed." });
    }
  };

  const moveDivisionOrder = async (index: number, delta: -1 | 1) => {
    const targetIdx = index + delta;
    if (targetIdx < 0 || targetIdx >= divisions.length) return;
    const current = divisions[index];
    const neighbor = divisions[targetIdx];
    const currentOrder = Number(current.sortOrder) || index + 1;
    const neighborOrder = Number(neighbor.sortOrder) || targetIdx + 1;
    const nextCurrentOrder =
      currentOrder === neighborOrder ? targetIdx + 1 : neighborOrder;
    const nextNeighborOrder =
      currentOrder === neighborOrder ? index + 1 : currentOrder;

    setToast(null);
    try {
      const [resA, resB] = await Promise.all([
        fetch("/api/admin/divisions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...current, sortOrder: nextCurrentOrder }),
        }),
        fetch("/api/admin/divisions", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ ...neighbor, sortOrder: nextNeighborOrder }),
        }),
      ]);
      if (resA.ok && resB.ok) {
        setToast({ type: "ok", text: `Reordered division "${current.name}".` });
        notifyDivisionSync();
        await loadCards();
      } else {
        setToast({ type: "err", text: "Failed to reorder divisions." });
      }
    } catch {
      setToast({ type: "err", text: "Network error while reordering." });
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

  const removeProject = (id: string, title: string) => {
    setConfirmState({
      open: true,
      title: "Delete Innovation Project",
      message: `Delete project card "${title}" permanently?`,
      confirmLabel: "Delete Project",
      danger: true,
      onConfirm: async () => {
        setConfirmState(null);
        setToast(null);
        const res = await fetch(
          `/api/admin/projects/${encodeURIComponent(id)}`,
          {
            method: "DELETE",
          }
        );
        const data = await res.json();
        if (res.ok && data.ok) {
          setToast({ type: "ok", text: `Deleted project "${title}".` });
          await loadCards();
        } else {
          setToast({ type: "err", text: data.message || "Delete failed." });
        }
      },
    });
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

  const saveRole = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingRole) return;
    setSaving(true);
    setToast(null);
    try {
      const res = await fetch("/api/admin/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(editingRole),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setEditingRole(null);
        setToast({
          type: "ok",
          text: `Saved role for "${data.role.name}". Website Roles page updated.`,
        });
        await loadCards();
      } else {
        setToast({
          type: "err",
          text: data.message || "Could not save role card.",
        });
      }
    } catch {
      setToast({ type: "err", text: "Network error while saving role." });
    } finally {
      setSaving(false);
    }
  };

  const removeRole = (id: string, name: string) => {
    setConfirmState({
      open: true,
      title: "Delete Role Profile",
      message: `Delete role profile "${name}" permanently?`,
      confirmLabel: "Delete Role",
      danger: true,
      onConfirm: async () => {
        setConfirmState(null);
        setToast(null);
        const res = await fetch(`/api/admin/roles/${encodeURIComponent(id)}`, {
          method: "DELETE",
        });
        const data = await res.json();
        if (res.ok && data.ok) {
          setToast({ type: "ok", text: `Deleted role "${name}".` });
          await loadCards();
        } else {
          setToast({ type: "err", text: data.message || "Delete failed." });
        }
      },
    });
  };

  const toggleRoleVisibility = async (role: ManagedRole) => {
    setToast(null);
    const res = await fetch("/api/admin/roles", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...role, isPublished: !role.isPublished }),
    });
    const data = await res.json();
    if (res.ok && data.ok) {
      setToast({
        type: "ok",
        text: `${role.name} is now ${
          !role.isPublished ? "visible on the live site" : "hidden from public view"
        }.`,
      });
      await loadCards();
    } else {
      setToast({ type: "err", text: data.message || "Update failed." });
    }
  };

  const handleRolePhotoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !editingRole) return;
    setToast(null);
    setRoleEditorTarget({ file });
    e.target.value = "";
  };

  const loadExampleRoles = async () => {
    setToast(null);
    setSaving(true);
    try {
      const res = await fetch("/api/admin/cards", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "seed_example_roles" }),
      });
      const data = await res.json();
      if (res.ok && data.ok) {
        setDivisions(data.divisions || []);
        setProjects(data.projects || []);
        setRoles(data.roles || []);
        setToast({
          type: "ok",
          text: "Example company roles synced to Admin Console and live front page.",
        });
      } else {
        setToast({
          type: "err",
          text: data.message || "Could not load example roles.",
        });
      }
    } catch {
      setToast({ type: "err", text: "Network error while loading example roles." });
    } finally {
      setSaving(false);
    }
  };

  const resetDefaults = () => {
    setConfirmState({
      open: true,
      title: "Restore Card Defaults",
      message:
        "Reset all Business Ecosystem, Innovation & Company Role cards back to initial defaults?",
      confirmLabel: "Restore Defaults",
      danger: true,
      onConfirm: async () => {
        setConfirmState(null);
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
          setRoles(data.roles || []);
          setToast({
            type: "ok",
            text: "Cards and roles restored to default configuration.",
          });
        } else {
          setToast({ type: "err", text: data.message || "Reset failed." });
        }
      },
    });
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

  const unreadInquiries = inquiries.filter((i) => i.status === "unread").length;
  const canEditCards = canAccess(currentUser, "manage_content");

  const navGroups: Array<{
    group: string;
    items: Array<{
      id: AdminTabId;
      label: string;
      icon: React.ComponentType<{ className?: string }>;
      badge?: number;
      hidden?: boolean;
    }>;
  }> = [
    {
      group: "Control Center",
      items: [
        { id: "overview", label: "Overview & Analytics", icon: LayoutDashboard },
        { id: "analytics", label: "Website Analytics", icon: BarChart3 },
        { id: "sections", label: "Sections CMS", icon: Layers },
        { id: "pages", label: "Pages & Slugs", icon: FileText },
        { id: "media", label: "Media Library", icon: FolderOpen },
      ],
    },
    {
      group: "Collections",
      items: [
        {
          id: "divisions",
          label: "Business Ecosystem",
          icon: Layers,
          badge: divisions.length,
        },
        {
          id: "projects",
          label: "Innovation Projects",
          icon: Sparkles,
          badge: projects.length,
        },
        {
          id: "roles",
          label: "Company Roles",
          icon: Users,
          badge: roles.length,
        },
        {
          id: "mail",
          label: "Mail & Inquiries",
          icon: Mail,
          badge: unreadInquiries > 0 ? unreadInquiries : undefined,
        },
      ],
    },
    {
      group: "Administration",
      items: [
        {
          id: "users",
          label: "Users & RBAC",
          icon: UserCog,
          hidden: currentUser ? !canAccess(currentUser, "manage_users") : false,
        },
        { id: "settings", label: "Settings & SEO", icon: Settings },
        { id: "audit", label: "Audit Logs & Trash", icon: Shield },
      ],
    },
  ];

  const renderSidebarNav = (mobile = false) => (
    <nav className="flex-1 space-y-5 overflow-y-auto px-3 py-4">
      {navGroups.map((group) => {
        const visibleItems = group.items.filter((i) => !i.hidden);
        if (visibleItems.length === 0) return null;
        return (
          <div key={group.group} className="space-y-1">
            {(!sidebarCollapsed || mobile) && (
              <div className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-[0.2em] text-platinum/50">
                {group.group}
              </div>
            )}
            {visibleItems.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  title={item.label}
                  onClick={() => {
                    setActiveTab(item.id);
                    setMobileMenuOpen(false);
                  }}
                  className={`w-full flex items-center justify-between gap-2.5 rounded-2xl px-3 py-2.5 text-xs font-medium transition ${
                    isActive
                      ? "bg-electric text-pure shadow-[0_0_20px_rgba(57,123,255,0.28)]"
                      : "text-platinum/80 hover:bg-pure/5 hover:text-pure"
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <Icon className="h-4 w-4 shrink-0" />
                    {(!sidebarCollapsed || mobile) && (
                      <span className="truncate">{item.label}</span>
                    )}
                  </span>
                  {(!sidebarCollapsed || mobile) &&
                    typeof item.badge === "number" && (
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          item.id === "mail" && unreadInquiries > 0
                            ? "bg-gold text-space"
                            : isActive
                            ? "bg-pure/20 text-pure"
                            : "bg-pure/10 text-platinum"
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                </button>
              );
            })}
          </div>
        );
      })}
    </nav>
  );

  return (
    <div
      className={`min-h-screen bg-space text-pure flex ${
        lightMode ? "admin-light-theme" : ""
      }`}
    >
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:flex flex-col shrink-0 border-r border-platinum/15 bg-midnight/40 transition-all duration-200 print:hidden ${
          sidebarCollapsed ? "w-20" : "w-64"
        }`}
      >
        <div className="flex items-center justify-between gap-2 border-b border-platinum/15 px-4 py-4">
          <div className="flex items-center gap-2.5 min-w-0">
            <NavistaraLogo size={36} glow />
            {!sidebarCollapsed && (
              <div className="min-w-0">
                <p className="truncate font-display text-sm font-bold text-pure">
                  Navistara CMS
                </p>
                <p className="truncate text-[10px] uppercase tracking-wider text-gold">
                  Super Admin
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            aria-label={sidebarCollapsed ? "Expand sidebar" : "Collapse sidebar"}
            onClick={() => setSidebarCollapsed((c) => !c)}
            className="rounded-lg border border-platinum/15 p-1.5 text-platinum/75 hover:border-electric hover:text-pure"
          >
            {sidebarCollapsed ? (
              <ChevronRight className="h-3.5 w-3.5" />
            ) : (
              <ChevronLeft className="h-3.5 w-3.5" />
            )}
          </button>
        </div>

        {renderSidebarNav(false)}

        <div className="border-t border-platinum/15 p-3">
          <button
            type="button"
            onClick={handleLogout}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-red-400/30 bg-red-500/10 px-3 py-2 text-xs font-medium text-red-200 hover:bg-red-500/20 transition"
          >
            <LogOut className="h-3.5 w-3.5 shrink-0" />
            {!sidebarCollapsed && <span>Sign Out</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Sidebar Drawer */}
      {mobileMenuOpen && (
        <div className="fixed inset-0 z-[110] flex lg:hidden">
          <div
            className="fixed inset-0 bg-space/80 backdrop-blur-sm"
            onClick={() => setMobileMenuOpen(false)}
          />
          <aside className="relative z-10 flex w-72 max-w-[85vw] flex-col border-r border-platinum/15 bg-midnight">
            <div className="flex items-center justify-between border-b border-platinum/15 px-4 py-4">
              <div className="flex items-center gap-2.5">
                <NavistaraLogo size={36} glow />
                <div>
                  <p className="font-display text-sm font-bold text-pure">
                    Navistara CMS
                  </p>
                  <p className="text-[10px] uppercase tracking-wider text-gold">
                    Super Admin
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setMobileMenuOpen(false)}
                className="rounded-full border border-platinum/20 p-1.5 text-platinum"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            {renderSidebarNav(true)}
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        <main className="mx-auto w-full max-w-7xl flex-1 space-y-6 px-4 py-5 sm:px-6 md:px-8">
          {/* Top Bar */}
          <header className="glass-panel rounded-3xl p-4 md:px-6 flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between print:hidden">
            <div className="flex items-center gap-3">
              <button
                type="button"
                aria-label="Open navigation menu"
                onClick={() => setMobileMenuOpen(true)}
                className="lg:hidden rounded-xl border border-platinum/20 p-2 text-platinum hover:text-pure"
              >
                <Menu className="h-4 w-4" />
              </button>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-lg md:text-xl font-bold text-pure">
                    Navistara Control Console
                  </h1>
                  <span className="inline-flex items-center gap-1 rounded-full border border-emerald-400/35 bg-emerald-400/10 px-2.5 py-0.5 text-[10px] font-medium text-emerald-300">
                    <ShieldCheck className="h-3 w-3" />
                    {(currentUser?.role || "super_admin").replace("_", " ")}
                  </span>
                </div>
                <p className="text-xs text-platinum/70">
                  Signed in as{" "}
                  <span className="text-gold">
                    {currentUser?.fullName
                      ? `${currentUser.fullName} (${sessionEmail})`
                      : sessionEmail}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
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
                    ? neonStatus?.branch
                      ? `Neon (${neonStatus.branch})`
                      : "Postgres Connected"
                    : "Local Store"}
                </span>
              </span>

              {neonStatus?.realtimeConfigured && (
                <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-400/35 bg-emerald-500/10 px-3 py-1.5 text-xs text-emerald-300">
                  <Radio className="h-3.5 w-3.5" />
                  <span>Realtime</span>
                </span>
              )}

              {neonStatus?.aiGatewayConfigured && (
                <span
                  className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs ${
                    aiStatus?.enabledModels.length
                      ? "border-gold/45 bg-gold/10 text-gold"
                      : "border-platinum/25 bg-midnight/60 text-platinum/80"
                  }`}
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    {aiStatus?.enabledModels.length
                      ? `AI (${aiStatus.enabledModels.length})`
                      : "AI Gateway"}
                  </span>
                </span>
              )}

              <button
                type="button"
                onClick={toggleLightMode}
                title={
                  lightMode
                    ? "Switch Admin UI to Dark Mode"
                    : "Switch Admin UI to Light Mode"
                }
                className="inline-flex items-center gap-1.5 rounded-full border border-platinum/20 px-3 py-1.5 text-xs font-medium text-platinum hover:border-electric hover:text-pure transition"
              >
                {lightMode ? (
                  <Moon className="h-3.5 w-3.5" />
                ) : (
                  <Sun className="h-3.5 w-3.5" />
                )}
                <span>{lightMode ? "Dark" : "Light"}</span>
              </button>

              <Link
                href="/?previewDraft=1"
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-full border border-gold/35 bg-gold/10 px-3.5 py-1.5 text-xs font-medium text-gold hover:bg-gold hover:text-space transition"
              >
                <Activity className="h-3.5 w-3.5" />
                <span>Preview Drafts</span>
              </Link>

              <Link
                href="/"
                target="_blank"
                className="inline-flex items-center gap-1.5 rounded-full border border-platinum/20 px-3.5 py-1.5 text-xs font-medium text-platinum hover:border-electric hover:text-pure transition"
              >
                <span>Live Site</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>

              <button
                type="button"
                onClick={handleLogout}
                className="lg:hidden inline-flex items-center gap-1.5 rounded-full border border-red-400/35 bg-red-500/10 px-3.5 py-1.5 text-xs font-medium text-red-200 hover:bg-red-500/20 transition"
              >
                <LogOut className="h-3.5 w-3.5" />
                <span>Sign Out</span>
              </button>
            </div>
          </header>

          {/* Local Store Info Banner if DATABASE_URL missing */}
          {!dbConfigured && (
            <div className="rounded-2xl border border-gold/35 bg-gold/10 p-4 flex items-start gap-3 text-sm text-gold">
              <Database className="mt-0.5 h-5 w-5 shrink-0" />
              <div>
                <p className="font-semibold">
                  Saving to Local CMS Store (.data/cms-store.json)
                </p>
                <p className="mt-1 text-xs text-gold/85 leading-relaxed">
                  Changes save immediately for this server. For multi-instance cloud hosting (e.g. Vercel), add{" "}
                  <code className="rounded bg-space/60 px-1.5 py-0.5">
                    DATABASE_URL
                  </code>{" "}
                  to switch automatically to PostgreSQL.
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

          {/* Card Collection Toolbar (for Ecosystem / Projects / Roles) */}
          {(activeTab === "divisions" ||
            activeTab === "projects" ||
            activeTab === "roles") && (
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div>
                <h2 className="font-display text-lg font-bold text-pure">
                  {activeTab === "divisions"
                    ? `Business Ecosystem (${divisions.length})`
                    : activeTab === "projects"
                    ? `Innovation Projects (${projects.length})`
                    : `Company Roles (${roles.length})`}
                </h2>
                <p className="text-xs text-platinum/70">
                  Manage live cards displayed across the Navistara website and showcase pages.
                </p>
              </div>

              {canEditCards && (
                <div className="flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={resetDefaults}
                    className="inline-flex items-center gap-1.5 rounded-full border border-platinum/20 px-4 py-2 text-xs text-platinum hover:border-gold hover:text-gold transition"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>Restore Defaults</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      if (activeTab === "divisions") {
                        openDivisionEditor(emptyDivision(divisions.length + 1));
                      } else if (activeTab === "projects") {
                        openProjectEditor(emptyProject(projects.length + 1));
                      } else {
                        openRoleEditor(emptyRole(roles.length + 1));
                      }
                    }}
                    className="inline-flex items-center gap-1.5 rounded-full bg-gold px-5 py-2 text-xs font-bold uppercase tracking-wider text-space transition hover:shadow-[0_0_24px_rgba(212,175,55,0.4)]"
                  >
                    <Plus className="h-4 w-4" />
                    <span>
                      {activeTab === "divisions"
                        ? "Add Division Card"
                        : activeTab === "projects"
                        ? "Add Project Card"
                        : "Add Role / Member"}
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Active Tab Content */}
          {activeTab === "overview" ? (
            <OverviewAnalyticsTab
              unreadInquiries={unreadInquiries}
              onNavigateTab={(tab) => setActiveTab(tab as AdminTabId)}
            />
          ) : activeTab === "analytics" ? (
            <WebsiteAnalyticsTab />
          ) : activeTab === "sections" ? (
            <SectionsCmsTab currentUser={currentUser} onToast={setToast} />
          ) : activeTab === "pages" ? (
            <PagesTab currentUser={currentUser} onToast={setToast} />
          ) : activeTab === "media" ? (
            <MediaLibraryTab currentUser={currentUser} onToast={setToast} />
          ) : activeTab === "users" ? (
            <UsersRbacTab currentUser={currentUser} onToast={setToast} />
          ) : activeTab === "settings" ? (
            <SettingsSeoTab currentUser={currentUser} onToast={setToast} />
          ) : activeTab === "audit" ? (
            <SecurityLogsTab currentUser={currentUser} onToast={setToast} />
          ) : activeTab === "mail" ? (
            <AdminMailTab
              inquiries={inquiries}
              sealedQuery={sealedInquiriesQuery}
              mailConfig={mailConfig}
              loading={loadingInquiries}
              onRefresh={loadInquiries}
              onStatusChange={handleInquiryStatusChange}
              onDelete={handleInquiryDelete}
            />
          ) : loadingCards ? (
            <div className="glass-panel rounded-3xl p-12 text-center text-sm text-platinum">
              Loading managed cards...
          </div>
        ) : activeTab === "divisions" ? (
          <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
            {divisions.map((div, idx) => (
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
                    onClick={() => toggleDivisionVisibility(div)}
                    className="inline-flex items-center gap-1 text-xs text-platinum hover:text-pure"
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

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={idx === 0}
                      aria-label={`Move ${div.name} up`}
                      title="Move earlier"
                      onClick={() => moveDivisionOrder(idx, -1)}
                      className="inline-flex items-center justify-center rounded-full border border-pure/15 p-1.5 text-platinum/75 hover:border-gold/50 hover:text-gold disabled:opacity-30 disabled:pointer-events-none transition"
                    >
                      <ArrowUp className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      disabled={idx === divisions.length - 1}
                      aria-label={`Move ${div.name} down`}
                      title="Move later"
                      onClick={() => moveDivisionOrder(idx, 1)}
                      className="inline-flex items-center justify-center rounded-full border border-pure/15 p-1.5 text-platinum/75 hover:border-gold/50 hover:text-gold disabled:opacity-30 disabled:pointer-events-none transition"
                    >
                      <ArrowDown className="h-3 w-3" />
                    </button>
                    <button
                      type="button"
                      onClick={() => openDivisionEditor(div)}
                      className="inline-flex items-center gap-1 rounded-full border border-electric/40 bg-electric/10 px-3 py-1 text-xs text-electric hover:bg-electric hover:text-pure transition"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${div.name}`}
                      onClick={() => removeDivision(div.id, div.name)}
                      className="inline-flex items-center justify-center rounded-full border border-red-400/30 p-1.5 text-red-300 hover:bg-red-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : activeTab === "projects" ? (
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
                  {proj.projectUrl && (
                    <p className="mt-2.5 truncate text-[11px] font-mono text-electric">
                      Redirects to → {proj.projectUrl}
                    </p>
                  )}
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-pure/10 pt-4">
                  <button
                    type="button"
                    onClick={() => toggleProjectVisibility(proj)}
                    className="inline-flex items-center gap-1 text-xs text-platinum hover:text-pure"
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
                      onClick={() => openProjectEditor(proj)}
                      className="inline-flex items-center gap-1 rounded-full border border-electric/40 bg-electric/10 px-3 py-1 text-xs text-electric hover:bg-electric hover:text-pure transition"
                    >
                      <Pencil className="h-3 w-3" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      aria-label={`Delete ${proj.title}`}
                      onClick={() => removeProject(proj.id, proj.title)}
                      className="inline-flex items-center justify-center rounded-full border border-red-400/30 p-1.5 text-red-300 hover:bg-red-500/20"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="space-y-5">
            {/* Role Category Filter Pills & Live Front-Page Sync Toolbar */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {(
                  [
                    { id: "all", label: `All Roles (${roles.length})` },
                    {
                      id: "founder_ceo",
                      label: `CEO & Founders (${
                        roles.filter((r) => r.category === "founder_ceo").length
                      })`,
                    },
                    {
                      id: "employee",
                      label: `Employees (${
                        roles.filter((r) => r.category === "employee").length
                      })`,
                    },
                  ] as const
                ).map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setRoleFilter(tab.id)}
                    className={`rounded-full px-4 py-1.5 text-xs font-medium transition ${
                      roleFilter === tab.id
                        ? "bg-pure/15 text-pure border border-gold/50"
                        : "border border-platinum/20 text-platinum/75 hover:border-platinum/40"
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                <button
                  type="button"
                  disabled={saving}
                  onClick={loadExampleRoles}
                  className="inline-flex items-center gap-1.5 rounded-full border border-electric/40 bg-electric/10 px-3.5 py-1.5 text-xs font-medium text-[#9bc0ff] hover:bg-electric hover:text-pure transition disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Load Example Roles</span>
                </button>
                <Link
                  href="/#roles"
                  target="_blank"
                  className="inline-flex items-center gap-1.5 rounded-full border border-platinum/20 px-3.5 py-1.5 text-xs text-platinum hover:border-gold hover:text-gold transition"
                >
                  <span>Preview on Front Page</span>
                  <ExternalLink className="h-3 w-3" />
                </Link>
              </div>
            </div>

            <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-3">
              {roles
                .filter((r) => roleFilter === "all" || r.category === roleFilter)
                .map((role) => {
                  const isExec = role.category === "founder_ceo";
                  return (
                    <div
                      key={role.id}
                      className={`gradient-border-card p-6 flex flex-col justify-between ${
                        !role.isPublished ? "opacity-60" : ""
                      }`}
                    >
                      <div>
                        <div className="flex items-center justify-between gap-2">
                          <span
                            className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                              isExec
                                ? "border-gold/45 bg-gold/10 text-gold"
                                : "border-electric/45 bg-electric/10 text-[#9bc0ff]"
                            }`}
                          >
                            {isExec ? (
                              <Crown className="h-3 w-3" />
                            ) : (
                              <Briefcase className="h-3 w-3" />
                            )}
                            <span>
                              #{role.sortOrder} ·{" "}
                              {isExec ? "CEO & Founders" : "Employee"}
                            </span>
                          </span>
                          <span
                            className={`rounded-full px-2.5 py-0.5 text-[10px] font-semibold uppercase ${
                              role.isPublished
                                ? "bg-emerald-500/15 text-emerald-300 border border-emerald-400/35"
                                : "bg-pure/10 text-platinum/70 border border-pure/20"
                            }`}
                          >
                            {role.isPublished ? "Live" : "Hidden"}
                          </span>
                        </div>

                        <div className="mt-4 flex items-center gap-3.5">
                          <div className="h-14 w-14 shrink-0 overflow-hidden rounded-2xl border border-pure/15 bg-midnight flex items-center justify-center">
                            {role.photoUrl ? (
                              // eslint-disable-next-line @next/next/no-img-element
                              <img
                                src={role.photoUrl}
                                alt={role.name}
                                className="h-full w-full object-cover object-top"
                              />
                            ) : (
                              <Users className="h-6 w-6 text-platinum/50" />
                            )}
                          </div>
                          <div className="min-w-0">
                            <h2 className="truncate font-display text-lg font-bold text-pure">
                              {role.name}
                            </h2>
                            <p
                              className="truncate text-xs font-medium"
                              style={{ color: role.accentHex }}
                            >
                              {role.roleTitle}
                            </p>
                            <p className="truncate text-[11px] text-platinum/60">
                              {role.department}
                            </p>
                          </div>
                        </div>

                        <p className="mt-4 text-xs leading-relaxed text-platinum/85 line-clamp-3">
                          {role.responsibilities}
                        </p>
                      </div>

                      <div className="mt-5 flex items-center justify-between border-t border-pure/10 pt-4">
                        <button
                          type="button"
                          onClick={() => toggleRoleVisibility(role)}
                          className="inline-flex items-center gap-1 text-xs text-platinum hover:text-pure"
                        >
                          {role.isPublished ? (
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
                            onClick={() => openRoleEditor(role)}
                            className="inline-flex items-center gap-1 rounded-full border border-electric/40 bg-electric/10 px-3 py-1 text-xs text-electric hover:bg-electric hover:text-pure transition"
                          >
                            <Pencil className="h-3 w-3" />
                            <span>Edit</span>
                          </button>
                          <button
                            type="button"
                            aria-label={`Delete ${role.name}`}
                            onClick={() => removeRole(role.id, role.name)}
                            className="inline-flex items-center justify-center rounded-full border border-red-400/30 p-1.5 text-red-300 hover:bg-red-500/20"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
            </div>
          </div>
        )}
        </main>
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
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="block text-xs text-platinum">
                  Description
                </label>
                {neonStatus?.aiGatewayConfigured && (
                  <button
                    type="button"
                    disabled={aiDrafting}
                    onClick={() =>
                      draftWithAi(
                        "division",
                        {
                          name: editingDivision.name,
                          tagline: editingDivision.tagline,
                          existing: editingDivision.description,
                        },
                        (text) =>
                          setEditingDivision((prev) =>
                            prev ? { ...prev, description: text } : prev
                          )
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-full border border-gold/40 bg-gold/10 px-2.5 py-0.5 text-[11px] font-medium text-gold hover:bg-gold/20 disabled:opacity-50 transition"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>{aiDrafting ? "Drafting..." : "Draft with AI"}</span>
                  </button>
                )}
              </div>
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
              {aiNotice && (
                <p className="mt-1.5 text-[11px] text-gold/90">
                  {aiNotice.text}{" "}
                  {aiNotice.recoveryUrl && (
                    <a
                      href={aiNotice.recoveryUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline hover:text-pure"
                    >
                      Add AI Gateway credits
                    </a>
                  )}
                </p>
              )}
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
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="block text-xs text-platinum">Summary</label>
                {neonStatus?.aiGatewayConfigured && (
                  <button
                    type="button"
                    disabled={aiDrafting}
                    onClick={() =>
                      draftWithAi(
                        "project",
                        {
                          title: editingProject.title,
                          subtitle: editingProject.subtitle,
                          division: editingProject.division,
                          status: editingProject.status,
                          existing: editingProject.summary,
                        },
                        (text) =>
                          setEditingProject((prev) =>
                            prev ? { ...prev, summary: text } : prev
                          )
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-full border border-gold/40 bg-gold/10 px-2.5 py-0.5 text-[11px] font-medium text-gold hover:bg-gold/20 disabled:opacity-50 transition"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>{aiDrafting ? "Drafting..." : "Draft with AI"}</span>
                  </button>
                )}
              </div>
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
              {aiNotice && (
                <p className="mt-1.5 text-[11px] text-gold/90">
                  {aiNotice.text}{" "}
                  {aiNotice.recoveryUrl && (
                    <a
                      href={aiNotice.recoveryUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline hover:text-pure"
                    >
                      Add AI Gateway credits
                    </a>
                  )}
                </p>
              )}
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

            <div>
              <label className="mb-1 block text-xs text-platinum">
                Project Redirect URL / Page Slug
              </label>
              <input
                type="text"
                value={editingProject.projectUrl || ""}
                onChange={(e) =>
                  setEditingProject({
                    ...editingProject,
                    projectUrl: e.target.value,
                  })
                }
                placeholder="https://example.com or /jora"
                className={inputClass}
              />
              <p className="mt-1 text-[11px] text-platinum/60">
                When set, clicking the card button redirects visitors to this page instead of opening the blueprint modal. Supports external links (https://...) or internal CMS page slugs (/slug).
              </p>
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
      {/* Role Editor Modal */}
      {editingRole && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-[100] flex items-center justify-center bg-space/85 p-4 backdrop-blur-md overflow-y-auto"
        >
          <form
            onSubmit={saveRole}
            className="glass-panel-gold relative my-8 w-full max-w-2xl rounded-3xl p-6 md:p-8 space-y-4"
          >
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl font-bold text-pure">
                {editingRole.id ? "Edit Company Role" : "Add Company Role / Member"}
              </h2>
              <button
                type="button"
                onClick={() => setEditingRole(null)}
                className="rounded-full border border-platinum/20 p-2 text-platinum hover:text-pure"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            {/* Category Selector */}
            <div>
              <span className="mb-1.5 block text-xs text-platinum">
                Role Group
              </span>
              <div className="grid grid-cols-2 gap-3">
                {(
                  [
                    {
                      id: "founder_ceo",
                      label: "CEO & Founders",
                      icon: Crown,
                      defaultAccent: "#D4AF37",
                    },
                    {
                      id: "employee",
                      label: "Employees",
                      icon: Briefcase,
                      defaultAccent: "#397BFF",
                    },
                  ] as const
                ).map((cat) => {
                  const Icon = cat.icon;
                  const active = editingRole.category === cat.id;
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() =>
                        setEditingRole({
                          ...editingRole,
                          category: cat.id,
                          accentHex: cat.defaultAccent,
                        })
                      }
                      className={`flex items-center justify-center gap-2 rounded-2xl border px-4 py-3 text-xs font-semibold uppercase tracking-wider transition ${
                        active
                          ? cat.id === "founder_ceo"
                            ? "border-gold bg-gold/15 text-gold"
                            : "border-electric bg-electric/15 text-pure"
                          : "border-platinum/20 bg-space/60 text-platinum/75 hover:border-platinum/40"
                      }`}
                    >
                      <Icon className="h-4 w-4" />
                      <span>{cat.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Picture Upload + Preview */}
            <div className="rounded-2xl border border-platinum/15 bg-space/60 p-4">
              <span className="mb-2 block text-xs text-platinum">
                Portrait Picture
              </span>
              <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
                <div className="h-24 w-24 shrink-0 overflow-hidden rounded-2xl border border-platinum/20 bg-midnight flex items-center justify-center">
                  {editingRole.photoUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img
                      src={editingRole.photoUrl}
                      alt={editingRole.name || "Role preview"}
                      className="h-full w-full object-cover object-top"
                    />
                  ) : (
                    <Users className="h-8 w-8 text-platinum/40" />
                  )}
                </div>

                <div className="flex-1 space-y-2.5">
                  <div className="flex flex-wrap items-center gap-2">
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-full border border-electric/45 bg-electric/15 px-4 py-2 text-xs font-medium text-pure hover:bg-electric transition">
                      <ImagePlus className="h-3.5 w-3.5" />
                      <span>Upload & Edit Picture</span>
                      <input
                        type="file"
                        accept="image/png,image/jpeg,image/webp,image/avif"
                        onChange={handleRolePhotoUpload}
                        className="sr-only"
                      />
                    </label>
                    <button
                      type="button"
                      onClick={() => setRoleMediaOpen(true)}
                      className="inline-flex items-center gap-1.5 rounded-full border border-gold/40 bg-gold/10 px-3.5 py-2 text-xs font-medium text-gold hover:bg-gold hover:text-space transition"
                    >
                      <ImageIcon className="h-3.5 w-3.5" />
                      <span>Media Library</span>
                    </button>
                    {editingRole.photoUrl && (
                      <>
                        <button
                          type="button"
                          onClick={() =>
                            setRoleEditorTarget({ url: editingRole.photoUrl })
                          }
                          className="inline-flex items-center gap-1 rounded-full border border-electric/40 bg-electric/10 px-3 py-1.5 text-xs text-[#9bc0ff] hover:bg-electric hover:text-pure transition"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>Edit Image</span>
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setEditingRole({ ...editingRole, photoUrl: null })
                          }
                          className="rounded-full border border-red-400/35 px-3 py-1.5 text-xs text-red-200 hover:bg-red-500/15"
                        >
                          Remove Photo
                        </button>
                      </>
                    )}
                  </div>
                  <input
                    type="text"
                    value={
                      editingRole.photoUrl?.startsWith("data:")
                        ? ""
                        : editingRole.photoUrl || ""
                    }
                    onChange={(e) =>
                      setEditingRole({
                        ...editingRole,
                        photoUrl: e.target.value || null,
                      })
                    }
                    placeholder="Or paste an image URL (https://...)"
                    className={inputClass}
                  />
                </div>
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs text-platinum">
                  Full Name
                </label>
                <input
                  type="text"
                  required
                  value={editingRole.name}
                  onChange={(e) =>
                    setEditingRole({ ...editingRole, name: e.target.value })
                  }
                  placeholder="e.g. Akshay Rajkumar"
                  className={inputClass}
                />
              </div>
              <div>
                <label className="mb-1 block text-xs text-platinum">
                  Role / Designation
                </label>
                <input
                  type="text"
                  required
                  value={editingRole.roleTitle}
                  onChange={(e) =>
                    setEditingRole({
                      ...editingRole,
                      roleTitle: e.target.value,
                    })
                  }
                  placeholder="e.g. Founder & CEO / Lead Engineer"
                  className={inputClass}
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label className="mb-1 block text-xs text-platinum">
                  Division / Department
                </label>
                <input
                  type="text"
                  value={editingRole.department}
                  onChange={(e) =>
                    setEditingRole({
                      ...editingRole,
                      department: e.target.value,
                    })
                  }
                  placeholder="e.g. Executive Leadership / Navistara Technologies"
                  className={inputClass}
                />
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div>
                  <label className="mb-1 block text-xs text-platinum">
                    Order
                  </label>
                  <input
                    type="number"
                    value={editingRole.sortOrder}
                    onChange={(e) =>
                      setEditingRole({
                        ...editingRole,
                        sortOrder: Number(e.target.value),
                      })
                    }
                    className={inputClass}
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs text-platinum">
                    Accent
                  </label>
                  <input
                    type="color"
                    value={editingRole.accentHex}
                    onChange={(e) =>
                      setEditingRole({
                        ...editingRole,
                        accentHex: e.target.value,
                      })
                    }
                    className="h-[42px] w-full rounded-xl border border-platinum/20 bg-space p-1"
                  />
                </div>
              </div>
            </div>

            <div>
              <div className="mb-1 flex items-center justify-between gap-2">
                <label className="block text-xs text-platinum">
                  What They Are Doing in the Company
                </label>
                {neonStatus?.aiGatewayConfigured && (
                  <button
                    type="button"
                    disabled={aiDrafting}
                    onClick={() =>
                      draftWithAi(
                        "role",
                        {
                          name: editingRole.name,
                          roleTitle: editingRole.roleTitle,
                          department: editingRole.department,
                          category: editingRole.category,
                          existing: editingRole.responsibilities,
                        },
                        (text) =>
                          setEditingRole((prev) =>
                            prev ? { ...prev, responsibilities: text } : prev
                          )
                      )
                    }
                    className="inline-flex items-center gap-1 rounded-full border border-gold/40 bg-gold/10 px-2.5 py-0.5 text-[11px] font-medium text-gold hover:bg-gold/20 disabled:opacity-50 transition"
                  >
                    <Sparkles className="h-3 w-3" />
                    <span>{aiDrafting ? "Drafting..." : "Draft with AI"}</span>
                  </button>
                )}
              </div>
              <textarea
                rows={3}
                required
                value={editingRole.responsibilities}
                onChange={(e) =>
                  setEditingRole({
                    ...editingRole,
                    responsibilities: e.target.value,
                  })
                }
                placeholder="Describe their role, key projects, and what they lead or build at Navistara Groups..."
                className={inputClass}
              />
              {aiNotice && (
                <p className="mt-1.5 text-[11px] text-gold/90">
                  {aiNotice.text}{" "}
                  {aiNotice.recoveryUrl && (
                    <a
                      href={aiNotice.recoveryUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="underline hover:text-pure"
                    >
                      Add AI Gateway credits
                    </a>
                  )}
                </p>
              )}
            </div>

            <label className="flex items-center gap-2 text-xs text-platinum">
              <input
                type="checkbox"
                checked={editingRole.isPublished}
                onChange={(e) =>
                  setEditingRole({
                    ...editingRole,
                    isPublished: e.target.checked,
                  })
                }
                className="h-4 w-4 rounded accent-gold"
              />
              <span>Visible on public website (/roles and homepage)</span>
            </label>

            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setEditingRole(null)}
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
                <span>{saving ? "Saving..." : "Save Role"}</span>
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(confirmState?.open)}
        title={confirmState?.title || ""}
        message={confirmState?.message || ""}
        confirmLabel={confirmState?.confirmLabel}
        danger={confirmState?.danger}
        onConfirm={() => confirmState?.onConfirm()}
        onCancel={() => setConfirmState(null)}
      />

      <MediaPickerModal
        open={roleMediaOpen}
        acceptFilter="image"
        defaultFolder="roles"
        sectionContext={{
          kind: "role",
          title: editingRole?.name,
          subtitle: editingRole?.roleTitle,
        }}
        onClose={() => setRoleMediaOpen(false)}
        onSelect={(asset) => {
          setEditingRole((prev) =>
            prev ? { ...prev, photoUrl: asset.url } : prev
          );
          setRoleMediaOpen(false);
        }}
      />

      <ImageEditorModal
        open={Boolean(roleEditorTarget)}
        sourceFile={roleEditorTarget?.file ?? null}
        sourceUrl={roleEditorTarget?.url ?? null}
        defaultFolder="roles"
        sectionContext={{
          kind: "role",
          title: editingRole?.name,
          subtitle: editingRole?.roleTitle,
        }}
        onClose={() => setRoleEditorTarget(null)}
        onApply={({ asset }) => {
          setEditingRole((prev) =>
            prev ? { ...prev, photoUrl: asset.url } : prev
          );
          setRoleEditorTarget(null);
        }}
        onToast={setToast}
      />
    </div>
  );
}
