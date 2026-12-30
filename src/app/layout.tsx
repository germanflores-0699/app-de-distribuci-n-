import type { Metadata, Viewport } from "next";
import Link from "next/link";
import { Bodoni_Moda, Plus_Jakarta_Sans } from "next/font/google";
import "./globals.css";
import { currentUser } from "@/lib/session";
import { isAdmin } from "@/lib/admin";
import { logout } from "./entrar/actions";
import { Avatar, Logo } from "@/components/ui";
import { HeaderShell } from "@/components/HeaderShell";
import { NavLinks, TabBar } from "@/components/TabBar";
import { SiteFooter } from "@/components/SiteFooter";
import { VisitTracker } from "@/components/VisitTracker";
import { TourButton, WelcomeTour } from "@/components/WelcomeTour";

const jakarta = Plus_Jakarta_Sans({ subsets: ["latin"], variable: "--font-jakarta", display: "swap" });
/** Letra de los títulos grandes. */
const bodoni = Bodoni_Moda({ subsets: ["latin"], style: ["normal", "italic"], variable: "--font-bodoni", display: "swap" });

export const metadata: Metadata = {
  // Para que las imágenes al compartir links lleven la dirección completa (WhatsApp la necesita).
  metadataBase: new URL(process.env.PUBLIC_SITE_URL ?? (process.env.VERCEL ? "https://mu9-mu.vercel.app" : "http://localhost:3000")),
  title: "Mu9: lleva tu producto a negocios de todo México",
  description: "Lleva tu producto a negocios de todo México y ve dónde se mueve.",
};

export const viewport: Viewport = { themeColor: "#111317", width: "device-width", initialScale: 1 };

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  return (
    <html lang="es" className={`${jakarta.variable} ${bodoni.variable}`}>
      <body>
        <HeaderShell>
          <nav className="mx-auto flex h-16 max-w-6xl items-center gap-6 px-4">
            <Link href="/"><Logo /></Link>
            <NavLinks loggedIn={Boolean(user)} />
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
        </HeaderShell>
        <main className="mu9-main mx-auto max-w-6xl px-4 pt-6 pb-16 md:pt-10 md:pb-24">{children}</main>
        <SiteFooter loggedIn={Boolean(user)} />
        <TabBar loggedIn={Boolean(user)} />
        <VisitTracker />
        <WelcomeTour kind={user ? (user.organization.kind === "SHOP" ? "SHOP" : "BRAND") : "VISITOR"} />
      </body>
    </html>
  );
}
