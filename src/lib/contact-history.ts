import { CONTACT_STATUS } from "@/lib/contacts";
import { CHANNEL_LABEL } from "@/lib/outreach";

export type HistoryEvent = { kind: string; channel: string; status: string | null; by: string };

/**
 * Qué pasó en un evento del historial, en palabras de la marca, y qué tan seguro es que llegó.
 * "sure": Mu9 lo confirmó (correo aceptado, mensaje dentro de Mu9, respuesta del comercio).
 * "unsure": Mu9 solo abrió la app con el mensaje listo; el envío lo hizo (o no) la marca.
 */
export function describeEvent(e: HistoryEvent): { title: string; note: string; tone: "sure" | "unsure" | "bad" | "info" } {
  const ch = CHANNEL_LABEL[e.channel] ?? e.channel;
  switch (e.kind) {
    case "SENT":
      return { title: "Correo enviado", note: "Tu servidor de correo lo aceptó y lo entregó. Mu9 no puede saber si lo abrieron.", tone: "sure" };
    case "FAILED":
      return { title: "El correo no salió", note: "Revisa la dirección o tu correo conectado.", tone: "bad" };
    case "IN_APP":
      return { title: "Solicitud por Mu9", note: "Le llega a su panel de Mu9 (si aún no tiene cuenta, en cuanto se registre).", tone: "sure" };
    case "OPENED":
      return e.channel === "phone"
        ? { title: "Le marcaste", note: "Mu9 abrió la llamada; no sabe si contestaron.", tone: "unsure" }
        : { title: `Abriste ${ch} con el mensaje listo`, note: `Mu9 no ve tus chats: confirma en ${ch} que se envió y si ya lo leyeron.`, tone: "unsure" };
    case "STATUS": {
      const label = CONTACT_STATUS[e.status ?? ""] ?? e.status ?? "";
      const who = e.by === "SHOP" ? "El comercio respondió en Mu9" : e.by === "SYSTEM" ? "Se dio de baja desde el correo" : "Lo anotaste tú";
      return { title: label, note: who, tone: "info" };
    }
    default:
      return { title: e.kind, note: "", tone: "info" };
  }
}

/** Resumen corto de por dónde se le escribió a un comercio, a partir de su historial. */
export function channelsSummary(events: HistoryEvent[]): string[] {
  const seen = new Set<string>();
  for (const e of events) if (e.channel && e.kind !== "STATUS" && e.kind !== "FAILED") seen.add(CHANNEL_LABEL[e.channel] ?? e.channel);
  return [...seen];
}
