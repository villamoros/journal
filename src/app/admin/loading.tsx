import { StudioNotice } from "@/components/studio-notice";
import { StudioShell } from "@/components/studio-shell";

export default function Loading() {
  return <StudioShell title="Journal Studio">
    <StudioNotice variant="loading" title="Cargando la sección…" />
  </StudioShell>;
}
