import { COMPANY_CONFIG, type VerifiedStat } from "@/config/company";

export type AdminRole = "super_admin" | "admin" | "editor" | "viewer";

export type AdminPermission =
  | "manage_content"
  | "publish_content"
  | "manage_pages"
  | "manage_media"
  | "manage_settings"
  | "manage_seo"
  | "manage_users"
  | "manage_inquiries"
  | "view_analytics"
  | "view_audit_logs";

export const ROLE_DEFAULT_PERMISSIONS: Record<AdminRole, AdminPermission[]> = {
  super_admin: [
    "manage_content",
    "publish_content",
    "manage_pages",
    "manage_media",
    "manage_settings",
    "manage_seo",
    "manage_users",
    "manage_inquiries",
    "view_analytics",
    "view_audit_logs",
  ],
  admin: [
    "manage_content",
    "publish_content",
    "manage_pages",
    "manage_media",
    "manage_settings",
    "manage_seo",
    "manage_inquiries",
    "view_analytics",
    "view_audit_logs",
  ],
  editor: [
    "manage_content",
    "publish_content",
    "manage_pages",
    "manage_media",
    "view_analytics",
  ],
  viewer: ["view_analytics"],
};

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  role: AdminRole;
  permissions: AdminPermission[];
  status: "active" | "suspended";
  lastLoginAt: string | null;
  createdBy: string | null;
  createdAt: string;
  updatedAt: string;
}

export type ContentStatus = "published" | "draft" | "scheduled";

export type SectionType =
  | "builtin"
  | "banner"
  | "slider"
  | "cards"
  | "rich_text"
  | "cta"
  | "media";

export interface SectionButton {
  label: string;
  href: string;
  variant?: "primary" | "secondary" | "gold";
}

export interface SectionCardItem {
  id: string;
  title: string;
  subtitle?: string;
  description: string;
  imageUrl?: string | null;
  badge?: string;
  href?: string;
  accentHex?: string;
}

export interface SectionContent {
  badgeText?: string;
  heading?: string;
  subheading?: string;
  paragraphs?: string[];
  buttons?: SectionButton[];
  imageUrl?: string | null;
  videoUrl?: string | null;
  cards?: SectionCardItem[];
  slides?: SectionCardItem[];
  verifiedStats?: VerifiedStat[];
  vision?: string;
  mission?: string;
  values?: Array<{ name: string; description: string }>;
  registration?: typeof COMPANY_CONFIG.registration;
  founder?: {
    founderName: string;
    designation: string;
    portraitPath: string | null;
    message: string;
  };
  contact?: {
    businessEmail: string;
    businessPhone: string;
    regionLabel: string;
  };
  customHtmlNote?: string;
}

export interface SiteSection {
  id: string;
  pageSlug: string;
  sectionKey: string;
  sectionType: SectionType;
  title: string;
  content: SectionContent;
  draftContent: SectionContent | null;
  status: ContentStatus;
  scheduledFor: string | null;
  isEnabled: boolean;
  sortOrder: number;
  deletedAt: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
}

export type PageLayout = "landing" | "standard" | "editorial" | "grid";

export interface CustomPageBlock {
  id: string;
  type: "banner" | "rich_text" | "cards" | "media" | "cta";
  heading: string;
  subheading?: string;
  body?: string;
  imageUrl?: string | null;
  videoUrl?: string | null;
  buttonLabel?: string;
  buttonHref?: string;
  cards?: SectionCardItem[];
}

export interface SitePage {
  id: string;
  slug: string;
  title: string;
  subtitle: string;
  heroHeading: string;
  heroDescription: string;
  layout: PageLayout;
  status: ContentStatus;
  isVisible: boolean;
  isSystem: boolean;
  publishedAt: string | null;
  scheduledFor: string | null;
  seoTitle: string;
  seoDescription: string;
  seoKeywords: string[];
  ogImage: string | null;
  canonicalUrl: string | null;
  blocks: CustomPageBlock[];
  draftBlocks: CustomPageBlock[] | null;
  sortOrder: number;
  deletedAt: string | null;
  updatedBy: string | null;
  updatedAt: string | null;
}

