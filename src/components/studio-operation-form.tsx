"use client";

import { useActionState } from "react";

export function StudioOperationForm({ action, label, children }: {
  action: (state: string, data: FormData) => Promise<string>; label: string; children?: React.ReactNode;
}) {
  const [message, submit, pending] = useActionState(action, "");
  return <form action={submit} className="studio-fields" onReset={(event) => event.preventDefault()}>
    <fieldset disabled={pending}>
      {children}
      <button className="button primary" type="submit">{pending ? "Guardando…" : label}</button>
    </fieldset>
    {message && <p role="status">{message}</p>}
  </form>;
}
