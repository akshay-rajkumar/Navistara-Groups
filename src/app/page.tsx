import { PageExperience } from "@/components/layout/PageExperience";
import { getPublicCards } from "@/lib/db";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const { divisions, projects } = await getPublicCards();

  return (
    <PageExperience
      initialDivisions={divisions}
      initialProjects={projects}
    />
  );
}
