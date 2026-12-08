"use client";

import React, { useState } from "react";
import { Globe, MapPin } from "lucide-react";

interface CountryDatum {
  countryCode: string;
  country: string;
  visitors: number;
  views: number;
  lat: number | null;
  lng: number | null;
}

interface CityDatum {
  country: string;
  region: string;
  city: string;
  visitors: number;
  views: number;
  lat: number | null;
  lng: number | null;
}

// Simplified equirectangular SVG continent silhouettes (800x400 viewBox)
const CONTINENT_PATHS = [
  // North America & Central America
  "M58,52 L175,38 L252,55 L278,86 L248,118 L215,126 L220,152 L192,164 L172,188 L156,195 L138,176 L112,158 L82,132 L54,96 Z",
  // Greenland
  "M272,22 L338,18 L348,46 L312,68 L280,52 Z",
  // South America
  "M208,196 L252,202 L292,228 L302,262 L274,312 L242,356 L222,354 L214,314 L198,256 L195,216 Z",
  // Europe
  "M372,56 L422,42 L476,48 L492,76 L472,102 L442,106 L418,118 L390,116 L368,94 Z",
  // Africa
  "M368,128 L428,122 L476,142 L494,186 L478,244 L448,302 L416,306 L396,264 L388,214 L356,178 L354,148 Z",
  // Asia
  "M476,44 L615,38 L718,56 L748,88 L714,126 L682,148 L652,184 L610,194 L574,202 L548,182 L522,162 L488,144 L474,108 Z",
  // Indonesia / SE Asia islands
  "M604,206 L642,204 L672,218 L662,232 L614,226 Z",
  // Japan
  "M704,102 L724,96 L728,124 L708,134 Z",
  // Australia & New Zealand
  "M632,248 L704,242 L726,274 L710,308 L656,312 L624,284 Z",
  "M748,304 L764,300 L762,324 L744,328 Z",
];

function projectPoint(lat: number, lng: number): { x: number; y: number } {
  const x = ((lng + 180) / 360) * 800;
  const y = ((90 - lat) / 180) * 400;
  return {
    x: Math.max(12, Math.min(788, x)),
    y: Math.max(12, Math.min(388, y)),
  };
}

