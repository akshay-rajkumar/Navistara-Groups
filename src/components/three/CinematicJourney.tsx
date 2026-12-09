"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import * as THREE from "three";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import {
  ArrowDown,
  Briefcase,
  Building2,
  Compass,
  Crown,
  MapPin,
  Sparkles,
} from "lucide-react";
import { COMPANY_CONFIG, type CompanyRole } from "@/config/company";
import type { SectionContent } from "@/lib/cms-types";
import { useMotionSettings } from "@/components/ui/MotionContext";
import { useSiteSettings } from "@/components/layout/SiteSettingsContext";
import { MagneticButton } from "@/components/ui/MagneticButton";
import { NavistaraLogo } from "@/components/ui/NavistaraLogo";
import { EarthStage, latLonToVector3 } from "./EarthStage";
import { CampusAndLobbyStage } from "./CampusAndLobbyStage";
import { WebGLErrorBoundary } from "./WebGLErrorBoundary";

gsap.registerPlugin(ScrollTrigger);

interface CameraDirectorProps {
  progressRef: React.MutableRefObject<number>;
}

/**
 * Maps normalized scroll progress [0..1] along a continuous cinematic spline:
 * 0.00 - 0.54: Outer Space -> Earth Orbit -> Asia -> India -> Tamil Nadu -> Coimbatore
 * 0.54 - 0.80: Aerial Coimbatore Sunrise -> Navistara Groups Corporate Tower -> Entrance
 * 0.80 - 1.00: Doors Open -> Glide inside Futuristic Corporate Lobby
 */
