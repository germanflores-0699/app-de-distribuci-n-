import type { Metadata } from "next";
import Link from "next/link";
import "./globals.css";
import { currentUser } from "@/lib/session";
import { logout } from "./entrar/actions";

export const metadata: Metadata = {
  title: "Mini Mercado",
  description: "El mercado donde las marcas nuevas encuentran dónde vender.",
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const user = await currentUser();
  return (
    <html lang="es">
      <body className="antialiased">
        <header className="border-b border-stone-200 bg-white">
          <nav className="mx-auto flex max-w-5xl items-center gap-5 px-4 py-3">
            <Link href="/" className="text-lg font-bold text-emerald-800">
              Mini Mercado
            </Link>
            <Link href="/mercado" className="text-stone-700 hover:text-black">
              Mercado
            </Link>
            <div className="ml-auto flex items-center gap-4">
              {user ? (
                <>
                  <Link href="/panel" className="text-stone-700 hover:text-black">
                    {user.organization.name}
                  </Link>
                  <form action={logout}>
                    <button className="text-sm text-stone-500 hover:text-black">Salir</button>
                  </form>
                </>
              ) : (
                <>
                  <Link href="/entrar" className="text-stone-700 hover:text-black">
                    Entrar
                  </Link>
                  <Link href="/registro/marcas" className="btn">
                    Registra tu marca
                  </Link>
                </>
              )}
            </div>
          </nav>
        </header>
        <main className="mx-auto max-w-5xl px-4 py-8">{children}</main>
      </body>
    </html>
  );
}
