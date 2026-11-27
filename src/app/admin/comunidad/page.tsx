import { CommunityModeration } from "@/components/community-moderation";
import { StudioShell } from "@/components/studio-shell";
import { requireStudioPageOwner } from "@/modules/studio/service";

export const metadata = { title: "Moderación — Journal Studio", robots: { index: false, follow: false } };

export default async function Page() {
  await requireStudioPageOwner();
  return <StudioShell active="/admin/comunidad" title="Comunidad" description="Revisa reportes y modera las conversaciones del Journal.">
    <CommunityModeration />
  </StudioShell>;
}
