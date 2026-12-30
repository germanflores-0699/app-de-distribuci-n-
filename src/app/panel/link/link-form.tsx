"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { CopyLink } from "@/components/CopyLink";
import { Icon } from "@/components/ui";
import { LINK_DESCRIPTION_MAX, LINK_TITLE_MAX } from "@/lib/link-preview";
import { saveLink, type LinkState } from "./actions";

/** Recorta la imagen al tamaño que usan WhatsApp y Facebook (1200x630) y la pasa a JPG. */
async function toShareImage(file: File): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const W = 1200, H = 630;
  const canvas = document.createElement("canvas");
  canvas.width = W;
  canvas.height = H;
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#15161A";
  ctx.fillRect(0, 0, W, H);
  const scale = Math.max(W / bitmap.width, H / bitmap.height); // llena todo, recorta lo que sobra
  const w = bitmap.width * scale, h = bitmap.height * scale;
  ctx.drawImage(bitmap, (W - w) / 2, (H - h) / 2, w, h);
  const blob = await new Promise<Blob | null>((ok) => canvas.toBlob(ok, "image/jpeg", 0.85));
  if (!blob) throw new Error("No se pudo leer la imagen.");
  return new File([blob], "link.jpg", { type: "image/jpeg" });
}

export function LinkForm(props: {
  brandName: string;
  title: string;
  description: string;
  hasCustomImage: boolean;
  generatedImageUrl: string;
  defaultDescription: string;
  shareLink: string;
  domain: string;
  offer: { title: string; details: string; sentence: string } | null;
  notify: { email: string; whatsapp: string; instagram: string };
  emailConnected: string | null;
  ask: { fiscal: boolean; photos: boolean };
}) {
  const [state, formAction, pending] = useActionState<LinkState, FormData>(saveLink, null);
  const [name, setName] = useState(props.brandName);
  const [title, setTitle] = useState(props.title);
  const [description, setDescription] = useState(props.description);
  const [newImage, setNewImage] = useState<{ file: File; url: string } | null>(null);
  const [removeImage, setRemoveImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);

  const defaultTitle = `Únete a ${name.trim() || props.brandName} y pruébalo gratis en tu negocio 🚀`;
  const shownTitle = title.trim() || defaultTitle;
  const shownDescription = description.trim() || props.defaultDescription;
  const customImage = newImage ? newImage.url : props.hasCustomImage && !removeImage ? props.generatedImageUrl : null;
  const shownImage = customImage ?? `${props.generatedImageUrl}&generada=1`;

  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <form
        action={(fd) => {
          if (newImage) fd.set("image", newImage.file);
          if (removeImage && !newImage) fd.set("removeImage", "1");
          formAction(fd);
        }}
        className="card space-y-5"
      >
        <label className="block space-y-1.5">
          <span className="font-semibold">Nombre de tu marca</span>
          <input name="brandName" className="input" value={name} onChange={(e) => setName(e.target.value)} maxLength={60} required />
          <span className="block text-xs text-muted">Escríbelo como quieres que se vea, por ejemplo con MAYÚSCULAS.</span>
        </label>

        <div className="space-y-2">
          <span className="font-semibold">Imagen</span>
          <div className="overflow-hidden rounded-2xl ring-1 ring-white/10">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={shownImage} alt="" className="aspect-[1200/630] w-full object-cover" />
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <label className="btn-secondary btn-sm cursor-pointer">
              <Icon name="plus" className="h-4 w-4" /> {customImage ? "Cambiar imagen" : "Subir mi imagen"}
              <input type="file" accept="image/*" className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (!file) return;
                  setImageError(null);
                  try {
                    const img = await toShareImage(file);
                    setNewImage({ file: img, url: URL.createObjectURL(img) });
                    setRemoveImage(false);
                  } catch {
                    setImageError("No pudimos abrir esa imagen. Prueba con una foto JPG o PNG.");
                  }
                }} />
            </label>
            {customImage && (
              <button type="button" className="text-sm font-semibold text-muted hover:text-ink"
                onClick={() => { setNewImage(null); setRemoveImage(true); }}>
                Usar la imagen de Mu9
              </button>
            )}
          </div>
          <p className="text-xs text-muted">
            Se recorta a lo ancho (1200 × 630), que es el tamaño que usa WhatsApp. Lo mejor es una foto horizontal con lo importante al centro.
            {!customImage && " Sin imagen propia, Mu9 arma una con tu nombre, tu oferta y la foto de tu producto."}
          </p>
          {imageError && <p className="text-sm text-red-300">{imageError}</p>}
        </div>

        <label className="block space-y-1.5">
          <span className="flex items-baseline justify-between font-semibold">Título <span className="text-xs font-normal text-muted">{title.length}/{LINK_TITLE_MAX}</span></span>
          <input name="title" className="input" value={title} onChange={(e) => setTitle(e.target.value)} maxLength={LINK_TITLE_MAX} placeholder={defaultTitle} />
        </label>

        <label className="block space-y-1.5">
          <span className="flex items-baseline justify-between font-semibold">Descripción <span className="text-xs font-normal text-muted">{description.length}/{LINK_DESCRIPTION_MAX}</span></span>
          <textarea name="description" className="input min-h-24" value={description} onChange={(e) => setDescription(e.target.value)} maxLength={LINK_DESCRIPTION_MAX} placeholder={props.defaultDescription} />
          <span className="block text-xs text-muted">Es el texto gris que sale debajo del título. Si lo dejas vacío, pone tu oferta de prueba.</span>
        </label>

        <div className="space-y-3 border-t border-line pt-5">
          <h2 className="text-lg font-extrabold">Tu propuesta</h2>
          {props.offer ? (
            <>
              <p className="rounded-2xl bg-canvas p-3 text-sm">
                {props.offer.sentence}{" "}
                <Link href="/panel/oferta" className="font-semibold underline underline-offset-4">Cambiar piezas o envíos</Link>
              </p>
              <label className="block space-y-1.5">
                <span className="font-semibold">Título de tu propuesta</span>
                <input name="offerTitle" className="input" defaultValue={props.offer.title} maxLength={80} required />
              </label>
              <label className="block space-y-1.5">
                <span className="font-semibold">Cómo funciona (en tus palabras)</span>
                <textarea name="offerDetails" className="input min-h-32" defaultValue={props.offer.details} maxLength={1500}
                  placeholder="Ejemplo: Al registrarte te mandamos 12 piezas a consignación y 12 de prueba para que veas cómo se mueven. Las de prueba se pagan hasta tu siguiente pedido; si no vuelves a pedir, no se cobra nada." />
                <span className="block text-xs text-muted">Es lo que lee el negocio al abrir tu link, antes de registrarse.</span>
              </label>
            </>
          ) : (
            <p className="text-sm text-muted">
              Todavía no armas tu oferta de prueba. <Link href="/panel/oferta" className="font-semibold text-ink underline underline-offset-4">Ármala aquí</Link> y luego vuelve para escribirla a tu manera.
            </p>
          )}
        </div>

        <div className="space-y-3 border-t border-line pt-5">
          <h2 className="text-lg font-extrabold">¿Qué le pides al negocio al registrarse?</h2>
          <p className="text-sm text-muted">Siempre: nombre y apellido, correo, teléfono, tipo de negocio y dirección completa con código postal.</p>
          <input type="hidden" name="askSent" value="1" />
          <label className="flex items-start gap-3 rounded-2xl bg-canvas p-3">
            <input type="checkbox" name="askFiscal" defaultChecked={props.ask.fiscal} className="mt-1" />
            <span><span className="font-semibold">Datos fiscales para facturar</span><span className="block text-xs text-muted">Tipo de persona, RFC, razón social, régimen fiscal, uso de CFDI, C.P. fiscal y Constancia de Situación Fiscal (PDF).</span></span>
          </label>
          <label className="flex items-start gap-3 rounded-2xl bg-canvas p-3">
            <input type="checkbox" name="askPhotos" defaultChecked={props.ask.photos} className="mt-1" />
            <span><span className="font-semibold">Fotos del negocio</span><span className="block text-xs text-muted">Fachada, refrigerador o exhibidor, e interior.</span></span>
          </label>
        </div>

        <div className="space-y-3 border-t border-line pt-5">
          <h2 className="text-lg font-extrabold">¿A dónde te llegan las solicitudes?</h2>
          <p className="text-sm text-muted">
            Siempre te llegan a tu panel, en Pruebas. Además puedes recibirlas por aquí (llena los que quieras):
          </p>
          <label className="block space-y-1.5">
            <span className="flex items-center gap-1.5 font-semibold"><Icon name="mail" className="h-4 w-4" /> Correo</span>
            <input name="notifyEmail" type="email" className="input" defaultValue={props.notify.email} placeholder="ventas@tumarca.mx" />
            <span className="block text-xs text-muted">
              {props.emailConnected
                ? `Te llega un correo automático con los datos del negocio, enviado desde ${props.emailConnected}.`
                : <>Para que llegue solo, primero <Link href="/panel/correo" className="font-semibold text-ink underline underline-offset-4">conecta tu correo</Link>.</>}
            </span>
          </label>
          <label className="block space-y-1.5">
            <span className="flex items-center gap-1.5 font-semibold"><Icon name="whatsapp" className="h-4 w-4" /> WhatsApp</span>
            <input name="notifyWhatsApp" inputMode="tel" className="input" defaultValue={props.notify.whatsapp} placeholder="871 123 4567" />
            <span className="block text-xs text-muted">Al pedir la prueba, el negocio ve un botón para mandarte su solicitud a este WhatsApp, ya escrita.</span>
          </label>
          <label className="block space-y-1.5">
            <span className="flex items-center gap-1.5 font-semibold"><Icon name="instagram" className="h-4 w-4" /> Instagram</span>
            <input name="notifyInstagram" className="input" defaultValue={props.notify.instagram} placeholder="@tumarca" />
            <span className="block text-xs text-muted">El negocio ve un botón para escribirte por mensaje directo.</span>
          </label>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <button className="btn-brand" disabled={pending}>{pending ? "Guardando..." : "Guardar"}</button>
          {state?.ok && !pending && <span className="text-sm font-semibold text-emerald-400">{state.ok}</span>}
          {state?.error && !pending && <span className="text-sm text-red-300">{state.error}</span>}
        </div>
      </form>

      <div className="space-y-3 lg:sticky lg:top-24 lg:self-start">
        <p className="text-sm font-semibold text-muted">Así se ve en WhatsApp</p>
        <div className="rounded-3xl bg-[#0B141A] p-4">
          <div className="ml-auto max-w-[330px] rounded-2xl rounded-tr-sm bg-[#005C4B] p-1.5 text-white shadow-lg">
            <div className="overflow-hidden rounded-xl bg-[#025144]">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={shownImage} alt="" className="aspect-[1200/630] w-full object-cover" />
              <div className="space-y-0.5 px-3 py-2">
                <div className="line-clamp-2 text-[15px] font-semibold leading-snug">{shownTitle}</div>
                <div className="line-clamp-2 text-[13px] leading-snug text-white/70">{shownDescription}</div>
                <div className="text-[12px] text-white/50">{props.domain}</div>
              </div>
            </div>
            <div className="break-all px-1.5 pt-1.5 text-[14px] text-[#53BDEB]">{props.shareLink}</div>
            <div className="px-1.5 text-right text-[11px] text-white/50">12:00 ✓✓</div>
          </div>
        </div>
        <p className="text-xs text-muted">
          WhatsApp guarda la vista del link un rato. Si ya lo habías mandado en un chat, la nueva se ve en los siguientes envíos.
        </p>
        <CopyLink url={props.shareLink} className="btn-secondary btn-sm" />
      </div>
    </div>
  );
}
