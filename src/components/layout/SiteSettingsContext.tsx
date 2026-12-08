"use client";

import React, { createContext, useContext } from "react";
import { getDefaultSiteSettings, type SiteSettings } from "@/lib/cms-types";

const SiteSettingsContext = createContext<SiteSettings>(getDefaultSiteSettings());

export function SiteSettingsProvider({
  settings,
  children,
}: {
  settings: SiteSettings;
  children: React.ReactNode;
}) {
  return (
    <SiteSettingsContext.Provider value={settings}>
      {children}
    </SiteSettingsContext.Provider>
  );
}

export function useSiteSettings(): SiteSettings {
  return useContext(SiteSettingsContext);
}