function CameraDirector({ progressRef }: CameraDirectorProps) {
  const { camera } = useThree();

  const keyframes = useMemo(() => {
    const spacePos = latLonToVector3(16.0, 58.0, 7.2);
    const asiaCam = latLonToVector3(34.05, 100.62, 5.1);
    const indiaCam = latLonToVector3(20.59, 78.96, 3.65);
    const tnCam = latLonToVector3(11.13, 78.66, 2.95);
    const cbeCam = latLonToVector3(11.02, 76.96, 2.48);

    return {
      spacePos,
      asiaCam,
      indiaCam,
      tnCam,
      cbeCam,
      earthCenter: new THREE.Vector3(0, 0, 0),
      cbeTarget: latLonToVector3(11.02, 76.96, 2.0),
      campusAerialPos: new THREE.Vector3(14, 24, 34),
      campusMidPos: new THREE.Vector3(3.2, 11.5, 22),
      campusEntrancePos: new THREE.Vector3(0, 2.2, 10.8),
      lobbyPos: new THREE.Vector3(0, 2.25, 1.2),
      lobbyDeepPos: new THREE.Vector3(0, 2.35, 0.4),
      campusLookTower: new THREE.Vector3(0, 12.5, -2.0),
      campusLookEntrance: new THREE.Vector3(0, 2.1, -3.5),
      lobbyLook: new THREE.Vector3(0, 2.8, -5.8),
    };
  }, []);

  const tempPos = useMemo(() => new THREE.Vector3(), []);
  const tempLook = useMemo(() => new THREE.Vector3(), []);
  const tempMidLook = useMemo(() => new THREE.Vector3(), []);
  const prevStageRef = useRef<"earth" | "campus">("earth");

  useFrame((_, delta) => {
    const p = progressRef.current;
    const stage: "earth" | "campus" = p < 0.54 ? "earth" : "campus";

    if (p < 0.54) {
      // Earth Zoom Phase
      const t = p / 0.54;
      if (t < 0.25) {
        const u = t / 0.25;
        const ease = u * u * (3 - 2 * u);
        tempPos.lerpVectors(keyframes.spacePos, keyframes.asiaCam, ease);
        tempLook.copy(keyframes.earthCenter);
      } else if (t < 0.52) {
        const u = (t - 0.25) / 0.27;
        const ease = u * u * (3 - 2 * u);
        tempPos.lerpVectors(keyframes.asiaCam, keyframes.indiaCam, ease);
        tempLook.lerpVectors(keyframes.earthCenter, keyframes.cbeTarget, ease * 0.45);
      } else if (t < 0.78) {
        const u = (t - 0.52) / 0.26;
        const ease = u * u * (3 - 2 * u);
        tempPos.lerpVectors(keyframes.indiaCam, keyframes.tnCam, ease);
        tempMidLook.lerpVectors(keyframes.earthCenter, keyframes.cbeTarget, 0.45);
        tempLook.lerpVectors(tempMidLook, keyframes.cbeTarget, ease);
      } else {
        const u = (t - 0.78) / 0.22;
        const ease = u * u * (3 - 2 * u);
        tempPos.lerpVectors(keyframes.tnCam, keyframes.cbeCam, ease);
        tempLook.copy(keyframes.cbeTarget);
      }
    } else if (p < 0.78) {
      // Corporate Tower Aerial -> Ground Entrance
      const t = (p - 0.54) / 0.24;
      if (t < 0.5) {
        const u = t / 0.5;
        const ease = u * u * (3 - 2 * u);
        tempPos.lerpVectors(keyframes.campusAerialPos, keyframes.campusMidPos, ease);
        tempLook.lerpVectors(
          keyframes.campusLookTower,
          keyframes.campusLookEntrance,
          ease * 0.55
        );
      } else {
        const u = (t - 0.5) / 0.5;
        const ease = u * u * (3 - 2 * u);
        tempPos.lerpVectors(keyframes.campusMidPos, keyframes.campusEntrancePos, ease);
        tempMidLook.lerpVectors(
          keyframes.campusLookTower,
          keyframes.campusLookEntrance,
          0.55
        );
        tempLook.lerpVectors(tempMidLook, keyframes.campusLookEntrance, ease);
      }
    } else if (p < 0.90) {
      // Enter the Building -> Futuristic Lobby
      const t = THREE.MathUtils.clamp((p - 0.78) / 0.12, 0, 1);
      const ease = t * t * (3 - 2 * t);
      tempPos.lerpVectors(keyframes.campusEntrancePos, keyframes.lobbyPos, ease);
      tempLook.lerpVectors(keyframes.campusLookEntrance, keyframes.lobbyLook, ease);
    } else {
      // Dwell inside Futuristic Lobby facing Logo & Gallery
      const t = THREE.MathUtils.clamp((p - 0.90) / 0.10, 0, 1);
      const ease = t * t * (3 - 2 * t);
      tempPos.lerpVectors(keyframes.lobbyPos, keyframes.lobbyDeepPos, ease);
      tempLook.copy(keyframes.lobbyLook);
    }

    if (prevStageRef.current !== stage) {
      prevStageRef.current = stage;
      camera.position.copy(tempPos);
    } else {
      const alpha = 1 - Math.exp(-8 * Math.min(delta, 0.1));
      camera.position.lerp(tempPos, alpha);
    }
    camera.lookAt(tempLook);
  });

  return null;
}

interface CinematicJourneyProps {
  roles?: CompanyRole[];
  sectionContent?: SectionContent;
  onPhaseChange?: (progress: number) => void;
  onJumpToSection: (sectionId: string) => void;
  onSelectRole?: (roleId: string) => void;
}

