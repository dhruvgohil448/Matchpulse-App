"use client";

import { useEffect, useState } from "react";

export function SettingsScreen({ token }: { token: string }) {
  const [theme, setTheme] = useState("system");
  const [haptics, setHaptics] = useState(true);
  const [origins, setOrigins] = useState<string[]>([]);
  const [notice, setNotice] = useState("");
  const [origin, setOrigin] = useState("");
  const path = `/a/${token}`;

  useEffect(() => {
    setOrigin(window.location.origin);
    setTheme(localStorage.getItem("mp-theme") || "system");
    setHaptics(localStorage.getItem("mp-haptics") !== "off");
    void fetch("/api/v1/meta", { cache: "no-store" })
      .then((response) => response.json())
      .then((data: { origins?: string[] }) => setOrigins(data.origins ?? []))
      .catch(() => setOrigins([]));
  }, []);

  function applyTheme(next: string) {
    setTheme(next);
    if (next === "system") localStorage.removeItem("mp-theme");
    else localStorage.setItem("mp-theme", next);
    const dark = next === "dark" || (next !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
    document.documentElement.classList.toggle("dark", dark);
  }

  const adminUrl = `${origin}${path}`;

  return (
    <main className="page stack">
      <h1>Admin</h1>
      <p className="muted">Bookmark this page. It is the organizer link for scoring, tournaments and corrections. Spectators use a different live link.</p>
      <section className="card stack">
        <h2>Organizer link</h2>
        <p className="small" style={{ wordBreak: "break-all" }}>{adminUrl}</p>
        <button className="btn primary" onClick={() => void navigator.clipboard.writeText(adminUrl).then(() => setNotice("Organizer link copied"))}>Copy organizer link</button>
        {origins.map((origin) => (
          <button key={origin} className="btn" onClick={() => void navigator.clipboard.writeText(`${origin}${path}`).then(() => setNotice(`Copied ${origin}`))}>
            Copy phone link · {origin.replace("http://", "")}
          </button>
        ))}
        <p className="small muted">On the same Wi-Fi, open a phone link in Safari or Chrome. The computer running MatchPulse must stay on.</p>
      </section>
      <section className="card stack">
        <h2>Appearance</h2>
        <div className="grid-2" style={{ gridTemplateColumns: "1fr 1fr 1fr" }}>
          {["system", "light", "dark"].map((item) => (
            <button key={item} className={`btn${theme === item ? " primary" : ""}`} onClick={() => applyTheme(item)}>{item}</button>
          ))}
        </div>
        <button
          className={`btn${haptics ? " primary" : ""}`}
          onClick={() => {
            const next = !haptics;
            setHaptics(next);
            localStorage.setItem("mp-haptics", next ? "on" : "off");
          }}
        >
          Scoring vibration {haptics ? "on" : "off"}
        </button>
      </section>
      {notice ? <p className="callout info">{notice}</p> : null}
    </main>
  );
}
