"use client";

import { useAuth } from "@clerk/nextjs";
import Link from "next/link";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";
import { accountAuthorizationHref } from "@/modules/privacy/contracts";

function FollowButton({ seriesKey, locale }: { seriesKey: string; locale: "es" | "en" }) {
  const path = usePathname();
  const [following, setFollowing] = useState(false);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const [authorize, setAuthorize] = useState(false);
  const [busy, setBusy] = useState(false);
  const [attempt, retry] = useState(0);
  const es = locale === "es";

  useEffect(() => {
    const request = new AbortController();
    void fetch(`/api/notifications?${new URLSearchParams({ seriesKey, locale })}`, { signal: request.signal })
      .then(async (response) => {
        if (request.signal.aborted) return;
        if (response.status === 428) { setAuthorize(true); return; }
        if (!response.ok) throw new Error("follow");
        const result = await response.json();
        if (!request.signal.aborted) { setFollowing(result.following === true); setReady(true); setFailed(false); }
      }).catch(() => { if (!request.signal.aborted) setFailed(true); });
    return () => request.abort();
  }, [attempt, locale, seriesKey]);

  async function toggle() {
    setBusy(true);
    try {
      const response = await fetch("/api/notifications", { method: "POST", headers: { "content-type": "application/json" },
        body: JSON.stringify({ action: "follow", locale, seriesKey, follow: !following }) });
      if (response.status === 428) { setAuthorize(true); return; }
      if (!response.ok) throw new Error("follow");
      setFollowing(!following);
      setFailed(false);
    } catch { setFailed(true); }
    finally { setBusy(false); }
  }

  if (authorize) return <Link href={accountAuthorizationHref(path)}>{es ? "Autorizar cuenta para seguir la serie" : "Authorize your account to follow"}</Link>;
  if (!ready) return failed ? <button className="button secondary" type="button" onClick={() => retry((value) => value + 1)}>{es ? "Reintentar seguimiento" : "Retry following"}</button> : null;
  return <><button className="button secondary" type="button" disabled={busy} aria-pressed={following} onClick={() => void toggle()}>
    {following ? es ? "Dejar de seguir" : "Unfollow" : es ? "Seguir serie" : "Follow series"}
  </button>{failed && <p role="status">{es ? "No se pudo guardar el seguimiento." : "Could not save your subscription."}</p>}</>;
}

export function FollowSeries(props: { seriesKey: string; locale: "es" | "en" }) {
  const { userId } = useAuth();
  const path = usePathname();
  return userId ? <FollowButton key={`${userId}:${props.seriesKey}:${props.locale}`} {...props} />
    : <Link className="button secondary" href={`/sign-in?redirect_url=${encodeURIComponent(path)}`} prefetch={false}>{props.locale === "es" ? "Inicia sesión para seguir" : "Sign in to follow"}</Link>;
}