function RoleMarqueeCard({
  role,
  onSelect,
}: {
  role: CompanyRole;
  onSelect: () => void;
}) {
  const isExecutive = role.category === "founder_ceo";
  const accentColor = role.accentHex || "#D4AF37";

  return (
    <div className="group pointer-events-auto relative h-[212px] w-64 shrink-0 sm:w-72 hover:z-30 focus-within:z-30">
      <button
        type="button"
        onClick={onSelect}
        aria-label={`${role.name} — ${role.roleTitle}`}
        className="glass-panel absolute bottom-0 left-1/2 flex w-64 -translate-x-1/2 flex-col overflow-hidden rounded-2xl border border-electric/30 text-left transition-all duration-300 ease-out group-hover:w-72 group-hover:-translate-y-2 group-hover:border-gold/75 group-hover:bg-midnight/95 group-hover:shadow-[0_24px_60px_rgba(5,5,8,0.92),0_0_28px_rgba(212,175,55,0.22)] group-focus-within:w-72 group-focus-within:-translate-y-2 group-focus-within:border-gold/75 group-focus-within:bg-midnight/95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-electric sm:w-72 sm:group-hover:w-[22rem] sm:group-focus-within:w-[22rem]"
      >
        {/* Employee / Leadership Portrait + Top Badge Only (default state) */}
        <div className="relative h-[212px] w-full shrink-0 overflow-hidden border-b border-transparent bg-midnight/75 transition-all duration-300 ease-out group-hover:h-36 group-hover:border-pure/10 group-focus-within:h-36 group-focus-within:border-pure/10">
          {role.photoUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              src={role.photoUrl}
              alt={`${role.name} — ${role.roleTitle}`}
              className="h-full w-full object-cover object-top transition-transform duration-500 group-hover:scale-105"
            />
          ) : (
            <div className="relative flex h-full w-full items-center justify-center">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute inset-0"
                style={{
                  background: `radial-gradient(circle at 50% 45%, ${accentColor}26, transparent 70%)`,
                }}
              />
              <NavistaraLogo
                size={76}
                glow
                className="transition-transform duration-300 group-hover:scale-110 group-focus-within:scale-110"
              />
            </div>
          )}

          <div className="absolute left-3 top-3">
            <span
              className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[9px] font-semibold uppercase tracking-wider backdrop-blur-md ${
                isExecutive
                  ? "border-gold/55 bg-space/80 text-gold"
                  : "border-electric/50 bg-space/80 text-[#9bc0ff]"
              }`}
            >
              {isExecutive ? (
                <Crown className="h-2.5 w-2.5" />
              ) : (
                <Briefcase className="h-2.5 w-2.5" />
              )}
              <span>{isExecutive ? "CEO & Founders" : "Employee"}</span>
            </span>
          </div>

          <span
            className="absolute right-3.5 top-3.5 h-2 w-2 rounded-full"
            style={{
              backgroundColor: accentColor,
              boxShadow: `0 0 10px ${accentColor}`,
            }}
          />
        </div>

        {/* Full Details — Revealed Smoothly on Hover / Focus */}
        <div className="grid grid-rows-[0fr] opacity-0 transition-all duration-300 ease-out group-hover:grid-rows-[1fr] group-hover:opacity-100 group-focus-within:grid-rows-[1fr] group-focus-within:opacity-100">
          <div className="overflow-hidden">
            <div className="flex flex-col p-3.5 sm:p-4">
              <div className="text-[10px] font-mono uppercase tracking-wider text-platinum/70">
                {role.department || "Navistara Groups"}
              </div>
              <div className="mt-1 font-display text-base font-bold text-pure transition-colors group-hover:text-gold group-focus-within:text-gold sm:text-lg">
                {role.name}
              </div>
              <p
                className="mt-0.5 font-display text-xs font-semibold"
                style={{ color: accentColor }}
              >
                {role.roleTitle}
              </p>

              <div className="mt-3 border-t border-pure/10 pt-2.5">
                <p className="text-[10px] font-semibold uppercase tracking-[0.18em] text-platinum/55">
                  Role in the Company
                </p>
                <p className="mt-1 max-h-36 overflow-y-auto pr-1 text-xs leading-relaxed text-platinum/90">
                  {role.responsibilities}
                </p>
              </div>

              <div className="mt-3 flex items-center justify-between gap-2 border-t border-pure/10 pt-2.5 text-[10px] uppercase tracking-wider text-electric">
                <span className="truncate text-gold">
                  {role.department || "Team Profile"}
                </span>
                <span className="shrink-0 text-platinum/75 group-hover:text-pure group-focus-within:text-pure">
                  View Roles →
                </span>
              </div>
            </div>
          </div>
        </div>
      </button>
    </div>
  );
}

interface JourneyUiPhase {
  key: string;
  markerId: string | null;
  telemetryIdx: number;
  isOpening: boolean;
  showEarthTelemetry: boolean;
  isCampusReveal: boolean;
  isCampusEntranceHero: boolean;
  isLobbyPhase: boolean;
  showEarth: boolean;
  showCampus: boolean;
}

const TELEMETRY_READOUTS = [
  { lat: "00.0000° N", lon: "00.0000° E", alt: "35,786 KM ORBIT" },
  { lat: "34.0479° N", lon: "100.6197° E", alt: "6,400 KM — ASIA" },
  { lat: "20.5937° N", lon: "78.9629° E", alt: "1,850 KM — INDIA" },
  { lat: "11.1271° N", lon: "78.6569° E", alt: "420 KM — TAMIL NADU" },
  { lat: "11.0168° N", lon: "76.9558° E", alt: "COIMBATORE, TAMIL NADU" },
] as const;

function deriveJourneyUiPhase(p: number): JourneyUiPhase {
  const t = p / 0.54;
  const marker =
    p < 0.54
      ? COMPANY_CONFIG.earthSequence.markers.find(
          (m) => t >= m.scrollStart && t < m.scrollEnd
        ) ?? null
      : null;
  const telemetryIdx =
    p < 0.14 ? 0 : p < 0.28 ? 1 : p < 0.41 ? 2 : p < 0.51 ? 3 : 4;
  const isOpening = p < 0.06;
  const showEarthTelemetry = p >= 0.06 && p < 0.56;
  const isCampusReveal = p >= 0.58 && p < 0.84;
  const isCampusEntranceHero = p >= 0.76 && p < 0.84;
  const isLobbyPhase = p >= 0.91;
  const showEarth = p < 0.58;
  const showCampus = p >= 0.52;
  const markerId = marker?.id ?? null;
  const key = `${markerId ?? ""}|${telemetryIdx}|${+isOpening}|${+showEarthTelemetry}|${+isCampusReveal}|${+isCampusEntranceHero}|${+isLobbyPhase}|${+showEarth}|${+showCampus}`;
  return {
    key,
    markerId,
    telemetryIdx,
    isOpening,
    showEarthTelemetry,
    isCampusReveal,
    isCampusEntranceHero,
    isLobbyPhase,
    showEarth,
    showCampus,
  };
}

export function CinematicJourney({
  roles = COMPANY_CONFIG.roles,
  sectionContent,
  onPhaseChange,
  onJumpToSection,
  onSelectRole,
}: CinematicJourneyProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const cloudVeilRef = useRef<HTMLDivElement>(null);
  const progressRef = useRef(0);
  const [uiPhase, setUiPhase] = useState<JourneyUiPhase>(() =>
    deriveJourneyUiPhase(0)
  );
  const lastPhaseKeyRef = useRef(uiPhase.key);
  const lastNavVisibleRef = useRef<boolean | null>(null);
  const [isJourneyInView, setIsJourneyInView] = useState(true);
  const [isTabActive, setIsTabActive] = useState(true);
  const { reducedMotion, webglSupported, isMobile, isLowEnd } =
    useMotionSettings();
  const settings = useSiteSettings();
  const openingHeadline =
    sectionContent?.heading ||
    settings.homepage.openingHeadline ||
    COMPANY_CONFIG.opening.headline;
  const openingSubline =
    sectionContent?.subheading ||
    settings.homepage.openingSubline ||
    COMPANY_CONFIG.opening.subline;
  const lobbyStatement =
    sectionContent?.customHtmlNote ||
    settings.homepage.lobbyStatement ||
    COMPANY_CONFIG.campus.lobbyStatement;
  const conceptualNotice =
    settings.homepage.conceptualNotice || COMPANY_CONFIG.campus.conceptualNotice;

  // Only enable continuous marquee scrolling when there are more than 3 roles; <= 3 renders statically centered
  const shouldScrollRoles = roles.length > 3;
  const marqueeRoles = useMemo(() => {
    if (roles.length === 0) return [];
    if (!shouldScrollRoles) return roles;
    const repeatCount = Math.max(1, Math.ceil(6 / roles.length));
    const halfTrack = Array.from({ length: repeatCount }, () => roles).flat();
    return [...halfTrack, ...halfTrack];
  }, [roles, shouldScrollRoles]);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const trigger = ScrollTrigger.create({
      trigger: el,
      start: "top top",
      end: "bottom bottom",
      scrub: true,
      onUpdate: (self) => {
        const p = self.progress;
        progressRef.current = p;

        if (cloudVeilRef.current) {
          cloudVeilRef.current.style.opacity =
            p >= 0.49 && p < 0.58
              ? (Math.sin(((p - 0.49) / 0.09) * Math.PI) * 0.85).toFixed(3)
              : "0";
        }

        const nextPhase = deriveJourneyUiPhase(p);
        if (nextPhase.key !== lastPhaseKeyRef.current) {
          lastPhaseKeyRef.current = nextPhase.key;
          setUiPhase(nextPhase);
        }

        const navOpen = p >= 0.91;
        if (navOpen !== lastNavVisibleRef.current) {
          lastNavVisibleRef.current = navOpen;
          onPhaseChange?.(p);
        }
      },
    });

    // Pause WebGL render loop when scrolled past the 3D journey or when tab is backgrounded
    const io = new IntersectionObserver(
      ([entry]) => {
        if (entry) setIsJourneyInView(entry.isIntersecting);
      },
      { threshold: 0 }
    );
    io.observe(el);

    const onVisibility = () => {
      setIsTabActive(document.visibilityState === "visible");
    };
    document.addEventListener("visibilitychange", onVisibility);

    const rafId = requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    return () => {
      cancelAnimationFrame(rafId);
      io.disconnect();
      document.removeEventListener("visibilitychange", onVisibility);
      trigger.kill();
      ScrollTrigger.refresh();
    };
  }, [onPhaseChange]);

  const initialCameraPos = useMemo(() => {
    const pos = latLonToVector3(16.0, 58.0, 7.2);
    return [pos.x, pos.y, pos.z] as [number, number, number];
  }, []);

  const activeEarthMarker = useMemo(() => {
    if (!uiPhase.markerId) return null;
    return (
      COMPANY_CONFIG.earthSequence.markers.find(
        (m) => m.id === uiPhase.markerId
      ) || null
    );
  }, [uiPhase.markerId]);

  const {
    isOpening,
    showEarthTelemetry,
    isCampusReveal,
    isCampusEntranceHero,
    isLobbyPhase,
    showEarth,
    showCampus,
  } = uiPhase;

  const telemetry = TELEMETRY_READOUTS[uiPhase.telemetryIdx];

  // Accessible fallback when WebGL is disabled/unsupported OR Reduced Motion is active
  const accessibleFallback = (
    <section
      aria-label="Navistara Groups Journey Overview"
      className="relative min-h-screen flex flex-col justify-center px-6 py-24 md:px-12 overflow-hidden bg-gradient-to-b from-space via-midnight to-space"
    >
      <div className="mx-auto max-w-6xl w-full space-y-12">
        <div className="glass-panel rounded-3xl p-8 md:p-12 border border-platinum/15">
          <div className="inline-flex items-center gap-2 rounded-full border border-electric/35 bg-electric/10 px-4 py-1.5 text-xs font-medium uppercase tracking-[0.2em] text-electric">
            <Compass className="h-3.5 w-3.5" />
            <span>Outer Space → India → Coimbatore, Tamil Nadu</span>
          </div>
          <h1 className="mt-6 font-display text-4xl font-bold tracking-tight text-pure sm:text-6xl">
            {settings.siteName}
          </h1>
          <p className="mt-3 font-display text-xl text-gradient-gold sm:text-2xl">
            {settings.primaryTagline}
          </p>
          <p className="mt-4 max-w-2xl text-base leading-relaxed text-platinum">
            {openingHeadline} {lobbyStatement}
          </p>
          <div className="mt-8 flex flex-wrap gap-4">
            <MagneticButton
              variant="primary"
              onClick={() => onJumpToSection("about")}
            >
              Explore Our World
            </MagneticButton>
            <MagneticButton
              variant="secondary"
              onClick={() => onJumpToSection("roles")}
            >
              Meet Our Team
            </MagneticButton>
            <MagneticButton
              variant="gold"
              onClick={() => onJumpToSection("contact")}
            >
              Partner With Us
            </MagneticButton>
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {COMPANY_CONFIG.earthSequence.markers.map((m) => (
            <div
              key={m.id}
              className="glass-panel rounded-2xl p-5 border border-platinum/10"
            >
              <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-gold">
                <MapPin className="h-3.5 w-3.5" />
                <span>{m.label}</span>
              </div>
              <p className="mt-2 font-display text-lg font-semibold text-pure">
                {m.caption}
              </p>
              <p className="mt-1 text-xs text-platinum/70">
                {m.lat.toFixed(2)}° N, {m.lon.toFixed(2)}° E
              </p>
            </div>
          ))}
        </div>

        <p className="text-xs text-platinum/60">
          {COMPANY_CONFIG.campus.conceptualNotice}
        </p>
      </div>
    </section>
  );

  if (!webglSupported || reducedMotion) {
    return accessibleFallback;
  }

  return (
    <div
      ref={containerRef}
      id="journey"
      className="relative h-[520vh] w-full bg-space"
    >
      <div className="sticky top-0 h-screen w-full overflow-hidden">
        <WebGLErrorBoundary fallback={accessibleFallback}>
          <Canvas
            frameloop={isJourneyInView && isTabActive ? "always" : "never"}
            dpr={isLowEnd ? [1, 1.2] : isMobile ? [1, 1.35] : [1, 1.75]}
            camera={{ position: initialCameraPos, fov: 44, near: 0.05, far: 180 }}
            gl={{
              antialias: true,
              powerPreference: "high-performance",
              toneMapping: THREE.ACESFilmicToneMapping,
              toneMappingExposure: 1.08,
            }}
          >
            <color attach="background" args={["#050508"]} />
            <CameraDirector progressRef={progressRef} />
            <EarthStage
              progressRef={progressRef}
              isMobile={isMobile}
              visible={showEarth}
              activeMarkerId={activeEarthMarker?.id ?? null}
            />
            <CampusAndLobbyStage
              progressRef={progressRef}
              isMobile={isMobile}
              visible={showCampus}
            />
          </Canvas>
        </WebGLErrorBoundary>

        {/* Atmospheric cloud transition veil between Coimbatore orbit & corporate campus */}
        <div
          ref={cloudVeilRef}
          aria-hidden="true"
          className="pointer-events-none fixed inset-0 z-10 transition-opacity duration-500 will-change-[opacity]"
          style={{
            opacity: 0,
            background:
              "radial-gradient(circle at 50% 45%, rgba(200,220,255,0.62) 0%, rgba(57,123,255,0.28) 45%, rgba(5,5,8,0.85) 100%)",
            backdropFilter: "blur(14px)",
          }}
        />

        {/* Opening Scene Typography */}
        <div
          className={`pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-end pb-16 md:pb-24 px-6 text-center transition-all duration-700 ${
            isOpening ? "opacity-100 translate-y-0" : "opacity-0 translate-y-6"
          }`}
        >
          <p className="max-w-2xl font-display text-2xl font-medium tracking-tight text-pure sm:text-4xl md:text-5xl drop-shadow-[0_4px_24px_rgba(5,5,8,0.9)]">
            {openingHeadline}
          </p>
          <div className="mt-6 flex flex-col items-center gap-3 text-xs uppercase tracking-[0.28em] text-platinum/85">
            <span>{openingSubline}</span>
            <ArrowDown className="h-4 w-4 animate-bounce text-gold" />
          </div>
        </div>

        {/* Scroll-Controlled Earth Zoom Telemetry & Narrative Captions */}
        {showEarthTelemetry && (
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-6 md:p-12">
            <div className="flex flex-wrap items-start justify-between gap-4 pt-12 md:pt-14">
              <div className="glass-panel rounded-xl px-4 py-2.5 text-[11px] font-mono tracking-wider text-platinum">
                <div className="text-gold">{telemetry.alt}</div>
                <div className="mt-0.5 text-platinum/75">
                  {telemetry.lat} · {telemetry.lon}
                </div>
              </div>
            </div>

            {activeEarthMarker && (
              <div className="mb-10 max-w-xl">
                <div className="inline-flex items-center gap-2 rounded-full border border-electric/35 bg-space/70 px-3.5 py-1 text-[11px] uppercase tracking-[0.22em] text-electric backdrop-blur-md">
                  <MapPin className="h-3 w-3 text-gold" />
                  <span>{activeEarthMarker.label}</span>
                </div>
                <h2 className="mt-4 font-display text-3xl font-semibold tracking-tight text-pure sm:text-5xl drop-shadow-[0_4px_28px_rgba(5,5,8,0.95)]">
                  {activeEarthMarker.caption}
                </h2>
              </div>
            )}
          </div>
        )}

        {/* Corporate Campus Conceptual Reveal Overlay */}
        {isCampusReveal && (
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-between p-6 md:p-14">
            <div className="pt-14 flex justify-start">
              <div className="glass-panel-gold inline-flex items-center gap-2 rounded-full px-4 py-1.5 text-[11px] font-medium tracking-wide text-gold">
                <Building2 className="h-3.5 w-3.5" />
                <span>{conceptualNotice}</span>
              </div>
            </div>

            <div
              aria-hidden={!isCampusEntranceHero}
              className={`max-w-3xl pb-6 md:pb-10 transition-opacity duration-500 ${
                isCampusEntranceHero
                  ? "opacity-100 pointer-events-auto"
                  : "opacity-0 pointer-events-none"
              }`}
            >
              <p className="text-xs uppercase tracking-[0.28em] text-electric">
                Coimbatore Conceptual Vision
              </p>
              <h1 className="mt-3 font-display text-4xl font-bold tracking-tight text-pure sm:text-6xl md:text-7xl drop-shadow-[0_6px_32px_rgba(5,5,8,0.9)]">
                {settings.siteName}
              </h1>
              <p className="mt-3 font-display text-xl font-medium text-gradient-gold sm:text-3xl">
                {settings.primaryTagline}
              </p>
              <div className="mt-7 flex flex-wrap gap-4">
                <MagneticButton
                  variant="primary"
                  onClick={() => onJumpToSection("about")}
                >
                  Explore Our World
                </MagneticButton>
                <MagneticButton
                  variant="gold"
                  onClick={() => onJumpToSection("contact")}
                >
                  Partner With Us
                </MagneticButton>
              </div>
            </div>
          </div>
        )}

        {/* Lobby Interior Reveal Overlay with Moving (>3 roles) or Static (<=3 roles) Leadership & Team Gallery */}
        {isLobbyPhase && (
          <div className="pointer-events-none absolute inset-0 z-20 flex flex-col justify-end pb-8 md:pb-12">
            {/* Role Cards Gallery */}
            {marqueeRoles.length > 0 && (
              <div
                aria-label="Navistara leadership and team gallery"
                className={`pointer-events-none relative -mt-72 w-full overflow-x-clip pt-72 pb-4 ${
                  shouldScrollRoles
                    ? "[mask-image:linear-gradient(to_right,transparent,black_8%,black_92%,transparent)]"
                    : ""
                }`}
              >
                <div
                  className={
                    shouldScrollRoles
                      ? "animate-marquee-gallery gap-4 px-4"
                      : "mx-auto flex w-max max-w-full flex-wrap items-end justify-center gap-4 px-4"
                  }
                >
                  {marqueeRoles.map((role, idx) => (
                    <RoleMarqueeCard
                      key={`${role.id}-${idx}`}
                      role={role}
                      onSelect={() =>
                        onSelectRole
                          ? onSelectRole(role.id)
                          : onJumpToSection("roles")
                      }
                    />
                  ))}
                </div>
              </div>
            )}

            {/* Lobby Vision Statement */}
            <div className="px-6 pt-3">
              <div className="mx-auto max-w-3xl text-center glass-panel rounded-3xl px-6 py-5 md:px-10 md:py-6">
                <div className="inline-flex items-center gap-2 text-xs uppercase tracking-[0.25em] text-gold">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>Inside the Ecosystem</span>
                </div>
                <p className="mt-2.5 font-display text-xl font-semibold text-pure sm:text-2xl md:text-3xl">
                  {lobbyStatement}
                </p>
                <p className="mt-1.5 text-xs text-platinum/75">
                  Hover any team card above for full details, select to view all roles, or continue scrolling to explore Navistara Groups.
                </p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
