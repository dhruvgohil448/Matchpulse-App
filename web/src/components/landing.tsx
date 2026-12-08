"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

export function Landing() {
  const router = useRouter();
  const [claimed, setClaimed] = useState<boolean | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const saved = localStorage.getItem("mp-admin-path");
    if (saved) {
      router.replace(saved);
      return;
    }
    void fetch("/api/v1/workspace", { cache: "no-store" })
      .then((response) => response.json())
      .then((data: { claimed?: boolean }) => setClaimed(Boolean(data.claimed)))
      .catch(() => setError("Could not reach MatchPulse. Check that the server is running."));
  }, [router]);

  async function claim() {
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/v1/workspace/claim", { method: "POST" });
      const data = (await response.json()) as { path?: string; token?: string; error?: string };
      if (!response.ok || !data.path || !data.token) {
        setError(data.error || "The organizer link was already created. Open the saved link.");
        setClaimed(true);
        return;
      }
      localStorage.setItem("mp-admin-path", data.path);
      localStorage.setItem("mp-admin-token", data.token);
      router.push(data.path);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="page solo frame stack">
      <span className="logo-mark">MP</span>
      <h1>Every match. Every moment. Live.</h1>
      <p className="muted">
        MatchPulse is a cricket scoring website. Open it in Safari on iPhone or Chrome on Android. Spectators only need the live link. The organizer and admin use a private link. Nothing to install.
      </p>
      {claimed === false ? (
        <button className="btn primary wide" disabled={busy} onClick={() => void claim()}>
          {busy ? "Creating link…" : "Create organizer link"}
        </button>
      ) : null}
      {claimed === true ? (
        <div className="callout">
          This server already has an organizer. Open the admin link saved on the phone that created it. On the computer running MatchPulse, the same path is in <strong>web/data/ADMIN_LINK.txt</strong>.
        </div>
      ) : null}
      {error ? <p className="callout warn">{error}</p> : null}
      <section className="card stack">
        <h2>How a match works</h2>
        <p>1. Create a quick match and score with the big buttons.</p>
        <p>2. Tap Share Live and send it on WhatsApp.</p>
        <p>3. Anyone who opens that link sees the same score, including the scorecard.</p>
      </section>
    </main>
  );
}
