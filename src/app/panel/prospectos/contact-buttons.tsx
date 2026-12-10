"use client";

import { useState, useTransition } from "react";
import { Icon } from "@/components/ui";
import { markContacted, setProspectStatus } from "./actions";

type Links = { whatsapp: string | null; email: string | null; tel: string | null; instagram: string; facebook: string; dm: string; texts: Record<string, string> };

const btn = "inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-xs font-bold transition active:scale-[0.98]";

/**
 * Botones para escribirle a un comercio. Cada uno abre la app (WhatsApp, correo, Instagram,
 * Facebook) con el mensaje listo; la marca lo revisa y le da Enviar. En Instagram y Facebook
 * el mensaje se copia para pegarlo a mano.
 */
export function ContactButtons({
  placeId,
  productId,
  links,
  status,
}: {
  placeId: string;
  productId: string | null;
  links: Links;
  status: string | null;
}) {
  const [copied, setCopied] = useState<string | null>(null);
  const [, start] = useTransition();
  const mark = (channel: string) => start(() => markContacted(placeId, productId, channel, links.texts[channel] ?? ""));
  const copyAndMark = async (channel: string) => {
    try {
      await navigator.clipboard.writeText(links.dm);
      setCopied(channel);
      setTimeout(() => setCopied(null), 4000);
    } catch {
      /* si el navegador no deja copiar, el mensaje sigue visible abajo */
    }
    mark(channel);
  };

  if (status === "OPTED_OUT") {
    return <p className="text-xs text-muted">Pidió no recibir mensajes. No le escribas.</p>;
  }

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        {links.whatsapp && (
          <a href={links.whatsapp} target="_blank" rel="noreferrer" onClick={() => mark("whatsapp")}
            className={`${btn} bg-[#25D366] text-white hover:bg-[#1ebe5a]`}>
            <Icon name="whatsapp" className="h-4 w-4" /> WhatsApp
          </a>
        )}
        {links.email && (
          <a href={links.email} onClick={() => mark("email")} className={`${btn} bg-brand-700 text-white hover:bg-brand-600`}>
            <Icon name="mail" className="h-4 w-4" /> Correo
          </a>
        )}
        <a href={links.instagram} target="_blank" rel="noreferrer" onClick={() => copyAndMark("instagram")}
          className={`${btn} bg-gradient-to-r from-[#f58529] via-[#dd2a7b] to-[#8134af] text-white hover:brightness-110`}>
          <Icon name="instagram" className="h-4 w-4" /> Instagram
        </a>
        <a href={links.facebook} target="_blank" rel="noreferrer" onClick={() => copyAndMark("facebook")}
          className={`${btn} bg-[#1877F2] text-white hover:brightness-110`}>
          <Icon name="facebook" className="h-4 w-4" /> Facebook
        </a>
        {links.tel && (
          <a href={links.tel} onClick={() => mark("phone")} className={`${btn} bg-white/10 text-ink ring-1 ring-line hover:bg-white/15`}>
            <Icon name="phone" className="h-4 w-4" /> Llamar
          </a>
        )}
      </div>
      {copied && (
        <p className="rounded-2xl bg-brand-700/20 px-3 py-2 text-xs text-brand-200" role="status">
          Mensaje copiado. Búscalos en {copied === "instagram" ? "Instagram" : "Facebook"}, abre su chat y pégalo.
        </p>
      )}
      {status && (
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="text-muted">¿Qué respondió?</span>
          {[
            ["REPLIED", "Respondió"],
            ["INTERESTED", "Le interesa"],
            ["DECLINED", "No por ahora"],
            ["OPTED_OUT", "No quiere mensajes"],
          ].map(([s, label]) => (
            <button key={s} type="button" onClick={() => start(() => setProspectStatus(placeId, s))}
              className={`rounded-full px-2.5 py-1 font-semibold ring-1 ${status === s ? "bg-white text-night ring-white" : "text-muted ring-line hover:text-ink"}`}>
              {label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
