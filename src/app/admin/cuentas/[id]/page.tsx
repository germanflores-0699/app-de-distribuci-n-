import Link from "next/link";
import { notFound } from "next/navigation";
import { db, logEvent } from "@/lib/db";
import { AUDIT_ACTIONS, AUDIT_TABLES, fieldLabel, fmtDate, fmtDateTime, requireAdmin } from "@/lib/admin";
import { CFDI_USES, FILE_KINDS, PERSON_TYPES, TAX_REGIMES } from "@/lib/fiscal";
import { TRIAL_STATUS, coverageLabel, offerSummary } from "@/lib/trials";
import { CONTACT_STATUS } from "@/lib/contacts";
import { mxn } from "@/lib/commission";
import { Avatar } from "@/components/ui";
import { td, th } from "../../ui";
import { ResetLinkButton } from "./reset-button";

function Field({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div>
      <div className="text-xs font-semibold text-muted">{label}</div>
      <div className="break-words">{value || <span className="text-muted">—</span>}</div>
    </div>
  );
}

/** Ficha completa de una marca o comercio: todo lo que registró y todo lo que ha hecho en Mu9. */
export default async function Account({ params }: { params: Promise<{ id: string }> }) {
  await requireAdmin();
  const { id } = await params;
  const org = await db.organization.findUnique({
    where: { id },
    include: {
      users: { orderBy: { createdAt: "asc" } },
      invitedBy: { select: { id: true, name: true } },
      place: { select: { id: true, source: true, name: true, activity: true } },
      files: { select: { id: true, kind: true, name: true, type: true, createdAt: true }, orderBy: { kind: "asc" } },
      products: { include: { category: { select: { name: true } } }, orderBy: { createdAt: "desc" } },
      trialOffer: true,
      emailAccount: { select: { fromName: true, fromEmail: true, smtpHost: true, dailyLimit: true, verifiedAt: true } },
      _count: { select: { invited: true, contactsSent: true, outboundEmails: true } },
    },
  });
  if (!org) notFound();
  const isBrand = org.kind === "BRAND";
  const [trials, history, logins] = await Promise.all([
    db.trialRequest.findMany({
      where: isBrand ? { brandId: id } : { shopId: id },
      include: { brand: { select: { id: true, name: true } }, shop: { select: { id: true, name: true } }, reorders: true },
      orderBy: { createdAt: "desc" },
      take: 100,
    }),
    db.auditLog.findMany({ where: { OR: [{ orgId: id }, { orgId2: id }] }, orderBy: { createdAt: "desc" }, take: 30 }),
    db.auditLog.findMany({ where: { action: "LOGIN", actorUserId: { in: org.users.map((u) => u.id) } }, orderBy: { createdAt: "desc" }, distinct: ["actorUserId"] }),
  ]);
  const contacts = isBrand
    ? await db.contactRequest.groupBy({ by: ["status"], where: { brandId: id }, _count: true })
    : [];
  const lastLogin = Object.fromEntries(logins.map((l) => [l.actorUserId, l.createdAt]));
  const reorders = trials.flatMap((t) => t.reorders.filter((r) => r.status === "DELIVERED"));
  const sales = reorders.reduce((n, r) => n + (r.totalMxn ?? 0), 0);
  const commission = reorders.reduce((n, r) => n + (r.commissionMxn ?? 0), 0);
  const regime = (TAX_REGIMES[org.personType ?? ""] ?? []).find(([c]) => c === org.taxRegime)?.[1];
  const cfdi = CFDI_USES.find(([c]) => c === org.cfdiUse)?.[1];

  // Ver RFC y constancia del cliente queda en la bitácora.
  if (org.rfc || org.files.length) {
    await logEvent({ action: "VIEW", entity: "Organization", entityId: org.id, orgId: org.id, summary: "Vio datos fiscales y archivos en el panel del dueño" });
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center gap-4">
        <Avatar name={org.name} className="h-16 w-16 text-2xl" />
        <div className="min-w-0">
          <Link href={`/admin/cuentas?tipo=${org.kind}`} className="text-sm text-muted hover:text-ink">← {isBrand ? "Marcas" : "Comercios"}</Link>
          <h1 className="text-3xl font-extrabold tracking-tight">{org.name}</h1>
          <p className="text-sm text-muted">
            {isBrand ? "Marca" : "Comercio"} · se registró el {fmtDateTime(org.createdAt)}
            {org.invitedBy && <> · llegó por el link de <Link href={`/admin/cuentas/${org.invitedBy.id}`} className="underline">{org.invitedBy.name}</Link></>}
          </p>
        </div>
        <a href={`/admin/exportar?que=cuenta&id=${org.id}`} className="btn-secondary ml-auto">Exportar a Excel</a>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="card space-y-4">
          <h2 className="text-lg font-bold">Datos del negocio</h2>
          <div className="grid gap-3 text-sm sm:grid-cols-2">
            <Field label="Dirección" value={[org.address, org.interior].filter(Boolean).join(", ")} />
            <Field label="Colonia" value={org.neighborhood} />
            <Field label="Ciudad y estado" value={[org.city, org.state].filter(Boolean).join(", ")} />
            <Field label="Código postal" value={org.postalCode} />
            <Field label="Teléfono" value={org.phone} />
            <Field label="Instagram / redes" value={org.instagram} />
            <Field label="Sitio web" value={org.website} />
            {isBrand ? (
              <>
                <Field label="Envía a" value={coverageLabel(org)} />
                <Field label="Suscripción" value={org.subscriptionStatus} />
                <Field label="Comisión" value={org.commissionPct != null ? `${org.commissionPct}%` : "Tarifa general"} />
              </>
            ) : (
              <Field label="Ficha del directorio" value={org.place ? `${org.place.name} (${org.place.source})${org.place.activity ? ` · ${org.place.activity}` : ""}` : ""} />
            )}
          </div>
          {org.description && <p className="rounded-2xl bg-canvas p-3 text-sm">{org.description}</p>}
        </section>

        <section className="card space-y-4">
          <div className="flex items-center gap-2">
            <h2 className="text-lg font-bold">Datos fiscales</h2>
            <span className="ml-auto rounded-full bg-canvas px-3 py-1 text-xs text-muted">Consultarlos queda en la bitácora</span>
          </div>
          {org.rfc ? (
            <div className="grid gap-3 text-sm sm:grid-cols-2">
              <Field label="RFC" value={<span className="font-mono">{org.rfc}</span>} />
              <Field label="Tipo de persona" value={PERSON_TYPES[org.personType ?? ""]} />
              <Field label="Razón social" value={org.legalName} />
              <Field label="Régimen fiscal" value={org.taxRegime && `${org.taxRegime}${regime ? ` · ${regime}` : ""}`} />
              <Field label="Uso de CFDI" value={org.cfdiUse && `${org.cfdiUse}${cfdi ? ` · ${cfdi}` : ""}`} />
              <Field label="C.P. fiscal" value={org.taxPostalCode} />
            </div>
          ) : (
            <p className="text-sm text-muted">No ha capturado datos fiscales.</p>
          )}
          {org.files.length > 0 && (
            <div className="flex flex-wrap gap-3">
              {org.files.map((f) =>
                f.kind === "CSF" ? (
                  <a key={f.id} href={`/admin/archivo/${f.id}`} target="_blank" rel="noreferrer" className="btn-secondary btn-sm self-center">Constancia fiscal (PDF)</a>
                ) : (
                  <a key={f.id} href={`/admin/archivo/${f.id}`} target="_blank" rel="noreferrer" className="block w-28 space-y-1">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={`/admin/archivo/${f.id}`} alt={FILE_KINDS[f.kind]?.label} className="aspect-[4/3] w-full rounded-xl object-cover" loading="lazy" />
                    <span className="block text-xs text-muted">{FILE_KINDS[f.kind]?.label}</span>
                  </a>
                ),
              )}
            </div>
          )}
        </section>
      </div>

      <section className="card space-y-3">
        <h2 className="text-lg font-bold">Usuarios</h2>
        <table className="w-full text-left text-sm">
          <thead className="text-muted"><tr><th className={th}>Nombre</th><th className={th}>Correo</th><th className={th}>Rol</th><th className={th}>Alta</th><th className={th}>Última entrada</th><th className={th}>Contraseña</th></tr></thead>
          <tbody>
            {org.users.map((u) => (
              <tr key={u.id} className="border-t border-line">
                <td className={td}>{u.name}</td>
                <td className={td}><a href={`mailto:${u.email}`} className="hover:underline">{u.email}</a></td>
                <td className={td}>{u.role}</td>
                <td className={td}>{fmtDate(u.createdAt)}</td>
                <td className={td}>{fmtDateTime(lastLogin[u.id]) || <span className="text-muted">—</span>}</td>
                <td className={td}><ResetLinkButton userId={u.id} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>

      {isBrand && (
        <div className="grid gap-6 lg:grid-cols-2">
          <section className="card space-y-3">
            <h2 className="text-lg font-bold">Productos ({org.products.length})</h2>
            {org.products.map((p) => (
              <div key={p.id} className="flex gap-3 text-sm">
                <span className="flex-1 font-medium">{p.name}{!p.published && <span className="text-muted"> · oculto</span>}</span>
                <span className="text-muted">{p.category?.name ?? "Sin categoría"}</span>
                <span>{p.priceMxn != null ? mxn(p.priceMxn) : ""}</span>
              </div>
            ))}
            {org.trialOffer && <p className="rounded-2xl bg-canvas p-3 text-sm">Oferta de prueba: <strong>{org.trialOffer.title}</strong> · {offerSummary(org.trialOffer)}{!org.trialOffer.active && " · apagada"}</p>}
          </section>
          <section className="card space-y-3">
            <h2 className="text-lg font-bold">Su actividad</h2>
            <div className="grid grid-cols-2 gap-3 text-sm">
              <Field label="Comercios que llegaron por su link" value={<Link href={`/admin/cuentas?tipo=SHOP&marca=${org.id}`} className="underline">{org._count.invited}</Link>} />
              <Field label="Comercios contactados" value={<Link href={`/admin/contactos?marca=${org.id}`} className="underline">{org._count.contactsSent}</Link>} />
              <Field label="Correos automáticos enviados" value={org._count.outboundEmails} />
              <Field label="Ventas por recompra" value={`${mxn(sales)} · comisión ${mxn(commission)}`} />
              <Field label="Correo conectado" value={org.emailAccount ? `${org.emailAccount.fromEmail} (${org.emailAccount.verifiedAt ? "verificado" : "sin verificar"}, ${org.emailAccount.dailyLimit}/día)` : "No"} />
              <Field label="Contactos por estatus" value={contacts.map((c) => `${CONTACT_STATUS[c.status] ?? c.status}: ${c._count}`).join(" · ")} />
            </div>
          </section>
        </div>
      )}

      <section className="card space-y-3 overflow-x-auto">
        <div className="flex items-center">
          <h2 className="text-lg font-bold">Solicitudes de prueba y envíos ({trials.length})</h2>
          <Link href={`/admin/solicitudes?${isBrand ? "marca" : "q"}=${isBrand ? org.id : encodeURIComponent(org.name)}`} className="ml-auto text-sm font-semibold text-brand-400">Ver en la lista</Link>
        </div>
        {trials.length === 0 ? <p className="text-sm text-muted">Sin solicitudes.</p> : (
          <table className="w-full text-left text-sm">
            <thead className="text-muted"><tr><th className={th}>{isBrand ? "Comercio" : "Marca"}</th><th className={th}>Estatus</th><th className={th}>Piezas</th><th className={th}>Guía</th><th className={th}>Recompras</th><th className={th}>Pedida</th></tr></thead>
            <tbody>
              {trials.map((t) => {
                const other = isBrand ? t.shop : t.brand;
                const delivered = t.reorders.filter((r) => r.status === "DELIVERED");
                return (
                  <tr key={t.id} className="border-t border-line">
                    <td className={td}><Link href={`/admin/cuentas/${other.id}`} className="font-medium hover:underline">{other.name}</Link><div className="text-xs text-muted">{t.city}, {t.state}</div></td>
                    <td className={td}>{TRIAL_STATUS[t.status] ?? t.status}</td>
                    <td className={td}>{t.sentUnits}{t.soldUnits != null && <div className="text-xs text-muted">vendió {t.soldUnits}</div>}</td>
                    <td className={td}>{t.carrier ?? ""} {t.trackingNumber ?? ""}<div><Link href={`/rastreo/${t.trackingCode}`} className="text-xs underline">Rastreo</Link></div></td>
                    <td className={td}>{delivered.length ? `${delivered.length} · ${mxn(delivered.reduce((n, r) => n + (r.totalMxn ?? 0), 0))}` : "—"}</td>
                    <td className={`${td} whitespace-nowrap`}>{fmtDate(t.createdAt)}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}
      </section>

      <section className="card space-y-3">
        <div className="flex items-center">
          <h2 className="text-lg font-bold">Historial de cambios</h2>
          <Link href={`/admin/bitacora?cuenta=${org.id}`} className="ml-auto text-sm font-semibold text-brand-400">Ver todo</Link>
        </div>
        {history.length === 0 && <p className="text-sm text-muted">Sin cambios registrados.</p>}
        {history.map((h) => (
          <div key={h.id} className="flex gap-3 text-sm">
            <span className="w-44 shrink-0 whitespace-nowrap text-muted">{fmtDateTime(h.createdAt)}</span>
            <span className="min-w-0">
              <strong>{AUDIT_ACTIONS[h.action] ?? h.action}</strong> · {AUDIT_TABLES[h.entity] ?? h.entity}
              {h.summary && ` · ${h.summary}`}
              {h.action === "UPDATE" && h.changes && <span className="text-muted"> · {Object.keys(h.changes as object).map(fieldLabel).join(", ")}</span>}
              <span className="text-muted"> · {h.actorEmail ?? "sistema"}</span>
            </span>
          </div>
        ))}
      </section>
    </div>
  );
}