export type MediaFolder =
  | "images"
  | "videos"
  | "documents"
  | "icons"
  | "banners"
  | "roles"
  | "seo";

export interface MediaAsset {
  id: string;
  filename: string;
  title: string;
  folder: MediaFolder;
  mimeType: string;
  fileSize: number;
  width: number | null;
  height: number | null;
  url: string;
  altText: string;
  deletedAt: string | null;
  uploadedBy: string | null;
  createdAt: string;
}

export interface NavMenuItem {
  id: string;
  label: string;
  href: string;
  sectionId?: string;
  visible: boolean;
  sortOrder: number;
}

export interface FooterLinkItem {
  id: string;
  group: "Enterprise" | "Governance";
  label: string;
  href: string;
  visible: boolean;
}

export interface SiteSettings {
  siteName: string;
  shortName: string;
  primaryTagline: string;
  secondaryTagline: string;
  closingStatement: string;
  logoUrl: string;
  faviconUrl: string;
  contactEmail: string;
  contactPhone: string;
  regionLabel: string;
  registeredLocation: string;
  socialLinks: Array<{ label: string; href: string }>;
  navItems: NavMenuItem[];
  footerLinks: FooterLinkItem[];
  theme: {
    primaryColor: string;
    goldColor: string;
    backgroundColor: string;
    surfaceColor: string;
    defaultMode: "dark" | "light";
    enable3DDefault: boolean;
  };
  homepage: {
    openingHeadline: string;
    openingSubline: string;
    lobbyStatement: string;
    conceptualNotice: string;
    showJourney: boolean;
  };
  maintenance: {
    enabled: boolean;
    title: string;
    message: string;
  };
  seo: {
    titleTemplate: string;
    defaultTitle: string;
    defaultDescription: string;
    keywords: string[];
    ogImage: string;
    canonicalBaseUrl: string;
    robotsAllowPaths: string[];
    robotsDisallowPaths: string[];
    sitemapExtraPaths: string[];
  };
  integrations: {
    googleAnalyticsId: string;
    siteVerificationMeta: string;
    trustedHeadScriptUrl: string;
  };
  updatedBy: string | null;
  updatedAt: string | null;
}

export interface ContentRevision {
  id: string;
  entityType: "section" | "page" | "settings" | "division" | "project" | "role";
  entityId: string;
  snapshot: Record<string, unknown>;
  note: string;
  createdBy: string | null;
  createdAt: string;
}

export interface AuditLogEntry {
  id: string;
  actorEmail: string;
  actorRole: AdminRole;
  action: string;
  entityType: string;
  entityId: string | null;
  summary: string;
  details: Record<string, unknown>;
  ipAddress: string | null;
  createdAt: string;
}

export interface AnalyticsSummary {
  totalViews: number;
  uniqueVisitors: number;
  viewsLast7Days: number;
  viewsLast30Days: number;
  dailySeries: Array<{ date: string; views: number; visitors: number }>;
  topPages: Array<{ path: string; views: number }>;
  deviceBreakdown: Array<{ device: string; count: number }>;
}

