"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { recordSwipe } from "@/app/descubre/actions";
import { deckOrder, isKept, type SwipeKind } from "@/lib/swipes";
import type { Origin } from "@/lib/countries";
import { Avatar, Icon, ProductVisual, categoryStyle } from "./ui";

export type DeckCard = {
  id: string;
  name: string;
  description: string;
  price: number | null;
  image: string | null;
  category: { slug: string; name: string } | null;
  brand: { name: string; place: string; country: string; countryName: string; flag: string; ships: string | null };
  trial: string | null;
  trialLink: string | null;
  createdAt: number;
};

type Account = { kind: "BRAND" | "SHOP"; name: string } | null;
type Swipes = Record<string, string>;

const STORAGE = "mu9-descubre";
const THRESHOLD_X = 110;
const THRESHOLD_Y = 120;

/** Qué se ve en la orilla de la tarjeta mientras la arrastras. */
const HINT: Record<SwipeKind, { label: string; icon: string; ring: string; pill: string }> = {
  LIKE: { label: "Me interesa", icon: "check", ring: "ring-brand-500", pill: "bg-brand-700 text-white" },
  PASS: { label: "Paso", icon: "x", ring: "ring-white/40", pill: "bg-white text-night" },
  SAVE: { label: "Guardar", icon: "bookmark", ring: "ring-sky-accent", pill: "bg-sky-accent text-night" },
};

