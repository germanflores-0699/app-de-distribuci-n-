"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Icon } from "./ui";

/** Barra inferior en celular, como en las apps de entregas y movilidad. */
export function TabBar({ loggedIn }: { loggedIn: boolean }) {
  const path = usePathname();
  const tabs = [
    { href: "/", label: "Inicio", icon: "home", match: (p: string) => p === "/" },
    { href: "/mercado", label: "Mercado", icon: "store", match: (p: string) => p.startsWith("/mercado") },
    { href: "/descubre", label: "Descubre", icon: "cards", match: (p: string) => p.startsWith("/descubre") },
    { href: "/panel", label: "Panel", icon: "grid", match: (p: string) => p.startsWith("/panel") },
    loggedIn
      ? { href: "/panel/desempeno", label: "Desempeño", icon: "chart", match: (p: string) => p.startsWith("/panel/desempeno") }
      : { href: "/entrar", label: "Entrar", icon: "user", match: (p: string) => p.startsWith("/entrar") },
  ];
  const active = tabs.findLast((t) => t.match(path));
  return (
    <nav className="fixed inset-x-0 bottom-0 z-[1000] border-t border-line bg-surface/95 pb-[env(safe-area-inset-bottom)] backdrop-blur md:hidden">
      <div className="mx-auto grid max-w-md grid-cols-5">
        {tabs.map((t) => (
          <Link key={t.href} href={t.href}
            className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-semibold ${t === active ? "text-ink" : "text-muted"}`}>
            <Icon name={t.icon} className={`h-6 w-6 ${t === active ? "stroke-[2.4]" : ""}`} />
            {t.label}
          </Link>
        ))}
      </div>
    </nav>
  );
}