export function getDefaultSiteSettings(): SiteSettings {
  return {
    siteName: COMPANY_CONFIG.brand.name,
    shortName: COMPANY_CONFIG.brand.shortName,
    primaryTagline: COMPANY_CONFIG.brand.primaryTagline,
    secondaryTagline: COMPANY_CONFIG.brand.secondaryTagline,
    closingStatement: COMPANY_CONFIG.brand.closingStatement,
    logoUrl: COMPANY_CONFIG.brand.logoPath,
    faviconUrl: "/images/icon-192.png",
    contactEmail: COMPANY_CONFIG.contact.businessEmail,
    contactPhone: COMPANY_CONFIG.contact.businessPhone,
    regionLabel: COMPANY_CONFIG.contact.regionLabel,
    registeredLocation: COMPANY_CONFIG.registration.registeredLocation,
    socialLinks: [...COMPANY_CONFIG.socialLinks],
    navItems: [
      { id: "about", label: "About", href: "/#about", sectionId: "about", visible: true, sortOrder: 1 },
      { id: "ecosystem", label: "Ecosystem", href: "/#ecosystem", sectionId: "ecosystem", visible: true, sortOrder: 2 },
      { id: "innovation", label: "Innovation", href: "/#innovation", sectionId: "innovation", visible: true, sortOrder: 3 },
      { id: "vision", label: "Vision", href: "/#vision", sectionId: "vision", visible: true, sortOrder: 4 },
      { id: "roles", label: "Roles", href: "/roles", sectionId: "roles", visible: true, sortOrder: 5 },
      { id: "registration", label: "Registration", href: "/#registration", sectionId: "registration", visible: true, sortOrder: 6 },
      { id: "contact", label: "Contact", href: "/#contact", sectionId: "contact", visible: true, sortOrder: 7 },
    ],
    footerLinks: [
      { id: "f-about", group: "Enterprise", label: "About", href: "/#about", visible: true },
      { id: "f-ecosystem", group: "Enterprise", label: "Business Divisions", href: "/#ecosystem", visible: true },
      { id: "f-innovation", group: "Enterprise", label: "Innovation", href: "/#innovation", visible: true },
      { id: "f-roles", group: "Enterprise", label: "Company Roles & Team", href: "/roles", visible: true },
      { id: "f-careers", group: "Enterprise", label: "Careers", href: "/careers", visible: true },
      { id: "f-contact", group: "Governance", label: "Contact", href: "/#contact", visible: true },
      { id: "f-privacy", group: "Governance", label: "Privacy Policy", href: "/privacy", visible: true },
      { id: "f-terms", group: "Governance", label: "Terms & Conditions", href: "/terms", visible: true },
    ],
    theme: {
      primaryColor: "#397BFF",
      goldColor: "#D4AF37",
      backgroundColor: "#050508",
      surfaceColor: "#080f24",
      defaultMode: "dark",
      enable3DDefault: true,
    },
    homepage: {
      openingHeadline: COMPANY_CONFIG.opening.headline,
      openingSubline: COMPANY_CONFIG.opening.subline,
      lobbyStatement: COMPANY_CONFIG.campus.lobbyStatement,
      conceptualNotice: COMPANY_CONFIG.campus.conceptualNotice,
      showJourney: true,
    },
    maintenance: {
      enabled: false,
      title: "Scheduled Platform Upgrade",
      message:
        "Navistara Groups is performing brief scheduled maintenance. We will be back online shortly.",
    },
    seo: {
      titleTemplate: `%s | ${COMPANY_CONFIG.brand.name}`,
      defaultTitle: `${COMPANY_CONFIG.brand.name} — ${COMPANY_CONFIG.brand.primaryTagline}`,
      defaultDescription:
        "Navistara Groups is a multidisciplinary Indian enterprise rooted in Tamil Nadu, connecting technology, creative media, logistics, and emerging initiatives into one unified ecosystem.",
      keywords: [
        "Navistara Groups",
        "Navistara Technologies",
        "Navistara Visuals",
        "Tamil Nadu enterprise",
        "Coimbatore",
        "Theni",
        "Multidisciplinary enterprise India",
      ],
      ogImage: "/images/navistara-logo.jpg",
      canonicalBaseUrl: COMPANY_CONFIG.brand.siteUrl,
      robotsAllowPaths: ["/"],
      robotsDisallowPaths: ["/api/", "/admin"],
      sitemapExtraPaths: [],
    },
    integrations: {
      googleAnalyticsId: "",
      siteVerificationMeta: "",
      trustedHeadScriptUrl: "",
    },
    updatedBy: null,
    updatedAt: null,
  };
}

