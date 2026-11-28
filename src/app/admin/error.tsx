"use client";

import Link from "next/link";
import { StudioNotice } from "@/components/studio-notice";
import { StudioShell } from "@/components/studio-shell";

export default function Error({ retry }: { retry: () => void }) {
  return <StudioShell title="Journal Studio">
    <StudioNotice variant="error" title="No se pudo abrir la sección"
      action={<button className="button primary" type="button" onClick={retry}>Reintentar</button>}>
      Puedes intentar cargar la sección de nuevo o volver al panel de control.
    </StudioNotice>
    <Link href="/admin">Volver al panel de control</Link>
  </StudioShell>;
}
