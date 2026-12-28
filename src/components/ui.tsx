import { useId, type ReactNode } from "react";
import Image from "next/image";

/** Íconos de línea (estilo Lucide), dibujados inline para no agregar dependencias. */
const PATHS: Record<string, ReactNode> = {
  home: <><path d="M3 10.5 12 3l9 7.5" /><path d="M5 9.5V21h14V9.5" /></>,
  store: <><path d="M3 9 4.5 4h15L21 9" /><path d="M3 9h18v2a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0Z" /><path d="M5 13v8h14v-8" /></>,
  grid: <><rect x="3" y="3" width="7" height="7" rx="2" /><rect x="14" y="3" width="7" height="7" rx="2" /><rect x="3" y="14" width="7" height="7" rx="2" /><rect x="14" y="14" width="7" height="7" rx="2" /></>,
  user: <><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></>,
  search: <><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></>,
  pin: <><path d="M12 21s-7-6.2-7-12a7 7 0 0 1 14 0c0 5.8-7 12-7 12Z" /><circle cx="12" cy="9" r="2.5" /></>,
  arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
  back: <path d="M19 12H5m6 6-6-6 6-6" />,
  plus: <path d="M12 5v14M5 12h14" />,
  link: <><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></>,
  box: <><path d="M21 8 12 3 3 8l9 5 9-5Z" /><path d="M3 8v8l9 5 9-5V8" /><path d="M12 13v8" /></>,
  chart: <><path d="M4 20V10M10 20V4M16 20v-7M22 20H2" /></>,
  gift: <><rect x="3" y="8" width="18" height="5" rx="1" /><path d="M5 13v8h14v-8M12 8v13" /><path d="M12 8S10 3 7.5 4.5 9 8 12 8Zm0 0s2-5 4.5-3.5S15 8 12 8Z" /></>,
  truck: <><path d="M3 6h11v10H3zM14 10h4l3 3v3h-7" /><circle cx="7" cy="18" r="2" /><circle cx="17" cy="18" r="2" /></>,
  sparkle: <path d="M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6" />,
  coin: <><circle cx="12" cy="12" r="9" /><path d="M14.5 9a2.5 2 0 0 0-2.5-1.5c-1.4 0-2.5.8-2.5 2s1.1 1.7 2.5 2 2.5.8 2.5 2-1.1 2-2.5 2A2.5 2 0 0 1 9.5 15M12 6v1.5M12 16.5V18" /></>,
  check: <path d="m5 12 5 5 9-10" />,
  mail: <><rect x="3" y="5" width="18" height="14" rx="2" /><path d="m3 7 9 6 9-6" /></>,
  instagram: <><rect x="3" y="3" width="18" height="18" rx="5" /><circle cx="12" cy="12" r="4" /><circle cx="17.5" cy="6.5" r="0.6" /></>,
  facebook: <path d="M14 8h3V4h-3a4 4 0 0 0-4 4v3H7v4h3v6h4v-6h3l1-4h-4V8Z" />,
  phone: <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 3 6a2 2 0 0 1 2-2Z" />,
  whatsapp: <><path d="M4 20l1.3-4A8 8 0 1 1 8 18.7Z" /><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1-1.5-2-1-1 .8a4 4 0 0 1-1.8-1.8l.8-1-1-2Z" /></>,
  drink: <><path d="M7 3h10l-1.5 18h-7Z" /><path d="M7.5 9h9" /></>,
  coffee: <><path d="M4 9h13v5a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5Z" /><path d="M17 11h1.5a2.5 2.5 0 0 1 0 5H17M8 3v3M12 3v3" /></>,
  leaf: <><path d="M5 19C5 10 11 4 20 4c0 9-6 15-15 15Z" /><path d="M5 19 13 11" /></>,
  bread: <><path d="M5 11a4 4 0 0 1 2-7.5c2 0 3 1 5 1s3-1 5-1a4 4 0 0 1 2 7.5V20H5Z" /></>,
  jar: <><rect x="6" y="7" width="12" height="14" rx="3" /><path d="M8 3h8v4H8z" /></>,
  wine: <><path d="M8 3h8l-.5 6a3.5 3.5 0 0 1-7 0Z" /><path d="M12 13v8M8 21h8" /></>,
  drop: <path d="M12 3s7 7.5 7 12a7 7 0 0 1-14 0c0-4.5 7-12 7-12Z" />,
  paw: <><circle cx="6" cy="10" r="2" /><circle cx="10" cy="6" r="2" /><circle cx="14" cy="6" r="2" /><circle cx="18" cy="10" r="2" /><path d="M8 17a4 4 0 0 1 8 0c0 2-2 3-4 3s-4-1-4-3Z" /></>,
  x: <path d="M6 6l12 12M18 6 6 18" />,
  bookmark: <path d="M6 3h12v18l-6-4.5L6 21Z" />,
  undo: <><path d="M9 14 4 9l5-5" /><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11" /></>,
  globe: <><circle cx="12" cy="12" r="9" /><path d="M3 12h18M12 3a14 14 0 0 1 0 18M12 3a14 14 0 0 0 0 18" /></>,
  cards: <><rect x="7" y="3" width="12" height="16" rx="2.5" /><path d="M4.5 6.5v11A2.5 2.5 0 0 0 7 20h9" /></>,
  shirt: <path d="M8 3 3 6l2 4 2-1v12h10V9l2 1 2-4-5-3a3 3 0 0 1-6 0Z" />,
};