export function getDefaultSections(): SiteSection[] {
  const now = new Date().toISOString();
  return [
    {
      id: "sec-journey",
      pageSlug: "/",
      sectionKey: "journey",
      sectionType: "builtin",
      title: "3D Planetary Journey & Lobby",
      content: {
        badgeText: "Outer Space → India → Coimbatore, Tamil Nadu",
        heading: COMPANY_CONFIG.opening.headline,
        subheading: COMPANY_CONFIG.opening.subline,
        customHtmlNote: COMPANY_CONFIG.campus.lobbyStatement,
        buttons: [
          { label: "Explore Our World", href: "#about", variant: "primary" },
          { label: "Meet Our Team", href: "#roles", variant: "secondary" },
          { label: "Partner With Us", href: "#contact", variant: "gold" },
        ],
      },
      draftContent: null,
      status: "published",
      scheduledFor: null,
      isEnabled: true,
      sortOrder: 1,
      deletedAt: null,
      updatedBy: "system-seed",
      updatedAt: now,
    },
    {
      id: "sec-about",
      pageSlug: "/",
      sectionKey: "about",
      sectionType: "builtin",
      title: "About Navistara Groups",
      content: {
        badgeText: "About Navistara Groups",
        heading: COMPANY_CONFIG.about.heading,
        paragraphs: [...COMPANY_CONFIG.about.paragraphs],
        verifiedStats: [...COMPANY_CONFIG.about.verifiedStats],
      },
      draftContent: null,
      status: "published",
      scheduledFor: null,
      isEnabled: true,
      sortOrder: 2,
      deletedAt: null,
      updatedBy: "system-seed",
      updatedAt: now,
    },
    {
      id: "sec-ecosystem",
      pageSlug: "/",
      sectionKey: "ecosystem",
      sectionType: "builtin",
      title: "Business Ecosystem",
      content: {
        badgeText: "Our Business Ecosystem",
        heading: "Business Divisions. One Unified Vision.",
        subheading:
          "Clearly distinguishing active capabilities, registered NIC activity areas, and future initiatives under development.",
      },
      draftContent: null,
      status: "published",
      scheduledFor: null,
      isEnabled: true,
      sortOrder: 3,
      deletedAt: null,
      updatedBy: "system-seed",
      updatedAt: now,
    },
    {
      id: "sec-innovation",
      pageSlug: "/",
      sectionKey: "innovation",
      sectionType: "builtin",
      title: "Innovation & Future Projects",
      content: {
        badgeText: "Innovation & Future Projects",
        heading: COMPANY_CONFIG.projects.heading,
      },
      draftContent: null,
      status: "published",
      scheduledFor: null,
      isEnabled: true,
      sortOrder: 4,
      deletedAt: null,
      updatedBy: "system-seed",
      updatedAt: now,
    },
    {
      id: "sec-vision",
      pageSlug: "/",
      sectionKey: "vision",
      sectionType: "builtin",
      title: "Vision, Mission & Core Values",
      content: {
        badgeText: "Vision, Mission & Core Values",
        heading: "Guided by Purpose. Driven by Principles.",
        vision: COMPANY_CONFIG.visionMission.vision,
        mission: COMPANY_CONFIG.visionMission.mission,
        values: [...COMPANY_CONFIG.visionMission.values],
      },
      draftContent: null,
      status: "published",
      scheduledFor: null,
      isEnabled: true,
      sortOrder: 5,
      deletedAt: null,
      updatedBy: "system-seed",
      updatedAt: now,
    },
    {
      id: "sec-registration",
      pageSlug: "/",
      sectionKey: "registration",
      sectionType: "builtin",
      title: "Corporate Registration",
      content: {
        badgeText: "Corporate Registration",
        heading: "Verified Enterprise Foundations",
        registration: { ...COMPANY_CONFIG.registration },
      },
      draftContent: null,
      status: "published",
      scheduledFor: null,
      isEnabled: true,
      sortOrder: 6,
      deletedAt: null,
      updatedBy: "system-seed",
      updatedAt: now,
    },
    {
      id: "sec-founder",
      pageSlug: "/",
      sectionKey: "founder",
      sectionType: "builtin",
      title: "Leadership Note",
      content: {
        badgeText: "Leadership Note",
        heading: COMPANY_CONFIG.founder.heading,
        founder: {
          founderName: COMPANY_CONFIG.founder.founderName,
          designation: COMPANY_CONFIG.founder.designation,
          portraitPath: COMPANY_CONFIG.founder.portraitPath,
          message: COMPANY_CONFIG.founder.message,
        },
      },
      draftContent: null,
      status: "published",
      scheduledFor: null,
      isEnabled: true,
      sortOrder: 7,
      deletedAt: null,
      updatedBy: "system-seed",
      updatedAt: now,
    },
    {
      id: "sec-roles",
      pageSlug: "/",
      sectionKey: "roles",
      sectionType: "builtin",
      title: "Leadership & Company Roles",
      content: {
        badgeText: "Leadership & Company Roles",
        heading: "People Building Navistara.",
        subheading:
          "Explore our leadership team, founders, and operational members driving Navistara Groups across technology, media, and emerging ventures.",
      },
      draftContent: null,
      status: "published",
      scheduledFor: null,
      isEnabled: true,
      sortOrder: 8,
      deletedAt: null,
      updatedBy: "system-seed",
      updatedAt: now,
    },
    {
      id: "sec-contact",
      pageSlug: "/",
      sectionKey: "contact",
      sectionType: "builtin",
      title: "Contact & Partnership Portal",
      content: {
        badgeText: "Connect With Us",
        heading: COMPANY_CONFIG.contact.heading,
        subheading:
          "Whether you are exploring software engineering, creative visual collaboration, or future ecosystem partnerships, our team responds directly from Tamil Nadu.",
        contact: {
          businessEmail: COMPANY_CONFIG.contact.businessEmail,
          businessPhone: COMPANY_CONFIG.contact.businessPhone,
          regionLabel: COMPANY_CONFIG.contact.regionLabel,
        },
      },
      draftContent: null,
      status: "published",
      scheduledFor: null,
      isEnabled: true,
      sortOrder: 9,
      deletedAt: null,
      updatedBy: "system-seed",
      updatedAt: now,
    },
  ];
}