export function WorldAnalyticsMap({
  countries,
  cities,
}: {
  countries: CountryDatum[];
  cities: CityDatum[];
}) {
  const [hovered, setHovered] = useState<{
    label: string;
    visitors: number;
    views: number;
    x: number;
    y: number;
  } | null>(null);

  const mappablePoints = (
    cities.some((c) => c.lat !== null && c.lng !== null) ? cities : countries
  )
    .filter((p) => p.lat !== null && p.lng !== null)
    .map((p) => {
      const coords = projectPoint(p.lat!, p.lng!);
      const label =
        "city" in p && p.city
          ? `${p.city}, ${p.country}`
          : p.country;
      return {
        label,
        visitors: p.visitors,
        views: p.views,
        ...coords,
      };
    });

  const maxVisitors = Math.max(1, ...countries.map((c) => c.visitors));
  const localOnly =
    countries.length > 0 &&
    countries.every((c) => c.countryCode === "LOC");

  return (
    <div className="glass-panel rounded-3xl p-6 space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="font-display text-lg font-bold text-pure flex items-center gap-2">
            <Globe className="h-4 w-4 text-electric" />
            <span>Visitor Geographic Distribution</span>
          </h3>
          <p className="text-xs text-platinum/70">
            Privacy-conscious location summary (no raw visitor IP addresses stored or displayed).
          </p>
        </div>
        {localOnly && (
          <span className="rounded-full border border-gold/35 bg-gold/10 px-3 py-1 text-[11px] text-gold">
            Local Network Traffic Detected
          </span>
        )}
      </div>

      <div className="grid gap-6 lg:grid-cols-12 items-start">
        {/* Interactive World SVG Map */}
        <div className="lg:col-span-7 relative rounded-2xl border border-pure/10 bg-[#050814] p-3 overflow-hidden">
          <svg
            viewBox="0 0 800 400"
            className="w-full h-auto block select-none"
            role="img"
            aria-label="Interactive visitor world map"
          >
            {/* Latitude / Longitude subtle grid */}
            {[80, 160, 240, 320].map((y) => (
              <line
                key={`lat-${y}`}
                x1={0}
                y1={y}
                x2={800}
                y2={y}
                stroke="rgba(200,205,213,0.06)"
                strokeWidth="1"
              />
            ))}
            {[160, 320, 480, 640].map((x) => (
              <line
                key={`lng-${x}`}
                x1={x}
                y1={0}
                x2={x}
                y2={400}
                stroke="rgba(200,205,213,0.06)"
                strokeWidth="1"
              />
            ))}

            {CONTINENT_PATHS.map((d, idx) => (
              <path
                key={idx}
                d={d}
                fill="rgba(57, 123, 255, 0.14)"
                stroke="rgba(155, 192, 255, 0.25)"
                strokeWidth="1.2"
                strokeLinejoin="round"
              />
            ))}

            {mappablePoints.map((pt, idx) => {
              const r = 4 + Math.min(10, Math.round((pt.visitors / maxVisitors) * 9));
              return (
                <g
                  key={`${pt.label}-${idx}`}
                  onMouseEnter={() => setHovered(pt)}
                  onMouseLeave={() => setHovered(null)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={r + 5}
                    fill="rgba(212, 175, 55, 0.22)"
                  />
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={r}
                    fill="#D4AF37"
                    stroke="#050508"
                    strokeWidth="1.5"
                  />
                </g>
              );
            })}
          </svg>

          {hovered && (
            <div
              style={{
                left: `${Math.min(72, Math.max(8, (hovered.x / 800) * 100))}%`,
                top: `${Math.min(75, Math.max(10, (hovered.y / 400) * 100))}%`,
              }}
              className="pointer-events-none absolute z-10 -translate-x-1/2 -translate-y-full rounded-xl border border-gold/45 bg-space/95 px-3 py-2 text-[11px] shadow-xl"
            >
              <p className="font-semibold text-pure">{hovered.label}</p>
              <p className="text-gold">
                {hovered.visitors} visitors · {hovered.views} views
              </p>
            </div>
          )}

          {mappablePoints.length === 0 && (
            <div className="mt-2 text-center text-[11px] text-platinum/60">
              Geographic coordinates populate automatically when public visitors connect.
            </div>
          )}
        </div>

        {/* Countries & Regions Table */}
        <div className="lg:col-span-5 space-y-4">
          <div>
            <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-gold">
              Countries & Regions
            </h4>
            {countries.length === 0 ? (
              <p className="text-xs text-platinum/60">No geographic records in this date range.</p>
            ) : (
              <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                {countries.map((c) => {
                  const pct = Math.max(4, Math.round((c.visitors / maxVisitors) * 100));
                  return (
                    <div
                      key={c.countryCode}
                      className="rounded-xl border border-pure/10 bg-midnight/45 px-3 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between">
                        <span className="font-medium text-pure">
                          {c.country}{" "}
                          <span className="font-mono text-[10px] text-platinum/55">
                            ({c.countryCode})
                          </span>
                        </span>
                        <span className="font-mono text-gold tabular-nums">
                          {c.visitors} visitors · {c.views} views
                        </span>
                      </div>
                      <div className="mt-1.5 h-1.5 w-full rounded-full bg-space overflow-hidden">
                        <div
                          className="h-full rounded-full bg-gradient-to-r from-electric to-gold"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          {cities.length > 0 && (
            <div>
              <h4 className="mb-2 text-xs font-semibold uppercase tracking-wider text-electric">
                Top Cities / Locales
              </h4>
              <div className="space-y-1.5 max-h-36 overflow-y-auto pr-1">
                {cities.slice(0, 8).map((city, idx) => (
                  <div
                    key={`${city.country}-${city.city}-${idx}`}
                    className="flex items-center justify-between rounded-lg border border-pure/10 bg-space/60 px-3 py-1.5 text-[11px]"
                  >
                    <span className="flex items-center gap-1.5 truncate text-platinum">
                      <MapPin className="h-3 w-3 text-gold shrink-0" />
                      <span className="truncate">
                        {city.city}
                        {city.region ? `, ${city.region}` : ""} ({city.country})
                      </span>
                    </span>
                    <span className="font-mono text-pure shrink-0 ml-2">
                      {city.visitors}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
