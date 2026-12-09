import Link from "next/link";
import { Icon } from "@/components/ui";
import { CopyLink } from "@/components/CopyLink";

export type StepsState = {
  brandName: string;
  hasOffer: boolean;
  firstProductId: string | null;
  shareLink: string | null;
  shopsInvited: number;
};

/** Guía de arranque para una marca nueva: oferta, producto, link y dónde vender. */
export function NextSteps({ s, title = "Tus siguientes pasos" }: { s: StepsState; title?: string }) {
  const steps = [
    {
      done: s.hasOffer,
      title: "Configura tu oferta de prueba",
      text: "Qué le mandas a cada negocio y a dónde envías.",
      action: <Link href="/panel/oferta" className="btn-secondary btn-sm">{s.hasOffer ? "Editar" : "Configurar"}</Link>,
    },
    {
      done: !!s.firstProductId,
      title: "Sube tu producto",
      text: "Foto, precio y descripción. Así te encuentran en el mercado.",
      action: <Link href="/panel/productos/nuevo" className={s.firstProductId ? "btn-secondary btn-sm" : "btn-brand btn-sm"}><Icon name="plus" className="h-4 w-4" /> {s.firstProductId ? "Otro producto" : "Subir producto"}</Link>,
    },
    {
      done: s.shopsInvited > 0,
      title: "Comparte tu link con negocios",
      text: "Por WhatsApp, Instagram o en persona. Ahí se registran y te piden la prueba.",
      action: s.shareLink ? (
        <div className="flex flex-wrap gap-2">
          <CopyLink url={s.shareLink} className="btn-secondary btn-sm" />
          <a href={`https://wa.me/?text=${encodeURIComponent(`Pide una prueba de ${s.brandName} aquí: ${s.shareLink}`)}`} target="_blank" rel="noreferrer"
            className="btn-sm btn bg-[#25D366] text-white hover:bg-[#1ebe5a]"><Icon name="whatsapp" className="h-4 w-4" /> WhatsApp</a>
        </div>
      ) : null,
    },
    {
      done: false,
      title: "Mira dónde vender",
      text: "Tiendas, cafés y gimnasios que encajan con tu producto, en mapa.",
      action: s.firstProductId
        ? <Link href={`/panel/productos/${s.firstProductId}`} className="btn-secondary btn-sm"><Icon name="pin" className="h-4 w-4" /> Ver lugares</Link>
        : <span className="text-xs font-medium text-muted">Primero sube tu producto</span>,
    },
  ];
  const nextIndex = steps.findIndex((st) => !st.done);
  const doneCount = steps.filter((st) => st.done).length;

  return (
    <section className="card space-y-4">
      <div className="flex items-center gap-3">
        <h2 className="text-xl font-extrabold tracking-tight">{title}</h2>
        <span className="chip ml-auto">{doneCount} de {steps.length}</span>
      </div>
      <ol className="space-y-3">
        {steps.map((st, i) => (
          <li key={st.title}
            className={`flex items-start gap-3 rounded-2xl p-4 sm:items-center ${i === nextIndex ? "bg-brand-700/15 ring-2 ring-brand-700" : "bg-canvas"}`}>
            <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-full text-sm font-bold ${st.done ? "bg-emerald-500 text-white" : i === nextIndex ? "bg-brand-700 text-white" : "bg-surface text-muted ring-1 ring-line"}`}>
              {st.done ? <Icon name="check" className="h-5 w-5" /> : i + 1}
            </span>
            <div className="flex min-w-0 flex-1 flex-col gap-3 sm:flex-row sm:items-center">
              <div className="min-w-0 flex-1">
                <p className={`font-bold ${st.done ? "text-muted line-through decoration-1" : ""}`}>{st.title}</p>
                <p className="text-sm text-muted">{st.text}</p>
              </div>
              {st.action && <div className="shrink-0">{st.action}</div>}
            </div>
          </li>
        ))}
      </ol>
    </section>
  );
}