export function getDefaultPages(): SitePage[] {
  const now = new Date().toISOString();
  return [
    {
      id: "page-home",
      slug: "/",
      title: "Home",
      subtitle: COMPANY_CONFIG.brand.primaryTagline,
      heroHeading: COMPANY_CONFIG.opening.headline,
      heroDescription: COMPANY_CONFIG.campus.lobbyStatement,
      layout: "landing",
      status: "published",
      isVisible: true,
      isSystem: true,
      publishedAt: now,
      scheduledFor: null,
      seoTitle: `${COMPANY_CONFIG.brand.name} — ${COMPANY_CONFIG.brand.primaryTagline}`,
      seoDescription:
        "Navistara Groups is a multidisciplinary Indian enterprise rooted in Tamil Nadu, connecting technology, creative media, logistics, and emerging initiatives.",
      seoKeywords: ["Navistara Groups", "Navistara Technologies", "Tamil Nadu"],
      ogImage: "/images/navistara-logo.jpg",
      canonicalUrl: COMPANY_CONFIG.brand.siteUrl,
      blocks: [],
      draftBlocks: null,
      sortOrder: 1,
      deletedAt: null,
      updatedBy: "system-seed",
      updatedAt: now,
    },
    {
      id: "page-roles",
      slug: "/roles",
      title: "Company Roles & Leadership",
      subtitle: "People Building Navistara",
      heroHeading: "People Building Navistara.",
      heroDescription:
        "Meet the CEO, founders, and team members powering Navistara Groups.",
      layout: "grid",
      status: "published",
      isVisible: true,
      isSystem: true,
      publishedAt: now,
      scheduledFor: null,
      seoTitle: "Company Roles & Leadership",
      seoDescription: `Meet the CEO, founders, and team members powering ${COMPANY_CONFIG.brand.name}.`,
      seoKeywords: ["Leadership", "Team", "Navistara Roles"],
      ogImage: "/images/navistara-logo.jpg",
      canonicalUrl: null,
      blocks: [],
      draftBlocks: null,
      sortOrder: 2,
      deletedAt: null,
      updatedBy: "system-seed",
      updatedAt: now,
    },
    {
      id: "page-careers",
      slug: "/careers",
      title: "Careers",
      subtitle: "Careers & Talent",
      heroHeading: COMPANY_CONFIG.careers.heading,
      heroDescription: COMPANY_CONFIG.careers.summary,
      layout: "standard",
      status: "published",
      isVisible: true,
      isSystem: true,
      publishedAt: now,
      scheduledFor: null,
      seoTitle: "Careers",
      seoDescription: `Explore future collaboration and career opportunities across ${COMPANY_CONFIG.brand.name}.`,
      seoKeywords: ["Careers", "Jobs", "Navistara Groups"],
      ogImage: "/images/navistara-logo.jpg",
      canonicalUrl: null,
      blocks: [],
      draftBlocks: null,
      sortOrder: 3,
      deletedAt: null,
      updatedBy: "system-seed",
      updatedAt: now,
    },
    {
      id: "page-privacy",
      slug: "/privacy",
      title: "Privacy Policy",
      subtitle: "Governance & Data Protection",
      heroHeading: "Privacy Policy",
      heroDescription: `Effective for ${COMPANY_CONFIG.brand.name} (${COMPANY_CONFIG.registration.registeredLocation})`,
      layout: "editorial",
      status: "published",
      isVisible: true,
      isSystem: true,
      publishedAt: now,
      scheduledFor: null,
      seoTitle: "Privacy Policy",
      seoDescription: `Privacy policy for ${COMPANY_CONFIG.brand.name}.`,
      seoKeywords: ["Privacy Policy", "Navistara Groups"],
      ogImage: "/images/navistara-logo.jpg",
      canonicalUrl: null,
      blocks: [
        {
          id: "privacy-1",
          type: "rich_text",
          heading: "1. Information Collected via Inquiries",
          body: "When you voluntarily submit an inquiry through our contact form, we collect the name, email address, optional phone number, organization name, selected business division, and message you provide solely to respond to your request.",
        },
        {
          id: "privacy-2",
          type: "rich_text",
          heading: "2. Local Accessibility Preferences",
          body: "If you toggle Reduced Motion / Lite Mode, your browser stores that preference locally in localStorage so your accessibility choice persists across visits. No third-party advertising trackers are used.",
        },
        {
          id: "privacy-3",
          type: "rich_text",
          heading: "3. Data Protection & Contact",
          body: "We do not sell or lease visitor inquiry details. Inquiries submitted when a live delivery backend is active are used strictly for business communication.",
        },
      ],
      draftBlocks: null,
      sortOrder: 4,
      deletedAt: null,
      updatedBy: "system-seed",
      updatedAt: now,
    },
    {
      id: "page-terms",
      slug: "/terms",
      title: "Terms & Conditions",
      subtitle: "Enterprise Governance",
      heroHeading: "Terms & Conditions",
      heroDescription: `Governing terms for ${COMPANY_CONFIG.brand.name}`,
      layout: "editorial",
      status: "published",
      isVisible: true,
      isSystem: true,
      publishedAt: now,
      scheduledFor: null,
      seoTitle: "Terms & Conditions",
      seoDescription: `Terms and conditions for ${COMPANY_CONFIG.brand.name}.`,
      seoKeywords: ["Terms", "Navistara Groups"],
      ogImage: "/images/navistara-logo.jpg",
      canonicalUrl: null,
      blocks: [
        {
          id: "terms-1",
          type: "rich_text",
          heading: "1. Informational & Conceptual Visualizations",
          body: `All architectural campus renderings, lobby previews, and conceptual roadmaps presented on this website illustrate the strategic future vision of ${COMPANY_CONFIG.brand.name} and do not represent an existing physical headquarters or completed commercial facility unless explicitly stated.`,
        },
        {
          id: "terms-2",
          type: "rich_text",
          heading: "2. Division Status & Regulatory Disclosures",
          body: "Business divisions distinguish between active services, registered NIC activity areas, and future initiatives. Education initiatives remain subject to applicable approvals, and Navistara Ventures represents a future business development vision rather than regulated financial advisory or public investment solicitation.",
        },
        {
          id: "terms-3",
          type: "rich_text",
          heading: "3. Intellectual Property",
          body: `The ${COMPANY_CONFIG.brand.name} name, emblem, and original digital materials on this website are protected and may not be reproduced or modified without authorization.`,
        },
      ],
      draftBlocks: null,
      sortOrder: 5,
      deletedAt: null,
      updatedBy: "system-seed",
      updatedAt: now,
    },
  ];
}

