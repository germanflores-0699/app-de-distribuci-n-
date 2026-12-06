import Link from "next/link";

export default function Home() {
  return (
    <div className="space-y-10">
      <section className="space-y-4 py-6">
        <h1 className="text-4xl font-bold leading-tight">
          Lleva tu marca a los comercios donde sí encaja.
        </h1>
        <p className="max-w-2xl text-lg text-stone-600">
          Sube tu producto, lo acomodamos en su categoría y te mostramos los cafés, gimnasios,
          tiendas y mercados de toda la República donde se puede vender. Los negocios se registran
          con tu link, te piden una prueba y tú llevas el registro de a quién le enviaste.
        </p>
        <div className="flex gap-3">
          <Link href="/registro/marcas" className="btn">
            Registra tu marca
          </Link>
          <Link href="/mercado" className="btn-secondary">
            Ver el mercado
          </Link>
        </div>
      </section>
      <section className="grid gap-4 sm:grid-cols-3">
        {[
          ["1. Sube tu producto", "La plataforma lo categoriza sola y tú lo ajustas si hace falta."],
          ["2. Encuentra puntos de venta", "Ve en un mapa los negocios de todo el país donde encaja, ordenados por afinidad."],
          ["3. Comparte tu link", "Los negocios se registran con tu link, dejan su dirección y te piden la prueba."],
        ].map(([t, d]) => (
          <div key={t} className="card">
            <h2 className="mb-1 font-semibold">{t}</h2>
            <p className="text-stone-600">{d}</p>
          </div>
        ))}
      </section>
    </div>
  );
}
