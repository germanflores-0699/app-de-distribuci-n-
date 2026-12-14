"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireBrand } from "@/lib/auth";
import { baseUrl } from "@/lib/share";
import { customerFields, isStage } from "@/lib/customers";
import { cardSetupUrl, removeCard, stripeEnabled } from "@/lib/stripe";

export type FormState = { error?: string } | undefined;

async function ownCustomer(id: string) {
  const user = await requireBrand();
  const customer = await db.customer.findFirst({ where: { id, brandId: user.organizationId } });
  if (!customer) redirect("/panel/clientes");
  return { user, customer };
}

/** Alta a mano de un cliente. Si pidió guardar la tarjeta, se va directo a Stripe. */
export async function addCustomer(_: FormState, form: FormData): Promise<FormState> {
  const user = await requireBrand();
  const { data, error } = customerFields(form);
  if (!data) return { error };
  const stage = String(form.get("stage") ?? "");
  const customer = await db.customer.create({
    data: {
      brandId: user.organizationId,
      source: "MANUAL",
      name: data.name!,
      contactName: data.contactName, email: data.email, phone: data.phone, city: data.city, state: data.state,
      notes: String(form.get("notes") ?? "").trim().slice(0, 2000),
      stage: isStage(stage) ? stage : "LEAD",
    },
  });
  revalidatePath("/panel/clientes");
  if (form.get("withCard") && stripeEnabled()) await goToStripe(customer, user.organization.name);
  redirect(`/panel/clientes/${customer.id}?nuevo=1`);
}

export async function updateCustomer(id: string, _: FormState, form: FormData): Promise<FormState> {
  const { customer } = await ownCustomer(id);
  const { data, error } = customerFields(form);
  if (!data) return { error };
  const stage = String(form.get("stage") ?? "");
  await db.customer.update({
    where: { id: customer.id },
    data: { ...data, name: data.name!, notes: String(form.get("notes") ?? "").trim().slice(0, 2000), stage: isStage(stage) ? stage : null },
  });
  revalidatePath(`/panel/clientes/${id}`);
  revalidatePath("/panel/clientes");
  return {};
}

async function goToStripe(customer: Parameters<typeof cardSetupUrl>[0], brandName: string): Promise<never> {
  const base = await baseUrl();
  let url: string;
  try {
    url = await cardSetupUrl(customer, brandName, `${base}/panel/clientes/${customer.id}/tarjeta`, `${base}/panel/clientes/${customer.id}`);
  } catch (e) {
    console.error("Stripe: no se pudo abrir la página de la tarjeta", e);
    redirect(`/panel/clientes/${customer.id}?tarjeta=error`);
  }
  redirect(url);
}

/** La marca escribe la tarjeta del cliente (por ejemplo, se la dictó por teléfono) en la página de Stripe. */
export async function startCardSetup(id: string) {
  const { user, customer } = await ownCustomer(id);
  if (!stripeEnabled()) redirect(`/panel/clientes/${id}?tarjeta=sin-stripe`);
  await goToStripe(customer, user.organization.name);
}

export async function deleteCard(id: string) {
  await ownCustomer(id);
  await removeCard(id);
  revalidatePath(`/panel/clientes/${id}`);
  revalidatePath("/panel/clientes");
}

/** Solo se pueden borrar los que agregó la marca; los que vienen de Mu9 vuelven a aparecer solos. */
export async function deleteCustomer(id: string) {
  const { customer } = await ownCustomer(id);
  if (customer.source !== "MANUAL") return;
  await removeCard(id);
  await db.customer.delete({ where: { id } });
  revalidatePath("/panel/clientes");
  redirect("/panel/clientes");
}