export function getDefaultMediaAssets(): MediaAsset[] {
  const now = new Date().toISOString();
  const base: Array<{
    id: string;
    filename: string;
    title: string;
    folder: MediaFolder;
    mimeType: string;
    url: string;
    altText: string;
  }> = [
    {
      id: "media-logo-webp",
      filename: "navistara-logo.webp",
      title: "Navistara Official Emblem (WebP)",
      folder: "icons",
      mimeType: "image/webp",
      url: "/images/navistara-logo.webp",
      altText: "Navistara Groups official emblem",
    },
    {
      id: "media-logo-jpg",
      filename: "navistara-logo.jpg",
      title: "Navistara Open Graph Emblem (JPG)",
      folder: "seo",
      mimeType: "image/jpeg",
      url: "/images/navistara-logo.jpg",
      altText: "Navistara Groups Open Graph logo",
    },
    {
      id: "media-icon-192",
      filename: "icon-192.png",
      title: "Favicon & App Icon 192px",
      folder: "icons",
      mimeType: "image/png",
      url: "/images/icon-192.png",
      altText: "Navistara favicon 192px",
    },
    {
      id: "media-ceo",
      filename: "ceo-founder.jpg",
      title: "CEO & Founder Studio Portrait",
      folder: "roles",
      mimeType: "image/jpeg",
      url: "/images/roles/ceo-founder.jpg",
      altText: "Aarav Narayanan portrait",
    },
    {
      id: "media-cto",
      filename: "cto-cofounder.jpg",
      title: "Co-Founder & CTO Studio Portrait",
      folder: "roles",
      mimeType: "image/jpeg",
      url: "/images/roles/cto-cofounder.jpg",
      altText: "Karthikeyan Subramanian portrait",
    },
    {
      id: "media-creative",
      filename: "creative-director.jpg",
      title: "Creative Director Portrait",
      folder: "roles",
      mimeType: "image/jpeg",
      url: "/images/roles/creative-director.jpg",
      altText: "Meera Sundaram portrait",
    },
    {
      id: "media-engineer",
      filename: "lead-engineer.jpg",
      title: "Lead Full-Stack Engineer Portrait",
      folder: "roles",
      mimeType: "image/jpeg",
      url: "/images/roles/lead-engineer.jpg",
      altText: "Vikramaditya Nair portrait",
    },
    {
      id: "media-designer",
      filename: "product-designer.jpg",
      title: "Senior Product Designer Portrait",
      folder: "roles",
      mimeType: "image/jpeg",
      url: "/images/roles/product-designer.jpg",
      altText: "Divya Krishnan portrait",
    },
    {
      id: "media-operations",
      filename: "operations-lead.jpg",
      title: "Operations & Logistics Lead Portrait",
      folder: "roles",
      mimeType: "image/jpeg",
      url: "/images/roles/operations-lead.jpg",
      altText: "Rohan Venkatesh portrait",
    },
  ];

  return base.map((item) => ({
    ...item,
    fileSize: 0,
    width: null,
    height: null,
    deletedAt: null,
    uploadedBy: "system-seed",
    createdAt: now,
  }));
}