export function Icon({ name, className = "h-5 w-5" }: { name: string; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {PATHS[name] ?? PATHS.box}
    </svg>
  );
}

/** Cada categoría tiene un ícono y un degradado propio, para que el mercado se vea como una vitrina. */
export const CATEGORY_STYLE: Record<string, { icon: string; bg: string; fg: string }> = {
  "bebidas-funcionales": { icon: "drink", bg: "from-sky-100 to-blue-200", fg: "text-blue-700" },
  "cafe-y-te": { icon: "coffee", bg: "from-amber-100 to-orange-200", fg: "text-amber-800" },
  "snacks-saludables": { icon: "leaf", bg: "from-lime-100 to-emerald-200", fg: "text-emerald-700" },
  "panaderia-reposteria": { icon: "bread", bg: "from-orange-100 to-rose-200", fg: "text-orange-700" },
  "despensa-gourmet": { icon: "jar", bg: "from-red-100 to-orange-200", fg: "text-red-700" },
  "bebidas-alcoholicas": { icon: "wine", bg: "from-purple-100 to-fuchsia-200", fg: "text-purple-700" },
  "cuidado-personal": { icon: "drop", bg: "from-pink-100 to-rose-200", fg: "text-pink-700" },
  mascotas: { icon: "paw", bg: "from-yellow-100 to-amber-200", fg: "text-yellow-800" },
  "moda-accesorios": { icon: "shirt", bg: "from-slate-100 to-indigo-200", fg: "text-indigo-700" },
};
const FALLBACK = { icon: "box", bg: "from-slate-100 to-slate-200", fg: "text-slate-600" };

export function categoryStyle(slug?: string | null) {
  return (slug && CATEGORY_STYLE[slug]) || FALLBACK;
}

/** Ilustración 3D a color de cada categoría (Fluent Emoji de Microsoft, licencia MIT, en /public/categorias). */
export function CategoryArt({ slug, className = "h-14 w-14" }: { slug?: string | null; className?: string }) {
  const file = slug && CATEGORY_STYLE[slug] ? slug : "otros";
  return (
    <Image src={`/categorias/${file}.png`} alt="" width={256} height={256}
      className={`object-contain drop-shadow-[0_8px_12px_rgba(0,0,0,0.25)] ${className}`} />
  );
}

/** Mosaico de categoría: ilustración 3D sobre una tarjeta sobria, igual en la portada y en el mercado. */
export function CategoryTile({ slug, active = false }: { slug: string; active?: boolean }) {
  return (
    <div className={`flex aspect-square items-center justify-center rounded-2xl transition duration-200 ${active ? "bg-brand-700 ring-2 ring-white" : "bg-surface ring-1 ring-white/[0.07] group-hover:bg-line"}`}>
      <CategoryArt slug={slug} className="h-1/2 w-1/2 transition duration-200 group-hover:-translate-y-1" />
    </div>
  );
}

/** Foto del producto; si la marca aún no sube una, degradado de su categoría con su ilustración. */
export function ProductVisual({ slug, image, className = "aspect-[4/3]" }: { slug?: string | null; image?: string | null; className?: string }) {
  if (image) {
    return (
      <div className={`relative overflow-hidden rounded-2xl bg-white ${className}`}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={image} alt="" className="h-full w-full object-cover" loading="lazy" />
      </div>
    );
  }
  const s = categoryStyle(slug);
  return (
    <div className={`relative flex items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br ${s.bg} ${className}`}>
      <div className="absolute -right-6 -bottom-6 h-28 w-28 rounded-full bg-white/30" />
      <div className="absolute -top-8 -left-8 h-24 w-24 rounded-full bg-white/20" />
      <CategoryArt slug={slug} className="relative h-1/2 w-1/2 max-h-40 max-w-40" />
    </div>
  );
}

