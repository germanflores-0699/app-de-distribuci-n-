import Link from "next/link";
import { LogoMark } from "./ui";

/** Pie de página. En celular deja espacio para la barra inferior. */
export function SiteFooter({ loggedIn }: { loggedIn: boolean }) {
  const cols = [
    { t: "Explora", links: [["/mercado", "Mercado"], ["/descubre", "Descubre"], ["/tienda", "Tienda"]] },
    { t: "Tu cuenta", links: loggedIn ? [["/panel", "Panel"], ["/panel/envios", "Envíos"]] : [["/registro/marcas", "Registra tu marca"], ["/entrar", "Entrar"]] },
  ];
  return (
    <footer className="border-t border-line pb-24 md:pb-0">
      <div className="mx-auto flex max-w-6xl flex-col gap-10 px-4 py-12 md:flex-row md:justify-between">
        <div className="space-y-3">
          <LogoMark className="h-10 w-auto" />
          <p className="max-w-xs text-sm text-muted">Mu9 lleva productos de marcas nuevas a negocios de todo México.</p>
        </div>
        <div className="flex gap-16">
          {cols.map((c) => (
            <div key={c.t} className="space-y-3">
              <div className="text-sm font-bold">{c.t}</div>
              <ul className="space-y-2 text-sm text-muted">
                {c.links.map(([href, label]) => <li key={href}><Link href={href} className="hover:text-ink">{label}</Link></li>)}
              </ul>
            </div>
          ))}
        </div>
      </div>
      <div className="mx-auto max-w-6xl px-4 text-xs text-muted">
        <div className="border-t border-line py-5">© {new Date().getFullYear()} Mu9</div>
      </div>
    </footer>
  );
}
