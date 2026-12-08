"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect } from "react";

const tabs = [
  { href: "", label: "Home" },
  { href: "/matches", label: "Matches" },
  { href: "/tournaments", label: "Tournaments" },
  { href: "/settings", label: "Admin" },
];

export function AdminShell({ token, children }: { token: string; children: React.ReactNode }) {
  const pathname = usePathname();
  const base = `/a/${token}`;
  const scoring = pathname.includes("/score/");

  useEffect(() => {
    localStorage.setItem("mp-admin-path", base);
    localStorage.setItem("mp-admin-token", token);
  }, [base, token]);

  return (
    <div className="frame">
      {children}
      {scoring ? null : (
        <nav className="nav" aria-label="Organizer">
          {tabs.map((tab) => {
            const href = `${base}${tab.href}`;
            const active = tab.href === "" ? pathname === base : pathname.startsWith(href);
            return (
              <Link key={tab.label} href={href} className={active ? "active" : undefined} aria-current={active ? "page" : undefined}>
                {tab.label}
              </Link>
            );
          })}
        </nav>
      )}
    </div>
  );
}
