"use client";

import React, { useCallback, useState } from "react";
import { useLiveQuery } from "@neon/realtime-react";
import type { SealedLiveQuery } from "@neon/realtime/client";
import type {
  ManagedDivision,
  ManagedProject,
  ManagedRole,
} from "@/lib/db";
import type { SealedPublicQueries } from "@/lib/realtime";
import type { SiteSection } from "@/lib/cms-types";
import { PageExperience } from "@/components/layout/PageExperience";
import { RolesSection } from "@/components/sections/RolesSection";

async function fetchFreshSealedQueries(): Promise<SealedPublicQueries> {
  const res = await fetch("/api/realtime/live", { method: "POST" });
  if (!res.ok) {
    throw new Error(`Could not renew live query (${res.status})`);
  }
  return (await res.json()) as SealedPublicQueries;
}

interface LiveRolesSectionProps {
  initialRoles: ManagedRole[];
  sealedQuery: SealedLiveQuery<ManagedRole> | null;
  standalone?: boolean;
}

function SubscribedRolesSection({
  initialRoles,
  sealedQuery,
  standalone,
}: {
  initialRoles: ManagedRole[];
  sealedQuery: SealedLiveQuery<ManagedRole>;
  standalone?: boolean;
}) {
  // Keep initial sealed capability stable across server refreshes per Neon SSR guide
  const [query] = useState(sealedQuery);
  const refreshQuery = useCallback(async () => {
    const fresh = await fetchFreshSealedQueries();
    return fresh.roles;
  }, []);

  const { data, status } = useLiveQuery(query, {
    initialData: initialRoles,
    refreshQuery,
  });

  return (
    <RolesSection
      roles={data ?? initialRoles}
      standalone={standalone}
      realtimeStatus={status}
    />
  );
}

export function LiveRolesSection({
  initialRoles,
  sealedQuery,
  standalone = false,
}: LiveRolesSectionProps) {
  const hasRealtimeUrl = Boolean(
    process.env.NEXT_PUBLIC_NEON_REALTIME_URL?.trim()
  );

  if (!hasRealtimeUrl || !sealedQuery) {
    return <RolesSection roles={initialRoles} standalone={standalone} />;
  }

  return (
    <SubscribedRolesSection
      key={sealedQuery.queryFingerprint}
      initialRoles={initialRoles}
      sealedQuery={sealedQuery}
      standalone={standalone}
    />
  );
}

interface LiveHomeExperienceProps {
  initialDivisions: ManagedDivision[];
  initialProjects: ManagedProject[];
  initialRoles: ManagedRole[];
  initialSections?: SiteSection[];
  isAdminPreview?: boolean;
  sealedQueries: SealedPublicQueries | null;
}

function SubscribedHomeExperience({
  initialDivisions,
  initialProjects,
  initialRoles,
  initialSections,
  isAdminPreview,
  sealedQueries,
}: {
  initialDivisions: ManagedDivision[];
  initialProjects: ManagedProject[];
  initialRoles: ManagedRole[];
  initialSections?: SiteSection[];
  isAdminPreview?: boolean;
  sealedQueries: SealedPublicQueries;
}) {
  const [queries] = useState(sealedQueries);

  const refreshDivisions = useCallback(async () => {
    const fresh = await fetchFreshSealedQueries();
    return fresh.divisions;
  }, []);

  const refreshProjects = useCallback(async () => {
    const fresh = await fetchFreshSealedQueries();
    return fresh.projects;
  }, []);

  const refreshRoles = useCallback(async () => {
    const fresh = await fetchFreshSealedQueries();
    return fresh.roles;
  }, []);

  const { data: divisions } = useLiveQuery(queries.divisions, {
    initialData: initialDivisions,
    refreshQuery: refreshDivisions,
  });

  const { data: projects } = useLiveQuery(queries.projects, {
    initialData: initialProjects,
    refreshQuery: refreshProjects,
  });

  const { data: roles, status: rolesStatus } = useLiveQuery(queries.roles, {
    initialData: initialRoles,
    refreshQuery: refreshRoles,
  });

  return (
    <PageExperience
      initialDivisions={[...(divisions ?? initialDivisions)]}
      initialProjects={[...(projects ?? initialProjects)]}
      initialRoles={[...(roles ?? initialRoles)]}
      initialSections={initialSections}
      isAdminPreview={isAdminPreview}
      realtimeStatus={rolesStatus}
    />
  );
}

export function LiveHomeExperience({
  initialDivisions,
  initialProjects,
  initialRoles,
  initialSections,
  isAdminPreview,
  sealedQueries,
}: LiveHomeExperienceProps) {
  const hasRealtimeUrl = Boolean(
    process.env.NEXT_PUBLIC_NEON_REALTIME_URL?.trim()
  );

  if (!hasRealtimeUrl || !sealedQueries) {
    return (
      <PageExperience
        initialDivisions={initialDivisions}
        initialProjects={initialProjects}
        initialRoles={initialRoles}
        initialSections={initialSections}
        isAdminPreview={isAdminPreview}
      />
    );
  }

  return (
    <SubscribedHomeExperience
      key={sealedQueries.roles.queryFingerprint}
      initialDivisions={initialDivisions}
      initialProjects={initialProjects}
      initialRoles={initialRoles}
      initialSections={initialSections}
      isAdminPreview={isAdminPreview}
      sealedQueries={sealedQueries}
    />
  );
}
