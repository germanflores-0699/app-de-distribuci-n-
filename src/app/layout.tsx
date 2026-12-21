import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { currentUser } from "@/lib/session";
import { isAdmin } from "@/lib/admin";
import { logout } from "./entrar/actions";
import { Avatar, Logo } from "@/components/ui";
import { TabBar } from "@/components/TabBar";
import { VisitTracker } from "@/components/VisitTracker";
import { TourButton, WelcomeTour } from "@/components/WelcomeTour";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });

export const metadata: Metadata = {
  // Para que las imágenes al compartir links lleven la dirección completa (WhatsApp la necesita).
  metadataBase: new URL(process.env.PUBLIC_SITE_URL ?? (process.env.VERCEL ? "https://mu9-mu.vercel.app" : "http://localhost:3000")),
  title: "Mu9",
  description: "Lleva tu producto a negocios de todo México y ve dónde se mueve.",
};

export const viewport: Viewport = { themeColor: "#ffffff", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  return (
    <html lang="es" className={jakarta.variable}>
      <body>
        <header className="sticky top-0 z-[1000] border-b border-line bg-canvas/90 backdrop-blur">
          <nav className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4">
            <Link href="/"><Logo /></Link>
            <div className="hidden items-center gap-1 md:flex">
              <Link href="/mercado" className="rounded-full px-4 py-2 text-sm font-semibold text-muted hover:bg-canvas hover:text-ink">Mercado</Link>
              <Link href="/descubre" className="rounded-full px-4 py-2 text-sm font-semibold text-muted hover:bg-canvas hover:text-ink">Descubre</Link>
              <Link href="/tienda" className="rounded-full px-4 py-2 text-sm font-semibold text-muted hover:bg-canvas hover:text-ink">Tienda</Link>
              {user && <Link href="/panel" className="rounded-full px-4 py-2 text-sm font-semibold text-muted hover:bg-canvas hover:text-ink">Panel</Link>}
            </div>
            <div className="ml-auto flex items-center gap-2">
              <TourButton />
              {user ? (
                <>
                  {isAdmin(user.email) && <Link href="/admin" className="rounded-full px-3 py-2 text-sm font-semibold text-brand-400 hover:bg-canvas">Dueño</Link>}
                  <Link href="/panel" className="flex items-center gap-2 rounded-full py-1 pr-3 pl-1 ring-1 ring-line hover:shadow-soft">
                    <Avatar name={user.organization.name} className="h-8 w-8 rounded-full text-sm" />
                    <span className="hidden max-w-40 truncate text-sm font-semibold sm:block">{user.organization.name}</span>
                  </Link>
                  <form action={logout}>
                    <button className="rounded-full px-3 py-2 text-sm font-semibold text-muted hover:bg-canvas hover:text-ink">Salir</button>
                  </form>
                </>
              ) : (
                <>
                  <Link href="/entrar" className="hidden rounded-full px-4 py-2 text-sm font-semibold hover:bg-canvas sm:block">Entrar</Link>
                  <Link href="/registro/marcas" className="btn btn-sm">Registra tu marca</Link>
                </>
              )}
            </div>
          </nav>
        </header>
        <main className="mx-auto max-w-6xl px-4 pt-6 pb-28 md:pt-10 md:pb-16">{children}</main>
        <TabBar loggedIn={Boolean(user)} />
        <VisitTracker />
        <WelcomeTour kind={user ? (user.organization.kind === "SHOP" ? "SHOP" : "BRAND") : "VISITOR"} />
      </body>
    </html>
  );
}
