"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";

const TABS = [
  { href: "/admin", label: "Resumen" },
  { href: "/admin/cuentas?tipo=BRAND", label: "Marcas", match: "BRAND" },
  { href: "/admin/cuentas?tipo=SHOP", label: "Comercios", match: "SHOP" },
  { href: "/admin/productos", label: "Productos" },
  { href: "/admin/visitas", label: "Visitas" },
  { href: "/admin/solicitudes", label: "Solicitudes y envíos" },
  { href: "/admin/guias", label: "Guías" },
  { href: "/admin/contactos", label: "Contactos" },
  { href: "/admin/comisiones", label: "Cobros" },
  { href: "/admin/bitacora", label: "Bitácora" },
];

export function AdminNav() {
  const path = usePathname();
  const tipo = useSearchParams().get("tipo");
  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
      <span className="self-center pr-2 text-xs font-bold tracking-wider text-brand-400 uppercase">Dueño</span>
      {TABS.map((t) => {
        const base = t.href.split("?")[0];
        const active = base === "/admin" ? path === "/admin" : path.startsWith(base);
        return (
          <Link key={t.href} href={t.href} className={`chip ${active && (!t.match || tipo === t.match) ? "chip-active" : ""}`}>
            {t.label}
          </Link>
        );
      })}
    </div>
  );
}
