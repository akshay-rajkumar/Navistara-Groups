# NAVISTARA GROUPS — Corporate Experience

An immersive, scroll-driven 3D corporate website for **NAVISTARA GROUPS** (*"One Vision. Infinite Possibilities."*), built with Next.js (App Router), TypeScript, Tailwind CSS, Three.js, React Three Fiber, Drei, GSAP ScrollTrigger, Lenis, Framer Motion, and Lucide Icons.

---

## Key Features

- **Cinematic Real-Progress Preloader**: Tracks actual preload completion of planetary textures, the Navistara logo, the GLB campus model, and fonts, with a **Skip Introduction** control.
- **Outer Space → Coimbatore 3D Earth Zoom**: Scroll-controlled camera trajectory (`Outer Space → Earth Orbit → Asia → India → Tamil Nadu → Coimbatore`) with custom GLSL day/night city-lights shader, Fresnel atmosphere, rotating cloud layer, and coordinate telemetry.
- **Conceptual Corporate Campus & Lobby**: Loads `/public/models/navistara-campus.glb`, mounts the original Navistara logo on the exterior medallion, animates sliding entrance doors, and transitions into a reflective futuristic lobby with interactive division panels.
- **Business Ecosystem & Innovation Showcase**: Pinned horizontal scrolling showcase of all 8 divisions (distinguishing active services, registered NIC activity areas, and future initiatives), plus filterable innovation blueprints (`Concept`, `In Development`, `Launched`).
- **Accessibility & Performance**: Reduced-Motion / Lite mode toggle (`prefers-reduced-motion` aware), WebGL error boundary and fallback view, adaptive DPR, WebP textures, SEO & Open Graph metadata, `sitemap.xml`, and `robots.txt`.
- **Honest Contact API (`/api/contact`)**: Full client + server validation and honeypot/timing spam protection. Delivers via Resend or Webhook when configured, and never fakes successful delivery when no backend environment variables are connected.

---

## Local Installation & Running

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

### Production Build

```bash
npm run typecheck
npm run lint
npm run build
npm run start
```

---

## Centralized Content & Asset Replacement

### 1. Company Content (`src/config/company.ts`)
All brand copy, verified Udyam registration details, 8 business divisions, innovation projects, founder fields, and social links live in `src/config/company.ts`:
- **Founder details**: Update `founder.founderName`, `founder.designation`, `founder.portraitPath` (e.g. `"/images/founder.webp"`), and `founder.message`.
- **Social links**: Add verified URLs inside `socialLinks`.
- **Project status**: Change any project status between `"Concept"`, `"In Development"`, and `"Launched"` only when verified.

### 2. Logo & 3D Assets (`public/`)
- **Logo**: `public/images/navistara-logo.webp` and `public/images/navistara-logo.jpg`
- **3D Campus Model**: `public/models/navistara-campus.glb` (regenerated via `npm run build:models`)
- **Earth Textures**: `public/textures/earth-{day,night,clouds,normal,specular}.webp` (adapted from NASA Visible Earth via Three.js open-source planet maps)

---

## Environment Variables (Admin, Database, Contact & Deployment)

Create a `.env.local` file (see `.env.example`) for admin panel access, PostgreSQL/Supabase persistence, and contact form delivery:

```env
# Public metadata & contact display
NEXT_PUBLIC_SITE_URL=https://navistaragroups.com
NEXT_PUBLIC_CONTACT_EMAIL=hello@navistaragroups.com
NEXT_PUBLIC_CONTACT_PHONE=

# Restricted Admin Console (/admin)
ADMIN_EMAIL=admin@navistaragroups.com
ADMIN_PASSWORD_HASH=<salt>:<scrypt-hash>
ADMIN_SESSION_SECRET=<random-hex-secret>

# PostgreSQL / Supabase Connection String (persists admin edits to cards)
DATABASE_URL=postgresql://...

# Contact Form Delivery (optional: configure one)
CONTACT_WEBHOOK_URL=
RESEND_API_KEY=
RESEND_FROM_EMAIL=Navistara Website <no-reply@navistaragroups.com>
CONTACT_TO_EMAIL=
```

### Admin Panel (`/admin`)
- Access the unlisted admin console at `/admin` using the exact configured `ADMIN_EMAIL` and password.
- Once `DATABASE_URL` (PostgreSQL or Supabase) is set, the database tables (`ecosystem_divisions`, `innovation_projects`, `cms_meta`) initialize automatically on first load.
- Any changes saved, hidden, added, or deleted by the admin in `/admin` immediately control the cards displayed in the **Lobby Moving Gallery**, **Our Business Ecosystem**, and **Innovation & Future Projects** sections.

> If neither `CONTACT_WEBHOOK_URL` nor `RESEND_API_KEY` + `CONTACT_TO_EMAIL` is set, `/api/contact` returns HTTP `503` (`BACKEND_NOT_CONFIGURED`) so inquiries are never silently discarded or falsely marked as sent.

---

## Deployment

Deploy directly to **Vercel**, **Netlify**, or any Node.js hosting platform supporting Next.js 15 (`npm run build && npm run start`).
