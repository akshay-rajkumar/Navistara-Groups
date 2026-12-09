import { LiveHomeExperience } from "@/components/realtime/LiveContentBridges";
import { MaintenanceView } from "@/components/layout/MaintenanceView";
import { loadLivePublicCards } from "@/lib/realtime";
import { loadPublicSiteBundle } from "@/lib/public-site";

export const dynamic = "force-dynamic";

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ previewDraft?: string; previewToken?: string }>;
}) {
  const params = await searchParams;
  const previewDraft = params?.previewDraft === "1";
  const previewToken = params?.previewToken;

  const [{ divisions, projects, roles, sealedQueries }, bundle] =
    await Promise.all([
      loadLivePublicCards(),
      loadPublicSiteBundle({ pageSlug: "/", previewDraft, previewToken }),
    ]);

  if (bundle.maintenanceBlocked) {
    return <MaintenanceView settings={bundle.settings} />;
  }

  return (
    <LiveHomeExperience
      initialDivisions={divisions}
      initialProjects={projects}
      initialRoles={roles}
      initialSections={bundle.sections}
      isAdminPreview={bundle.isAdminPreview}
      sealedQueries={sealedQueries}
    />
  );
}
