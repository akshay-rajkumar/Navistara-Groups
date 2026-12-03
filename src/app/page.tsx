import { LiveHomeExperience } from "@/components/realtime/LiveContentBridges";
import { loadLivePublicCards } from "@/lib/realtime";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { divisions, projects, roles, sealedQueries } =
    await loadLivePublicCards();

  return (
    <LiveHomeExperience
      initialDivisions={divisions}
      initialProjects={projects}
      initialRoles={roles}
      sealedQueries={sealedQueries}
    />
  );
}