export function SwipeDeck({ cards, categories, account, initialSwipes, seed }: {
  cards: DeckCard[];
  categories: { slug: string; name: string }[];
  account: Account;
  initialSwipes: Swipes;
  seed: string;
}) {
  const [swipes, setSwipes] = useState<Swipes>(initialSwipes);
  const [ready, setReady] = useState(Boolean(account));
  const [tab, setTab] = useState<"deck" | "saved">("deck");
  const [origin, setOrigin] = useState<Origin>("todo");
  const [cat, setCat] = useState<string | null>(null);
  const [history, setHistory] = useState<{ id: string; prev?: string }[]>([]);
  const [match, setMatch] = useState<DeckCard | null>(null);
  const [leaving, setLeaving] = useState<{ id: string; kind: SwipeKind } | null>(null);

  // Visitantes: sus reacciones viven en su navegador hasta que crean cuenta.
  useEffect(() => {
    if (account) return;
    try {
      setSwipes(JSON.parse(localStorage.getItem(STORAGE) ?? "{}"));
    } catch {}
    setReady(true);
  }, [account]);
  useEffect(() => {
    if (!account && ready) localStorage.setItem(STORAGE, JSON.stringify(swipes));
  }, [account, ready, swipes]);

  const ordered = useMemo(
    () => deckOrder(cards.map((c) => ({ ...c, hasTrial: Boolean(c.trial) })), seed),
    [cards, seed],
  );
  const filtered = ordered.filter(
    (c) =>
      (origin === "todo" || (origin === "mx" ? c.brand.country === "MX" : c.brand.country !== "MX")) &&
      (!cat || c.category?.slug === cat),
  );
  const deck = filtered.filter((c) => !swipes[c.id] || c.id === leaving?.id);
  const saved = ordered.filter((c) => swipes[c.id] && isKept(swipes[c.id]));
  const worldCount = cards.filter((c) => c.brand.country !== "MX").length;

  const decide = useCallback(
    (card: DeckCard, kind: SwipeKind) => {
      setLeaving({ id: card.id, kind });
      setHistory((h) => [...h.slice(-19), { id: card.id, prev: swipes[card.id] }]);
      setTimeout(() => {
        setSwipes((s) => ({ ...s, [card.id]: kind }));
        setLeaving(null);
        if (kind === "LIKE") setMatch(card);
      }, 260);
      if (account) void recordSwipe(card.id, kind);
    },
    [account, swipes],
  );

  const undo = useCallback(() => {
    const last = history.at(-1);
    if (!last) return;
    setHistory((h) => h.slice(0, -1));
    setSwipes((s) => {
      const next = { ...s };
      if (last.prev) next[last.id] = last.prev;
      else delete next[last.id];
      return next;
    });
    if (account) void recordSwipe(last.id, last.prev ?? null);
  }, [account, history]);

  const remove = (id: string) => {
    setSwipes((s) => ({ ...s, [id]: "PASS" }));
    if (account) void recordSwipe(id, "PASS");
  };

  const top = deck[0];
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (tab !== "deck" || match || leaving) return;
      if ((e.target as HTMLElement)?.closest("input,textarea,select")) return;
      if (e.key === "z" || e.key === "Backspace") return undo();
      if (!top) return;
      if (e.key === "ArrowRight") decide(top, "LIKE");
      else if (e.key === "ArrowLeft") decide(top, "PASS");
      else if (e.key === "ArrowUp") decide(top, "SAVE");
      else return;
      e.preventDefault();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [tab, match, leaving, top, decide, undo]);

  return (
    <div className="mx-auto max-w-5xl space-y-4 md:space-y-6">
      <div className="flex items-center gap-3 md:items-end">
        <div className="shrink-0 space-y-1">
          <span className="eyebrow hidden md:block">Descubre</span>
          <h1 className="text-2xl font-extrabold tracking-tight md:text-4xl"><span className="md:hidden">Descubre</span><span className="hidden md:inline">Marcas locales, una por una</span></h1>
          <p className="hidden text-muted md:block">Desliza a la derecha lo que te interesa y a la izquierda lo que no.</p>
        </div>
        <div className="ml-auto flex shrink-0 rounded-full bg-surface p-1 ring-1 ring-line">
          <button onClick={() => setTab("deck")} className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold md:px-4 md:py-2 ${tab === "deck" ? "bg-white text-night" : "text-muted"}`}>
            <Icon name="cards" className="hidden h-4 w-4 sm:block" /> Descubrir
          </button>
          <button onClick={() => setTab("saved")} className={`flex items-center gap-1.5 rounded-full px-3 py-1.5 text-sm font-semibold md:px-4 md:py-2 ${tab === "saved" ? "bg-white text-night" : "text-muted"}`}>
            <Icon name="bookmark" className="hidden h-4 w-4 sm:block" /> Guardados
            {saved.length > 0 && <span className={`rounded-full px-1.5 text-xs ${tab === "saved" ? "bg-night text-white" : "bg-brand-700 text-white"}`}>{saved.length}</span>}
          </button>
        </div>
      </div>

      {tab === "deck" ? (
        <div className="grid grid-cols-[minmax(0,1fr)] gap-6 md:grid-cols-[minmax(0,1fr)_minmax(0,24rem)_minmax(0,1fr)]">
          {/* Filtros: en celular arriba, en computadora a la izquierda */}
          <aside className="no-scrollbar -mx-4 -mt-1 flex gap-2 overflow-x-auto px-4 md:mx-0 md:mt-0 md:block md:space-y-4 md:overflow-visible md:px-0 md:pt-2">
            <div className="contents md:flex md:flex-col md:items-start md:gap-2">
              {([
                ["todo", "🌎", "Todo"],
                ["mx", "🇲🇽", "Hecho en México"],
                ["mundo", "✈️", `Del mundo${worldCount ? ` · ${worldCount}` : ""}`],
              ] as const).map(([v, flag, label]) => (
                <button key={v} onClick={() => setOrigin(v)} className={`chip !py-1.5 md:!py-2 ${origin === v ? "chip-active" : ""}`}>
                  <span aria-hidden>{flag}</span> {label}
                </button>
              ))}
            </div>
            <span className="my-1 w-px shrink-0 bg-line md:hidden" />
            <div className="contents md:flex md:flex-wrap md:gap-2">
              <button onClick={() => setCat(null)} className={`chip !py-1.5 text-xs ${!cat ? "chip-active" : ""}`}>Todas</button>
              {categories.map((c) => (
                <button key={c.slug} onClick={() => setCat(cat === c.slug ? null : c.slug)} className={`chip !py-1.5 text-xs ${cat === c.slug ? "chip-active" : ""}`}>{c.name}</button>
              ))}
            </div>
          </aside>

          <div className="space-y-4 md:space-y-5">
            <div className="relative mx-auto h-[clamp(20rem,calc(100dvh_-_22rem),34rem)] w-full max-w-sm md:h-auto md:aspect-[3/4.3]">
              {!ready ? null : deck.length === 0 ? (
                <EmptyDeck saved={saved.length} filtered={filtered.length !== ordered.length} onReset={() => { setOrigin("todo"); setCat(null); }} onSaved={() => setTab("saved")} />
              ) : (
                deck.slice(0, 3).map((c, i) => (
                  <SwipeCard key={c.id} card={c} depth={i} leaving={leaving?.id === c.id ? leaving.kind : null}
                    onDecide={(k) => decide(c, k)} />
                )).reverse()
              )}
            </div>

            <div className="flex items-center justify-center gap-3">
              <button onClick={undo} disabled={!history.length} title="Deshacer (Z)"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-surface text-muted ring-1 ring-line transition hover:text-ink disabled:opacity-30">
                <Icon name="undo" className="h-5 w-5" />
              </button>
              <button onClick={() => top && decide(top, "PASS")} disabled={!top} title="Paso (←)"
                className="flex h-14 w-14 items-center justify-center rounded-full bg-surface text-ink ring-1 ring-line transition hover:bg-line active:scale-95 disabled:opacity-30">
                <Icon name="x" className="h-7 w-7" />
              </button>
              <button onClick={() => top && decide(top, "SAVE")} disabled={!top} title="Guardar para después (↑)"
                className="flex h-11 w-11 items-center justify-center rounded-full bg-surface text-sky-accent ring-1 ring-line transition hover:bg-line active:scale-95 disabled:opacity-30">
                <Icon name="bookmark" className="h-5 w-5" />
              </button>
              <button onClick={() => top && decide(top, "LIKE")} disabled={!top} title="Me interesa (→)"
                className="flex h-14 items-center gap-2 rounded-full bg-brand-700 px-6 font-bold text-white shadow-lift transition hover:bg-brand-600 active:scale-95 disabled:opacity-30">
                <Icon name="check" className="h-6 w-6 stroke-[2.6]" /> Me interesa
              </button>
            </div>
            <p className="hidden text-center text-xs text-muted md:block">Teclado: ← paso · → me interesa · ↑ guardar · Z deshacer</p>
          </div>

          <aside className="hidden space-y-3 md:block md:pt-2">
            <Tip icon="check" title="Me interesa">{account ? "La marca lo ve en su panel y te puede mandar su prueba." : "Pide la prueba con el link de la marca."}</Tip>
            <Tip icon="bookmark" title="Guardar">Lo dejas en Guardados para decidir después.</Tip>
            <Tip icon="x" title="Paso">No te lo volvemos a mostrar.</Tip>
          </aside>
        </div>
      ) : (
        <SavedList cards={saved} swipes={swipes} onRemove={remove} onBack={() => setTab("deck")} />
      )}

      {match && <MatchSheet card={match} account={account} onClose={() => setMatch(null)} />}
    </div>
  );
}

/** Una tarjeta de la baraja. Solo la de arriba se puede arrastrar. */
function SwipeCard({ card, depth, leaving, onDecide }: {
  card: DeckCard;
  depth: number;
  leaving: SwipeKind | null;
  onDecide: (k: SwipeKind) => void;
}) {
  const [drag, setDrag] = useState({ x: 0, y: 0, active: false });
  const start = useRef<{ x: number; y: number } | null>(null);
  const isTop = depth === 0;

  const hint: SwipeKind | null = leaving
    ?? (drag.y < -THRESHOLD_Y / 2 && Math.abs(drag.y) > Math.abs(drag.x) ? "SAVE" : drag.x > 30 ? "LIKE" : drag.x < -30 ? "PASS" : null);
  const strength = leaving ? 1 : Math.min(1, Math.max(Math.abs(drag.x) / THRESHOLD_X, -drag.y / THRESHOLD_Y));

  const out = leaving === "LIKE" ? { x: 600, y: drag.y } : leaving === "PASS" ? { x: -600, y: drag.y } : leaving === "SAVE" ? { x: drag.x, y: -800 } : null;
  const x = out?.x ?? drag.x;
  const y = out?.y ?? drag.y;
  const transform = isTop
    ? `translate(${x}px, ${y}px) rotate(${x / 22}deg)`
    : `translateY(${depth * 14}px) scale(${1 - depth * 0.05})`;

  const s = categoryStyle(card.category?.slug);
  return (
    <div
      className={`absolute inset-0 touch-none select-none [&_img]:pointer-events-none [&_img]:[-webkit-user-drag:none] ${isTop ? "cursor-grab active:cursor-grabbing" : "pointer-events-none"}`}
      style={{
        transform,
        transition: drag.active ? "none" : "transform 260ms cubic-bezier(.2,.8,.2,1), opacity 260ms",
        opacity: out ? 0 : depth > 1 ? 0.6 : 1,
        zIndex: 10 - depth,
      }}
      onPointerDown={(e) => {
        if (!isTop || leaving) return;
        (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
        start.current = { x: e.clientX, y: e.clientY };
        setDrag({ x: 0, y: 0, active: true });
      }}
      onPointerMove={(e) => {
        if (!start.current) return;
        setDrag({ x: e.clientX - start.current.x, y: e.clientY - start.current.y, active: true });
      }}
      onPointerUp={() => {
        if (!start.current) return;
        start.current = null;
        const k: SwipeKind | null =
          drag.y < -THRESHOLD_Y && Math.abs(drag.y) > Math.abs(drag.x) ? "SAVE" : drag.x > THRESHOLD_X ? "LIKE" : drag.x < -THRESHOLD_X ? "PASS" : null;
        setDrag((d) => ({ ...d, active: false, ...(k ? {} : { x: 0, y: 0 }) }));
        if (k) onDecide(k);
      }}
      onPointerCancel={() => { start.current = null; setDrag({ x: 0, y: 0, active: false }); }}
    >
      <article className={`relative flex h-full flex-col overflow-hidden rounded-[2rem] bg-surface shadow-lift ring-1 transition-[box-shadow] ${hint ? `ring-4 ${HINT[hint].ring}` : "ring-white/10"}`}>
        <div className="relative min-h-0 flex-1 p-2 pb-0">
          <ProductVisual slug={card.category?.slug} image={card.image} className="h-full w-full !rounded-[1.6rem]" />
          <div className="pointer-events-none absolute inset-x-2 bottom-0 h-24 rounded-b-[1.6rem] bg-gradient-to-t from-black/60 to-transparent" />
          <div className="absolute top-5 left-5 flex flex-wrap gap-2">
            <span className="rounded-full bg-night/80 px-3 py-1 text-xs font-bold text-white backdrop-blur">{card.brand.flag} {card.brand.countryName}</span>
            {card.category && <span className={`rounded-full bg-white/90 px-3 py-1 text-xs font-bold ${s.fg}`}>{card.category.name}</span>}
          </div>
          {card.price != null && (
            <span className="absolute right-5 bottom-4 rounded-full bg-white px-3 py-1.5 text-sm font-extrabold text-night">${card.price.toFixed(0)}</span>
          )}
          {card.trial && (
            <span className="absolute bottom-4 left-5 flex items-center gap-1.5 rounded-full bg-brand-700 px-3 py-1.5 text-xs font-bold text-white">
              <Icon name="gift" className="h-3.5 w-3.5" /> Prueba disponible
            </span>
          )}
          {hint && (
            <div className="absolute inset-x-0 top-1/3 flex justify-center" style={{ opacity: strength }}>
              <span className={`flex items-center gap-2 rounded-full px-5 py-2.5 text-base font-extrabold shadow-lift ${HINT[hint].pill}`}>
                <Icon name={HINT[hint].icon} className="h-5 w-5 stroke-[2.6]" /> {HINT[hint].label}
              </span>
            </div>
          )}
        </div>
        <div className="space-y-2 p-4 md:p-5">
          <h2 className="text-xl md:text-2xl leading-tight font-extrabold tracking-tight">{card.name}</h2>
          <div className="flex items-center gap-2">
            <Avatar name={card.brand.name} className="h-7 w-7 rounded-full text-xs" />
            <span className="truncate text-sm font-semibold">{card.brand.name}</span>
            <span className="flex min-w-0 items-center gap-1 truncate text-sm text-muted"><Icon name="pin" className="h-3.5 w-3.5 shrink-0" />{card.brand.place}</span>
          </div>
          <p className="line-clamp-1 text-sm text-muted md:line-clamp-2">{card.description}</p>
          {(card.trial || card.brand.ships) && (
            <div className="hidden flex-wrap gap-x-4 gap-y-1 pt-1 text-xs text-muted min-[400px]:flex md:flex">
              {card.trial && <span className="flex items-center gap-1"><Icon name="gift" className="h-3.5 w-3.5 text-brand-400" /> {card.trial}</span>}
              {card.brand.ships && <span className="flex items-center gap-1"><Icon name="truck" className="h-3.5 w-3.5" /> {card.brand.ships}</span>}
            </div>
          )}
        </div>
      </article>
    </div>
  );
}

function EmptyDeck({ saved, filtered, onReset, onSaved }: { saved: number; filtered: boolean; onReset: () => void; onSaved: () => void }) {
  return (
    <div className="flex h-full flex-col items-center justify-center gap-3 rounded-[2rem] border-2 border-dashed border-line p-8 text-center">
      <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-700/15 text-brand-400"><Icon name="sparkle" className="h-7 w-7" /></span>
      <p className="text-lg font-bold">Ya viste todo{filtered ? " en este filtro" : ""}</p>
      <p className="text-sm text-muted">Cada semana llegan marcas nuevas. Vuelve pronto.</p>
      <div className="flex flex-wrap justify-center gap-2 pt-2">
        {filtered && <button onClick={onReset} className="btn-secondary btn-sm">Quitar filtros</button>}
        {saved > 0 && <button onClick={onSaved} className="btn btn-sm">Ver tus {saved} guardados</button>}
      </div>
    </div>
  );
}

function Tip({ icon, title, children }: { icon: string; title: string; children: React.ReactNode }) {
  return (
    <div className="flex gap-3 rounded-2xl bg-surface p-4 ring-1 ring-line">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-canvas"><Icon name={icon} className="h-5 w-5" /></span>
      <div className="text-sm"><div className="font-bold">{title}</div><div className="text-muted">{children}</div></div>
    </div>
  );
}

/** Lo que aparece al marcar "Me interesa": el siguiente paso con esa marca. */
function MatchSheet({ card, account, onClose }: { card: DeckCard; account: Account; onClose: () => void }) {
  return (
    <div className="fixed inset-0 z-[1100] flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm md:items-center md:p-6" onClick={onClose}>
      <div className="relative w-full max-w-md overflow-hidden rounded-t-[2rem] bg-surface p-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] shadow-lift ring-1 ring-white/10 md:rounded-[2rem]" onClick={(e) => e.stopPropagation()}>
        <div className="absolute -top-24 -right-20 h-64 w-64 rounded-full bg-brand-700/50 blur-3xl" />
        <div className="relative space-y-5">
          <div className="flex items-center gap-4">
            <ProductVisual slug={card.category?.slug} image={card.image} className="h-20 w-20 shrink-0" />
            <div className="min-w-0">
              <span className="eyebrow">Conexión nueva</span>
              <h3 className="text-xl leading-tight font-extrabold">Te interesa {card.name}</h3>
              <p className="text-sm text-muted">{card.brand.flag} {card.brand.name} · {card.brand.place}</p>
            </div>
          </div>
          <p className="text-sm text-ink/90">
            {account
              ? `${card.brand.name} ya lo ve en su panel. ${card.trial ? "Pide su prueba para recibir producto." : "Te puede contactar para mandarte producto."}`
              : card.trial
                ? `Pide la prueba de ${card.brand.name} con su link: te registras en un minuto y la marca te la envía.`
                : `Crea tu cuenta para que ${card.brand.name} sepa que te interesa.`}
          </p>
          <div className="flex flex-col gap-2">
            {card.trialLink && card.trial ? (
              <Link href={card.trialLink} className="btn-brand"><Icon name="gift" className="h-4 w-4" /> Pedir prueba: {card.trial}</Link>
            ) : !account ? (
              <Link href={card.trialLink ?? "/entrar"} className="btn-brand">Crear mi cuenta</Link>
            ) : null}
            <button onClick={onClose} className="btn-secondary">Seguir descubriendo</button>
          </div>
        </div>
      </div>
    </div>
  );
}

function SavedList({ cards, swipes, onRemove, onBack }: { cards: DeckCard[]; swipes: Swipes; onRemove: (id: string) => void; onBack: () => void }) {
  if (cards.length === 0) {
    return (
      <div className="card py-16 text-center">
        <p className="font-bold">Aún no guardas nada</p>
        <p className="text-sm text-muted">Lo que marques con “Me interesa” o “Guardar” aparece aquí.</p>
        <button onClick={onBack} className="btn mt-5">Empezar a descubrir</button>
      </div>
    );
  }
  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {cards.map((c) => (
        <div key={c.id} className="flex gap-4 rounded-3xl bg-surface p-3 ring-1 ring-white/5">
          <ProductVisual slug={c.category?.slug} image={c.image} className="h-28 w-28 shrink-0" />
          <div className="flex min-w-0 flex-1 flex-col gap-1 py-1">
            <span className={`w-fit rounded-full px-2 py-0.5 text-[11px] font-bold ${swipes[c.id] === "LIKE" ? "bg-brand-700 text-white" : "bg-sky-accent/15 text-sky-accent"}`}>
              {swipes[c.id] === "LIKE" ? "Me interesa" : "Guardado"}
            </span>
            <div className="truncate font-bold">{c.name}</div>
            <div className="truncate text-xs text-muted">{c.brand.flag} {c.brand.name} · {c.brand.place}</div>
            <div className="mt-auto flex items-center gap-2 pt-1">
              {c.trialLink && c.trial ? (
                <Link href={c.trialLink} className="btn-brand !px-3 !py-1.5 text-xs">Pedir prueba</Link>
              ) : (
                <Link href="/mercado" className="btn-secondary !px-3 !py-1.5 text-xs">Ver en mercado</Link>
              )}
              <button onClick={() => onRemove(c.id)} className="ml-auto rounded-full p-1.5 text-muted hover:bg-line hover:text-ink" title="Quitar">
                <Icon name="x" className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      ))}
    </div>
  );
}
