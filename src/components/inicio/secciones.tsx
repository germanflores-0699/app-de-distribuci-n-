import Image from "next/image";
import Link from "next/link";
import type { CSSProperties, ReactNode } from "react";
import { CategoryArt, Icon, LogoMark } from "@/components/ui";
import { MapaMexico } from "@/components/MapaMexico";
import { Escena } from "./Escena";

const n = (vars: Record<string, number | string>) => vars as CSSProperties;

/** Telón de entrada: el logo sobre negro y la pantalla se abre por la mitad. Solo CSS, se quita solo. */
export function Telon() {
  return (
    <div className="mu9-telon pointer-events-none fixed inset-0 z-[2000]" aria-hidden>
      <span className="mu9-telon-hoja absolute inset-x-0 top-0 h-1/2 bg-night" />
      <span className="mu9-telon-hoja absolute inset-x-0 bottom-0 h-1/2 bg-night" />
      <span className="mu9-telon-logo mu9-loading absolute inset-0 flex items-center justify-center text-white"><LogoMark spokes className="h-14 w-auto" /></span>
      <span className="mu9-telon-linea absolute inset-x-0 top-1/2 h-px bg-[#FFC25C]" />
    </div>
  );
}

/** Texto que se va entintando palabra por palabra, con fotos pequeñas entre las palabras. */
export function Manifiesto({ categorias }: { categorias: number }) {
  const foto = (src: string) => (
    <span className="relative inline-block h-[0.78em] w-[1.9em] overflow-hidden rounded-full align-[-0.06em]"><Image src={src} alt="" fill sizes="220px" className="object-cover" /></span>
  );
  const it = (t: string) => t.split(" ").map((w) => <em key={w}>{w}</em>);
  const w = (t: string): ReactNode[] => t.split(" ");
  const partes: ReactNode[] = [
    ...w("Tu marca nace en un"), ...it("taller."), foto("/inicio/caja-artesanal.jpg"),
    ...w("Mu9 encuentra los negocios donde encaja, lleva tu prueba hasta el"), ...it("mostrador"), foto("/inicio/tienda-artesanal.jpg"),
    ...w("y te dice"), ...it("quién vuelve a pedir.").map((e, i) => <span key={i} className="text-brand-700">{e}</span>),
  ];
  const datos = [
    ["32", "estados a los que puedes enviar"],
    [String(categorias), "categorías para tu producto"],
    ["1", "link para que te pidan la prueba"],
  ];
  return (
    <div className="relative z-10 -mt-7 rounded-t-[1.75rem] bg-[#eef0f3] px-5 pt-24 pb-24 text-night md:px-12 md:pt-40 md:pb-32">
      <Escena modo="paso">
        <p className="display max-w-[17em] text-[clamp(2.25rem,5.6vw,5.75rem)] leading-[1.06]">
          {partes.map((x, i) => <span key={i}><span className="mu9-palabra" style={n({ "--i": i / partes.length })}>{x}</span> </span>)}
        </p>
      </Escena>
      <dl className="mt-20 grid gap-8 border-t border-night/15 pt-8 sm:grid-cols-3 md:mt-32">
        {datos.map(([v, t]) => (
          <div key={t} className="flex flex-col-reverse gap-1">
            <dt className="max-w-52 text-sm text-night/65">{t}</dt>
            <dd className="display text-6xl md:text-7xl">{v}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}

function Ficha({ filas }: { filas: [string, string][] }) {
  return (
    <dl className="max-w-md text-sm md:text-base">
      {filas.map(([k, v]) => (
        <div key={k} className="flex justify-between gap-6 border-t border-white/20 py-3">
          <dt className="text-white/65">{k}</dt><dd className="text-right font-medium">{v}</dd>
        </div>
      ))}
    </dl>
  );
}

/** La foto empieza chica entre dos palabras y crece hasta llenar la pantalla. */
export function DelTaller() {
  return (
    <Escena className="relative h-[280vh] bg-night text-white">
      <div className="mu9-fijo sticky top-0 h-svh overflow-hidden">
        <div className="mu9-crece absolute inset-0">
          <Image src="/inicio/caja-artesanal.jpg" alt="Caja de cartón con salsas, miel, jugos y jabón artesanales sobre la mesa del taller" fill sizes="(max-aspect-ratio: 16/9) 178vh, 100vw" className="object-cover object-[70%_50%]" />
          <div className="mu9-aparece absolute inset-0 bg-[linear-gradient(180deg,transparent_25%,rgb(1_30_84/0.92)_62%)] lg:bg-[linear-gradient(90deg,rgb(1_36_100/0.94),rgb(1_36_100/0.82)_28%,transparent_58%)]" />
        </div>
        <div className="mu9-abre display pointer-events-none absolute inset-0 flex flex-col items-center justify-between py-[17svh] text-[clamp(3.25rem,7vw,8rem)] leading-none md:flex-row md:px-12 md:py-0" aria-hidden>
          <span>Del taller</span><em>a la tienda</em>
        </div>
        <div className="mu9-aparece absolute inset-x-0 bottom-[96px] space-y-6 px-5 lg:inset-y-0 lg:bottom-0 lg:flex lg:max-w-[40vw] lg:flex-col lg:justify-center lg:px-12">
          <h2 className="display text-[clamp(2.6rem,3.8vw,4.6rem)] leading-[1]">Tienes una marca. <em className="text-[#FFC25C]">Haz que la prueben.</em></h2>
          <Ficha filas={[["Dónde", "Negocios que van con tu producto"], ["Prueba", "Tú eliges piezas y estados"], ["Resultado", "Ves qué se vende y quién repite"]]} />
          <Link href="/registro/marcas" className="btn w-fit">Registra tu marca <Icon name="arrow" className="h-4 w-4" /></Link>
        </div>
      </div>
    </Escena>
  );
}

const FONDOS = [
  "bg-[#eef0f3] text-night", "bg-brand-700 text-white", "bg-[#1a1d23] text-white", "bg-[#cfdcec] text-night", "bg-[#FFB020] text-night",
];

/** Categorías en tarjetas grandes que pasan de lado conforme bajas; en celular se deslizan con el dedo. */
export function Vitrina({ categorias }: { categorias: { id: string; slug: string; name: string; productos: number }[] }) {
  return (
    <Escena className="mu9-vitrina relative bg-night text-white md:h-[420vh]">
      <div className="mu9-fijo flex flex-col justify-center gap-8 overflow-hidden py-24 md:sticky md:top-0 md:h-svh md:py-0 md:pt-16">
        <div data-riel className="mu9-riel no-scrollbar flex snap-x snap-mandatory gap-4 overflow-x-auto px-5 md:w-max md:snap-none md:gap-6 md:overflow-visible md:px-12">
          <div className="flex w-[78vw] shrink-0 snap-center flex-col justify-center gap-5 md:w-[30rem]">
            <h2 className="display text-[clamp(2.75rem,5vw,5rem)] leading-[1]">Hay lugar <em className="text-[#FFC25C]">para todo.</em></h2>
            <p className="max-w-sm text-white/65">Elige una categoría y mira qué marcas nuevas hay.</p>
          </div>
          {categorias.map((c, i) => (
            <Link key={c.id} href={`/mercado?categoria=${c.slug}`}
              className={`group relative flex h-[62svh] w-[78vw] shrink-0 snap-center flex-col justify-between overflow-hidden rounded-3xl p-6 md:h-[66vh] md:w-[min(52vw,52rem)] md:p-10 ${FONDOS[i % FONDOS.length]}`}>
              <h3 className="display relative z-10 max-w-[8em] text-[clamp(2.25rem,4.2vw,4.25rem)] leading-[1.02]">{c.name}</h3>
              <CategoryArt slug={c.slug} className="absolute right-[6%] bottom-[16%] h-[42%] w-auto transition duration-500 group-hover:-translate-y-2 group-hover:rotate-3 md:top-[16%] md:bottom-auto md:h-[68%]" />
              <span className="relative z-10 inline-flex items-center gap-2 text-sm font-semibold md:text-base">
                {c.productos > 0 ? `${c.productos} ${c.productos === 1 ? "producto" : "productos"}` : "Sé la primera marca"} <Icon name="arrow" className="h-4 w-4 transition group-hover:translate-x-1" />
              </span>
            </Link>
          ))}
          <div className="flex w-[78vw] shrink-0 snap-center flex-col justify-center gap-6 md:w-[26rem]">
            <p className="display text-[clamp(2.5rem,4.4vw,4.5rem)] leading-[1]">¿La tuya <em>dónde va?</em></p>
            <Link href="/mercado" className="btn w-fit">Ver el mercado <Icon name="arrow" className="h-4 w-4" /></Link>
          </div>
        </div>
      </div>
    </Escena>
  );
}

const PASOS = [
  { t: "Sube", e: "tu producto", d: "Una foto, el precio y listo. Mu9 lo acomoda en su categoría." },
  { t: "Encuentra", e: "dónde encaja", d: "Ves los negocios que van con lo que haces, en tu ciudad o en otro estado." },
  { t: "Vende", e: "en todo México", d: "Mandas la prueba con rastreo y ves quién vuelve a pedir." },
];

/** Los tres pasos: el número se queda fijo y cambia, y la camioneta avanza con cada paso. */
export function TresPasos() {
  return (
    <Escena modo="fija" className="mu9-pasos relative bg-[#f6f7f9] px-5 py-24 text-night md:px-12 md:py-0">
      <div className="grid gap-12 md:grid-cols-[1fr_1.25fr] md:gap-20">
        <div className="hidden md:block">
          <div className="sticky top-0 flex h-svh flex-col justify-center">
            <div className="display h-[1em] overflow-hidden text-[min(26vw,58svh)] leading-none" aria-hidden>
              <div className="mu9-rueda">{PASOS.map((p, i) => <div key={p.t} className="h-[1em]">{i + 1}</div>)}</div>
            </div>
            <div className="relative mt-10 h-16 max-w-md" aria-hidden>
              <div className="absolute inset-x-0 bottom-0 h-px bg-night/20" />
              <div className="mu9-tramo absolute inset-x-0 bottom-0 h-[3px] bg-brand-700" />
              <div className="mu9-avanza absolute inset-x-0 bottom-0"><LogoMark spokes className="h-14 w-auto" /></div>
            </div>
          </div>
        </div>
        <ol className="space-y-20 md:space-y-0">
          {PASOS.map((p, i) => (
            <li key={p.t} className="flex flex-col justify-center gap-6 md:min-h-svh md:py-16">
              <div className="relative aspect-[16/10] overflow-hidden rounded-3xl bg-night">
                {i === 0 && <Image src="/inicio/productos.jpg" alt="" fill sizes="(min-width: 768px) 55vw, 100vw" className="object-cover" />}
                {i === 1 && <MapaMexico className="absolute inset-0 h-full w-full p-[7%]" />}
                {i === 2 && <Image src="/inicio/tienda-artesanal.jpg" alt="" fill sizes="(min-width: 768px) 80vw, 160vw" className="origin-[47%_45%] scale-[1.45] object-cover" />}
              </div>
              <h3 className="display text-[clamp(2.25rem,4vw,4rem)] leading-[1.02]"><span className="md:hidden">{i + 1}. </span>{p.t} <em>{p.e}</em></h3>
              <p className="max-w-md text-night/70 md:text-lg">{p.d}</p>
            </li>
          ))}
        </ol>
      </div>
    </Escena>
  );
}

/** Cierre para los negocios: la tienda se abre desde un círculo hasta llenar la pantalla. */
export function EnTuTienda() {
  return (
    <Escena className="relative h-[230vh] bg-night text-white">
      <div className="mu9-fijo sticky top-0 h-svh overflow-hidden">
        <div className="mu9-circulo absolute inset-0">
          <Image src="/inicio/tienda-artesanal.jpg" alt="Tienda de barrio de colores con la puerta abierta y productos artesanales en el mostrador" fill sizes="(max-aspect-ratio: 16/9) 178vh, 100vw" className="object-cover object-[47%_50%]" />
          <div className="mu9-aparece absolute inset-0 bg-[linear-gradient(180deg,transparent_30%,rgb(8_9_11/0.86)_88%)]" />
        </div>
        <div className="mu9-aparece absolute inset-x-0 bottom-[96px] grid items-end gap-6 px-5 md:bottom-14 md:grid-cols-[1.4fr_1fr] md:px-12">
          <h2 className="display text-[clamp(2.75rem,7vw,7rem)] leading-[0.98]">Tienes un negocio. <em className="text-[#FFC25C]">Prueba antes de comprar.</em></h2>
          <div className="space-y-5 md:justify-self-end">
            <p className="max-w-sm text-white/80">Descubre marcas nuevas, pide una prueba y sigue tu envío hasta que llegue.</p>
            <Link href="/descubre" className="btn">Descubre marcas <Icon name="arrow" className="h-4 w-4" /></Link>
          </div>
        </div>
      </div>
    </Escena>
  );
}

/** Franja con las categorías pasando en grande. */
export function Franja({ nombres }: { nombres: string[] }) {
  return (
    <div className="overflow-hidden bg-brand-700 py-6 text-white md:py-9" aria-hidden>
      <div className="mu9-franja display flex w-max text-4xl whitespace-nowrap italic md:text-7xl">
        {[0, 1].map((k) => <span key={k}>{nombres.map((x) => <span key={x} className="mx-6 md:mx-10">{x}</span>)}</span>)}
      </div>
    </div>
  );
}
