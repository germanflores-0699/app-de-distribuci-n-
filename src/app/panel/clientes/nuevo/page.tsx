import Link from "next/link";
import { requireBrand } from "@/lib/auth";
import { STATE_NAMES } from "@/lib/geo";
import { stripeEnabled } from "@/lib/stripe";
import { addCustomer } from "../actions";
import { CustomerForm } from "../customer-form";

export default async function NewCustomerPage() {
  await requireBrand();
  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <div>
        <Link href="/panel/clientes" className="text-sm text-muted hover:text-ink">← Clientes</Link>
        <h1 className="mt-1 text-3xl font-extrabold tracking-tight">Agregar cliente</h1>
        <p className="text-muted">Para los negocios que ya te compraban antes de Mu9 o que conociste en persona.</p>
      </div>
      <CustomerForm action={addCustomer} states={STATE_NAMES} isNew stripeOn={stripeEnabled()} />
    </div>
  );
}
