"use client";

import { useTransition } from "react";
import { setProspectStatus } from "../prospectos/actions";

const OPTIONS: [string, string][] = [
  ["REPLIED", "Respondió"],
  ["INTERESTED", "Le interesa"],
  ["DECLINED", "No por ahora"],
  ["OPTED_OUT", "No quiere mensajes"],
];

/** La marca anota qué respondió el comercio; queda en su historial. */
export function StatusButtons({ placeId, status }: { placeId: string; status: string }) {
  const [pending, start] = useTransition();
  return (
    <div className={`flex flex-wrap items-center gap-1.5 text-xs ${pending ? "opacity-60" : ""}`}>
      <span className="text-muted">¿Qué respondió?</span>
      {OPTIONS.map(([s, label]) => (
        <button key={s} type="button" disabled={pending || status === s} onClick={() => start(() => setProspectStatus(placeId, s))}
          className={`rounded-full px-2.5 py-1 font-semibold ring-1 ${status === s ? "bg-white text-night ring-white" : "text-muted ring-line hover:text-ink"}`}>
          {label}
        </button>
      ))}
    </div>
  );
}