/** Avatar con inicial, color estable según el nombre. */
const AVATAR = ["bg-blue-100 text-blue-800", "bg-emerald-100 text-emerald-800", "bg-amber-100 text-amber-800", "bg-rose-100 text-rose-800", "bg-violet-100 text-violet-800", "bg-cyan-100 text-cyan-800"];
export function Avatar({ name, className = "h-11 w-11 text-base" }: { name: string; className?: string }) {
  const clean = name.replace(/\(.*?\)/g, "").trim();
  const n = [...clean].reduce((a, c) => a + c.charCodeAt(0), 0);
  return (
    <div className={`flex shrink-0 items-center justify-center rounded-2xl font-bold ${AVATAR[n % AVATAR.length]} ${className}`}>
      {clean.charAt(0).toUpperCase()}
    </div>
  );
}

/** Afinidad 0-100 como anillo, para leerla de un vistazo. */
export function ScoreRing({ score, size = 48 }: { score: number; size?: number }) {
  const r = 20;
  const c = 2 * Math.PI * r;
  const color = score >= 70 ? "#024FC0" : score >= 50 ? "#2b74e8" : "#9ca3af";
  return (
    <div className="relative shrink-0" style={{ width: size, height: size }} title={`Afinidad ${score}/100`}>
      <svg viewBox="0 0 48 48" className="h-full w-full -rotate-90">
        <circle cx="24" cy="24" r={r} fill="none" stroke="#ebedf0" strokeWidth="5" />
        <circle cx="24" cy="24" r={r} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - score / 100)} />
      </svg>
      <span className="absolute inset-0 flex items-center justify-center text-xs font-bold">{score}</span>
    </div>
  );
}

export function Stat({ label, value, icon }: { label: string; value: ReactNode; icon?: string }) {
  return (
    <div className="rounded-3xl bg-surface p-5 shadow-soft ring-1 ring-white/5">
      <div className="flex items-center gap-2 text-sm font-medium text-muted">
        {icon && <Icon name={icon} className="h-4 w-4" />}
        {label}
      </div>
      <div className="mt-2 text-3xl font-extrabold tracking-tight">{value}</div>
    </div>
  );
}

/**
 * Logo de Mu9: el 9 acostado es una camioneta que lleva la caja (lo que sea) a cualquier lado.
 * Las partes llevan clase para poder moverlas (ruedas, carrocería y caja) desde globals.css; por sí
 * solo el logo no se mueve. `spokes` marca las ruedas para que se note que giran.
 */
export function LogoMark({ className = "h-9 w-auto", spokes = false }: { className?: string; spokes?: boolean }) {
  // Un id por logo: si dos comparten máscara y uno está oculto, el navegador deja al otro sin dibujar.
  const id = useId().replace(/[^a-zA-Z0-9]/g, "");
  return (
    <svg viewBox="0 0 140 100" className={`mu9-logo overflow-visible ${className}`} role="img" aria-label="Mu9">
      <defs>
        <mask id={`cut${id}`} maskUnits="userSpaceOnUse">
          <rect x="-20" y="-20" width="200" height="140" fill="white" />
          <circle cx="40" cy="86" r="17" fill="black" />
          <circle cx="110" cy="86" r="17" fill="black" />
        </mask>
        <mask id={`hub${id}`} maskUnits="userSpaceOnUse">
          <rect x="-20" y="-20" width="200" height="140" fill="white" />
          <circle cx="40" cy="86" r="5" fill="black" />
          <circle cx="110" cy="86" r="5" fill="black" />
        </mask>
      </defs>
      <g className="mu9-body">
        <g className="mu9-box">
          <rect x="74" y="40" width="32" height="28" rx="4" fill="#FFB020" />
          <path d="M90,40 V51" stroke="#15161A" strokeWidth="3" strokeLinecap="round" opacity=".35" />
        </g>
        <g mask={`url(#cut${id})`} fill="none" stroke="#3D86FF" strokeWidth="14" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="40" cy="48" r="22" />
          <path d="M40,26 H104 Q122,26 122,62" />
        </g>
      </g>
      <g mask={`url(#hub${id})`} fill="currentColor">
        {[40, 110].map((cx) => (
          <g key={cx} className="mu9-wheel" style={{ transformOrigin: `${cx}px 86px` }}>
            <circle cx={cx} cy="86" r="13" />
            <path className="mu9-spokes" opacity={spokes ? 1 : 0} stroke="#08090b" strokeWidth="2.4"
              d={`M${cx} 73v6M${cx} 93v6M${cx - 13} 86h6M${cx + 7} 86h6`} />
          </g>
        ))}
      </g>
    </svg>
  );
}

/** Logo del encabezado: la camioneta llega rodando al abrir la página y vuelve a arrancar al pasar el cursor. */
export function Logo({ className = "" }: { className?: string }) {
  return (
    <span className={`mu9-brand inline-flex items-center gap-2 ${className}`}>
      <span className="mu9-drive-in"><LogoMark className="h-9 w-auto" /></span>
      <span className="text-xl font-extrabold tracking-tight">Mu9</span>
    </span>
  );
}
