export type ProjectStatus = "Concept" | "In Development" | "Launched";

export type RoleCategory = "founder_ceo" | "employee";

export interface CompanyRole {
  id: string;
  name: string;
  roleTitle: string;
  category: RoleCategory;
  department: string;
  responsibilities: string;
  photoUrl: string | null;
  accentHex: string;
}

export type DivisionClassification =
  | "Active Services"
  | "Registered Activity Area"
  | "Future Initiative";

export interface BusinessDivision {
  id: string;
  code: string;
  name: string;
  tagline: string;
  description: string;
  classifications: DivisionClassification[];
  highlights: string[];
  accentHex: string;
  iconName:
    | "Cpu"
    | "Film"
    | "Utensils"
    | "Truck"
    | "GraduationCap"
    | "Building2"
    | "Compass"
    | "Sparkles";
  disclaimer?: string;
}

export interface InnovationProject {
  id: string;
  title: string;
  subtitle: string;
  status: ProjectStatus;
  division: string;
  summary: string;
  objectives: string[];
  timelineLabel: string;
  projectUrl?: string | null;
}

export interface VerifiedStat {
  value: number;
  label: string;
  detail: string;
}

export interface SocialLink {
  label: string;
  href: string;
}

export const COMPANY_CONFIG = {
  brand: {
    name: "NAVISTARA GROUPS",
    shortName: "Navistara",
    primaryTagline: "One Vision. Infinite Possibilities.",
    secondaryTagline: "Building Tomorrow, Beyond Boundaries.",
    closingStatement: "From a single vision to infinite possibilities.",
    logoPath: "/images/navistara-logo.webp",
    logoFallbackPath: "/images/navistara-logo.jpg",
    siteUrl: process.env.NEXT_PUBLIC_SITE_URL || "https://navistaragroups.com",
  },
  loader: {
    text: "Preparing your journey into the future.",
  },
  opening: {
    headline: "Every great vision begins with a possibility.",
    subline: "Scroll to discover our world.",
  },
  earthSequence: {
    markers: [
      {
        id: "asia",
        label: "Asia",
        caption: "Beyond Boundaries.",
        lat: 34.0479,
        lon: 100.6197,
        scrollStart: 0.08,
        scrollEnd: 0.28,
      },
      {
        id: "india",
        label: "India",
        caption: "Born in India.",
        lat: 20.5937,
        lon: 78.9629,
        scrollStart: 0.28,
        scrollEnd: 0.54,
      },
      {
        id: "tamil-nadu",
        label: "Tamil Nadu",
        caption: "Driven by Innovation.",
        lat: 11.1271,
        lon: 78.6569,
        scrollStart: 0.54,
        scrollEnd: 0.78,
      },
      {
        id: "coimbatore",
        label: "Coimbatore, Tamil Nadu",
        caption: "Coimbatore, Tamil Nadu.",
        lat: 11.0168,
        lon: 76.9558,
        scrollStart: 0.78,
        scrollEnd: 1.0,
      },
    ],
    imageryAttribution:
      "Earth planetary textures adapted from NASA Visible Earth (Blue Marble / Black Marble) via Three.js open-source planet maps.",
  },
  campus: {
    conceptualNotice:
      "Conceptual architectural visualization representing the future vision of Navistara Groups — not an existing physical headquarters.",
    lobbyStatement:
      "We are building more than businesses. We are building possibilities.",
  },
  about: {
    heading: "One Group. Many Possibilities.",
    paragraphs: [
      "Navistara Groups is a multidisciplinary enterprise built on a vision of innovation, creativity and sustainable growth. Our ambition is to connect technology, creative industries and emerging business opportunities through a unified ecosystem.",
      "Rooted in Tamil Nadu, we aspire to create meaningful solutions, empower businesses and develop opportunities that contribute to a better tomorrow.",
      "We believe the future belongs to those who dare to imagine, innovate and build.",
    ],
    verifiedStats: [
      {
        value: 2025,
        label: "Enterprise Registration Year",
        detail: "Incorporated vision formalized on 22 July 2025",
      },
      {
        value: 20,
        label: "Registered NIC Activity Codes",
        detail: "Verified multi-sector service scope on Udyam record",
      },
      {
        value: 2026,
        label: "Udyam Registration Year",
        detail: "MSME Udyam registration recorded on 5 August 2026",
      },
    ] satisfies VerifiedStat[],
  },
  divisions: [
    {
      id: "technologies",
      code: "01",
      name: "Navistara Technologies",
      tagline: "Engineering the Digital Future.",
      description:
        "Custom software development, website development, web portals, IT consulting, software maintenance and digital solutions.",
      classifications: ["Active Services", "Registered Activity Area"],
      highlights: [
        "Custom Web & Portal Architecture",
        "Full-Stack Software Engineering",
        "IT Consulting & Lifecycle Maintenance",
      ],
      accentHex: "#397BFF",
      iconName: "Cpu",
    },
    {
      id: "visuals",
      code: "02",
      name: "Navistara Visuals",
      tagline: "Turning Imagination into Reality.",
      description:
        "Creative media, cinematic storytelling, graphic design, advertising and visual communication.",
      classifications: ["Active Services", "Registered Activity Area"],
      highlights: [
        "Brand Identity & Graphic Systems",
        "Cinematic Storytelling & Motion",
        "Advertising & Visual Communication",
      ],
      accentHex: "#D4AF37",
      iconName: "Film",
    },
    {
      id: "hospitality",
      code: "03",
      name: "Navistara Hospitality",
      tagline: "Creating Experiences Worth Remembering.",
      description:
        "A vision for innovative food services, event catering and hospitality experiences.",
      classifications: ["Future Initiative", "Registered Activity Area"],
      highlights: [
        "Curated Event Catering Concepts",
        "Modern Food Service Operations",
        "Guest-Centric Experience Design",
      ],
      accentHex: "#F59E0B",
      iconName: "Utensils",
    },
    {
      id: "logistics",
      code: "04",
      name: "Navistara Logistics",
      tagline: "Connecting People. Delivering Possibilities.",
      description:
        "Courier services, delivery solutions and future logistics initiatives.",
      classifications: ["Registered Activity Area", "Future Initiative"],
      highlights: [
        "Regional Courier & Dispatch",
        "Last-Mile Delivery Networks",
        "Smart Routing Initiatives",
      ],
      accentHex: "#38BDF8",
      iconName: "Truck",
    },
    {
      id: "education",
      code: "05",
      name: "Navistara Education",
      tagline: "Empowering the Next Generation.",
      description:
        "A vision for technical education, skill development and future learning opportunities, subject to necessary approvals.",
      classifications: ["Future Initiative"],
      highlights: [
        "Technical Skill Development",
        "Career-Readiness Workshops",
        "Approval-Aligned Learning Programs",
      ],
      accentHex: "#818CF8",
      iconName: "GraduationCap",
      disclaimer:
        "Future initiative subject to applicable regulatory and institutional approvals.",
    },
    {
      id: "properties",
      code: "06",
      name: "Navistara Properties",
      tagline: "Building Spaces for Tomorrow.",
      description:
        "Exploring opportunities in real estate and property-related services.",
      classifications: ["Future Initiative", "Registered Activity Area"],
      highlights: [
        "Property Advisory Exploration",
        "Modern Commercial Concepts",
        "Sustainable Space Planning",
      ],
      accentHex: "#34D399",
      iconName: "Building2",
    },
    {
      id: "travels",
      code: "07",
      name: "Navistara Travels",
      tagline: "Discover More. Experience Beyond.",
      description:
        "Travel services and tourism-related business opportunities.",
      classifications: ["Registered Activity Area", "Future Initiative"],
      highlights: [
        "Curated Travel Coordination",
        "Regional Tourism Initiatives",
        "Corporate Mobility Support",
      ],
      accentHex: "#60A5FA",
      iconName: "Compass",
    },
    {
      id: "ventures",
      code: "08",
      name: "Navistara Ventures",
      tagline: "Investing in Ideas. Building the Future.",
      description:
        "A future-facing business development vision focused on nurturing internal concepts and collaborative entrepreneurship.",
      classifications: ["Future Initiative"],
      highlights: [
        "Internal Venture Incubation",
        "Cross-Division Synergy",
        "Strategic Ecosystem Partnerships",
      ],
      accentHex: "#D4AF37",
      iconName: "Sparkles",
      disclaimer:
        "Future-facing business development vision only. Navistara Groups does not advertise regulated financial services or solicit public investments.",
    },
  ] satisfies BusinessDivision[],
  projects: {
    heading: "The Future Is What We Build.",
    items: [
      {
        id: "jora",
        title: "JORA",
        subtitle: "Proposed Hyperlocal Commerce Ecosystem",
        status: "Concept",
        division: "Navistara Technologies & Logistics",
        summary:
          "An architectural blueprint connecting neighborhood merchants, digital storefronts, and rapid regional fulfillment across Tamil Nadu.",
        objectives: [
          "Unified merchant discovery & digital ordering",
          "Hyperlocal dispatch workflow integration",
          "Built for tier-2 and tier-3 Indian cities",
        ],
        timelineLabel: "Architecture & Feasibility Phase",
      },
      {
        id: "navistara-visuals-initiative",
        title: "Navistara Visuals",
        subtitle: "Creative Media & Storytelling Studio Initiative",
        status: "In Development",
        division: "Navistara Visuals",
        summary:
          "Developing cohesive brand systems, motion design pipelines, and visual storytelling capabilities for emerging enterprises.",
        objectives: [
          "Visual identity & digital design systems",
          "Commercial motion graphics & brand films",
          "Advertising communication frameworks",
        ],
        timelineLabel: "Active Capability Buildout",
      },
      {
        id: "future-digital-products",
        title: "Future Digital Products",
        subtitle: "Modular SaaS & Enterprise Web Portals",
        status: "Concept",
        division: "Navistara Technologies",
        summary:
          "Exploratory software tools designed to simplify operational workflows, client portals, and digital presence for growing businesses.",
        objectives: [
          "Reusable enterprise web portal foundations",
          "Automation-first service management tools",
          "Performance-optimized cloud architecture",
        ],
        timelineLabel: "R&D & Prototyping",
      },
      {
        id: "emerging-business-initiatives",
        title: "Emerging Business Initiatives",
        subtitle: "Cross-Sector Hospitality, Travel & Skill Concepts",
        status: "Concept",
        division: "Navistara Ecosystem",
        summary:
          "Early-stage exploratory roadmaps aligning our registered service categories into sustainable, community-rooted regional initiatives.",
        objectives: [
          "Hospitality & curated catering frameworks",
          "Regional travel & mobility concepts",
          "Skill-building initiatives pending approvals",
        ],
        timelineLabel: "Strategic Exploration",
      },
    ] satisfies InnovationProject[],
  },
  visionMission: {
    vision:
      "To build a diversified and innovative business ecosystem that creates meaningful opportunities across industries and contributes to sustainable progress.",
    mission:
      "To transform ideas into practical solutions through technology, creativity, responsible entrepreneurship and continuous innovation.",
    values: [
      {
        name: "Innovation",
        description: "Pioneering practical digital and operational models.",
      },
      {
        name: "Integrity",
        description: "Transparent governance, honest claims, and accountable delivery.",
      },
      {
        name: "Creativity",
        description: "Fusing imagination with purposeful visual and product craft.",
      },
      {
        name: "Excellence",
        description: "Holding every interface, service, and partnership to high standards.",
      },
      {
        name: "Collaboration",
        description: "Connecting industries, creators, and communities into one ecosystem.",
      },
      {
        name: "Sustainable Growth",
        description: "Building enduring value rooted in long-term regional progress.",
      },
    ],
  },
  registration: {
    enterpriseName: "NAVISTARA GROUPS",
    classification: "Micro Enterprise",
    majorActivity: "Services",
    enterpriseRegistrationDate: "22 July 2025",
    udyamRegistrationDate: "5 August 2026",
    registeredLocation: "Cumbum, Theni District, Tamil Nadu, India",
    verificationPortalUrl: "https://udyamregistration.gov.in/Udyam_Verify.aspx",
    complianceNote:
      "Summary details reflect verified Udyam registration attributes. Complete certificates, personal identifiers, and street-level addresses are intentionally withheld for privacy and security. Udyam registration reflects MSME classification and does not imply government endorsement or sector-specific regulatory licensing.",
  },
  founder: {
    heading: "Every Vision Begins with an Idea.",
    message:
      "Navistara Groups was envisioned with the belief that innovation should never be limited to a single industry. Through creativity, technology and entrepreneurship, we aspire to build an ecosystem that transforms possibilities into meaningful progress.",
    // Configure verified founder details below when ready to publish:
    founderName: "Founder & Managing Visionary",
    designation: "NAVISTARA GROUPS",
    portraitPath: null as string | null,
    isConfigurablePlaceholder: true,
  },
  roles: [
    {
      id: "founder-managing-visionary",
      name: "Aarav Narayanan",
      roleTitle: "Founder & Chief Executive Officer",
      category: "founder_ceo",
      department: "Executive Leadership",
      responsibilities:
        "Leads Navistara Groups' multidisciplinary strategy across technology, creative media, logistics, and emerging ventures from Tamil Nadu.",
      photoUrl: "/images/roles/ceo-founder.jpg",
      accentHex: "#D4AF37",
    },
    {
      id: "co-founder-cto",
      name: "Karthikeyan Subramanian",
      roleTitle: "Co-Founder & Chief Technology Officer",
      category: "founder_ceo",
      department: "Navistara Technologies",
      responsibilities:
        "Architects cloud platforms, enterprise web portals, AI-assisted workflows, and engineering standards powering Navistara's digital products.",
      photoUrl: "/images/roles/cto-cofounder.jpg",
      accentHex: "#397BFF",
    },
    {
      id: "creative-director-visuals",
      name: "Meera Sundaram",
      roleTitle: "Creative Director — Visuals & Brand",
      category: "employee",
      department: "Navistara Visuals",
      responsibilities:
        "Directs brand identity systems, commercial motion graphics, cinematic storytelling, and visual communication campaigns for client partners.",
      photoUrl: "/images/roles/creative-director.jpg",
      accentHex: "#D4AF37",
    },
    {
      id: "lead-fullstack-engineer",
      name: "Vikramaditya Nair",
      roleTitle: "Lead Full-Stack Software Engineer",
      category: "employee",
      department: "Navistara Technologies",
      responsibilities:
        "Builds full-stack web applications, scalable API integrations, automated CI/CD pipelines, and lifecycle maintenance for enterprise clients.",
      photoUrl: "/images/roles/lead-engineer.jpg",
      accentHex: "#38BDF8",
    },
    {
      id: "product-ui-designer",
      name: "Divya Krishnan",
      roleTitle: "Senior Product & UI/UX Designer",
      category: "employee",
      department: "Navistara Technologies",
      responsibilities:
        "Designs interactive web experiences, modular design systems, 3D visual interfaces, and user-tested product prototypes from concept to launch.",
      photoUrl: "/images/roles/product-designer.jpg",
      accentHex: "#818CF8",
    },
    {
      id: "operations-logistics-lead",
      name: "Rohan Venkatesh",
      roleTitle: "Operations & Logistics Lead",
      category: "employee",
      department: "Navistara Logistics",
      responsibilities:
        "Coordinates regional courier dispatch, hyperlocal commerce fulfillment blueprints including JORA, partner onboarding, and delivery SLAs.",
      photoUrl: "/images/roles/operations-lead.jpg",
      accentHex: "#34D399",
    },
  ] satisfies CompanyRole[],
  contact: {
    heading: "Let’s Build Something Extraordinary.",
    // Configure verified business email / phone / office hours here:
    businessEmail:
      process.env.NEXT_PUBLIC_CONTACT_EMAIL || "navistaragroups@gmail.com",
    businessPhone: process.env.NEXT_PUBLIC_CONTACT_PHONE || "",
    regionLabel: "Tamil Nadu, India",
  },
  careers: {
    heading: "Grow With the Ecosystem",
    summary:
      "As Navistara Groups expands across technology, creative media, logistics, and emerging verticals, we welcome inquiries from builders, designers, engineers, and strategic collaborators.",
  },
  socialLinks: [
    // Add verified public URLs when ready, e.g.:
    // { label: "LinkedIn", href: "https://linkedin.com/company/navistara-groups" },
  ] as SocialLink[],
};
